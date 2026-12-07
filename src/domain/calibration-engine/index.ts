/**
 * Motor de Calibração Assistida e Detecção Objetiva de Deload (DeloadScore 0–100).
 * Alinhado a 01-motor-desgaste-individualizacao.md (Seções 5.2, 5.3 e 5.4)
 * e 03-arquitetura-dados-tecnica.md (Seção 3.5).
 */

import { clamp } from '../fatigue-engine/effort';
import {
  RESPONSIVENESS_PRESETS,
  enforceLoadLandmarkInvariants,
} from '../presets/responsiveness-presets';
import {
  JOINT_REGIONS,
  JOINT_REGION_LABELS,
  LOAD_MOVEMENT_PATTERNS,
  MOVEMENT_PATTERNS,
  MOVEMENT_PATTERN_LABELS,
  type AthleteProfileContext,
  type CalibrationProposal,
  type DeloadRecommendation,
  type DeloadTriggerRule,
  type FatigueCeilings,
  type JointRegion,
  type JointSensitivityCalibrationProposal,
  type JointSensitivityMap,
  type LandmarkCalibrationProposal,
  type MesocycleFocus,
  type MesocycleOutcomeSummary,
  type MovementPattern,
  type PatternLandmarks,
  type ResponsivenessStyle,
  type SessionFatigueSummary,
  type WeeklyTelemetryPoint,
} from '../types';

export interface CalibrationEngine {
  evaluateDeloadNeed(
    recentWeeks: WeeklyTelemetryPoint[],
    athlete: AthleteProfileContext,
    options?: DeloadEvalOptions
  ): DeloadRecommendation;

  summarizeMesocycle(
    mesocycleMeta: { id: string; name: string; focus: MesocycleFocus },
    weeks: WeeklyTelemetryPoint[]
  ): MesocycleOutcomeSummary;

  proposeLandmarkAdjustments(
    completedMesocycle: MesocycleOutcomeSummary,
    weeks: WeeklyTelemetryPoint[],
    athlete: AthleteProfileContext
  ): {
    landmarkProposals: LandmarkCalibrationProposal[];
    jointSensitivityProposals: JointSensitivityCalibrationProposal[];
    proposedJointSensitivityMap: JointSensitivityMap | null;
  };

  proposeCalibration(params: {
    mesocycleMeta: { id: string; name: string; focus: MesocycleFocus };
    weeks: WeeklyTelemetryPoint[];
    athlete: AthleteProfileContext;
    triggerReason?: 'mesocycle_completed' | 'deload_triggered' | 'manual_review';
    avgWeeklySfr?: number;
  }): CalibrationProposal;

  compareMesocycles(
    blocks: Array<
      MesocycleOutcomeSummary & { responsivenessStyle?: ResponsivenessStyle }
    >
  ): {
    bestPerformingBlockId: string | null;
    lowestJointStressBlockId: string | null;
    recommendedResponsivenessStyle?: ResponsivenessStyle;
    insights: string[];
  };
}

export interface DeloadEvalOptions {
  mesocycleFocus?: MesocycleFocus;
  /** Histórico opcional de R_pre das últimas sessões para detectar 3 quedas seguidas */
  recentSessionReadiness?: number[];
  /** Histórico opcional de picos de dor articular nas últimas sessões (para override >= 6/10 em 2 sessões) */
  recentSessionPeakPain?: number[];
}

/** Calcula o sRPE esperado a partir da utilização máxima U_max dos 3 eixos (01 Seção 5.2). */
export function computeExpectedSrpe(
  summary: SessionFatigueSummary,
  ceilings: FatigueCeilings
): number {
  const uMusc =
    ceilings.sessionMuscularMax > 0
      ? summary.muscularCost / ceilings.sessionMuscularMax
      : 0;
  const uNeural =
    ceilings.sessionNeuralMax > 0
      ? summary.neuralCost / ceilings.sessionNeuralMax
      : 0;

  let uJointMax = 0;
  for (const region of JOINT_REGIONS) {
    const cap = ceilings.sessionJointMaxByRegion[region];
    if (cap > 0) {
      const ratio = summary.articularCosts[region] / cap;
      if (ratio > uJointMax) uJointMax = ratio;
    }
  }

  const uMax = Math.max(uMusc, uNeural, uJointMax);
  return clamp(4.0 + 4.8 * uMax, 4.0, 10.0);
}

