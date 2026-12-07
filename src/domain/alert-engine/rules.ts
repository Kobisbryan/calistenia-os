/**
 * Motor de Alertas em Tempo Real (12 regras canônicas de 01 Seção 3 + JOINT_PAIN_CONFLICT).
 * Executa de forma síncrona (< 5 ms), retornando PlannerAlert[] ordenados por severidade
 * (critical > warning > info) com IDs determinísticos e QuickFixAction acionável.
 */

import { computeResidualFatigue, type PriorSessionLoad } from '../fatigue-engine/decay';
import {
  computeSessionFatigue,
  type DetailedSessionFatigueSummary,
  type ExerciseFatigueBreakdown,
} from '../fatigue-engine/session-fatigue';
import { requiresFreshCns } from '../fatigue-engine/modifiers';
import {
  MESOCYCLE_FOCUS_PRESETS,
  RESPONSIVENESS_PRESETS,
  getCombinedChainMrv,
} from '../presets/responsiveness-presets';
import {
  JOINT_REGIONS,
  JOINT_REGION_LABELS,
  LOAD_MOVEMENT_PATTERNS,
  MOVEMENT_PATTERN_LABELS,
  type AlertSeverity,
  type DeloadRecommendation,
  type JointDiscomfortMap,
  type JointRegion,
  type MesocycleFocus,
  type MovementPattern,
  type PlannerAlert,
  type ReadinessInput,
  type SessionFatigueInput,
  type SessionFatigueSummary,
  type WeeklyFatigueSummary,
} from '../types';

const SEVERITY_ORDER: Record<AlertSeverity, number> = {
  critical: 0,
  warning: 1,
  info: 2,
};

const DAY_NAMES_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

const SA_CRITICAL_TENDON_REGIONS: readonly JointRegion[] = [
  'distal_biceps',
  'wrist',
  'elbow',
];

const SAFER_SWAP_SUGGESTIONS: Record<MovementPattern, string> = {
  horizontal_push: 'ring_push_up_rto',
  vertical_push: 'parallel_bar_dip',
  horizontal_pull: 'australian_ring_row',
  vertical_pull: 'pull_up_pronated',
  legs: 'bulgarian_split_squat',
  core_compression: 'hollow_body_hold',
  mobility_prehab: 'scapular_pulls_and_pushes',
};

function fmt(n: number): string {
  return n.toFixed(2);
}

function fmtPct(n: number): string {
  return `${Math.round(n)}%`;
}

function sortAlerts(alerts: PlannerAlert[]): PlannerAlert[] {
  return [...alerts].sort((a, b) => {
    const sevDiff = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
    if (sevDiff !== 0) return sevDiff;
    return a.id.localeCompare(b.id);
  });
}

function ensureDetailedSummary(
  input: SessionFatigueInput,
  summary?: SessionFatigueSummary
): DetailedSessionFatigueSummary {
  if (summary && 'exerciseBreakdowns' in summary && 'primarySetsByPattern' in summary) {
    return summary as DetailedSessionFatigueSummary;
  }
  return computeSessionFatigue(input);
}

function getExerciseTargetId(br: ExerciseFatigueBreakdown): string {
  return br.templateExerciseId ?? br.exerciseId;
}

export interface SessionAlertOptions {
  /** Check-in pré-treino ou mapa de dor articular para disparar JOINT_PAIN_CONFLICT */
  readiness?: ReadinessInput;
  jointDiscomfort?: JointDiscomfortMap;
}

export interface MicrocycleAlertOptions {
  mesocycleId?: string;
  mesocycleFocus?: MesocycleFocus;
  /** Padrões ativos no mesociclo para VOLUME_BELOW_MEV (default: todos os 6 padrões de carga) */
  activePatterns?: MovementPattern[];
  /** Recomendação de deload avaliada pelo CalibrationEngine para disparar DELOAD_TRIGGERED */
  deloadRecommendation?: DeloadRecommendation;
}

/**
 * Avalia todas as regras de nível de sessão (e exercício):
 * - JOINT_SESSION_OVERLOAD
 * - NEURAL_SESSION_SPIKE
 * - SKILL_ORDER_FATIGUED
 * - JUNK_VOLUME_SESSION
 * - LOW_SFR_WARNING
 * - JOINT_PAIN_CONFLICT
 */
