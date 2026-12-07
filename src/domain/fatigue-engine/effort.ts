/**
 * Normalização de esforço (RPE <-> RIR), curva exponencial de fadiga
 * e curva côncava de estímulo S_RIR (01 Seções 1.1, 2.1, 2.3 e 7).
 */

import type { MovementPattern, SfrTier } from '../types';

export interface AxisMultipliers {
  muscular: number;
  articular: number;
  neural: number;
}

export interface EffortMultipliers extends AxisMultipliers {
  stimulus: number;
}

export interface NormalizedEffort {
  rpe: number;
  rir: number;
  /** True quando RPE informado < 6.0 ou RIR > 4.0 (sub-limiar) */
  isSubThreshold: boolean;
}

export const clamp = (v: number, lo: number, hi: number): number => {
  if (!Number.isFinite(v)) return lo;
  return Math.max(lo, Math.min(hi, v));
};

/** Multiplicadores fixos para séries de aquecimento / sub-limiar (01 Seção 1.1). */
export const WARMUP_EFFORT_MULTIPLIERS: EffortMultipliers = {
  muscular: 0.25,
  articular: 0.3,
  neural: 0.15,
  stimulus: 0.0,
};

/**
 * Converte RPE (6.0–10.0) <-> RIR (0.0–4.0) para o formato canônico.
 * Prioridade: `rir` se informado, senão `rpe`, senão referência canônica `RIR 2.0 / RPE 8.0`.
 */
export function normalizeEffort(input: {
  rpe?: number | null;
  rir?: number | null;
}): NormalizedEffort {
  if (input.rir != null && Number.isFinite(input.rir)) {
    const isSubThreshold = input.rir > 4.0;
    const rir = clamp(input.rir, 0.0, 4.0);
    const rpe = clamp(10.0 - rir, 6.0, 10.0);
    return { rpe, rir, isSubThreshold };
  }

  if (input.rpe != null && Number.isFinite(input.rpe)) {
    const isSubThreshold = input.rpe < 6.0;
    const rpe = clamp(input.rpe, 6.0, 10.0);
    const rir = clamp(10.0 - rpe, 0.0, 4.0);
    return { rpe, rir, isSubThreshold };
  }

  return { rpe: 8.0, rir: 2.0, isSubThreshold: false };
}

/**
 * Curva exponencial de fadiga nos 3 eixos + curva côncava de estímulo S_RIR.
 * Ancorada em RIR = 2.0 (RPE 8.0) -> 1.00 em todos os multiplicadores.
 */
export function rirEffortMultipliers(rir: number): EffortMultipliers {
  const r = clamp(rir, 0.0, 4.0);
  return {
    muscular: 0.35 + 0.65 * Math.exp(0.38 * (2.0 - r)),
    articular: 0.45 + 0.55 * Math.exp(0.52 * (2.0 - r)),
    neural: 0.3 + 0.7 * Math.exp(0.65 * (2.0 - r)),
    stimulus: 1.12 - 0.03 * r * r,
  };
}

/**
 * Peso efetivo da série na contagem semanal para MEV/MAV/MRV (01 Seção 2.3):
 * - warmup, sub-limiar (RPE < 6.0) ou mobility_prehab -> 0
 * - RPE 6.0–6.9 (RIR > 3.0) -> 0.5
 * - RPE >= 7.0 (RIR <= 3.0) -> 1
 */
export function computeEffectiveSetWeight(params: {
  isWarmup: boolean;
  isSubThreshold: boolean;
  normalizedRpe: number;
  movementPattern: MovementPattern;
}): 0 | 0.5 | 1 {
  if (
    params.isWarmup ||
    params.isSubThreshold ||
    params.movementPattern === 'mobility_prehab'
  ) {
    return 0;
  }
  if (params.normalizedRpe < 7.0) {
    return 0.5;
  }
  return 1;
}

/** Classificação semântica de SFR ancorada em RIR 2.0 -> 1.00 (01 Seção 2.2). */
export function getSfrTier(sfr: number): SfrTier {
  if (!Number.isFinite(sfr) || sfr < 0.65) return 'critical';
  if (sfr < 0.8) return 'high_cost';
  if (sfr < 1.0) return 'sustainable';
  return 'excellent';
}