/** Divergência interna ΔsRPE = session_srpe - expected_srpe (01 Seção 5.2). */
export function computeSrpeDivergence(
  sessionSrpe: number,
  summary: SessionFatigueSummary,
  ceilings: FatigueCeilings
): number {
  return sessionSrpe - computeExpectedSrpe(summary, ceilings);
}

/**
 * Avalia necessidade de deload via DeloadScore (0–100) nos 6 critérios de 01 Seção 5.3
 * + override imediato para dor articular >= 6/10.
 */
export function evaluateDeloadNeed(
  recentWeeks: WeeklyTelemetryPoint[],
  athlete: AthleteProfileContext,
  options: DeloadEvalOptions = {}
): DeloadRecommendation {
  if (recentWeeks.length === 0) {
    return {
      deloadScore: 0,
      shouldDeload: false,
      urgency: 'none',
      triggeredRules: [],
      recommendedProtocol: {
        durationDays: 7,
        volumeReductionPct: 45,
        maxRpeCap: 7.0,
        pauseStraightArmHeavy: true,
      },
      explanation: 'Sem telemetria suficiente para avaliar deload.',
    };
  }

  const sortedWeeks = [...recentWeeks].sort((a, b) => a.weekNumber - b.weekNumber);
  const latest = sortedWeeks[sortedWeeks.length - 1];
  const firstWeek = sortedWeeks[0];

  let score = 0;
  const triggeredRules: DeloadTriggerRule[] = [];
  const reasons: string[] = [];

  // Regra 1 (+30): Queda de prontidão (3 quedas consecutivas OU R_pre médio < 60)
  let readinessStreakDrop = false;
  if (options.recentSessionReadiness && options.recentSessionReadiness.length >= 4) {
    const s = options.recentSessionReadiness.slice(-4);
    readinessStreakDrop = s[0] > s[1] && s[1] > s[2] && s[2] > s[3];
  } else if (sortedWeeks.length >= 3) {
    const w = sortedWeeks.slice(-3);
    readinessStreakDrop =
      w[0].avgReadinessScore > w[1].avgReadinessScore &&
      w[1].avgReadinessScore > w[2].avgReadinessScore;
  }
  if (readinessStreakDrop || latest.avgReadinessScore < 60) {
    score += 30;
    triggeredRules.push('readiness_drop_streak');
    reasons.push(
      latest.avgReadinessScore < 60
        ? `Prontidão média baixa (R_pre ${latest.avgReadinessScore.toFixed(0)} < 60)`
        : 'Queda consecutiva de prontidão (R_pre)'
    );
  }

  // Regra 2 (+30): Regressão de performance (queda >= 5%)
  if (latest.performanceTrendPct <= -5) {
    score += 30;
    triggeredRules.push('performance_regression');
    reasons.push(
      `Regressão de performance (${latest.performanceTrendPct.toFixed(1)}% <= -5%)`
    );
  }

  // Regra 3 (+35): Tendência de dor articular (>= 4 ou elevação >= +2.0 vs Semana 1)
  const painEscalatedVsWeek1 =
    sortedWeeks.length >= 2 &&
    latest.peakJointDiscomfort - firstWeek.peakJointDiscomfort >= 2;
  if (latest.peakJointDiscomfort >= 4 || painEscalatedVsWeek1) {
    score += 35;
    triggeredRules.push('joint_pain_escalation');
    const regionText = latest.peakDiscomfortRegion
      ? ` em ${JOINT_REGION_LABELS[latest.peakDiscomfortRegion].label}`
      : '';
    reasons.push(
      `Dor articular elevada (${latest.peakJointDiscomfort}/10${regionText})`
    );
  }

  // Regra 4 (+25): Sobrecarga de MRV (>= 2 padrões > MRV) OU teto semanal articular/neural > 105% por 2 semanas seguidas
  let patternsAboveMrv = 0;
  for (const pattern of LOAD_MOVEMENT_PATTERNS) {
    const mrv = athlete.volumeLandmarks[pattern].MRV;
    if (mrv !== null && latest.effectiveSetsByPattern[pattern] > mrv) {
      patternsAboveMrv += 1;
    }
  }

  let twoWeeksCapOverload = false;
  if (sortedWeeks.length >= 2) {
    const lastTwo = sortedWeeks.slice(-2);
    const minWeeklyJointCap = Math.min(
      ...JOINT_REGIONS.map((r) => athlete.fatigueCeilings.weeklyJointMaxByRegion[r])
    );
    twoWeeksCapOverload = lastTwo.every((w) => {
      const neuralOver =
        athlete.fatigueCeilings.weeklyNeuralMax > 0 &&
        w.weeklyNeuralCost > 1.05 * athlete.fatigueCeilings.weeklyNeuralMax;
      const relevantJointCap = w.peakDiscomfortRegion
        ? athlete.fatigueCeilings.weeklyJointMaxByRegion[w.peakDiscomfortRegion]
        : minWeeklyJointCap;
      const jointOver =
        relevantJointCap > 0 && w.weeklyArticularPeak > 1.05 * relevantJointCap;
      return neuralOver || jointOver;
    });
  }

  if (patternsAboveMrv >= 2 || twoWeeksCapOverload) {
    score += 25;
    triggeredRules.push('mrv_or_cap_overload');
    reasons.push(
      patternsAboveMrv >= 2
        ? `${patternsAboveMrv} padrões acima do MRV semanal`
        : 'Tetos semanais articular/neural excedidos (> 105%) por 2 semanas seguidas'
    );
  }

  // Regra 5 (+20): Qualidade técnica <= 2/5 OU ΔsRPE >= +1.5
  if (latest.avgTechnicalQuality <= 2 || latest.avgSrpeDivergence >= 1.5) {
    score += 20;
    triggeredRules.push('tech_quality_or_srpe_divergence');
    reasons.push(
      latest.avgTechnicalQuality <= 2
        ? `Qualidade técnica degradada (${latest.avgTechnicalQuality.toFixed(1)}/5)`
        : `Divergência de sRPE elevada (+${latest.avgSrpeDivergence.toFixed(1)})`
    );
  }

  // Regra 6 (+15): Tempo em acúmulo sem deload (>= 6 sem; ou >= 4 sem para low_vol_high_int)
  let consecutiveAccumulationWeeks = 0;
  for (let i = sortedWeeks.length - 1; i >= 0; i -= 1) {
    if (sortedWeeks[i].isDeload) break;
    consecutiveAccumulationWeeks += 1;
  }
  const profileThreshold =
    RESPONSIVENESS_PRESETS[athlete.responsivenessStyle].deloadAccumulationWeeksThreshold;
  const accumulationThreshold =
    athlete.responsivenessStyle === 'low_vol_high_int' &&
    (!options.mesocycleFocus || options.mesocycleFocus === 'strength_intensification')
      ? profileThreshold
      : 6;

  if (consecutiveAccumulationWeeks >= accumulationThreshold) {
    score += 15;
    triggeredRules.push('accumulation_duration');
    reasons.push(
      `${consecutiveAccumulationWeeks} semanas consecutivas sem deload (limiar: ${accumulationThreshold})`
    );
  }

  // Override de dor articular aguda >= 6/10
  const sessionAcutePainOverride =
    (options.recentSessionPeakPain?.filter((p) => p >= 6).length ?? 0) >= 2;
  const weeklyAcutePainOverride = latest.peakJointDiscomfort >= 6;
  const hasAcutePainOverride = sessionAcutePainOverride || weeklyAcutePainOverride;

  if (hasAcutePainOverride) {
    triggeredRules.push('acute_joint_pain_override');
    reasons.push(
      `Override de segurança: dor articular persistente >= 6/10 (${latest.peakJointDiscomfort}/10)`
    );
  }

  const deloadScore = Math.min(100, score);
  const shouldDeload = deloadScore >= 60 || hasAcutePainOverride;
  const urgency: DeloadRecommendation['urgency'] = shouldDeload
    ? 'active_deload'
    : deloadScore >= 35
      ? 'preventive_amber'
      : 'none';

  const explanation =
    reasons.length === 0
      ? 'Sinais fisiológicos estáveis: prosseguir com a progressão planejada do mesociclo.'
      : shouldDeload
        ? `Deload recomendado (score ${deloadScore}/100): ${reasons.join('; ')}.`
        : `Alerta preventivo âmbar (score ${deloadScore}/100): manter volume/carga constantes — ${reasons.join('; ')}.`;

  return {
    deloadScore,
    shouldDeload,
    urgency,
    triggeredRules,
    recommendedProtocol: {
      durationDays: shouldDeload ? 7 : 5,
      volumeReductionPct: shouldDeload ? 45 : 25,
      maxRpeCap: 7.0,
      pauseStraightArmHeavy: true,
    },
    explanation,
  };
}

