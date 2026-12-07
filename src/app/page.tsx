'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CalendarRange,
  CheckCircle2,
  Compass,
  Dumbbell,
  Flame,
  GitBranch,
  Library,
  OctagonAlert,
  Play,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Progress,
} from '@/components/ui';
import {
  ARM_TYPE_LABELS,
  JOINT_REGIONS,
  JOINT_REGION_LABELS,
  MESOCYCLE_FOCUS_LABELS,
  MOVEMENT_PATTERNS,
  RESPONSIVENESS_STYLE_LABELS,
  computeAutoRegulation,
  computeSrpeDivergence,
  evaluateDeloadNeed,
  fatigueEngine,
  getSfrTier,
  type ArmType,
  type EffectiveExercise,
  type JointRegion,
  type MovementPattern,
  type ReadinessLogRecord,
  type SessionFatigueSummary,
  type SetPerformanceInput,
  type SfrTier,
  type WeeklyTelemetryPoint,
  type WorkoutTemplateDefinition,
} from '@/domain';
import { SKILL_NODES_SEED } from '@/db/seeds';
import { useAppStore } from '@/lib/store/app-store';
import { cn } from '@/lib/utils';

const ARM_BADGE_VARIANT: Record<ArmType, 'sa' | 'ba' | 'exp' | 'bal'> = {
  straight_arm: 'sa',
  bent_arm: 'ba',
  explosive: 'exp',
  balance: 'bal',
};

const DAY_NAMES_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

const SFR_META: Record<SfrTier, { label: string; variant: 'safe' | 'bal' | 'warning' | 'overload' }> = {
  excellent: { label: 'Excelente', variant: 'safe' },
  sustainable: { label: 'Sustentável', variant: 'bal' },
  high_cost: { label: 'Custo Elevado', variant: 'warning' },
  critical: { label: 'Crítico', variant: 'overload' },
};

function getAxisSemaphore(pct: number): {
  label: string;
  variant: 'safe' | 'warning' | 'overload';
  Icon: React.ComponentType<{ className?: string }>;
} {
  if (pct > 100) {
    return { label: 'Sobrecarga', variant: 'overload', Icon: OctagonAlert };
  }
  if (pct >= 80) {
    return { label: 'Atenção', variant: 'warning', Icon: AlertTriangle };
  }
  return { label: 'Seguro', variant: 'safe', Icon: CheckCircle2 };
}

function getReadinessScoreFromLog(log: ReadinessLogRecord): number {
  const res = computeAutoRegulation({
    sleepScore: log.sleepScore ?? 7,
    energyScore: log.energyScore ?? 7,
    motivationScore: log.motivationScore ?? 7,
    jointDiscomfort: log.jointDiscomfortScores ?? {},
  });
  return res.readinessIndex;
}