export function evaluateSessionAlerts(
  input: SessionFatigueInput,
  summaryInput?: SessionFatigueSummary,
  options: SessionAlertOptions = {}
): PlannerAlert[] {
  const summary = ensureDetailedSummary(input, summaryInput);
  const alerts: PlannerAlert[] = [];
  const sessionKey = input.templateId ?? input.sessionId ?? 'session';
  const { athlete, mesocycleFocus } = input;
  const profileSpec = RESPONSIVENESS_PRESETS[athlete.responsivenessStyle];

  // 1. JOINT_SESSION_OVERLOAD (warning 85–100% / critical > 100%)
  for (const region of JOINT_REGIONS) {
    const cost = summary.articularCosts[region];
    const cap = athlete.fatigueCeilings.sessionJointMaxByRegion[region];
    if (cap <= 0) continue;
    const ratio = cost / cap;
    if (ratio < 0.85) continue;

    const severity: AlertSeverity = ratio > 1.0 ? 'critical' : 'warning';

    let topContributor: ExerciseFatigueBreakdown | null = null;
    for (const br of summary.exerciseBreakdowns) {
      if (
        !topContributor ||
        br.articularCosts[region] > topContributor.articularCosts[region]
      ) {
        topContributor = br;
      }
    }

    const regionLabel = JOINT_REGION_LABELS[region].label;
    const topName = topContributor?.exerciseName ?? 'exercício principal';
    const pct = ratio * 100;

    let quickFix: PlannerAlert['quickFix'];
    if (topContributor) {
      const targetId = getExerciseTargetId(topContributor);
      if (topContributor.minRir < 2.0) {
        const nextRir = Math.min(2.0, Math.round((topContributor.minRir + 1.0) * 2) / 2);
        quickFix = {
          label: `Subir RIR de ${topName} para ${nextRir.toFixed(1)}`,
          action: { type: 'INCREASE_RIR', templateExerciseId: targetId, targetRir: nextRir },
        };
      } else {
        const reducedSets = Math.max(1, topContributor.setCount - 1);
        quickFix = {
          label: `Reduzir ${topName} para ${reducedSets} séries`,
          action: { type: 'REDUCE_SETS', templateExerciseId: targetId, newSets: reducedSets },
        };
      }
    }

    alerts.push({
      id: `JOINT_SESSION_OVERLOAD:${sessionKey}:${region}`,
      code: 'JOINT_SESSION_OVERLOAD',
      severity,
      scope: 'session',
      title: `Sobrecarga articular em ${regionLabel}`,
      message: `Sobrecarga em ${regionLabel}: ${fmt(cost)} UD (${fmtPct(pct)} do seu teto diário de ${fmt(cap)} UD). Maior contribuinte: ${topName}.`,
      affectedJoints: [region],
      affectedExerciseIds: topContributor ? [topContributor.exerciseId] : undefined,
      quickFix,
    });
  }

  // 2. NEURAL_SESSION_SPIKE (warning 85–100% ou ratio RPE>=9 excedido / critical > 100%)
  const neuralCap = athlete.fatigueCeilings.sessionNeuralMax;
  const neuralRatio = neuralCap > 0 ? summary.neuralCost / neuralCap : 0;
  const highRpeRatio = summary.highRpeSharePct / 100;
  const highRpeExceeded =
    summary.totalEffectiveSets > 0 && highRpeRatio > profileSpec.maxHighRpeRatio;

  if (neuralRatio >= 0.85 || highRpeExceeded) {
    const severity: AlertSeverity = neuralRatio > 1.0 ? 'critical' : 'warning';
    alerts.push({
      id: `NEURAL_SESSION_SPIKE:${sessionKey}`,
      code: 'NEURAL_SESSION_SPIKE',
      severity,
      scope: 'session',
      title: 'Pico de Fadiga Neural (SNC)',
      message: `Pico de Fadiga Neural: ${fmt(summary.neuralCost)} UD (${fmtPct(neuralRatio * 100)} do limite) com ${Math.round(summary.highRpeSharePct)}% das séries em RPE >= 9.0.`,
      quickFix: {
        label: 'Limitar acessórios a RIR >= 2.0',
        action: { type: 'CAP_ACCESSORIES_RIR', templateId: sessionKey, minRir: 2.0 },
      },
    });
  }

  // 3. SKILL_ORDER_FATIGUED (warning 5.5–12 UD / critical > 12 UD ou após >= 6 séries do mesmo complexo)
  const priorSetsByPattern: Record<string, number> = {};
  for (const br of summary.exerciseBreakdowns) {
    const priorSamePattern = priorSetsByPattern[br.exercise.movementPattern] ?? 0;
    const isFreshSkill = requiresFreshCns(br.exercise);

    if (
      br.orderGroupIndex > 0 &&
      isFreshSkill &&
      (br.preExNeural >= 5.5 || priorSamePattern >= 6)
    ) {
      const severity: AlertSeverity = br.preExNeural > 12 ? 'critical' : 'warning';
      const targetId = getExerciseTargetId(br);
      alerts.push({
        id: `SKILL_ORDER_FATIGUED:${sessionKey}:${targetId}`,
        code: 'SKILL_ORDER_FATIGUED',
        severity,
        scope: 'exercise',
        title: `Ordem subótima para ${br.exerciseName}`,
        message: `Ordem subótima: ${br.exerciseName} posicionado após ${fmt(br.preExNeural)} UD de fadiga neural (estímulo técnico reduzido em -20%).`,
        affectedExerciseIds: [br.exerciseId],
        quickFix: {
          label: `Mover ${br.exerciseName} para o 1º exercício`,
          action: { type: 'REORDER_EXERCISE_FIRST', templateExerciseId: targetId },
        },
      });
    }

    if (br.exercise.movementPattern !== 'mobility_prehab') {
      priorSetsByPattern[br.exercise.movementPattern] = priorSamePattern + br.effectiveSets;
    }
  }

  // 4. JUNK_VOLUME_SESSION (warning quando séries efetivas no mesmo padrão > limiar do perfil)
  const junkThreshold = profileSpec.junkVolumeSessionThreshold;
  for (const pattern of LOAD_MOVEMENT_PATTERNS) {
    const count = summary.primarySetsByPattern[pattern];
    if (count > junkThreshold) {
      const patternExercises = summary.exerciseBreakdowns.filter(
        (br) => br.exercise.movementPattern === pattern
      );
      const lastEx = patternExercises[patternExercises.length - 1];
      const setsToMove = Math.max(1, Math.ceil(count - junkThreshold));
      const nextDay = ((input.scheduledDayOfWeek ?? 1) + 3) % 7;
      const patternLabel = MOVEMENT_PATTERN_LABELS[pattern].label;

      alerts.push({
        id: `JUNK_VOLUME_SESSION:${sessionKey}:${pattern}`,
        code: 'JUNK_VOLUME_SESSION',
        severity: 'warning',
        scope: 'session',
        title: `Retorno decrescente em ${patternLabel}`,
        message: `Retorno decrescente em ${patternLabel}: ${count} séries na mesma sessão reduzem o estímulo das últimas séries para 65%.`,
        affectedPattern: pattern,
        affectedExerciseIds: patternExercises.map((e) => e.exerciseId),
        quickFix: lastEx
          ? {
              label: `Mover ${setsToMove} série(s) para ${DAY_NAMES_PT[nextDay]}`,
              action: {
                type: 'SPLIT_VOLUME_TO_DAY',
                templateExerciseId: getExerciseTargetId(lastEx),
                setsToMove,
                targetDayOfWeek: nextDay,
              },
            }
          : undefined,
      });
    }
  }

  // 5. LOW_SFR_WARNING (sessão abaixo do limiar do foco OU acessório F_neural < 1.0 a RIR 0 com SFR < 0.65)
  const sfrThreshold = mesocycleFocus
    ? MESOCYCLE_FOCUS_PRESETS[mesocycleFocus].lowSfrThreshold
    : 0.72;

  const lowSfrAccessory = summary.exerciseBreakdowns.find(
    (br) =>
      br.exercise.movementPattern !== 'mobility_prehab' &&
      br.exercise.neuralStressFactor < 1.0 &&
      br.hasZeroRirSet &&
      br.sfr < 0.65
  );

  if (summary.totalEffectiveSets > 0 && summary.sfr < sfrThreshold) {
    // Exercício de menor RIR / menor SFR para QuickFix
    const worstEx = [...summary.exerciseBreakdowns]
      .filter((br) => br.exercise.movementPattern !== 'mobility_prehab')
      .sort((a, b) => a.minRir - b.minRir || a.sfr - b.sfr)[0];

    alerts.push({
      id: `LOW_SFR_WARNING:${sessionKey}`,
      code: 'LOW_SFR_WARNING',
      severity: 'warning',
      scope: 'session',
      title: 'Baixa eficiência (SFR reduzido)',
      message: `Eficiência baixa (SFR ${fmt(summary.sfr)}): o custo articular/neural está alto demais para o estímulo gerado.`,
      affectedExerciseIds: worstEx ? [worstEx.exerciseId] : undefined,
      quickFix: worstEx
        ? {
            label: `Elevar RIR de ${worstEx.exerciseName} para 1.5`,
            action: {
              type: 'INCREASE_RIR',
              templateExerciseId: getExerciseTargetId(worstEx),
              targetRir: Math.max(1.5, Math.min(2.0, worstEx.minRir + 1.0)),
            },
          }
        : undefined,
    });
  } else if (lowSfrAccessory) {
    alerts.push({
      id: `LOW_SFR_WARNING:${sessionKey}:${getExerciseTargetId(lowSfrAccessory)}`,
      code: 'LOW_SFR_WARNING',
      severity: 'warning',
      scope: 'exercise',
      title: `Acessório à falha com baixo SFR (${lowSfrAccessory.exerciseName})`,
      message: `Eficiência baixa (SFR ${fmt(lowSfrAccessory.sfr)}) em ${lowSfrAccessory.exerciseName} executado a RIR 0: custo desproporcional para acessório.`,
      affectedExerciseIds: [lowSfrAccessory.exerciseId],
      quickFix: {
        label: `Ajustar ${lowSfrAccessory.exerciseName} para RIR 2.0`,
        action: {
          type: 'INCREASE_RIR',
          templateExerciseId: getExerciseTargetId(lowSfrAccessory),
          targetRir: 2.0,
        },
      },
    });
  }

  // 6. JOINT_PAIN_CONFLICT (conflito direto com dor reportada no check-in)
  const discomfortMap = options.jointDiscomfort ?? options.readiness?.jointDiscomfort;
  if (discomfortMap) {
    for (const region of JOINT_REGIONS) {
      const pain = discomfortMap[region] ?? 0;
      if (pain < 3) continue;

      const conflicting = summary.exerciseBreakdowns.filter((br) => {
        const baseStress = br.exercise.jointStressProfile[region] ?? 0;
        if (pain >= 5) return baseStress >= 1.0;
        return br.exercise.armType === 'straight_arm' && baseStress >= 1.2;
      });

      if (conflicting.length === 0) continue;

      const severity: AlertSeverity = pain >= 7 ? 'critical' : 'warning';
      const primaryConflict = [...conflicting].sort(
        (a, b) =>
          (b.exercise.jointStressProfile[region] ?? 0) -
          (a.exercise.jointStressProfile[region] ?? 0)
      )[0];
      const regionLabel = JOINT_REGION_LABELS[region].label;
      const swapSlug = SAFER_SWAP_SUGGESTIONS[primaryConflict.exercise.movementPattern];

      alerts.push({
        id: `JOINT_PAIN_CONFLICT:${sessionKey}:${region}`,
        code: 'JOINT_PAIN_CONFLICT',
        severity,
        scope: 'session',
        title: `Conflito de dor articular em ${regionLabel} (${pain}/10)`,
        message: `${regionLabel} com dor ${pain}/10 no check-in entra em conflito direto com ${primaryConflict.exerciseName} (estresse articular ${(primaryConflict.exercise.jointStressProfile[region] ?? 0).toFixed(1)}).`,
        affectedJoints: [region],
        affectedExerciseIds: conflicting.map((c) => c.exerciseId),
        quickFix: {
          label: `Substituir ${primaryConflict.exerciseName} por alternativa neutra`,
          action: {
            type: 'SWAP_EXERCISE',
            templateExerciseId: getExerciseTargetId(primaryConflict),
            suggestedExerciseSlug: swapSlug,
          },
        },
      });
    }
  }

  return sortAlerts(alerts);
}