/** Resume métricas de um mesociclo concluído incluindo EfficiencyIndex (01 Seção 5.4). */
export function summarizeMesocycle(
  mesocycleMeta: { id: string; name: string; focus: MesocycleFocus },
  weeks: WeeklyTelemetryPoint[]
): MesocycleOutcomeSummary {
  const workingWeeks = weeks.filter((w) => !w.isDeload);
  const sample = workingWeeks.length > 0 ? workingWeeks : weeks;
  const n = Math.max(1, sample.length);

  const avgWeeklySetsByPattern = {} as Record<MovementPattern, number>;
  for (const pattern of MOVEMENT_PATTERNS) {
    const sum = sample.reduce(
      (acc, w) => acc + (w.effectiveSetsByPattern[pattern] ?? 0),
      0
    );
    avgWeeklySetsByPattern[pattern] = Math.round((sum / n) * 100) / 100;
  }

  const avgRpe =
    Math.round((sample.reduce((acc, w) => acc + w.avgSessionSrpe, 0) / n) * 100) / 100;
  const strengthOrSkillGainPct =
    Math.round(sample.reduce((acc, w) => acc + w.performanceTrendPct, 0) * 100) / 100;
  const avgReadiness =
    Math.round((sample.reduce((acc, w) => acc + w.avgReadinessScore, 0) / n) * 100) / 100;
  const jointIncidentWeeks = weeks.filter((w) => w.peakJointDiscomfort >= 4).length;

  // EfficiencyIndex = (P_rate * 100) / (D_semanal_medio * (1 + 0.10 * p_max_medio))
  const avgWeeklyFatigue =
    sample.reduce(
      (acc, w) => acc + (0.5 * w.weeklyNeuralCost + 0.5 * w.weeklyArticularPeak),
      0
    ) / n;
  const avgPeakPain =
    sample.reduce((acc, w) => acc + w.peakJointDiscomfort, 0) / n;

  const denom = Math.max(1, avgWeeklyFatigue) * (1 + 0.1 * Math.max(0, avgPeakPain));
  const efficiencyIndex = Math.round((strengthOrSkillGainPct / denom) * 1000) / 1000;

  return {
    mesocycleId: mesocycleMeta.id,
    name: mesocycleMeta.name,
    focus: mesocycleMeta.focus,
    weeksCompleted: weeks.length,
    avgWeeklySetsByPattern,
    avgRpe,
    strengthOrSkillGainPct,
    avgReadiness,
    jointIncidentWeeks,
    efficiencyIndex,
  };
}

