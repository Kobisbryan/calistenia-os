/**
 * Modificadores biomecânicos e de especificidade do Motor de Desgaste v1.0.0
 * (01 Seções 1.2, 1.3, 1.4 e 2.1).
 */

import { BAND_ASSISTANCE_KG } from '../presets/responsiveness-presets';
import type {
  ArmType,
  BandAssistanceCode,
  ExerciseDefinition,
  MesocycleFocus,
  MovementPattern,
} from '../types';
import { clamp, type AxisMultipliers } from './effort';

export interface ParsedTempo {
  eccentric: number;
  bottomPause: number;
  concentric: number;
  topPause: number;
  totalPerRepSeconds: number;
}

export const DEFAULT_TEMPO: ParsedTempo = {
  eccentric: 2,
  bottomPause: 0,
  concentric: 1,
  topPause: 0,
  totalPerRepSeconds: 3,
};

/** Modificador sistêmico do regime de contração (01 Seção 1.4). */
export const ARM_TYPE_MODIFIERS: Record<ArmType, AxisMultipliers> = {
  bent_arm: { muscular: 1.0, articular: 1.0, neural: 1.0 },
  straight_arm: { muscular: 0.85, articular: 1.15, neural: 1.1 },
  explosive: { muscular: 0.8, articular: 1.1, neural: 1.15 },
  balance: { muscular: 0.6, articular: 0.75, neural: 0.85 },
};

/** Pesos canônicos de fadiga composta D_i para comparabilidade no Montador (01 Seção 2.2). */
export const CANONICAL_FATIGUE_WEIGHTS: AxisMultipliers = {
  muscular: 0.35,
  articular: 0.35,
  neural: 0.3,
};

/** Pesos específicos opcionais por foco de mesociclo (01 Seção 2.2). */
export function getFocusFatigueWeights(focus?: MesocycleFocus): AxisMultipliers {
  switch (focus) {
    case 'accumulation_hypertrophy':
      return { muscular: 0.4, articular: 0.35, neural: 0.25 };
    case 'skill_acquisition':
      return { muscular: 0.2, articular: 0.4, neural: 0.4 };
    default:
      return CANONICAL_FATIGUE_WEIGHTS;
  }
}

/**
 * Faz parse de cadência "E-B-C-T" (ex.: "3-1-1-0", "1-0-X-0").
 * "X" representa concêntrica explosiva = 0.5s.
 */
export function parseTempo(tempo?: string | null): ParsedTempo {
  if (!tempo || typeof tempo !== 'string') {
    return DEFAULT_TEMPO;
  }
  const parts = tempo.trim().split('-');
  if (parts.length !== 4) {
    return DEFAULT_TEMPO;
  }

  const parsePart = (token: string, allowExplosive: boolean): number | null => {
    const clean = token.trim().toUpperCase();
    if (allowExplosive && clean === 'X') return 0.5;
    const val = Number(clean);
    if (!Number.isFinite(val) || val < 0) return null;
    return val;
  };

  const eccentric = parsePart(parts[0], false);
  const bottomPause = parsePart(parts[1], false);
  const concentric = parsePart(parts[2], true);
  const topPause = parsePart(parts[3], false);

  if (
    eccentric === null ||
    bottomPause === null ||
    concentric === null ||
    topPause === null
  ) {
    return DEFAULT_TEMPO;
  }

  return {
    eccentric,
    bottomPause,
    concentric,
    topPause,
    totalPerRepSeconds: eccentric + bottomPause + concentric + topPause,
  };
}

/** Modificadores para séries dinâmicas por número de repetições (01 Seção 1.2A). */
export function computeRepModifiers(reps: number): AxisMultipliers {
  const safeReps = Math.max(1, Number.isFinite(reps) ? reps : 8);
  return {
    muscular: clamp(0.8 + 0.025 * safeReps, 0.85, 1.35),
    articular: clamp(
      1.0 + 0.05 * Math.max(0, 6 - safeReps) + 0.015 * Math.max(0, safeReps - 12),
      0.95,
      1.35
    ),
    neural: clamp(1.42 - 0.045 * safeReps, 0.8, 1.35),
  };
}