/**
 * Avalia todas as regras de nível de microciclo/semana e mesociclo:
 * - SA_CONSECUTIVE_DAYS
 * - JOINT_WEEKLY_OVERLOAD
 * - NEURAL_WEEKLY_ACCUMULATION
 * - VOLUME_ABOVE_MRV
 * - VOLUME_BELOW_MEV
 * - PUSH_PULL_IMBALANCE
 * - DELOAD_TRIGGERED
 */
export function evaluateMicrocycleAlerts(
  microcycle: WeeklyFatigueSummary,
  sessionInputs: SessionFatigueInput[],
  options: MicrocycleAlertOptions = {}
): PlannerAlert[] {
  if (sessionInputs.length === 0 && !options.deloadRecommendation?.shouldDeload) {
    return [];
  }

  const alerts: PlannerAlert[] = [];
  const athlete = sessionInputs[0]?.athlete;
  const mesocycleFocus = options.mesocycleFocus ?? sessionInputs[0]?.mesocycleFocus;

  const computedSessions = sessionInputs.map((si, idx) => {
    const detailed = computeSessionFatigue(si);
    const dayOfWeek = ((si.scheduledDayOfWeek ?? idx) % 7 + 7) % 7;
    const saPeakTendon = Math.max(
      ...SA_CRITICAL_TENDON_REGIONS.map((r) => detailed.straightArmArticularByRegion[r])
    );
    return {
      input: si,
      summary: detailed,
      dayOfWeek,
      templateId: si.templateId ?? si.sessionId ?? `session-${idx}`,
      saPeakTendon,
    };
  });

  if (athlete) {
    // 1. SA_CONSECUTIVE_DAYS (01 Seção 3 & 02 Seção 3.4B)
    const minRestHours = athlete.fatigueCeilings.minStraightArmRestHours || 48;
    const saSessions = computedSessions.filter((s) => s.saPeakTendon >= 4.0);

    // 1a. Pares com intervalo < minRestHours (48h padrão, 72h iniciante)
    let saAlertAdded = false;
    for (let i = 0; i < saSessions.length; i += 1) {
      for (let j = i + 1; j < saSessions.length; j += 1) {
        const a = saSessions[i];
        const b = saSessions[j];
        const rawDiff = Math.abs(a.dayOfWeek - b.dayOfWeek);
        const circularDays = Math.min(rawDiff, 7 - rawDiff);
        const intervalHours = circularDays * 24;

        if (intervalHours < minRestHours) {
          const bothCritical = a.saPeakTendon >= 6.0 && b.saPeakTendon >= 6.0;
          const severity: AlertSeverity = bothCritical ? 'critical' : 'warning';
          const combinedLoad = a.saPeakTendon + b.saPeakTendon;
          const suggestedDay = (b.dayOfWeek + 2) % 7;

          alerts.push({
            id: `SA_CONSECUTIVE_DAYS:${a.dayOfWeek}-${b.dayOfWeek}`,
            code: 'SA_CONSECUTIVE_DAYS',
            severity,
            scope: 'microcycle',
            title: 'Conflito de Braço Esticado em dias próximos',
            message: `Conflito de Braço Esticado: sessões de ${DAY_NAMES_PT[a.dayOfWeek]} e ${DAY_NAMES_PT[b.dayOfWeek]} acumulam ${fmt(combinedLoad)} UD tendíneas em < ${minRestHours}h. Tendões de distal_biceps, wrist e elbow exigem 48–72h.`,
            affectedJoints: ['distal_biceps', 'wrist', 'elbow'],
            quickFix: {
              label: `Deslocar sessão de ${DAY_NAMES_PT[b.dayOfWeek]} para ${DAY_NAMES_PT[suggestedDay]}`,
              action: {
                type: 'SHIFT_SESSION_DAY',
                templateId: b.templateId,
                suggestedDayOfWeek: suggestedDay,
              },
            },
          });
          saAlertAdded = true;
        }
      }
    }

    // 1b. >= 3 sessões straight_arm >= 6.0 UD em qualquer janela móvel de 5 dias
    if (!saAlertAdded) {
      const heavySa = computedSessions.filter((s) => s.saPeakTendon >= 6.0);
      if (heavySa.length >= 3) {
        for (let startDay = 0; startDay < 7; startDay += 1) {
          const windowDays = new Set(
            Array.from({ length: 5 }, (_, k) => (startDay + k) % 7)
          );
          const inWindow = heavySa.filter((s) => windowDays.has(s.dayOfWeek));
          if (inWindow.length >= 3) {
            const target = inWindow[inWindow.length - 1];
            const suggestedDay = (target.dayOfWeek + 2) % 7;
            alerts.push({
              id: `SA_CONSECUTIVE_DAYS:window5d:${startDay}`,
              code: 'SA_CONSECUTIVE_DAYS',
              severity: 'critical',
              scope: 'microcycle',
              title: 'Alta densidade de Braço Esticado em 5 dias',
              message: `Conflito de Braço Esticado: ${inWindow.length} sessões >= 6.0 UD tendíneas em janela de 5 dias. Espaçar para garantir 48–72h de remodelagem tendínea.`,
              affectedJoints: ['distal_biceps', 'wrist', 'elbow'],
              quickFix: {
                label: `Deslocar sessão para ${DAY_NAMES_PT[suggestedDay]}`,
                action: {
                  type: 'SHIFT_SESSION_DAY',
                  templateId: target.templateId,
                  suggestedDayOfWeek: suggestedDay,
                },
              },
            });
            break;
          }
        }
      }
    }

    // 2. JOINT_WEEKLY_OVERLOAD (soma semanal >= 85% ou fadiga residual > 90% do cap diário)
    const sortedByDay = [...computedSessions].sort((a, b) => a.dayOfWeek - b.dayOfWeek);
    const residualOverloadRegions = new Set<JointRegion>();
    for (let i = 1; i < sortedByDay.length; i += 1) {
      const current = sortedByDay[i];
      const priorLoads: PriorSessionLoad[] = sortedByDay.slice(0, i).map((s) => ({
        timeHours: s.dayOfWeek * 24,
        summary: s.summary,
        hasHeavyTendonLoad: s.saPeakTendon >= 4.0,
      }));
      const residual = computeResidualFatigue(
        priorLoads,
        current.dayOfWeek * 24,
        athlete.jointSensitivityMap
      );
      for (const region of JOINT_REGIONS) {
        const sessionCap = athlete.fatigueCeilings.sessionJointMaxByRegion[region];
        if (
          sessionCap > 0 &&
          residual.articularByRegion[region] > 0.9 * sessionCap &&
          current.summary.articularCosts[region] >= 4.0
        ) {
          residualOverloadRegions.add(region);
        }
      }
    }

    for (const region of JOINT_REGIONS) {
      const weeklyVal = microcycle.weeklyArticularCosts[region];
      const weeklyCap = athlete.fatigueCeilings.weeklyJointMaxByRegion[region];
      if (weeklyCap <= 0) continue;

      const ratio = weeklyVal / weeklyCap;
      const hasResidual = residualOverloadRegions.has(region);
      if (ratio < 0.85 && !hasResidual) continue;

      const severity: AlertSeverity = ratio > 1.0 ? 'critical' : 'warning';
      const regionLabel = JOINT_REGION_LABELS[region].label;

      // Exercício que mais contribui na semana para a região
      let topEx: ExerciseFatigueBreakdown | null = null;
      for (const s of computedSessions) {
        for (const br of s.summary.exerciseBreakdowns) {
          if (!topEx || br.articularCosts[region] > topEx.articularCosts[region]) {
            topEx = br;
          }
        }
      }

      alerts.push({
        id: `JOINT_WEEKLY_OVERLOAD:${region}`,
        code: 'JOINT_WEEKLY_OVERLOAD',
        severity,
        scope: 'microcycle',
        title: `Acúmulo semanal elevado em ${regionLabel}`,
        message: `Acúmulo semanal em ${regionLabel} atingiu ${fmtPct(ratio * 100)} do orçamento (${fmt(weeklyVal)} / ${fmt(weeklyCap)} UD). Risco elevado de tendinopatia.`,
        affectedJoints: [region],
        affectedExerciseIds: topEx ? [topEx.exerciseId] : undefined,
        quickFix: topEx
          ? {
              label: `Substituir ${topEx.exerciseName} por alternativa de menor estresse`,
              action: {
                type: 'SWAP_EXERCISE',
                templateExerciseId: getExerciseTargetId(topEx),
                suggestedExerciseSlug: SAFER_SWAP_SUGGESTIONS[topEx.exercise.movementPattern],
              },
            }
          : undefined,
      });
    }

    // 3. NEURAL_WEEKLY_ACCUMULATION (> 100% do teto semanal OU >= 3 dias consecutivos > 75% do teto diário)
    const weeklyNeuralCap = athlete.fatigueCeilings.weeklyNeuralMax;
    const weeklyNeuralRatio =
      weeklyNeuralCap > 0 ? microcycle.weeklyNeuralCost / weeklyNeuralCap : 0;

    // Agrupa neural por dia da semana para detectar >= 3 dias consecutivos > 75%
    const dailyNeural = Array<number>(7).fill(0);
    for (const s of computedSessions) {
      dailyNeural[s.dayOfWeek] += s.summary.neuralCost;
    }
    const highNeuralThreshold = 0.75 * athlete.fatigueCeilings.sessionNeuralMax;
    let consecutiveHighNeural = false;
    let streakEndDay = 0;
    for (let start = 0; start < 7; start += 1) {
      let streak = 0;
      for (let offset = 0; offset < 3; offset += 1) {
        if (dailyNeural[(start + offset) % 7] > highNeuralThreshold) {
          streak += 1;
        }
      }
      if (streak >= 3) {
        consecutiveHighNeural = true;
        streakEndDay = (start + 2) % 7;
        break;
      }
    }

    if (weeklyNeuralRatio > 1.0 || consecutiveHighNeural) {
      const severity: AlertSeverity = weeklyNeuralRatio > 1.0 ? 'critical' : 'warning';
      const targetSession =
        computedSessions.find((s) => s.dayOfWeek === streakEndDay) ??
        computedSessions[computedSessions.length - 1];
      const suggestedDay = targetSession ? (targetSession.dayOfWeek + 1) % 7 : 0;

      alerts.push({
        id: 'NEURAL_WEEKLY_ACCUMULATION:week',
        code: 'NEURAL_WEEKLY_ACCUMULATION',
        severity,
        scope: 'microcycle',
        title: 'Fadiga Neural Acumulada na semana',
        message: `Fadiga Neural Acumulada na semana (${fmtPct(weeklyNeuralRatio * 100)}). Queda provável de força máxima e coordenação em skills.`,
        quickFix: targetSession
          ? {
              label: `Inserir descanso neural movendo sessão para ${DAY_NAMES_PT[suggestedDay]}`,
              action: {
                type: 'SHIFT_SESSION_DAY',
                templateId: targetSession.templateId,
                suggestedDayOfWeek: suggestedDay,
              },
            }
          : undefined,
      });
    }

    // 4. VOLUME_ABOVE_MRV (individual > MRV ou MAV_high < V <= MRV, + teto combinado push/pull)
    for (const pattern of LOAD_MOVEMENT_PATTERNS) {
      const vol = microcycle.weeklySetsByPattern[pattern];
      const lm = athlete.volumeLandmarks[pattern];
      if (lm.MRV === null) continue;

      if (vol > lm.MRV || vol > lm.MAV_high) {
        const isCritical = vol > lm.MRV;
        const patternLabel = MOVEMENT_PATTERN_LABELS[pattern].label;
        const candidateEx = computedSessions
          .flatMap((s) => s.summary.exerciseBreakdowns)
          .find((br) => br.exercise.movementPattern === pattern && br.setCount > 1);

        const reduceBy = Math.max(1, Math.ceil(vol - lm.MAV_high));

        alerts.push({
          id: `VOLUME_ABOVE_MRV:${pattern}`,
          code: 'VOLUME_ABOVE_MRV',
          severity: isCritical ? 'critical' : 'warning',
          scope: 'microcycle',
          title: isCritical
            ? `Volume acima do MRV em ${patternLabel}`
            : `Volume acima da zona ótima (MAV) em ${patternLabel}`,
          message: `Volume acima do MRV em ${patternLabel}: ${vol} séries (MRV: ${lm.MRV}). Risco de fadiga superar adaptação.`,
          affectedPattern: pattern,
          affectedExerciseIds: candidateEx ? [candidateEx.exerciseId] : undefined,
          quickFix: candidateEx
            ? {
                label: `Reduzir séries de ${candidateEx.exerciseName} para manter dentro do MAV`,
                action: {
                  type: 'REDUCE_SETS',
                  templateExerciseId: getExerciseTargetId(candidateEx),
                  newSets: Math.max(1, candidateEx.setCount - reduceBy),
                },
              }
            : undefined,
        });
      }
    }

    // Teto combinado de cadeia (Push total e Pull total — 01 Seção 3 e 4.2)
    const pushVol =
      microcycle.weeklySetsByPattern.horizontal_push +
      microcycle.weeklySetsByPattern.vertical_push;
    const pushMrv = getCombinedChainMrv(athlete.volumeLandmarks, 'push');
    if (pushVol > pushMrv) {
      const pushEx = computedSessions
        .flatMap((s) => s.summary.exerciseBreakdowns)
        .find(
          (br) =>
            (br.exercise.movementPattern === 'horizontal_push' ||
              br.exercise.movementPattern === 'vertical_push') &&
            br.setCount > 1
        );
      alerts.push({
        id: 'VOLUME_ABOVE_MRV:push_chain',
        code: 'VOLUME_ABOVE_MRV',
        severity: 'critical',
        scope: 'microcycle',
        title: 'Volume combinado de Empurrar acima do MRV de cadeia',
        message: `Volume combinado de Empurrar (Horizontal + Vertical): ${pushVol} séries excedem o teto de cadeia (${pushMrv} séries).`,
        affectedPattern: 'horizontal_push',
        quickFix: pushEx
          ? {
              label: `Reduzir séries de ${pushEx.exerciseName}`,
              action: {
                type: 'REDUCE_SETS',
                templateExerciseId: getExerciseTargetId(pushEx),
                newSets: Math.max(1, pushEx.setCount - Math.ceil(pushVol - pushMrv)),
              },
            }
          : undefined,
      });
    }

    const pullVol =
      microcycle.weeklySetsByPattern.horizontal_pull +
      microcycle.weeklySetsByPattern.vertical_pull;
    const pullMrv = getCombinedChainMrv(athlete.volumeLandmarks, 'pull');
    if (pullVol > pullMrv) {
      const pullEx = computedSessions
        .flatMap((s) => s.summary.exerciseBreakdowns)
        .find(
          (br) =>
            (br.exercise.movementPattern === 'horizontal_pull' ||
              br.exercise.movementPattern === 'vertical_pull') &&
            br.setCount > 1
        );
      alerts.push({
        id: 'VOLUME_ABOVE_MRV:pull_chain',
        code: 'VOLUME_ABOVE_MRV',
        severity: 'critical',
        scope: 'microcycle',
        title: 'Volume combinado de Puxar acima do MRV de cadeia',
        message: `Volume combinado de Puxar (Horizontal + Vertical): ${pullVol} séries excedem o teto de cadeia (${pullMrv} séries).`,
        affectedPattern: 'horizontal_pull',
        quickFix: pullEx
          ? {
              label: `Reduzir séries de ${pullEx.exerciseName}`,
              action: {
                type: 'REDUCE_SETS',
                templateExerciseId: getExerciseTargetId(pullEx),
                newSets: Math.max(1, pullEx.setCount - Math.ceil(pullVol - pullMrv)),
              },
            }
          : undefined,
      });
    }

    // 5. VOLUME_BELOW_MEV (info, exceto em deload_resensitization)
    if (mesocycleFocus !== 'deload_resensitization') {
      const activePatterns = options.activePatterns ?? [...LOAD_MOVEMENT_PATTERNS];
      for (const pattern of activePatterns) {
        if (pattern === 'mobility_prehab') continue;
        const vol = microcycle.weeklySetsByPattern[pattern];
        const lm = athlete.volumeLandmarks[pattern];
        if (vol < lm.MEV) {
          const patternLabel = MOVEMENT_PATTERN_LABELS[pattern].label;
          const existingEx = computedSessions
            .flatMap((s) => s.summary.exerciseBreakdowns)
            .find((br) => br.exercise.movementPattern === pattern);
          const firstTemplateId = computedSessions[0]?.templateId ?? 'template-1';

          alerts.push({
            id: `VOLUME_BELOW_MEV:${pattern}`,
            code: 'VOLUME_BELOW_MEV',
            severity: 'info',
            scope: 'microcycle',
            title: `Volume abaixo do MEV em ${patternLabel}`,
            message: `Abaixo do MEV em ${patternLabel}: ${vol} séries (MEV: ${lm.MEV}). Estímulo pode ser insuficiente para progredir.`,
            affectedPattern: pattern,
            quickFix: existingEx
              ? {
                  label: `Adicionar +1 série em ${existingEx.exerciseName}`,
                  action: {
                    type: 'ADD_SETS',
                    templateExerciseId: getExerciseTargetId(existingEx),
                    newSets: existingEx.setCount + 1,
                  },
                }
              : {
                  label: `Adicionar exercício de ${patternLabel}`,
                  action: {
                    type: 'ADD_EXERCISE_SUGGESTION',
                    templateId: firstTemplateId,
                    pattern,
                    suggestedExerciseSlug: SAFER_SWAP_SUGGESTIONS[pattern],
                  },
                },
          });
        }
      }
    }

    // 6. PUSH_PULL_IMBALANCE (info 1.25–1.35 / warning > 1.35, com push >= 6 séries)
    if (pushVol >= 6) {
      const ratio = pullVol > 0 ? pushVol / pullVol : pushVol;
      if (ratio >= 1.25) {
        const severity: AlertSeverity = ratio > 1.35 ? 'warning' : 'info';
        const targetTemplateId = computedSessions[0]?.templateId ?? 'template-1';
        alerts.push({
          id: 'PUSH_PULL_IMBALANCE:week',
          code: 'PUSH_PULL_IMBALANCE',
          severity,
          scope: 'microcycle',
          title: 'Desequilíbrio Push / Pull',
          message: `Desequilíbrio Push/Pull (${ratio.toFixed(2)}:1): excesso de empurrar eleva risco em shoulder e scapula.`,
          affectedJoints: ['shoulder', 'scapula'],
          affectedPattern: 'horizontal_pull',
          quickFix: {
            label: 'Adicionar Remada Australiana nas Argolas',
            action: {
              type: 'ADD_EXERCISE_SUGGESTION',
              templateId: targetTemplateId,
              pattern: 'horizontal_pull',
              suggestedExerciseSlug: 'australian_ring_row',
            },
          },
        });
      }
    }
  }

  // 7. DELOAD_TRIGGERED (critical, escopo mesocycle)
  if (options.deloadRecommendation?.shouldDeload) {
    const score = options.deloadRecommendation.deloadScore;
    alerts.push({
      id: `DELOAD_TRIGGERED:${options.mesocycleId ?? 'active'}`,
      code: 'DELOAD_TRIGGERED',
      severity: 'critical',
      scope: 'mesocycle',
      title: 'Recomendação Ativa de Semana de Deload',
      message: `Recomendação de Deload (score ${score}/100): sinais convergentes de fadiga acumulada.`,
      quickFix: {
        label: 'Inserir semana de Deload (-45% vol, RIR >= 3.0)',
        action: {
          type: 'INSERT_DELOAD_WEEK',
          mesocycleId: options.mesocycleId ?? 'active',
        },
      },
    });
  }

  return sortAlerts(alerts);
}