type RecoveryTier = 'optimal' | 'threshold' | 'overload';
type ProgressTier = 'high' | 'moderate' | 'stagnant';

function classifyBlockRecovery(
  summary: MesocycleOutcomeSummary,
  weeks: WeeklyTelemetryPoint[]
): RecoveryTier {
  const workingWeeks = weeks.filter((w) => !w.isDeload);
  const sample = workingWeeks.length > 0 ? workingWeeks : weeks;
  const n = Math.max(1, sample.length);
  const avgSrpeDiv =
    sample.reduce((acc, w) => acc + w.avgSrpeDivergence, 0) / n;
  const earlyDeload = weeks.some((w) => w.isDeload && w.weekNumber < 4);
  const recurringPain = weeks.filter((w) => w.peakJointDiscomfort >= 4).length >= 2;
  const maxPain = Math.max(0, ...weeks.map((w) => w.peakJointDiscomfort));

  if (
    summary.avgReadiness < 62 ||
    recurringPain ||
    avgSrpeDiv >= 1.2 ||
    earlyDeload
  ) {
    return 'overload';
  }

  if (
    summary.avgReadiness >= 75 &&
    maxPain <= 2 &&
    avgSrpeDiv <= 0.5 &&
    !earlyDeload
  ) {
    return 'optimal';
  }

  return 'threshold';
}

