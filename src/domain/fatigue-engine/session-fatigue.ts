/**
 * Cálculo agregado de desgaste, estímulo, SFR e utilização de orçamento por sessão.
 * Alinhado a 01-motor-desgaste-individualizacao.md (Seções 2, 4.3 e 6)
 * e 03-arquitetura-dados-tecnica.md (Seção 3.2).
 */

import {
  FATIGUE_FORMULA_VERSION,
  JOINT_REGIONS,
  MOVEMENT_PATTERNS,
  type ExerciseDefinition,
  type FatigueSummarySnapshot,
  type JointRegion,
  type JointStressProfile,
  type MovementPattern,
  type SessionFatigueInput,
  type SessionFatigueSummary,
  type SetFatigueOutput,
  type SfrTier,
} from '../types';
import { computeEffectiveSetWeight, getSfrTier, normalizeEffort } from './effort';
import { computeSetFatigue } from './set-cost';

export interface ExerciseFatigueBreakdown {
  exerciseId: string;
  exerciseSlug: string;
  exerciseName: string;
  templateExerciseId?: string;
  exercise: ExerciseDefinition;
  orderGroupIndex: number;
  setCount: number;
  effectiveSets: number;
  muscularCost: number;
  neuralCost: number;
  articularTotalCost: number;
  articularCosts: JointStressProfile;
  articularPeakRegion: JointRegion | null;
  articularPeakValue: number;
  stimulusScore: number;
  weightedFatigueTotal: number;
  sfr: number;
  sfrZone: SfrTier;
  preExNeural: number;
  orderPenaltyApplied: boolean;
  minRir: number;
  hasZeroRirSet: boolean;
}

export interface DetailedSessionFatigueSummary extends SessionFatigueSummary {
  sfrZone: SfrTier;
  primarySetsByPattern: Record<MovementPattern, number>;
  straightArmArticularByRegion: JointStressProfile;
  exerciseBreakdowns: ExerciseFatigueBreakdown[];
}

function createZeroJointProfile(): JointStressProfile {
  return {
    wrist: 0,
    elbow: 0,
    distal_biceps: 0,
    shoulder: 0,
    scapula: 0,
    lower_back: 0,
    knee: 0,
  };
}

function createZeroPatternCounts(): Record<MovementPattern, number> {
  return {
    horizontal_push: 0,
    vertical_push: 0,
    horizontal_pull: 0,
    vertical_pull: 0,
    legs: 0,
    core_compression: 0,
    mobility_prehab: 0,
  };
}

