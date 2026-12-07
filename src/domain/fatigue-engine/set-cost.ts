/**
 * Cálculo de desgaste e estímulo efetivo por série (SetFatigueOutput) — v1.0.0.
 * Alinhado a 01-motor-desgaste-individualizacao.md (Seções 1.5 e 2.1–2.3).
 */

import {
  FATIGUE_FORMULA_VERSION,
  JOINT_REGIONS,
  type AthleteProfileContext,
  type JointRegion,
  type JointStressProfile,
  type MesocycleFocus,
  type SetFatigueOutput,
  type SetPerformanceInput,
} from '../types';
import {
  WARMUP_EFFORT_MULTIPLIERS,
  computeEffectiveSetWeight,
  normalizeEffort,
  rirEffortMultipliers,
} from './effort';
import {
  ARM_TYPE_MODIFIERS,
  CANONICAL_FATIGUE_WEIGHTS,
  computeBaseStimulus,
  computeDiminishingReturnsModifier,
  computeGoalModifier,
  computeLeverageModifiers,
  computeLoadModifiers,
  computeOrderModifier,
  computeTutModifiers,
  computeVolumeModifiers,
  getFocusFatigueWeights,
  parseTempo,
} from './modifiers';

export interface SetCalculationContext {
  mesocycleFocus?: MesocycleFocus;
  /** Índice cumulativo da série efetiva dentro do mesmo movement_pattern na sessão (1-based) */
  patternSetIndex?: number;
  /** Fadiga neural acumulada ANTES do início do exercício atual */
  preExNeural?: number;
  /** True para todas as séries do 1º exercício da sessão (garante M_order = 1.0) */
  isFirstExercise?: boolean;
  /** Usar pesos específicos do mesociclo em vez dos canônicos (0.35 / 0.35 / 0.30). Default: false */
  useFocusWeights?: boolean;
}

/**
 * Calcula custos nos 3 eixos (muscular, articular nas 7 regiões + composto híbrido, neural),
 * estímulo efetivo, peso de série efetiva e SFR para uma única série.
 */
export function computeSetFatigue(
  input: SetPerformanceInput,
  athlete: AthleteProfileContext,
  context: SetCalculationContext = {}
): SetFatigueOutput {
  const { exercise } = input;
  const effort = normalizeEffort({ rpe: input.rpe, rir: input.rir });
  const isWarmupLike = input.isWarmup || effort.isSubThreshold;

  const rirMods = isWarmupLike
    ? WARMUP_EFFORT_MULTIPLIERS
    : rirEffortMultipliers(effort.rir);

  const reps = input.reps != null && Number.isFinite(input.reps) && input.reps > 0 ? input.reps : 0;
  const holdSeconds =
    input.holdSeconds != null && Number.isFinite(input.holdSeconds) && input.holdSeconds > 0
      ? input.holdSeconds
      : 0;
  const isPureIsometric = holdSeconds > 0 && reps === 0;

  const parsedTempo = parseTempo(input.tempo);
  const armMods = ARM_TYPE_MODIFIERS[exercise.armType];
  const volMods = computeVolumeModifiers(reps, holdSeconds);
  const tutMods = computeTutModifiers(parsedTempo, isPureIsometric);
  const loadMods = computeLoadModifiers({
    addedWeightKg: input.addedWeightKg,
    bandAssistance: input.bandAssistance,
    bandAssistanceKg: input.bandAssistanceKg,
    bodyweightKg: athlete.bodyweightKg,
  });
  const levMods = computeLeverageModifiers(input.leverageFactor);

  // 1. Custo Muscular
  const muscularCost =
    exercise.muscularStressFactor *
    armMods.muscular *
    rirMods.muscular *
    volMods.muscular *
    tutMods.muscular *
    loadMods.muscular *
    levMods.muscular;

  // 2. Custo Neural (SNC)
  const neuralCost =
    exercise.neuralStressFactor *
    armMods.neural *
    rirMods.neural *
    volMods.neural *
    tutMods.neural *
    loadMods.neural *
    levMods.neural;

  // 3. Custo Articular nas 7 regiões + composto híbrido 0.70*max + 0.30*(sum/4)
  const commonJointFactor =
    armMods.articular *
    rirMods.articular *
    volMods.articular *
    tutMods.articular *
    loadMods.articular *
    levMods.articular;

  const articularCosts = {} as JointStressProfile;
  let sumJoint = 0;
  let maxJoint = 0;
  let peakRegion: JointRegion | null = null;

  for (const region of JOINT_REGIONS) {
    const baseJoint = exercise.jointStressProfile[region] ?? 0;
    const rawSensitivity = athlete.jointSensitivityMap[region];
    const sensitivity =
      typeof rawSensitivity === 'number' && Number.isFinite(rawSensitivity) && rawSensitivity > 0
        ? rawSensitivity
        : 1.0;

    const regionCost = baseJoint * commonJointFactor * sensitivity;
    articularCosts[region] = regionCost;
    sumJoint += regionCost;

    if (regionCost > maxJoint) {
      maxJoint = regionCost;
      peakRegion = region;
    }
  }

  const articularTotalCost = 0.7 * maxJoint + 0.3 * (sumJoint / 4.0);

  // 4. Peso de série efetiva
  const effectiveSetWeight = computeEffectiveSetWeight({
    isWarmup: input.isWarmup,
    isSubThreshold: effort.isSubThreshold,
    normalizedRpe: effort.rpe,
    movementPattern: exercise.movementPattern,
  });

  // 5. Estímulo Efetivo (E_i)
  const baseStimulus = computeBaseStimulus(exercise);
  const goalMod = computeGoalModifier(context.mesocycleFocus, {
    movementPattern: exercise.movementPattern,
    reps,
    holdSeconds,
    normalizedRir: effort.rir,
  });
  const dimMod =
    effectiveSetWeight > 0 && context.patternSetIndex != null
      ? computeDiminishingReturnsModifier(context.patternSetIndex)
      : 1.0;
  const orderMod = computeOrderModifier(
    exercise,
    context.preExNeural ?? 0,
    context.isFirstExercise ?? true
  );

  const stimulusScore = isWarmupLike
    ? 0
    : baseStimulus * rirMods.stimulus * goalMod * dimMod * orderMod;

  // 6. Fadiga Composta (D_i) e SFR
  const weights = context.useFocusWeights
    ? getFocusFatigueWeights(context.mesocycleFocus)
    : CANONICAL_FATIGUE_WEIGHTS;

  const weightedFatigueTotal =
    weights.muscular * muscularCost +
    weights.articular * articularTotalCost +
    weights.neural * neuralCost;

  const sfr = weightedFatigueTotal > 0 ? stimulusScore / weightedFatigueTotal : 0;

  // 7. TUT em segundos para telemetria
  const tutSeconds = isPureIsometric
    ? holdSeconds
    : reps * parsedTempo.totalPerRepSeconds + holdSeconds;

  return {
    formulaVersion: FATIGUE_FORMULA_VERSION,
    normalizedRpe: effort.rpe,
    normalizedRir: effort.rir,
    effectiveSetWeight,
    muscularCost,
    neuralCost,
    articularTotalCost,
    articularCosts,
    articularPeakRegion: maxJoint > 0 ? peakRegion : null,
    articularPeakValue: maxJoint,
    stimulusScore,
    weightedFatigueTotal,
    sfr,
    tutSeconds,
  };
}