function classifyProgress(gainPct: number): ProgressTier {
  if (gainPct >= 5.0) return 'high';
  if (gainPct >= 2.0) return 'moderate';
  return 'stagnant';
}

/**
 * Gera propostas de recalibração de MEV/MAV_low/MAV_high/MRV e sensibilidade articular S_user[j]
 * seguindo estritamente a Matriz de Decisão de 01 Seção 5.4.
 */
export function proposeLandmarkAdjustments(
  completedMesocycle: MesocycleOutcomeSummary,
  weeks: WeeklyTelemetryPoint[],
  athlete: AthleteProfileContext
): {
  landmarkProposals: LandmarkCalibrationProposal[];
  jointSensitivityProposals: JointSensitivityCalibrationProposal[];
  proposedJointSensitivityMap: JointSensitivityMap | null;
} {
  const recovery = classifyBlockRecovery(completedMesocycle, weeks);
  const progress = classifyProgress(completedMesocycle.strengthOrSkillGainPct);
  const confidence: 'low' | 'medium' | 'high' =
    completedMesocycle.weeksCompleted >= 5
      ? 'high'
      : completedMesocycle.weeksCompleted >= 4
        ? 'medium'
        : 'low';

  const landmarkProposals: LandmarkCalibrationProposal[] = [];

  for (const pattern of LOAD_MOVEMENT_PATTERNS) {
    const current = athlete.volumeLandmarks[pattern];
    const avgVol = completedMesocycle.avgWeeklySetsByPattern[pattern] ?? 0;
    const label = MOVEMENT_PATTERN_LABELS[pattern].label;
    let proposed = { ...current };
    let rationale = `Manter marcos atuais de ${label}.`;

    if (progress === 'stagnant' && recovery === 'overload') {
      // Linha 4: Estagnado/Regressão + Sobrecarga -> reduzir MRV em 2 séries (-15%)
      const baseMrv = current.MRV ?? 14;
      const nextMrv = Math.max(5, Math.min(30, baseMrv - 2));
      const nextMavHigh = Math.min(current.MAV_high, nextMrv - 1);
      const nextMavLow = Math.min(current.MAV_low, nextMavHigh);
      proposed = enforceLoadLandmarkInvariants({
        MEV: Math.min(current.MEV, nextMavLow - 1),
        MAV_low: nextMavLow,
        MAV_high: nextMavHigh,
        MRV: nextMrv,
      });
      rationale = `Sobrecarga com progresso estagnado em ${label}: reduzir MRV de ${baseMrv} para ${proposed.MRV} séries para evitar acúmulo excessivo.`;
    } else if (progress === 'high' && recovery === 'optimal' && avgVol >= current.MAV_low && avgVol <= current.MAV_high) {
      // Linha 1: Alto + Ótima + dentro do MAV -> manter MEV/MAV, testar MRV +1
      const baseMrv = current.MRV ?? 14;
      proposed = enforceLoadLandmarkInvariants({
        ...current,
        MRV: Math.min(30, baseMrv + 1),
      });
      rationale = `Progresso alto (+${completedMesocycle.strengthOrSkillGainPct.toFixed(1)}%) com ótima recuperação dentro do MAV em ${label}: manter MEV/MAV e testar MRV +1 (${proposed.MRV}).`;
    } else if (progress === 'stagnant' && recovery === 'optimal' && avgVol <= current.MEV + 1.5) {
      // Linha 2: Estagnado + Ótima + próximo ao MEV -> MEV +1, MAV +1..2
      const baseMrv = current.MRV ?? 14;
      const nextMev = current.MEV + 1;
      const nextMavLow = current.MAV_low + 1;
      const nextMavHigh = current.MAV_high + 2;
      const nextMrv = Math.min(30, Math.max(baseMrv, nextMavHigh + 1));
      proposed = enforceLoadLandmarkInvariants({
        MEV: nextMev,
        MAV_low: nextMavLow,
        MAV_high: nextMavHigh,
        MRV: nextMrv,
      });
      rationale = `Estímulo insuficiente próximo ao MEV com recuperação ótima em ${label}: elevar MEV (+1) e MAV (+1/+2).`;
    } else if (
      (progress === 'moderate' || progress === 'high') &&
      recovery === 'threshold' &&
      avgVol >= current.MAV_high - 1
    ) {
      // Linha 3: Moderado/Alto + Limiar + próximo ao MRV -> fixar MAV_high e MRV validados
      proposed = { ...current };
      rationale = `Zona ótima confirmada em ${label}: manter MAV_high (${current.MAV_high}) e MRV (${current.MRV}) validados.`;
    }

    landmarkProposals.push({
      pattern,
      current,
      proposed,
      confidence,
      rationale,
    });
  }

  // Linha 5: Dor articular recorrente >= 4 em região j* (>= 2 semanas) -> S_user[j*] +0.25 (teto 1.50)
  const painWeeksByRegion: Partial<Record<JointRegion, number>> = {};
  for (const w of weeks) {
    if (w.peakJointDiscomfort >= 4 && w.peakDiscomfortRegion) {
      painWeeksByRegion[w.peakDiscomfortRegion] =
        (painWeeksByRegion[w.peakDiscomfortRegion] ?? 0) + 1;
    }
  }

  const jointSensitivityProposals: JointSensitivityCalibrationProposal[] = [];
  let hasJointChange = false;
  const nextSensitivity: JointSensitivityMap = { ...athlete.jointSensitivityMap };

  for (const region of JOINT_REGIONS) {
    const incidentCount = painWeeksByRegion[region] ?? 0;
    if (incidentCount >= 2) {
      const currentFactor = athlete.jointSensitivityMap[region] ?? 1.0;
      const proposedFactor = Math.min(1.5, Math.round((currentFactor + 0.25) * 100) / 100);
      if (proposedFactor > currentFactor) {
        hasJointChange = true;
        nextSensitivity[region] = proposedFactor;
        jointSensitivityProposals.push({
          region,
          currentFactor,
          proposedFactor,
          rationale: `Dor recorrente >= 4/10 em ${JOINT_REGION_LABELS[region].label} (${incidentCount} semanas): elevar S_user de ${currentFactor.toFixed(2)}x para ${proposedFactor.toFixed(2)}x.`,
        });
      }
    }
  }

  return {
    landmarkProposals,
    jointSensitivityProposals,
    proposedJointSensitivityMap: hasJointChange ? nextSensitivity : null,
  };
}