export function computeSessionFatigue(
  input: SessionFatigueInput
): DetailedSessionFatigueSummary {
  const { athlete, mesocycleFocus } = input;

  // Ordenação estável preservando ordem original em caso de empate em orderIndex
  const orderedEntries = input.sets
    .map((set, originalIndex) => ({ set, originalIndex }))
    .sort((a, b) =>
      a.set.orderIndex !== b.set.orderIndex
        ? a.set.orderIndex - b.set.orderIndex
        : a.originalIndex - b.originalIndex
    );

  const setsByPattern = createZeroPatternCounts();
  const primarySetsByPattern = createZeroPatternCounts();
  const articularCosts = createZeroJointProfile();
  const straightArmArticularByRegion = createZeroJointProfile();

  let totalEffectiveSets = 0;
  let straightArmEffectiveSets = 0;
  let muscularCost = 0;
  let neuralCost = 0;
  let articularTotalCost = 0;
  let totalStimulus = 0;
  let totalWeightedFatigue = 0;
  let highRpeSetCount = 0;
  let workingSetCount = 0;

  const perSetResults: SetFatigueOutput[] = [];
  const exerciseBreakdowns: ExerciseFatigueBreakdown[] = [];

  let currentGroupKey: string | null = null;
  let currentGroupIndex = -1;
  let currentGroupPreExNeural = 0;
  let currentBreakdown: ExerciseFatigueBreakdown | null = null;

  for (const { set } of orderedEntries) {
    const groupKey = set.templateExerciseId
      ? `tpl:${set.templateExerciseId}`
      : `ex:${set.exercise.id}`;

    if (groupKey !== currentGroupKey) {
      currentGroupKey = groupKey;
      currentGroupIndex += 1;
      currentGroupPreExNeural = neuralCost;

      currentBreakdown = {
        exerciseId: set.exercise.id,
        exerciseSlug: set.exercise.slug,
        exerciseName: set.exercise.name,
        templateExerciseId: set.templateExerciseId,
        exercise: set.exercise,
        orderGroupIndex: currentGroupIndex,
        setCount: 0,
        effectiveSets: 0,
        muscularCost: 0,
        neuralCost: 0,
        articularTotalCost: 0,
        articularCosts: createZeroJointProfile(),
        articularPeakRegion: null,
        articularPeakValue: 0,
        stimulusScore: 0,
        weightedFatigueTotal: 0,
        sfr: 0,
        sfrZone: 'critical',
        preExNeural: currentGroupPreExNeural,
        orderPenaltyApplied: false,
        minRir: 4.0,
        hasZeroRirSet: false,
      };
      exerciseBreakdowns.push(currentBreakdown);
    }

    const effort = normalizeEffort({ rpe: set.rpe, rir: set.rir });
    const prelimWeight = computeEffectiveSetWeight({
      isWarmup: set.isWarmup,
      isSubThreshold: effort.isSubThreshold,
      normalizedRpe: effort.rpe,
      movementPattern: set.exercise.movementPattern,
    });

    let patternSetIndex: number | undefined;
    if (prelimWeight > 0) {
      primarySetsByPattern[set.exercise.movementPattern] += prelimWeight;
      patternSetIndex = primarySetsByPattern[set.exercise.movementPattern];
    }

    const setResult = computeSetFatigue(set, athlete, {
      mesocycleFocus,
      patternSetIndex,
      preExNeural: currentGroupPreExNeural,
      isFirstExercise: currentGroupIndex === 0,
    });

    perSetResults.push(setResult);

    // Acumuladores de sessão
    muscularCost += setResult.muscularCost;
    neuralCost += setResult.neuralCost;
    articularTotalCost += setResult.articularTotalCost;
    totalStimulus += setResult.stimulusScore;
    totalWeightedFatigue += setResult.weightedFatigueTotal;

    for (const region of JOINT_REGIONS) {
      const regionVal = setResult.articularCosts[region];
      articularCosts[region] += regionVal;
      if (set.exercise.armType === 'straight_arm') {
        straightArmArticularByRegion[region] += regionVal;
      }
      if (currentBreakdown) {
        currentBreakdown.articularCosts[region] += regionVal;
      }
    }

    if (setResult.effectiveSetWeight > 0) {
      totalEffectiveSets += setResult.effectiveSetWeight;
      workingSetCount += 1;

      if (setResult.normalizedRpe >= 9.0) {
        highRpeSetCount += 1;
      }

      if (set.exercise.armType === 'straight_arm') {
        straightArmEffectiveSets += setResult.effectiveSetWeight;
      }

      setsByPattern[set.exercise.movementPattern] += setResult.effectiveSetWeight;

      for (const secondary of set.exercise.secondaryPatterns) {
        if (
          secondary !== set.exercise.movementPattern &&
          secondary !== 'mobility_prehab' &&
          MOVEMENT_PATTERNS.includes(secondary)
        ) {
          setsByPattern[secondary] += 0.5 * setResult.effectiveSetWeight;
        }
      }
    }

    if (currentBreakdown) {
      currentBreakdown.setCount += 1;
      currentBreakdown.effectiveSets += setResult.effectiveSetWeight;
      currentBreakdown.muscularCost += setResult.muscularCost;
      currentBreakdown.neuralCost += setResult.neuralCost;
      currentBreakdown.articularTotalCost += setResult.articularTotalCost;
      currentBreakdown.stimulusScore += setResult.stimulusScore;
      currentBreakdown.weightedFatigueTotal += setResult.weightedFatigueTotal;
      if (!set.isWarmup) {
        currentBreakdown.minRir = Math.min(currentBreakdown.minRir, setResult.normalizedRir);
        if (setResult.normalizedRir === 0) {
          currentBreakdown.hasZeroRirSet = true;
        }
      }
      if (
        currentGroupIndex > 0 &&
        currentGroupPreExNeural >= 5.5 &&
        (set.exercise.armType === 'explosive' ||
          set.exercise.armType === 'balance' ||
          (set.exercise.armType === 'straight_arm' && set.exercise.neuralStressFactor >= 1.2))
      ) {
        currentBreakdown.orderPenaltyApplied = true;
      }
    }
  }

  // Finalizar métricas de breakdown por exercício
  for (const br of exerciseBreakdowns) {
    let peakRegion: JointRegion | null = null;
    let peakVal = 0;
    for (const region of JOINT_REGIONS) {
      if (br.articularCosts[region] > peakVal) {
        peakVal = br.articularCosts[region];
        peakRegion = region;
      }
    }
    br.articularPeakRegion = peakVal > 0 ? peakRegion : null;
    br.articularPeakValue = peakVal;
    br.sfr = br.weightedFatigueTotal > 0 ? br.stimulusScore / br.weightedFatigueTotal : 0;
    br.sfrZone = getSfrTier(br.sfr);
  }

  // Pico articular global da sessão
  let articularPeakRegion: JointRegion | null = null;
  let articularPeakValue = 0;
  for (const region of JOINT_REGIONS) {
    if (articularCosts[region] > articularPeakValue) {
      articularPeakValue = articularCosts[region];
      articularPeakRegion = region;
    }
  }

  const sfr = totalWeightedFatigue > 0 ? totalStimulus / totalWeightedFatigue : 0;
  const sfrZone = getSfrTier(sfr);
  const highRpeSharePct = workingSetCount > 0 ? (highRpeSetCount / workingSetCount) * 100 : 0;

  // Percentuais sobre tetos do atleta
  const { fatigueCeilings } = athlete;
  const articularByRegion = createZeroJointProfile();
  let articularMax = 0;

  for (const region of JOINT_REGIONS) {
    const cap = fatigueCeilings.sessionJointMaxByRegion[region];
    const pct = cap > 0 ? (articularCosts[region] / cap) * 100 : 0;
    articularByRegion[region] = pct;
    if (pct > articularMax) {
      articularMax = pct;
    }
  }

  const budgetUtilizationPct = {
    muscular:
      fatigueCeilings.sessionMuscularMax > 0
        ? (muscularCost / fatigueCeilings.sessionMuscularMax) * 100
        : 0,
    neural:
      fatigueCeilings.sessionNeuralMax > 0
        ? (neuralCost / fatigueCeilings.sessionNeuralMax) * 100
        : 0,
    articularMax,
    articularByRegion,
  };

  return {
    formulaVersion: FATIGUE_FORMULA_VERSION,
    totalEffectiveSets,
    setsByPattern,
    primarySetsByPattern,
    straightArmEffectiveSets,
    straightArmArticularByRegion,
    muscularCost,
    neuralCost,
    articularTotalCost,
    articularCosts,
    articularPeakRegion: articularPeakValue > 0 ? articularPeakRegion : null,
    articularPeakValue,
    totalStimulus,
    totalWeightedFatigue,
    sfr,
    sfrZone,
    highRpeSetCount,
    highRpeSharePct,
    budgetUtilizationPct,
    perSetResults,
    exerciseBreakdowns,
  };
}

/** Converte um SessionFatigueSummary em snapshot enxuto para persistência JSONB em workout_sessions. */
export function toFatigueSummarySnapshot(
  summary: SessionFatigueSummary
): FatigueSummarySnapshot {
  return {
    formulaVersion: summary.formulaVersion,
    totalEffectiveSets: summary.totalEffectiveSets,
    muscularCost: summary.muscularCost,
    neuralCost: summary.neuralCost,
    articularTotalCost: summary.articularTotalCost,
    articularCostsByRegion: { ...summary.articularCosts },
    articularPeakRegion: summary.articularPeakRegion,
    articularPeakValue: summary.articularPeakValue,
    totalStimulus: summary.totalStimulus,
    sfr: summary.sfr,
  };
}