/** Modificadores para séries isométricas ancoradas em 10s = 1.00 (01 Seção 1.2B). */
export function computeHoldModifiers(holdSeconds: number): AxisMultipliers {
  const safeHold = Math.max(0.5, Number.isFinite(holdSeconds) ? holdSeconds : 10);
  const ratio = safeHold / 10.0;
  return {
    muscular: clamp(0.55 + 0.45 * Math.sqrt(ratio), 0.65, 1.55),
    articular: clamp(0.65 + 0.35 * Math.pow(ratio, 0.8), 0.7, 1.8),
    neural: clamp(1.22 - 0.022 * safeHold, 0.8, 1.2),
  };
}

/** Modificador unificado de modalidade: dinâmico, isométrico ou híbrido (01 Seção 1.2). */
export function computeVolumeModifiers(
  reps?: number | null,
  holdSeconds?: number | null
): AxisMultipliers {
  const r = reps != null && Number.isFinite(reps) && reps > 0 ? reps : 0;
  const h = holdSeconds != null && Number.isFinite(holdSeconds) && holdSeconds > 0 ? holdSeconds : 0;

  if (r > 0 && h > 0) {
    const repMod = computeRepModifiers(r);
    const holdMod = computeHoldModifiers(h);
    return {
      muscular: clamp(repMod.muscular + 0.35 * (holdMod.muscular - 0.5), 0.8, 1.75),
      articular: clamp(repMod.articular + 0.35 * (holdMod.articular - 0.5), 0.8, 1.75),
      neural: clamp(repMod.neural + 0.35 * (holdMod.neural - 0.5), 0.8, 1.75),
    };
  }

  if (h > 0) {
    return computeHoldModifiers(h);
  }

  if (r > 0) {
    return computeRepModifiers(r);
  }

  return { muscular: 1.0, articular: 1.0, neural: 1.0 };
}

/** Modificador de Tempo Sob Tensão / Cadência (01 Seção 1.2A). */
export function computeTutModifiers(
  tempo: ParsedTempo,
  isPureIsometric: boolean
): AxisMultipliers {
  if (isPureIsometric) {
    return { muscular: 1.0, articular: 1.0, neural: 1.0 };
  }
  const extraEccentric = Math.max(0, tempo.eccentric - 2);
  const bottomPause = Math.max(0, tempo.bottomPause);
  return {
    muscular: clamp(1.0 + 0.06 * extraEccentric + 0.05 * bottomPause, 1.0, 1.4),
    articular: clamp(1.0 + 0.08 * extraEccentric + 0.06 * bottomPause, 1.0, 1.45),
    neural: clamp(1.0 + 0.03 * extraEccentric, 1.0, 1.18),
  };
}

/** Resolve assistência de elástico em kg (valor explícito tem prioridade sobre código). */
export function resolveBandAssistanceKg(
  bandAssistance?: BandAssistanceCode | null,
  bandAssistanceKg?: number | null
): number {
  if (bandAssistanceKg != null && Number.isFinite(bandAssistanceKg)) {
    return Math.max(0, bandAssistanceKg);
  }
  if (bandAssistance && bandAssistance !== 'custom') {
    return BAND_ASSISTANCE_KG[bandAssistance] ?? 0;
  }
  return 0;
}

/** Modificador de carga externa relativa (lastro - elástico) / peso corporal (01 Seção 1.3). */
export function computeLoadModifiers(params: {
  addedWeightKg?: number | null;
  bandAssistance?: BandAssistanceCode | null;
  bandAssistanceKg?: number | null;
  bodyweightKg: number;
}): AxisMultipliers {
  const added =
    params.addedWeightKg != null && Number.isFinite(params.addedWeightKg)
      ? Math.max(0, params.addedWeightKg)
      : 0;
  const band = resolveBandAssistanceKg(params.bandAssistance, params.bandAssistanceKg);
  const bw = Number.isFinite(params.bodyweightKg) && params.bodyweightKg > 0 ? params.bodyweightKg : 75;
  const rho = (added - band) / bw;

  return {
    muscular: clamp(1.0 + 0.25 * rho, 0.75, 1.35),
    articular: clamp(1.0 + 0.65 * rho, 0.7, 1.75),
    neural: clamp(1.0 + 0.55 * rho, 0.75, 1.65),
  };
}