/**
 * Gera um CalibrationProposal completo pronto para persistir em `calibration_snapshots`
 * e apresentar diff Antes -> Depois ao atleta (sempre aguardando aceite explícito).
 */
export function proposeCalibration(params: {
  mesocycleMeta: { id: string; name: string; focus: MesocycleFocus };
  weeks: WeeklyTelemetryPoint[];
  athlete: AthleteProfileContext;
  triggerReason?: 'mesocycle_completed' | 'deload_triggered' | 'manual_review';
  avgWeeklySfr?: number;
}): CalibrationProposal {
  const summary = summarizeMesocycle(params.mesocycleMeta, params.weeks);
  const {
    landmarkProposals,
    jointSensitivityProposals,
    proposedJointSensitivityMap,
  } = proposeLandmarkAdjustments(summary, params.weeks, params.athlete);

  const proposedLandmarks: PatternLandmarks = {
    ...params.athlete.volumeLandmarks,
  };
  for (const lp of landmarkProposals) {
    proposedLandmarks[lp.pattern] = lp.proposed;
  }

  const peakJointDiscomfort = Math.max(
    0,
    ...params.weeks.map((w) => w.peakJointDiscomfort)
  );
  const deloadWeeksNeeded = params.weeks.filter((w) => w.isDeload).length;

  const changedPatterns = landmarkProposals.filter(
    (p) =>
      p.proposed.MEV !== p.current.MEV ||
      p.proposed.MAV_low !== p.current.MAV_low ||
      p.proposed.MAV_high !== p.current.MAV_high ||
      p.proposed.MRV !== p.current.MRV
  );

  const rationaleParts: string[] = [];
  if (changedPatterns.length > 0) {
    rationaleParts.push(
      `Ajuste proposto em ${changedPatterns.length} padrão(ões) com base em ganho de ${summary.strengthOrSkillGainPct.toFixed(1)}% e prontidão média ${summary.avgReadiness.toFixed(0)}.`
    );
  } else {
    rationaleParts.push(
      `Marcos MEV/MAV/MRV validados pelo bloco (ganho ${summary.strengthOrSkillGainPct.toFixed(1)}%, prontidão média ${summary.avgReadiness.toFixed(0)}).`
    );
  }
  if (jointSensitivityProposals.length > 0) {
    rationaleParts.push(
      `Sensibilidade articular ajustada em ${jointSensitivityProposals
        .map((j) => JOINT_REGION_LABELS[j.region].label)
        .join(', ')}.`
    );
  }

  return {
    mesocycleId: params.mesocycleMeta.id,
    triggerReason: params.triggerReason ?? 'mesocycle_completed',
    previousLandmarks: { ...params.athlete.volumeLandmarks },
    proposedLandmarks,
    landmarkProposals,
    previousJointSensitivity: { ...params.athlete.jointSensitivityMap },
    proposedJointSensitivity: proposedJointSensitivityMap,
    jointSensitivityProposals,
    metricsSummary: {
      avgReadiness: summary.avgReadiness,
      peakJointDiscomfort,
      strengthGainPct: summary.strengthOrSkillGainPct,
      avgWeeklySfr: params.avgWeeklySfr ?? 0.9,
      efficiencyIndex: summary.efficiencyIndex,
      deloadWeeksNeeded,
    },
    rationale: rationaleParts.join(' '),
    acceptedByUser: null,
  };
}