function getPeakJointPain(log: ReadinessLogRecord): { pain: number; region: JointRegion | null } {
  let maxPain = 0;
  let maxRegion: JointRegion | null = null;
  for (const region of JOINT_REGIONS) {
    const val = log.jointDiscomfortScores?.[region] ?? 0;
    if (val > maxPain) {
      maxPain = val;
      maxRegion = region;
    }
  }
  return { pain: maxPain, region: maxRegion };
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

export default function DashboardHomePage() {
  const {
    profile,
    effectiveExercises,
    templates,
    activeMesocycle,
    sessions,
    setLogs,
    readinessLogs,
    skillProgress,
  } = useAppStore();

  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);

  const exerciseById = useMemo(() => {
    const map = new Map<string, EffectiveExercise>();
    for (const ex of effectiveExercises) {
      map.set(ex.id, ex);
    }
    return map;
  }, [effectiveExercises]);

  const activeSession = useMemo(
    () => sessions.find((s) => s.status === 'in_progress') ?? null,
    [sessions],
  );

  // Seleciona o treino sugerido de hoje (match dia da semana ou próximo da rotação)
  const recommendedTemplate = useMemo<WorkoutTemplateDefinition | null>(() => {
    if (templates.length === 0) return null;
    if (selectedTemplateId) {
      const explicit = templates.find((t) => t.id === selectedTemplateId);
      if (explicit) return explicit;
    }
    const todayDow = new Date().getDay();
    const byToday = templates.find((t) => t.dayOfWeek === todayDow);
    if (byToday) return byToday;

    // Próximo template após a última sessão concluída
    const latestCompleted = [...sessions]
      .filter((s) => s.status === 'completed' && s.templateId)
      .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))[0];

    if (latestCompleted?.templateId) {
      const idx = templates.findIndex((t) => t.id === latestCompleted.templateId);
      if (idx >= 0) {
        return templates[(idx + 1) % templates.length];
      }
    }
    return templates[0];
  }, [templates, selectedTemplateId, sessions]);

  // Preview de desgaste do Treino de Hoje via FatigueEngine
  const plannedTodaySummary = useMemo<SessionFatigueSummary | null>(() => {
    if (!recommendedTemplate) return null;
    const plannedSets: Array<SetPerformanceInput & { orderIndex: number }> = [];
    recommendedTemplate.exercises.forEach((item, exIdx) => {
      const ex = exerciseById.get(item.exerciseId);
      if (!ex) return;
      const count = Math.max(1, item.targetSets);
      for (let s = 0; s < count; s += 1) {
        plannedSets.push({
          exercise: ex,
          templateExerciseId: item.id,
          isWarmup: false,
          reps: item.targetRepsMax ?? item.targetRepsMin ?? null,
          holdSeconds: item.targetHoldSeconds ?? null,
          tempo: item.targetTempo ?? null,
          addedWeightKg: item.targetAddedWeightKg ?? 0,
          bandAssistance: item.targetBandAssistance ?? 'none',
          leverageLevel: item.targetLeverageLevel ?? null,
          leverageFactor: item.targetLeverageFactor ?? 1.0,
          formQuality: 'clean',
          rpe: item.targetRpe ?? null,
          rir: item.targetRir ?? (item.targetRpe ? null : 2.0),
          orderIndex: exIdx * 100 + s,
        });
      }
    });

    if (plannedSets.length === 0) return null;
    return fatigueEngine.computeSessionFatigue({
      templateId: recommendedTemplate.id,
      scheduledDayOfWeek: recommendedTemplate.dayOfWeek ?? new Date().getDay(),
      mesocycleFocus: activeMesocycle?.focus,
      sets: plannedSets,
      athlete: profile,
    });
  }, [recommendedTemplate, exerciseById, activeMesocycle?.focus, profile]);

  // Telemetria real das sessões concluídas + microciclo recente + DeloadScore
  const telemetryAnalysis = useMemo(() => {
    const completedSessions = [...sessions]
      .filter((s) => s.status === 'completed')
      .sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));

    const setsBySession = new Map<string, typeof setLogs>();
    for (const log of setLogs) {
      if (log.deletedAt) continue;
      const list = setsBySession.get(log.sessionId) ?? [];
      list.push(log);
      setsBySession.set(log.sessionId, list);
    }

    const readinessBySession = new Map<string, ReadinessLogRecord[]>();
    for (const r of readinessLogs) {
      if (!r.sessionId) continue;
      const list = readinessBySession.get(r.sessionId) ?? [];
      list.push(r);
      readinessBySession.set(r.sessionId, list);
    }

    // Recalcula cada sessão no FatigueEngine para refletir overrides/sensibilidade atual
    const computedSessions = completedSessions.map((session) => {
      const sLogs = (setsBySession.get(session.id) ?? []).sort((a, b) => a.setOrder - b.setOrder);
      const setInputs: Array<SetPerformanceInput & { orderIndex: number }> = [];
      for (let i = 0; i < sLogs.length; i += 1) {
        const log = sLogs[i];
        const ex = exerciseById.get(log.exerciseId);
        if (!ex) continue;
        setInputs.push({
          exercise: ex,
          isWarmup: log.isWarmup,
          reps: log.reps ?? null,
          holdSeconds: log.holdSeconds ?? null,
          tempo: log.tempo ?? null,
          addedWeightKg: log.addedWeightKg ?? 0,
          bandAssistance: log.bandAssistance ?? 'none',
          bandAssistanceKg: log.bandAssistanceKg ?? 0,
          leverageLevel: log.leverageLevel ?? null,
          leverageFactor: log.leverageFactor ?? 1.0,
          formQuality: log.formQuality ?? 'clean',
          rpe: log.rpe ?? null,
          rir: log.rir ?? null,
          orderIndex: i,
        });
      }

      const summary = fatigueEngine.computeSessionFatigue({
        sessionId: session.id,
        templateId: session.templateId ?? undefined,
        scheduledDayOfWeek: new Date(session.startedAt).getUTCDay(),
        mesocycleFocus: activeMesocycle?.focus,
        sets: setInputs,
        athlete: profile,
      });

      return {
        session,
        summary,
        hasHeavyStraightArm: summary.straightArmEffectiveSets >= 2,
        startedAtMs: Date.parse(session.startedAt),
      };
    });

    // Janela dos últimos 7 dias ancorada na sessão mais recente (garante telemetria rica com dados demo ou reais)
    const latestMs =
      computedSessions.length > 0
        ? computedSessions[computedSessions.length - 1].startedAtMs
        : Date.now();
    const recentWindowStartMs = latestMs - 7 * 24 * 3600 * 1000;
    const recentSessions = computedSessions.filter((item) => item.startedAtMs >= recentWindowStartMs);

    const weeklySummary = fatigueEngine.computeMicrocycleFatigue({
      sessions: recentSessions.map((item) => ({
        sessionId: item.session.id,
        dayOfWeek: new Date(item.session.startedAt).getUTCDay(),
        startedAtIso: item.session.startedAt,
        summary: item.summary,
        hasHeavyStraightArm: item.hasHeavyStraightArm,
        highRpeSetCount: item.summary.highRpeSetCount,
      })),
      athlete: profile,
      mesocycleFocus: activeMesocycle?.focus,
    });

    // Constrói pontos semanais reais para evaluateDeloadNeed (agrupando por bucket de 7 dias)
    const weekMap = new Map<
      number,
      {
        sessions: typeof computedSessions;
        isDeload: boolean;
      }
    >();

    const microById = new Map(
      (activeMesocycle?.microcycles ?? []).map((m) => [m.id, m]),
    );

    const earliestMs =
      computedSessions.length > 0 ? computedSessions[0].startedAtMs : latestMs;

    for (const item of computedSessions) {
      const micro = item.session.microcycleId ? microById.get(item.session.microcycleId) : undefined;
      const weekNum =
        micro?.weekNumber ??
        Math.floor((item.startedAtMs - earliestMs) / (7 * 24 * 3600 * 1000)) + 1;
      const bucket = weekMap.get(weekNum) ?? {
        sessions: [],
        isDeload: Boolean(micro?.isDeload),
      };
      bucket.sessions.push(item);
      weekMap.set(weekNum, bucket);
    }

    const weeklyPoints: WeeklyTelemetryPoint[] = [];
    const sortedWeekNums = [...weekMap.keys()].sort((a, b) => a - b);

    for (const weekNum of sortedWeekNums) {
      const bucket = weekMap.get(weekNum)!;
      const setsByPattern = createZeroPatternCounts();
      let weeklyNeuralCost = 0;
      let weeklyArticularPeak = 0;
      const jointTotals: Record<JointRegion, number> = {
        wrist: 0,
        elbow: 0,
        distal_biceps: 0,
        shoulder: 0,
        scapula: 0,
        lower_back: 0,
        knee: 0,
      };

      let readinessSum = 0;
      let readinessCount = 0;
      let peakJointDiscomfort = 0;
      let peakDiscomfortRegion: JointRegion | null = null;
      let srpeSum = 0;
      let srpeCount = 0;
      let srpeDivSum = 0;
      let techSum = 0;
      let techCount = 0;

      for (const item of bucket.sessions) {
        weeklyNeuralCost += item.summary.neuralCost;
        for (const p of MOVEMENT_PATTERNS) {
          setsByPattern[p] += item.summary.setsByPattern[p] ?? 0;
        }
        for (const r of JOINT_REGIONS) {
          jointTotals[r] += item.summary.articularCosts[r] ?? 0;
          if (jointTotals[r] > weeklyArticularPeak) {
            weeklyArticularPeak = jointTotals[r];
          }
        }

        if (typeof item.session.sessionSrpe === 'number') {
          srpeSum += item.session.sessionSrpe;
          srpeDivSum += computeSrpeDivergence(
            item.session.sessionSrpe,
            item.summary,
            profile.fatigueCeilings,
          );
          srpeCount += 1;
        }
        if (typeof item.session.technicalQualityScore === 'number') {
          techSum += item.session.technicalQualityScore;
          techCount += 1;
        }

        const rLogs = readinessBySession.get(item.session.id) ?? [];
        for (const rl of rLogs) {
          if (rl.timing === 'pre_workout' || rl.timing === 'morning_daily') {
            readinessSum += getReadinessScoreFromLog(rl);
            readinessCount += 1;
          }
          const peak = getPeakJointPain(rl);
          if (peak.pain > peakJointDiscomfort) {
            peakJointDiscomfort = peak.pain;
            peakDiscomfortRegion = peak.region;
          }
        }
      }

      weeklyPoints.push({
        weekNumber: weekNum,
        isDeload: bucket.isDeload,
        effectiveSetsByPattern: setsByPattern,
        weeklyNeuralCost,
        weeklyArticularPeak,
        avgReadinessScore: readinessCount > 0 ? readinessSum / readinessCount : 78,
        peakJointDiscomfort,
        peakDiscomfortRegion,
        avgSessionSrpe: srpeCount > 0 ? srpeSum / srpeCount : 7.5,
        avgSrpeDivergence: srpeCount > 0 ? srpeDivSum / srpeCount : 0,
        avgTechnicalQuality: techCount > 0 ? techSum / techCount : 4.2,
        performanceTrendPct: 2.0,
      });
    }

    const sortedPreReadiness = [...readinessLogs]
      .filter((r) => r.timing === 'pre_workout' || r.timing === 'morning_daily')
      .sort((a, b) => a.logDate.localeCompare(b.logDate));

    const recentSessionReadiness = sortedPreReadiness.slice(-5).map(getReadinessScoreFromLog);
    const recentSessionPeakPain = [...readinessLogs]
      .sort((a, b) => a.logDate.localeCompare(b.logDate))
      .slice(-4)
      .map((r) => getPeakJointPain(r).pain);

    const deloadEval = evaluateDeloadNeed(weeklyPoints, profile, {
      mesocycleFocus: activeMesocycle?.focus,
      recentSessionReadiness,
      recentSessionPeakPain,
    });

    const latestReadinessLog = sortedPreReadiness[sortedPreReadiness.length - 1] ?? null;
    const latestReadinessProposal = latestReadinessLog
      ? computeAutoRegulation({
          sleepScore: latestReadinessLog.sleepScore ?? 7,
          energyScore: latestReadinessLog.energyScore ?? 7,
          motivationScore: latestReadinessLog.motivationScore ?? 7,
          jointDiscomfort: latestReadinessLog.jointDiscomfortScores ?? {},
        })
      : null;

    // Top 3 regiões articulares mais carregadas na semana
    const rankedJoints = JOINT_REGIONS.map((region) => {
      const cost = weeklySummary.weeklyArticularCosts[region] ?? 0;
      const cap = profile.fatigueCeilings.weeklyJointMaxByRegion[region] || 50;
      const pct = Math.round((cost / cap) * 100);
      return {
        region,
        cost,
        cap,
        pct,
        sensitivity: profile.jointSensitivityMap[region] ?? 1.0,
      };
    }).sort((a, b) => b.pct - a.pct);

    return {
      weeklySummary,
      recentSessionsCount: recentSessions.length,
      deloadEval,
      latestReadinessLog,
      latestReadinessProposal,
      rankedJoints,
      totalCompletedSessions: completedSessions.length,
    };
  }, [sessions, setLogs, readinessLogs, exerciseById, activeMesocycle, profile]);

  // Skills em foco
  const focusSkills = useMemo(() => {
    return SKILL_NODES_SEED.filter((node) => {
      const rec = skillProgress[node.id];
      return rec && (rec.status === 'in_focus' || rec.isPriorityFocus);
    }).map((node) => ({
      node,
      progress: skillProgress[node.id],
    }));
  }, [skillProgress]);

  const masteredSkillsCount = useMemo(() => {
    return Object.values(skillProgress).filter(
      (r) => r.status === 'mastered' || r.manualOverrideMastered,
    ).length;
  }, [skillProgress]);

  const styleMeta = RESPONSIVENESS_STYLE_LABELS[profile.responsivenessStyle];
  const mesoFocusMeta = activeMesocycle ? MESOCYCLE_FOCUS_LABELS[activeMesocycle.focus] : null;

  const musPct = Math.round(telemetryAnalysis.weeklySummary.budgetUtilizationPct?.muscular ?? 0);
  const artPct = Math.round(telemetryAnalysis.weeklySummary.budgetUtilizationPct?.articularMax ?? 0);
  const neuPct = Math.round(telemetryAnalysis.weeklySummary.budgetUtilizationPct?.neural ?? 0);

  const musStatus = getAxisSemaphore(musPct);
  const artStatus = getAxisSemaphore(artPct);
  const neuStatus = getAxisSemaphore(neuPct);
  const topJoint = telemetryAnalysis.rankedJoints[0];

  const deloadUrgencyBadge =
    telemetryAnalysis.deloadEval.urgency === 'active_deload'
      ? { label: 'Deload Recomendado', variant: 'overload' as const }
      : telemetryAnalysis.deloadEval.urgency === 'preventive_amber'
        ? { label: 'Preventivo Âmbar', variant: 'warning' as const }
        : { label: 'Recuperação Estável', variant: 'safe' as const };

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-6">
      {/* === BANNER DE ONBOARDING SE AINDA NÃO CONCLUÍDO === */}
      {!profile.onboardingCompleted && (
        <div className="flex flex-col gap-3 rounded-xl border border-[var(--brand-primary)]/45 bg-[var(--brand-subtle)]/65 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Compass className="mt-0.5 h-5 w-5 shrink-0 text-[var(--brand-primary)]" />
            <div>
              <p className="font-display text-sm font-semibold text-[var(--text-primary)]">
                Calibre seu Training Fingerprint em 3 passos
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Defina seu perfil de responsividade, sensibilidade articular e limites de MEV/MAV/MRV.
              </p>
            </div>
          </div>
          <Link href="/onboarding">
            <Button size="sm" variant="primary">
              Configurar Perfil
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      )}

      {/* === SAUDAÇÃO + PERFIL ATIVO + MESOCICLO === */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="brand" className="font-mono">
              {styleMeta.badge}
            </Badge>
            {activeMesocycle && mesoFocusMeta && (
              <Badge variant="articular">
                {mesoFocusMeta.label} • {activeMesocycle.plannedWeeks} sem
              </Badge>
            )}
            <Badge variant="secondary" className="font-mono tabular-nums">
              {telemetryAnalysis.totalCompletedSessions} sessões registradas
            </Badge>
          </div>

          <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Olá, {profile.displayName.split(' ')[0]}
          </h1>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            {activeMesocycle
              ? `${activeMesocycle.name} — ${activeMesocycle.notes ?? styleMeta.summary}`
              : styleMeta.summary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/profile">
            <Button variant="secondary" size="sm">
              <Sparkles className="h-3.5 w-3.5" />
              Ajustar Perfil
            </Button>
          </Link>
          <Link href="/builder">
            <Button variant="outline" size="sm">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Abrir Montador
            </Button>
          </Link>
        </div>
      </div>

      {/* === HERO: TREINO DE HOJE + DELOAD / PRONTIDÃO === */}
      <div className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
        {/* CARD TREINO DE HOJE */}
        <Card className="border-[var(--brand-primary)]/35 bg-gradient-to-br from-[var(--bg-surface-1)] to-[var(--bg-surface-2)]/70">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="micro-label text-[var(--brand-primary)]">
                  {activeSession ? 'Sessão em Andamento' : 'Treino de Hoje'}
                </span>
                {recommendedTemplate?.splitTag && !activeSession && (
                  <Badge variant="secondary" className="font-mono">
                    {recommendedTemplate.splitTag}
                  </Badge>
                )}
              </div>

              {/* Mini seletor de template para alternar preview */}
              {!activeSession && templates.length > 1 && (
                <div className="flex flex-wrap items-center gap-1">
                  {templates.map((tpl) => {
                    const active = recommendedTemplate?.id === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setSelectedTemplateId(tpl.id)}
                        className={cn(
                          'rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold transition-colors cursor-pointer',
                          active
                            ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)] text-[var(--brand-primary)]'
                            : 'border-[var(--border-default)] bg-[var(--bg-surface-1)] text-[var(--text-muted)] hover:text-[var(--text-primary)]',
                        )}
                      >
                        {tpl.dayOfWeek !== null && tpl.dayOfWeek !== undefined
                          ? DAY_NAMES_SHORT[tpl.dayOfWeek]
                          : tpl.splitTag ?? tpl.name.slice(0, 6)}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <CardTitle className="mt-1 text-xl">
              {activeSession
                ? activeSession.title
                : recommendedTemplate?.name ?? 'Nenhuma rotina configurada'}
            </CardTitle>
            <CardDescription>
              {activeSession
                ? 'Retome o registro de séries e timers exatamente de onde você parou.'
                : recommendedTemplate?.notes ??
                  'Pré-visualização de desgaste nos 3 eixos calculada em tempo real pelo motor.'}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Lista compacta dos exercícios planejados */}
            {recommendedTemplate && recommendedTemplate.exercises.length > 0 && (
              <div className="space-y-1.5">
                {recommendedTemplate.exercises.slice(0, 5).map((item, idx) => {
                  const ex = exerciseById.get(item.exerciseId);
                  if (!ex) return null;
                  const targetText = item.targetHoldSeconds
                    ? `${item.targetSets}×${item.targetHoldSeconds}s`
                    : `${item.targetSets}×${item.targetRepsMin ?? 6}${item.targetRepsMax && item.targetRepsMax !== item.targetRepsMin ? `–${item.targetRepsMax}` : ''}r`;
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-1)]/85 px-3 py-1.5 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
                          {idx + 1}.
                        </span>
                        <span className="truncate font-medium text-[var(--text-primary)]">
                          {ex.name}
                        </span>
                        <Badge variant={ARM_BADGE_VARIANT[ex.armType]} className="font-mono text-[10px]">
                          {ARM_TYPE_LABELS[ex.armType].badge}
                        </Badge>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
                        {targetText}
                        {item.targetRir !== null && item.targetRir !== undefined
                          ? ` @RIR ${item.targetRir}`
                          : ''}
                      </span>
                    </div>
                  );
                })}
                {recommendedTemplate.exercises.length > 5 && (
                  <p className="px-1 text-[11px] text-[var(--text-muted)]">
                    +{recommendedTemplate.exercises.length - 5} exercícios adicionais nesta sessão
                  </p>
                )}
              </div>
            )}

            {/* Estimativa de sessão via FatigueEngine */}
            {plannedTodaySummary && (
              <div className="grid grid-cols-4 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-1)] p-2.5 text-center">
                <div>
                  <span className="micro-label block text-[10px] text-[var(--axis-muscular-ink)]">
                    MUS
                  </span>
                  <span className="font-mono text-sm font-bold tabular-nums text-[var(--text-primary)]">
                    {Math.round(plannedTodaySummary.budgetUtilizationPct.muscular)}%
                  </span>
                </div>
                <div>
                  <span className="micro-label block text-[10px] text-[var(--axis-articular-ink)]">
                    ART
                  </span>
                  <span className="font-mono text-sm font-bold tabular-nums text-[var(--text-primary)]">
                    {Math.round(plannedTodaySummary.budgetUtilizationPct.articularMax)}%
                  </span>
                </div>
                <div>
                  <span className="micro-label block text-[10px] text-[var(--axis-neural-ink)]">
                    SNC
                  </span>
                  <span className="font-mono text-sm font-bold tabular-nums text-[var(--text-primary)]">
                    {Math.round(plannedTodaySummary.budgetUtilizationPct.neural)}%
                  </span>
                </div>
                <div>
                  <span className="micro-label block text-[10px]">SFR</span>
                  <span className="font-mono text-sm font-bold tabular-nums text-[var(--brand-primary)]">
                    {plannedTodaySummary.sfr.toFixed(2)}
                  </span>
                </div>
              </div>
            )}

            {/* Botões de ação (CTA Volt Lime) */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Link href="/workout" className="flex-1 sm:flex-none">
                <Button
                  size="lg"
                  className={cn(
                    'w-full sm:w-auto font-display font-bold',
                    activeSession
                      ? 'bg-[var(--status-warning)] text-[var(--text-inverse)] hover:brightness-110'
                      : 'bg-[#A3E635] text-[#090B0E] hover:bg-[#BEF264]',
                  )}
                >
                  <Play className="h-4 w-4 fill-current" />
                  {activeSession ? 'Continuar Treino Ativo' : 'Iniciar Treino de Hoje'}
                </Button>
              </Link>

              <Link href="/builder">
                <Button size="lg" variant="secondary">
                  Editar no Montador
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* CARD STATUS DELOADSCORE & PRONTIDÃO */}
        <Card className="flex flex-col justify-between">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <span className="micro-label">Monitor de Deload & Biofeedback</span>
              <Badge variant={deloadUrgencyBadge.variant}>{deloadUrgencyBadge.label}</Badge>
            </div>
            <div className="mt-1 flex items-baseline justify-between">
              <CardTitle className="text-lg">DeloadScore</CardTitle>
              <div className="font-mono text-3xl font-bold tabular-nums text-[var(--text-primary)]">
                {telemetryAnalysis.deloadEval.deloadScore}
                <span className="text-sm font-normal text-[var(--text-muted)]">/100</span>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Progress
                value={telemetryAnalysis.deloadEval.deloadScore}
                max={100}
                tone={
                  telemetryAnalysis.deloadEval.deloadScore >= 60
                    ? 'overload'
                    : telemetryAnalysis.deloadEval.deloadScore >= 40
                      ? 'warning'
                      : 'safe'
                }
                markers={[
                  { positionPct: 40, label: 'Preventivo (40)', colorClassName: 'bg-[var(--status-warning)]' },
                  { positionPct: 60, label: 'Deload (60)', colorClassName: 'bg-[var(--status-overload)]' },
                ]}
              />
              <div className="flex justify-between font-mono text-[10px] text-[var(--text-muted)]">
                <span>0 Estável</span>
                <span>40 Atenção</span>
                <span>60+ Deload</span>
              </div>
            </div>

            <p className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/60 p-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              {telemetryAnalysis.deloadEval.explanation}
            </p>

            {/* Prontidão recente (R_pre) */}
            {telemetryAnalysis.latestReadinessProposal && telemetryAnalysis.latestReadinessLog && (
              <div className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/40 px-3 py-2 text-xs">
                <div>
                  <span className="micro-label block text-[10px]">Última Prontidão (R_pre)</span>
                  <span className="text-[11px] text-[var(--text-secondary)]">
                    Sono {telemetryAnalysis.latestReadinessLog.sleepScore ?? '-'}/10 • Energia{' '}
                    {telemetryAnalysis.latestReadinessLog.energyScore ?? '-'}/10
                  </span>
                </div>
                <span className="font-mono text-lg font-bold tabular-nums text-[var(--brand-primary)]">
                  {Math.round(telemetryAnalysis.latestReadinessProposal.readinessIndex)}
                  <span className="text-[11px] font-normal text-[var(--text-muted)]">/100</span>
                </span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
              <Link
                href="/analytics"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-primary)] hover:underline"
              >
                Ver Analytics & Calibração
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/periodization"
                className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Gerenciar Ciclo
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* === RESUMO VISUAL DOS 3 EIXOS DE DESGASTE RECENTES === */}
      <section aria-label="Resumo dos 3 eixos de desgaste recentes" className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="micro-label">Telemetria Semanal (Últimos 7 dias)</span>
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Os 3 Eixos de Desgaste
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="font-mono tabular-nums">
              {telemetryAnalysis.recentSessionsCount} sessões na janela
            </Badge>
            {telemetryAnalysis.weeklySummary.weeklySfr > 0 && (
              <Badge
                variant={SFR_META[getSfrTier(telemetryAnalysis.weeklySummary.weeklySfr)].variant}
                className="font-mono tabular-nums"
              >
                SFR {telemetryAnalysis.weeklySummary.weeklySfr.toFixed(2)} •{' '}
                {SFR_META[getSfrTier(telemetryAnalysis.weeklySummary.weeklySfr)].label}
              </Badge>
            )}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {/* 1. MUSCULAR */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <span className="micro-label text-[var(--axis-muscular-ink)]">Muscular / Local</span>
                <Dumbbell className="h-4 w-4 text-[var(--axis-muscular-ink)]" />
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <CardTitle className="font-mono text-2xl tabular-nums text-[var(--axis-muscular-ink)]">
                  {telemetryAnalysis.weeklySummary.weeklyMuscularCost.toFixed(1)}{' '}
                  <span className="text-xs font-normal text-[var(--text-muted)]">
                    / {profile.fatigueCeilings.weeklyMuscularMax} UD
                  </span>
                </CardTitle>
                <Badge variant={musStatus.variant} className="gap-1">
                  <musStatus.Icon className="h-3 w-3" />
                  {musStatus.label}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5">
              <Progress
                value={musPct}
                max={100}
                tone="muscular"
                size="lg"
                telemetryMode
                markers={[{ positionPct: 80, label: 'Teto Seguro 80%' }]}
              />
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span>Uso do orçamento semanal</span>
                <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                  {musPct}%
                </span>
              </div>
            </CardContent>
          </Card>

          {/* 2. ARTICULAR */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <span className="micro-label text-[var(--axis-articular-ink)]">
                  Articular / Tendíneo
                </span>
                <Activity className="h-4 w-4 text-[var(--axis-articular-ink)]" />
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <CardTitle className="font-mono text-2xl tabular-nums text-[var(--axis-articular-ink)]">
                  {topJoint ? topJoint.cost.toFixed(1) : '0.0'}{' '}
                  <span className="text-xs font-normal text-[var(--text-muted)]">
                    / {topJoint ? topJoint.cap : 50} UD
                  </span>
                </CardTitle>
                <Badge variant={artStatus.variant} className="gap-1">
                  <artStatus.Icon className="h-3 w-3" />
                  {artStatus.label}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5">
              <Progress
                value={artPct}
                max={100}
                tone="articular"
                size="lg"
                telemetryMode
                markers={[{ positionPct: 80, label: 'Teto Seguro 80%' }]}
              />
              <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                <span className="flex items-center gap-1 text-[var(--text-secondary)]">
                  Pico:{' '}
                  <strong className="text-[var(--text-primary)]">
                    {topJoint ? JOINT_REGION_LABELS[topJoint.region].label : '—'}
                  </strong>
                  {topJoint && topJoint.sensitivity > 1.05 && (
                    <ShieldAlert className="h-3.5 w-3.5 text-[var(--status-warning-ink)]" />
                  )}
                </span>
                <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                  {artPct}%
                </span>
              </div>
            </CardContent>
          </Card>

          {/* 3. NEURAL (SNC) */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <span className="micro-label text-[var(--axis-neural-ink)]">Neural (SNC)</span>
                <Zap className="h-4 w-4 text-[var(--axis-neural-ink)]" />
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <CardTitle className="font-mono text-2xl tabular-nums text-[var(--axis-neural-ink)]">
                  {telemetryAnalysis.weeklySummary.weeklyNeuralCost.toFixed(1)}{' '}
                  <span className="text-xs font-normal text-[var(--text-muted)]">
                    / {profile.fatigueCeilings.weeklyNeuralMax} UD
                  </span>
                </CardTitle>
                <Badge variant={neuStatus.variant} className="gap-1">
                  <neuStatus.Icon className="h-3 w-3" />
                  {neuStatus.label}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5">
              <Progress
                value={neuPct}
                max={100}
                tone="neural"
                size="lg"
                telemetryMode
                markers={[{ positionPct: 80, label: 'Teto Seguro 80%' }]}
              />
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span>
                  Séries RPE ≥ 9:{' '}
                  <strong className="font-mono text-[var(--text-primary)]">
                    {Math.round(telemetryAnalysis.weeklySummary.highRpeSharePct)}%
                  </strong>
                </span>
                <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                  {neuPct}%
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* === SKILLS EM FOCO + ATALHOS RÁPIDOS === */}
      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        {/* SKILLS EM FOCO */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div>
              <span className="micro-label">Progressão Biomecânica</span>
              <CardTitle className="mt-0.5 flex items-center gap-2">
                <Target className="h-4 w-4 text-[var(--brand-primary)]" />
                Skills em Foco
              </CardTitle>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="safe" className="font-mono tabular-nums">
                {masteredSkillsCount} dominadas
              </Badge>
              <Link
                href="/skills"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-primary)] hover:underline"
              >
                Skill Tree
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </CardHeader>

          <CardContent className="space-y-3">
            {focusSkills.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-default)] p-5 text-center">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Nenhuma skill marcada como foco prioritário
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Escolha até 2 habilidades na Skill Tree para acompanhar pré-requisitos e desbloqueios.
                </p>
                <Link href="/skills" className="mt-3 inline-block">
                  <Button size="sm" variant="secondary">
                    Explorar Skill Tree
                  </Button>
                </Link>
              </div>
            ) : (
              focusSkills.map(({ node, progress }) => (
                <div
                  key={node.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/55 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Badge variant="brand" className="font-mono">
                        T{node.tierLevel}
                      </Badge>
                      <span className="truncate font-display text-sm font-semibold text-[var(--text-primary)]">
                        {node.name}
                      </span>
                    </div>
                    <span className="font-mono text-sm font-bold tabular-nums text-[var(--brand-primary)]">
                      {Math.round(progress.progressPct)}%
                    </span>
                  </div>

                  <Progress value={progress.progressPct} max={100} tone="brand" size="sm" />

                  <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[var(--text-secondary)]">
                    <span className="capitalize">Trilha: {node.branch.replace('_', ' ')}</span>
                    {progress.bestEvidenceSnapshot ? (
                      <span className="font-mono text-[var(--text-primary)]">
                        Melhor: {progress.bestEvidenceSnapshot.summaryText}
                      </span>
                    ) : (
                      <span className="text-[var(--text-muted)]">Aguardando sessões válidas</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* ATALHOS RÁPIDOS */}
        <Card>
          <CardHeader className="pb-3">
            <span className="micro-label">Cockpit Rápido</span>
            <CardTitle>Atalhos da Plataforma</CardTitle>
            <CardDescription>
              Acesse planejamento semanal, periodização, progressões e calibração do motor.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2.5 sm:grid-cols-2">
            {[
              {
                href: '/builder',
                title: 'Montador de Rotinas',
                desc: 'Analisador 3 eixos, SFR e Quick Fix',
                icon: SlidersHorizontal,
                accent: 'text-[var(--brand-primary)]',
              },
              {
                href: '/periodization',
                title: 'Periodização',
                desc: 'Macrociclo, mesociclos e deloads',
                icon: CalendarRange,
                accent: 'text-[var(--axis-muscular-ink)]',
              },
              {
                href: '/skills',
                title: 'Árvore de Habilidades',
                desc: 'Pré-requisitos e auto-desbloqueio',
                icon: GitBranch,
                accent: 'text-[var(--axis-articular-ink)]',
              },
              {
                href: '/analytics',
                title: 'Analytics & Calibração',
                desc: 'Volume vs MEV/MAV/MRV e histórico',
                icon: BarChart3,
                accent: 'text-[var(--axis-neural-ink)]',
              },
              {
                href: '/exercises',
                title: 'Biblioteca (60+)',
                desc: 'Coeficientes e overrides avançados',
                icon: Library,
                accent: 'text-[var(--text-primary)]',
              },
              {
                href: '/profile',
                title: 'Perfil & Mapa Articular',
                desc: 'Marcos individuais e 7 articulações',
                icon: Flame,
                accent: 'text-[var(--status-warning-ink)]',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/45 p-3 transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-2)]"
                >
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-1)]">
                    <Icon className={cn('h-4 w-4', item.accent)} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 text-xs font-semibold text-[var(--text-primary)] group-hover:text-[var(--brand-primary)] transition-colors">
                      <span className="truncate">{item.title}</span>
                      <ArrowRight className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-secondary)]">
                      {item.desc}
                    </p>
                  </div>
                </Link>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