/** Modificador numérico incremental de alavanca (leverage_factor em [0.75, 1.35], 01 Seção 1.3). */
export function computeLeverageModifiers(leverageFactor?: number | null): AxisMultipliers {
  const lf = clamp(leverageFactor ?? 1.0, 0.75, 1.35);
  const delta = lf - 1.0;
  return {
    muscular: 1.0 + 0.4 * delta,
    articular: 1.0 + 1.0 * delta,
    neural: 1.0 + 0.8 * delta,
  };
}

/** Estímulo base do exercício B_e^stim derivado dos fatores do catálogo (01 Seção 2.1). */
export function computeBaseStimulus(exercise: ExerciseDefinition): number {
  if (exercise.movementPattern === 'mobility_prehab') {
    return 0.35;
  }
  return clamp(
    0.6 * exercise.muscularStressFactor + 0.4 * exercise.neuralStressFactor,
    0.4,
    1.35
  );
}

/** Modificador de especificidade pelo foco do mesociclo M_goal (01 Seção 2.1). */
export function computeGoalModifier(
  focus: MesocycleFocus | undefined,
  params: {
    movementPattern: MovementPattern;
    reps: number;
    holdSeconds: number;
    normalizedRir: number;
  }
): number {
  if (!focus || focus === 'deload_resensitization') {
    return 1.0;
  }
  if (params.movementPattern === 'mobility_prehab') {
    return 1.0;
  }

  const isIsometric = params.holdSeconds > 0 && params.reps === 0;

  switch (focus) {
    case 'accumulation_hypertrophy':
      if (isIsometric) {
        return params.holdSeconds >= 10 ? 0.9 : 0.78;
      }
      if (params.reps >= 6 && params.reps <= 20) return 1.05;
      if (params.reps > 0 && params.reps < 6) return 0.8;
      if (params.reps > 20) return 0.9;
      return 1.0;

    case 'strength_intensification':
    case 'consolidation_peaking':
      if (isIsometric) {
        if (params.holdSeconds >= 4 && params.holdSeconds <= 12) return 1.1;
        return 0.95;
      }
      if (params.reps >= 1 && params.reps <= 6) return 1.1;
      if (params.reps >= 7 && params.reps <= 10) return 0.95;
      if (params.reps >= 11) return 0.7;
      return 1.0;

    case 'skill_acquisition':
      if (params.normalizedRir >= 1.5 && params.normalizedRir <= 3.5) return 1.05;
      if (params.normalizedRir > 3.5) return 0.95;
      if (params.normalizedRir < 1.0) return 0.75;
      return 0.9;
  }
}

/** Retorno decrescente intra-sessão M_dim por índice da série efetiva no padrão (01 Seção 2.1). */
export function computeDiminishingReturnsModifier(effectiveSetIndexInPattern: number): number {
  if (effectiveSetIndexInPattern <= 6) return 1.0;
  if (effectiveSetIndexInPattern <= 9) return 0.85;
  if (effectiveSetIndexInPattern <= 12) return 0.65;
  return 0.45;
}

/** Indica se o exercício exige SNC fresco (regra de ordem intra-sessão — 01 Seção 2.1 e 3). */
export function requiresFreshCns(exercise: ExerciseDefinition): boolean {
  return (
    exercise.armType === 'explosive' ||
    exercise.armType === 'balance' ||
    (exercise.armType === 'straight_arm' && exercise.neuralStressFactor >= 1.2)
  );
}

/**
 * Fator de ordem intra-sessão M_order (01 Seção 2.1):
 * Avaliado com a fadiga neural acumulada ANTES do início do exercício atual (`preExNeural`).
 * Nunca penaliza o 1º exercício da sessão.
 */
export function computeOrderModifier(
  exercise: ExerciseDefinition,
  preExNeural: number,
  isFirstExercise: boolean
): number {
  if (isFirstExercise) return 1.0;
  if (requiresFreshCns(exercise) && preExNeural >= 5.5) {
    return 0.8;
  }
  return 1.0;
}
