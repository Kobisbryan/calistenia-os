/**
 * Modelo exponencial de decaimento temporal (fadiga residual entre sessões)
 * conforme 01-motor-desgaste-individualizacao.md (Seção 1.6).
 */

import {
  JOINT_REGIONS,
  type JointRegion,
  type JointSensitivityMap,
  type JointStressProfile,
  type SessionFatigueSummary,
} from '../types';

export const FATIGUE_HALF_LIFE_HOURS = {
  muscular: 30,
  articularBentArm: 42,
  articularStraightArm: 60,
  neuralModerate: 24,
  neuralSpike: 36,
} as const;

export interface PriorSessionLoad {
  /** Timestamp em horas relativas (ou epoch em horas) em que a sessão ocorreu */
  timeHours: number;
  summary: SessionFatigueSummary;
  /** True se a sessão contém carga relevante straight_arm ou explosive */
  hasHeavyTendonLoad: boolean;
}

export interface ResidualFatigueSnapshot {
  muscular: number;
  neural: number;
  articularByRegion: JointStressProfile;
  articularPeakRegion: JointRegion | null;
  articularPeakValue: number;
}

/**
 * Decaimento exponencial por meia-vida: load * 2^(-(elapsedHours / halfLifeHours)).
 * Se elapsedHours <= 0, retorna load intacto (sem amplificação).
 */
export function computeExponentialDecay(
  initialLoad: number,
  elapsedHours: number,
  halfLifeHours: number
): number {
  if (!Number.isFinite(initialLoad) || initialLoad <= 0) return 0;
  if (!Number.isFinite(elapsedHours) || elapsedHours <= 0) return initialLoad;
  if (!Number.isFinite(halfLifeHours) || halfLifeHours <= 0) return 0;
  return initialLoad * Math.pow(2, -(elapsedHours / halfLifeHours));
}

/** Meia-vida articular ajustada pelo regime (SA/EXP vs BA/BAL) e sensibilidade individual S_user[j]. */
export function getArticularHalfLifeHours(
  hasHeavyTendonLoad: boolean,
  sensitivityFactor = 1.0
): number {
  const base = hasHeavyTendonLoad
    ? FATIGUE_HALF_LIFE_HOURS.articularStraightArm
    : FATIGUE_HALF_LIFE_HOURS.articularBentArm;

  if (sensitivityFactor >= 1.5) return base * 1.3;
  if (sensitivityFactor >= 1.25) return base * 1.15;
  return base;
}

/** Meia-vida neural conforme proporção de séries em RPE >= 9.0 (limiar 30%). */
export function getNeuralHalfLifeHours(highRpeSharePct: number): number {
  return highRpeSharePct >= 30
    ? FATIGUE_HALF_LIFE_HOURS.neuralSpike
    : FATIGUE_HALF_LIFE_HOURS.neuralModerate;
}

/**
 * Calcula a fadiga residual acumulada no instante `targetTimeHours`
 * somando o decaimento de todas as sessões anteriores (`timeHours < targetTimeHours`).
 */
export function computeResidualFatigue(
  priorSessions: PriorSessionLoad[],
  targetTimeHours: number,
  jointSensitivityMap?: Partial<JointSensitivityMap>
): ResidualFatigueSnapshot {
  let muscular = 0;
  let neural = 0;
  const articularByRegion: JointStressProfile = {
    wrist: 0,
    elbow: 0,
    distal_biceps: 0,
    shoulder: 0,
    scapula: 0,
    lower_back: 0,
    knee: 0,
  };

  for (const session of priorSessions) {
    if (session.timeHours >= targetTimeHours) continue;
    const elapsed = targetTimeHours - session.timeHours;

    muscular += computeExponentialDecay(
      session.summary.muscularCost,
      elapsed,
      FATIGUE_HALF_LIFE_HOURS.muscular
    );

    const neuralHalfLife = getNeuralHalfLifeHours(session.summary.highRpeSharePct);
    neural += computeExponentialDecay(
      session.summary.neuralCost,
      elapsed,
      neuralHalfLife
    );

    for (const region of JOINT_REGIONS) {
      const sens = jointSensitivityMap?.[region] ?? 1.0;
      const jointHalfLife = getArticularHalfLifeHours(session.hasHeavyTendonLoad, sens);
      articularByRegion[region] += computeExponentialDecay(
        session.summary.articularCosts[region],
        elapsed,
        jointHalfLife
      );
    }
  }

  let articularPeakRegion: JointRegion | null = null;
  let articularPeakValue = 0;
  for (const region of JOINT_REGIONS) {
    if (articularByRegion[region] > articularPeakValue) {
      articularPeakValue = articularByRegion[region];
      articularPeakRegion = region;
    }
  }

  return {
    muscular,
    neural,
    articularByRegion,
    articularPeakRegion: articularPeakValue > 0 ? articularPeakRegion : null,
    articularPeakValue,
  };
}