/**
 * Compara mesociclos concluídos pelo EfficiencyIndex e incidência articular (01 Seção 5.4).
 * Recomenda troca de responsiveness_style quando um bloco supera em >= 25% o EfficiencyIndex
 * com menor ou igual incidência de dor articular.
 */
export function compareMesocycles(
  blocks: Array<MesocycleOutcomeSummary & { responsivenessStyle?: ResponsivenessStyle }>
): {
  bestPerformingBlockId: string | null;
  lowestJointStressBlockId: string | null;
  recommendedResponsivenessStyle?: ResponsivenessStyle;
  insights: string[];
} {
  if (blocks.length === 0) {
    return {
      bestPerformingBlockId: null,
      lowestJointStressBlockId: null,
      insights: ['Conclua ao menos 2 mesociclos para comparar eficiência entre estilos.'],
    };
  }

  const byEfficiency = [...blocks].sort((a, b) => b.efficiencyIndex - a.efficiencyIndex);
  const byJointSafety = [...blocks].sort(
    (a, b) =>
      a.jointIncidentWeeks - b.jointIncidentWeeks ||
      b.avgReadiness - a.avgReadiness
  );

  const best = byEfficiency[0];
  const safest = byJointSafety[0];
  const insights: string[] = [
    `Melhor EfficiencyIndex: "${best.name}" (${best.efficiencyIndex.toFixed(3)}, ganho ${best.strengthOrSkillGainPct.toFixed(1)}%).`,
    `Menor incidência articular: "${safest.name}" (${safest.jointIncidentWeeks} semana(s) com dor >= 4/10).`,
  ];

  let recommendedResponsivenessStyle: ResponsivenessStyle | undefined;
  if (byEfficiency.length >= 2) {
    const runnerUp = byEfficiency[1];
    const baseline = Math.max(0.001, Math.abs(runnerUp.efficiencyIndex));
    const advantagePct = ((best.efficiencyIndex - runnerUp.efficiencyIndex) / baseline) * 100;

    if (
      advantagePct >= 25 &&
      best.jointIncidentWeeks <= runnerUp.jointIncidentWeeks &&
      best.responsivenessStyle
    ) {
      recommendedResponsivenessStyle = best.responsivenessStyle;
      insights.push(
        `O estilo "${best.responsivenessStyle}" superou o segundo melhor em +${advantagePct.toFixed(0)}% de eficiência com menor/igual estresse articular.`
      );
    }
  }

  return {
    bestPerformingBlockId: best.mesocycleId,
    lowestJointStressBlockId: safest.mesocycleId,
    recommendedResponsivenessStyle,
    insights,
  };
}

export const calibrationEngine: CalibrationEngine = {
  evaluateDeloadNeed,
  summarizeMesocycle,
  proposeLandmarkAdjustments,
  proposeCalibration,
  compareMesocycles,
};
