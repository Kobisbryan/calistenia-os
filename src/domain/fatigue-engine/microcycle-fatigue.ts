/**
 * Agregação semanal (microciclo) de volume efetivo vs MEV/MAV/MRV,
 * carga articular/neural semanal, espaçamento de straight_arm e SFR semanal.
 * Alinhado a 01 Seção 2.2–2.3 & 4.2–4.3 e 03 Seção 3.2.
 */

import {
  JOINT_REGIONS,
  MOVEMENT_PATTERNS,
  type JointRegion,
  type JointStressProfile,
  type LandmarkStatus,
  type MicrocycleFatigueInput,
  type MovementPattern,
  type WeeklyFatigueSummary,
} from '../types';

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

/** Calcula o menor intervalo em horas entre quaisquer duas sessões heavy straight_arm na semana. */
function computeMinStraightArmIntervalHours(
  sessions: MicrocycleFatigueInput['sessions']
): number | null {
  const saSessions = sessions.filter((s) => s.hasHeavyStraightArm);
  if (saSessions.length < 2) return null;

  const allHaveTimestamps = saSessions.every((s) => Boolean(s.startedAtIso));
  if (allHaveTimestamps) {
    const times = saSessions
      .map((s) => Date.parse(s.startedAtIso as string))
      .filter((t) => Number.isFinite(t))
      .sort((a, b) => a - b);

    if (times.length < 2) return null;
    let minHours = Infinity;
    for (let i = 1; i < times.length; i += 1) {
      const diffHours = (times[i] - times[i - 1]) / (1000 * 3600);
      if (diffHours < minHours) {
        minHours = diffHours;
      }
    }
    return Number.isFinite(minHours) ? minHours : null;
  }

  // Sem timestamps absolutos: usa distância circular nos 7 dias da semana (suporta múltiplas sessões no mesmo dia -> 0h)
  const days = saSessions.map((s) => ((s.dayOfWeek % 7) + 7) % 7);
  let minDays = Infinity;
  for (let i = 0; i < days.length; i += 1) {
    for (let j = i + 1; j < days.length; j += 1) {
      const rawDiff = Math.abs(days[i] - days[j]);
      const circularDiff = Math.min(rawDiff, 7 - rawDiff);
      if (circularDiff < minDays) {
        minDays = circularDiff;
      }
    }
  }
  return Number.isFinite(minDays) ? minDays * 24 : null;
}

export function computeMicrocycleFatigue(
  input: MicrocycleFatigueInput
): WeeklyFatigueSummary {
  const { sessions, athlete } = input;

  const weeklySetsByPattern = createZeroPatternCounts();
  const weeklyArticularCosts = createZeroJointProfile();

  let weeklyMuscularCost = 0;
  let weeklyNeuralCost = 0;
  let weeklyArticularTotalCost = 0;
  let weeklyStimulus = 0;
  let weeklyWeightedFatigue = 0;
  let totalHighRpeSets = 0;
  let totalEffectiveSets = 0;
  let straightArmSessionsCount = 0;

  for (const session of sessions) {
    const { summary } = session;
    weeklyMuscularCost += summary.muscularCost;
    weeklyNeuralCost += summary.neuralCost;
    weeklyArticularTotalCost += summary.articularTotalCost;
    weeklyStimulus += summary.totalStimulus;
    weeklyWeightedFatigue += summary.totalWeightedFatigue;
    totalEffectiveSets += summary.totalEffectiveSets;
    totalHighRpeSets += session.highRpeSetCount;

    if (session.hasHeavyStraightArm) {
      straightArmSessionsCount += 1;
    }

    for (const pattern of MOVEMENT_PATTERNS) {
      weeklySetsByPattern[pattern] += summary.setsByPattern[pattern] ?? 0;
    }

    for (const region of JOINT_REGIONS) {
      weeklyArticularCosts[region] += summary.articularCosts[region] ?? 0;
    }
  }

  // Status de volume vs marcos MEV / MAV / MRV e penalidade de excesso de MRV
  const landmarkStatusByPattern = {} as Record<MovementPattern, LandmarkStatus>;
  let excessMrvRatio = 0;

  for (const pattern of MOVEMENT_PATTERNS) {
    const volume = weeklySetsByPattern[pattern];
    const lm = athlete.volumeLandmarks[pattern];

    if (lm.MRV === null) {
      if (volume < lm.MEV) {
        landmarkStatusByPattern[pattern] = 'below_mev';
      } else if (volume <= lm.MAV_high) {
        landmarkStatusByPattern[pattern] = 'mev_to_mav';
      } else {
        landmarkStatusByPattern[pattern] = 'mav_to_mrv';
      }
    } else {
      if (volume < lm.MEV) {
        landmarkStatusByPattern[pattern] = 'below_mev';
      } else if (volume <= lm.MAV_high) {
        landmarkStatusByPattern[pattern] = 'mev_to_mav';
      } else if (volume <= lm.MRV) {
        landmarkStatusByPattern[pattern] = 'mav_to_mrv';
      } else {
        landmarkStatusByPattern[pattern] = 'above_mrv';
        if (lm.MRV > 0) {
          excessMrvRatio += (volume - lm.MRV) / lm.MRV;
        }
      }
    }
  }

  const weeklySfr =
    weeklyWeightedFatigue > 0
      ? weeklyStimulus / (weeklyWeightedFatigue * (1 + 0.15 * excessMrvRatio))
      : 0;

  const highRpeSharePct =
    totalEffectiveSets > 0 ? (totalHighRpeSets / totalEffectiveSets) * 100 : 0;

  const minHoursBetweenStraightArmSessions = computeMinStraightArmIntervalHours(sessions);

  // Percentuais de orçamento semanal
  const { fatigueCeilings } = athlete;
  const articularByRegion = createZeroJointProfile();
  let articularMax = 0;

  for (const region of JOINT_REGIONS) {
    const cap = fatigueCeilings.weeklyJointMaxByRegion[region];
    const pct = cap > 0 ? (weeklyArticularCosts[region] / cap) * 100 : 0;
    articularByRegion[region] = pct;
    if (pct > articularMax) {
      articularMax = pct;
    }
  }

  const budgetUtilizationPct = {
    muscular:
      fatigueCeilings.weeklyMuscularMax > 0
        ? (weeklyMuscularCost / fatigueCeilings.weeklyMuscularMax) * 100
        : 0,
    neural:
      fatigueCeilings.weeklyNeuralMax > 0
        ? (weeklyNeuralCost / fatigueCeilings.weeklyNeuralMax) * 100
        : 0,
    articularMax,
    articularByRegion,
  };

  return {
    weeklySetsByPattern,
    landmarkStatusByPattern,
    weeklyMuscularCost,
    weeklyNeuralCost,
    weeklyArticularCosts,
    weeklyArticularTotalCost,
    highRpeSharePct,
    straightArmSessionsCount,
    minHoursBetweenStraightArmSessions,
    weeklyStimulus,
    weeklySfr,
    budgetUtilizationPct,
  };
}
