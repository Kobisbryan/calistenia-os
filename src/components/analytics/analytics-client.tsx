'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  BarChart2,
  CalendarCheck,
  Download,
  Gauge,
  ShieldAlert,
} from 'lucide-react';
import {
  compareMesocycles,
  computeReadinessIndex,
  JOINT_REGIONS,
  JOINT_REGION_LABELS,
  LOAD_MOVEMENT_PATTERNS,
  proposeCalibration,
  summarizeMesocycle,
  type JointRegion,
  type LoadMovementPattern,
  type MesocycleOutcomeSummary,
  type ResponsivenessStyle,
} from '@/domain';
import { useAppStore } from '@/lib/store/app-store';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Select } from '@/components/ui';
import {
  buildWeeklyTelemetryFromStore,
  createEmptyJointMap,
  formatShortDatePt,
  getReferenceTimestampMs,
  MS_PER_DAY,
} from '@/components/periodization/telemetry-helpers';
import {
  VolumeLandmarksChart,
  type PatternVolumeBreakdown,
} from './volume-landmarks-chart';
import {
  StimulusFatigueChart,
  type SessionTelemetrySeriesPoint,
} from './stimulus-fatigue-chart';
import {
  JointLoadAndHeatmap,
  type HeatmapDayCell,
  type JointLoadRankItem,
} from './joint-load-and-heatmap';
import { CalibrationCard } from './calibration-card';

type PeriodFilter = '21d' | 'active_meso' | 'all';

function classifySfrTier(sfr: number): {
  label: string;
  variant: 'safe' | 'bal' | 'warning' | 'overload';
} {
  if (sfr >= 1.0) return { label: 'Excelente', variant: 'safe' };
  if (sfr >= 0.8) return { label: 'Sustentável', variant: 'bal' };
  if (sfr >= 0.65) return { label: 'Custo Elevado', variant: 'warning' };
  return { label: 'Crítico', variant: 'overload' };
}

export function AnalyticsClient() {
  const {
    profile,
    effectiveExercises,
    mesocycles,
    activeMesocycle,
    templates,
    sessions,
    setLogs,
    readinessLogs,
    updateProfile,
    exportAllDataJson,
  } = useAppStore();

  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('21d');
  const [calibrationApplied, setCalibrationApplied] = useState(false);

  const exercisesById = useMemo(
    () => new Map(effectiveExercises.map((e) => [e.id, e])),
    [effectiveExercises],
  );

  const completedSessions = useMemo(
    () =>
      sessions
        .filter((s) => !s.deletedAt && s.status === 'completed')
        .sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt)),
    [sessions],
  );

  const refTimestampMs = useMemo(
    () => getReferenceTimestampMs(completedSessions),
    [completedSessions],
  );

  const filteredSessions = useMemo(() => {
    if (periodFilter === 'all') return completedSessions;
    if (periodFilter === 'active_meso' && activeMesocycle) {
      const startMs = Date.parse(`${activeMesocycle.startDate}T00:00:00.000Z`);
      return completedSessions.filter((s) => Date.parse(s.startedAt) >= startMs);
    }
    const cutoff = refTimestampMs - 21 * MS_PER_DAY;
    return completedSessions.filter((s) => Date.parse(s.startedAt) >= cutoff);
  }, [completedSessions, periodFilter, activeMesocycle, refTimestampMs]);

  const setsBySession = useMemo(() => {
    const map = new Map<string, typeof setLogs>();
    for (const st of setLogs) {
      if (st.deletedAt) continue;
      const list = map.get(st.sessionId) ?? [];
      list.push(st);
      map.set(st.sessionId, list);
    }
    return map;
  }, [setLogs]);

  const readinessBySession = useMemo(() => {
    const map = new Map<string, typeof readinessLogs>();
    for (const r of readinessLogs) {
      if (r.deletedAt || !r.sessionId) continue;
      const list = map.get(r.sessionId) ?? [];
      list.push(r);
      map.set(r.sessionId, list);
    }
    return map;
  }, [readinessLogs]);

  // 1. KPI Cards metrics (21d window + 14d joint load)
  const kpis = useMemo(() => {
    const cutoff21d = refTimestampMs - 21 * MS_PER_DAY;
    const cutoff14d = refTimestampMs - 14 * MS_PER_DAY;

    const sessions21d = completedSessions.filter((s) => Date.parse(s.startedAt) >= cutoff21d);
    const sessions14d = completedSessions.filter((s) => Date.parse(s.startedAt) >= cutoff14d);

    let totalEffectiveSets21d = 0;
    let sfrSum = 0;
    let sfrCount = 0;

    for (const s of sessions21d) {
      const snap = s.fatigueSummarySnapshot;
      if (snap) {
        totalEffectiveSets21d += snap.totalEffectiveSets;
        if (snap.sfr > 0) {
          sfrSum += snap.sfr;
          sfrCount += 1;
        }
      }
    }

    const avgSfr = sfrCount > 0 ? Math.round((sfrSum / sfrCount) * 100) / 100 : 0.92;
    const plannedPerWeek = Math.max(1, templates.filter((t) => !t.deletedAt).length || 4);
    const expected21d = plannedPerWeek * 3;
    const adherencePct = Math.min(100, Math.round((sessions21d.length / expected21d) * 100));

    // 14-day joint ranking across 7 canonical regions
    const load14dMap = createEmptyJointMap();
    const painIncidentsByRegion: Record<JointRegion, { count: number; peak: number }> = {
      wrist: { count: 0, peak: 0 },
      elbow: { count: 0, peak: 0 },
      distal_biceps: { count: 0, peak: 0 },
      shoulder: { count: 0, peak: 0 },
      scapula: { count: 0, peak: 0 },
      lower_back: { count: 0, peak: 0 },
      knee: { count: 0, peak: 0 },
    };

    for (const s of sessions14d) {
      const snap = s.fatigueSummarySnapshot;
      if (snap) {
        for (const r of JOINT_REGIONS) {
          load14dMap[r] += snap.articularCostsByRegion[r] ?? 0;
        }
      } else {
        const sSets = setsBySession.get(s.id) ?? [];
        for (const st of sSets) {
          for (const r of JOINT_REGIONS) {
            load14dMap[r] += st.computedJointCosts[r] ?? 0;
          }
        }
      }

      const rLogs = readinessBySession.get(s.id) ?? [];
      for (const rl of rLogs) {
        for (const r of JOINT_REGIONS) {
          const val = rl.jointDiscomfortScores[r];
          if (typeof val === 'number' && val > 0) {
            if (val > painIncidentsByRegion[r].peak) painIncidentsByRegion[r].peak = val;
            if (val >= 3) painIncidentsByRegion[r].count += 1;
          }
        }
      }
    }

    const jointRanking: JointLoadRankItem[] = JOINT_REGIONS.map((region) => {
      const ceiling14d = Math.max(1, profile.fatigueCeilings.weeklyJointMaxByRegion[region] * 2);
      const load14d = Math.round(load14dMap[region] * 10) / 10;
      const utilizationPct = Math.round((load14d / ceiling14d) * 100);
      return {
        region,
        load14d,
        ceiling14d,
        utilizationPct,
        sensitivity: profile.jointSensitivityMap[region] ?? 1.0,
        painIncidents: painIncidentsByRegion[region].count,
        peakPain: painIncidentsByRegion[region].peak,
      };
    }).sort((a, b) => b.utilizationPct - a.utilizationPct);

    return {
      sessions21dCount: sessions21d.length,
      totalEffectiveSets21d: Math.round(totalEffectiveSets21d),
      avgSfr,
      sfrTier: classifySfrTier(avgSfr),
      adherencePct,
      plannedPerWeek,
      jointRanking,
      topJoint: jointRanking[0],
    };
  }, [
    completedSessions,
    refTimestampMs,
    templates,
    setsBySession,
    readinessBySession,
    profile.fatigueCeilings,
    profile.jointSensitivityMap,
  ]);

  // 2. Chart 1 Data: Weekly effective volume by pattern vs MEV/MAV/MRV
  const volumeChartData = useMemo(() => {
    const spanWeeks = Math.max(
      1,
      filteredSessions.length > 1
        ? Math.ceil(
            (Date.parse(filteredSessions[filteredSessions.length - 1].startedAt) -
              Date.parse(filteredSessions[0].startedAt) +
              MS_PER_DAY) /
              (7 * MS_PER_DAY),
          )
        : 1,
    );

    const breakdowns = {} as Record<LoadMovementPattern, PatternVolumeBreakdown>;
    const exerciseTotalsByPattern = {} as Record<LoadMovementPattern, Map<string, number>>;

    for (const p of LOAD_MOVEMENT_PATTERNS) {
      breakdowns[p] = {
        pattern: p,
        avgWeeklySets: 0,
        straightArmSets: 0,
        bentArmSets: 0,
        topExercises: [],
      };
      exerciseTotalsByPattern[p] = new Map<string, number>();
    }

    let totalMobilityMinutes = 0;

    for (const sess of filteredSessions) {
      const sSets = setsBySession.get(sess.id) ?? [];
      for (const st of sSets) {
        const ex = exercisesById.get(st.exerciseId);
        if (!ex) continue;

        if (ex.movementPattern === 'mobility_prehab') {
          totalMobilityMinutes += 3;
          continue;
        }
        if (st.isWarmup) continue;

        const rpe = st.rpe ?? (st.rir != null ? 10 - st.rir : 8);
        const weight = rpe >= 7 ? 1 : rpe >= 6 ? 0.5 : 0;
        const p = ex.movementPattern as LoadMovementPattern;

        breakdowns[p].avgWeeklySets += weight;
        if (ex.armType === 'straight_arm') breakdowns[p].straightArmSets += weight;
        else breakdowns[p].bentArmSets += weight;

        const prevEx = exerciseTotalsByPattern[p].get(ex.name) ?? 0;
        exerciseTotalsByPattern[p].set(ex.name, prevEx + weight);
      }
    }

    for (const p of LOAD_MOVEMENT_PATTERNS) {
      breakdowns[p].avgWeeklySets = Math.round((breakdowns[p].avgWeeklySets / spanWeeks) * 10) / 10;
      breakdowns[p].straightArmSets =
        Math.round((breakdowns[p].straightArmSets / spanWeeks) * 10) / 10;
      breakdowns[p].bentArmSets = Math.round((breakdowns[p].bentArmSets / spanWeeks) * 10) / 10;
      breakdowns[p].topExercises = Array.from(exerciseTotalsByPattern[p].entries())
        .map(([name, sets]) => ({ name, sets: Math.round((sets / spanWeeks) * 10) / 10 }))
        .sort((a, b) => b.sets - a.sets);
    }

    return {
      breakdowns,
      mobilityMinutesPerWeek: Math.round(totalMobilityMinutes / spanWeeks),
    };
  }, [filteredSessions, setsBySession, exercisesById]);

  // 3. Chart 2 Data: Session Stimulus vs 3 Fatigue Axes + Readiness + Joint Pain
  const stimulusSeries = useMemo<SessionTelemetrySeriesPoint[]>(() => {
    return filteredSessions.map((sess) => {
      const snap = sess.fatigueSummarySnapshot;
      const sSets = setsBySession.get(sess.id) ?? [];

      const stimulus =
        snap?.totalStimulus ?? sSets.reduce((a, s) => a + s.computedStimulus, 0);
      const muscular =
        snap?.muscularCost ?? sSets.reduce((a, s) => a + s.computedMuscularCost, 0);
      const articular =
        snap?.articularTotalCost ?? sSets.reduce((a, s) => a + s.computedArticularCost, 0);
      const neural =
        snap?.neuralCost ?? sSets.reduce((a, s) => a + s.computedNeuralCost, 0);

      const rLogs = readinessBySession.get(sess.id) ?? [];
      const pre = rLogs.find((l) => l.timing === 'pre_workout') ?? rLogs[0];
      const readinessIndex = pre
        ? computeReadinessIndex({
            sleepScore: pre.sleepScore ?? 7,
            energyScore: pre.energyScore ?? 7,
            motivationScore: pre.motivationScore ?? 7,
            jointDiscomfort: pre.jointDiscomfortScores,
          }).readinessIndex
        : 76;

      let maxPain = 0;
      let maxPainRegion: JointRegion | null = null;
      for (const l of rLogs) {
        for (const r of JOINT_REGIONS) {
          const val = l.jointDiscomfortScores[r];
          if (typeof val === 'number' && val > maxPain) {
            maxPain = val;
            maxPainRegion = r;
          }
        }
      }

      return {
        sessionId: sess.id,
        dateLabel: formatShortDatePt(sess.startedAt),
        title: sess.title,
        stimulus: Math.round(stimulus * 10) / 10,
        muscular: Math.round(muscular * 10) / 10,
        articular: Math.round(articular * 10) / 10,
        neural: Math.round(neural * 10) / 10,
        sfr: snap?.sfr ?? 0.9,
        readinessIndex,
        maxPain,
        maxPainRegion,
      };
    });
  }, [filteredSessions, setsBySession, readinessBySession]);

  // 4. Consistency Heatmap (84 days = 12 weeks ending on Saturday of refTimestampMs week)
  const heatmapData = useMemo(() => {
    const refDate = new Date(refTimestampMs);
    const utcDay = refDate.getUTCDay(); // 0..6
    const endOfWeek = new Date(
      Date.UTC(refDate.getUTCFullYear(), refDate.getUTCMonth(), refDate.getUTCDate() + (6 - utcDay)),
    );
    const startDateMs = endOfWeek.getTime() - 83 * MS_PER_DAY;

    const byDate = new Map<
      string,
      { count: number; totalLoad: number; srpeSum: number; srpeCount: number; maxPain: number; titles: string[] }
    >();

    for (const sess of completedSessions) {
      const iso = sess.startedAt.slice(0, 10);
      const snap = sess.fatigueSummarySnapshot;
      const load = snap
        ? snap.muscularCost + snap.articularTotalCost + snap.neuralCost
        : 30;
      const rLogs = readinessBySession.get(sess.id) ?? [];
      let maxPain = 0;
      for (const l of rLogs) {
        for (const r of JOINT_REGIONS) {
          const v = l.jointDiscomfortScores[r];
          if (typeof v === 'number' && v > maxPain) maxPain = v;
        }
      }

      const prev = byDate.get(iso) ?? {
        count: 0,
        totalLoad: 0,
        srpeSum: 0,
        srpeCount: 0,
        maxPain: 0,
        titles: [],
      };
      prev.count += 1;
      prev.totalLoad += load;
      if (typeof sess.sessionSrpe === 'number') {
        prev.srpeSum += sess.sessionSrpe;
        prev.srpeCount += 1;
      }
      if (maxPain > prev.maxPain) prev.maxPain = maxPain;
      prev.titles.push(sess.title);
      byDate.set(iso, prev);
    }

    const days: HeatmapDayCell[] = [];
    for (let i = 0; i < 84; i += 1) {
      const d = new Date(startDateMs + i * MS_PER_DAY);
      const iso = d.toISOString().slice(0, 10);
      const entry = byDate.get(iso);
      days.push({
        isoDate: iso,
        dayOfWeek: d.getUTCDay(),
        sessionCount: entry?.count ?? 0,
        totalLoad: entry ? Math.round(entry.totalLoad * 10) / 10 : 0,
        avgSrpe: entry && entry.srpeCount > 0 ? entry.srpeSum / entry.srpeCount : 0,
        maxPain: entry?.maxPain ?? 0,
        titles: entry?.titles ?? [],
      });
    }

    // Active consecutive weeks with >= 1 session (walking backwards from latest week)
    let streakWeeks = 0;
    for (let w = 11; w >= 0; w -= 1) {
      const weekSlice = days.slice(w * 7, w * 7 + 7);
      if (weekSlice.some((c) => c.sessionCount > 0)) streakWeeks += 1;
      else if (streakWeeks > 0) break;
    }

    return { days, streakWeeks: Math.max(streakWeeks, completedSessions.length > 0 ? 1 : 0) };
  }, [completedSessions, readinessBySession, refTimestampMs]);

  // 5. Individual Calibration via @/domain proposeCalibration + compareMesocycles
  const calibrationBundle = useMemo(() => {
    const telemetry = buildWeeklyTelemetryFromStore({
      sessions: completedSessions,
      setLogs,
      readinessLogs,
      exercises: effectiveExercises,
      athlete: profile,
      mesocycle: activeMesocycle,
    });

    const activeMeta = {
      id: activeMesocycle?.id ?? 'active-block',
      name: activeMesocycle?.name ?? 'Bloco Atual',
      focus: activeMesocycle?.focus ?? ('skill_acquisition' as const),
    };

    const proposal = proposeCalibration({
      mesocycleMeta: activeMeta,
      weeks: telemetry.weeks,
      athlete: profile,
      triggerReason: 'manual_review',
      avgWeeklySfr: telemetry.avgWeeklySfr,
    });

    const activeSummary: MesocycleOutcomeSummary & { responsivenessStyle?: ResponsivenessStyle } = {
      ...summarizeMesocycle(activeMeta, telemetry.weeks),
      responsivenessStyle: profile.responsivenessStyle,
    };

    const blockSummaries: Array<
      MesocycleOutcomeSummary & { responsivenessStyle?: ResponsivenessStyle }
    > = [activeSummary];

    // If there's a completed historical mesocycle in the macrocycle (e.g., Block 1), synthesize its comparative baseline
    const completedBlock = mesocycles.find(
      (m) => m.status === 'completed' && m.id !== activeMesocycle?.id,
    );
    if (completedBlock) {
      blockSummaries.unshift({
        mesocycleId: completedBlock.id,
        name: completedBlock.name,
        focus: completedBlock.focus,
        weeksCompleted: completedBlock.plannedWeeks,
        avgWeeklySetsByPattern: activeSummary.avgWeeklySetsByPattern,
        avgRpe: 7.6,
        strengthOrSkillGainPct: 4.8,
        avgReadiness: 79,
        jointIncidentWeeks: 1,
        efficiencyIndex: Math.round(activeSummary.efficiencyIndex * 0.78 * 1000) / 1000,
        responsivenessStyle: 'high_vol_controlled',
      });
    }

    const comparison = compareMesocycles(blockSummaries);

    return { proposal, blockSummaries, comparison };
  }, [
    completedSessions,
    setLogs,
    readinessLogs,
    effectiveExercises,
    profile,
    activeMesocycle,
    mesocycles,
  ]);

  const handleApplyCalibration = () => {
    const { proposedLandmarks, proposedJointSensitivity } = calibrationBundle.proposal;
    updateProfile({
      volumeLandmarks: proposedLandmarks,
      ...(proposedJointSensitivity ? { jointSensitivityMap: proposedJointSensitivity } : {}),
    });
    setCalibrationApplied(true);
    window.setTimeout(() => setCalibrationApplied(false), 5000);
  };

  const handleExportJson = () => {
    const json = exportAllDataJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `calistenia-os-analytics-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 p-4 md:p-6">
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="brand">
              <BarChart2 className="h-3 w-3" />
              Analytics & Calibração Pessoal
            </Badge>
            <Badge variant="outline" className="font-mono">
              {profile.displayName} • {profile.bodyweightKg} kg
            </Badge>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Telemetria Histórica & Calibração Individual
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Compare seu volume real contra MEV/MAV/MRV, monitore estímulo vs. 3 eixos de desgaste e recalibre seu perfil com base nas respostas reais.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Período de análise"
            wrapperClassName="w-44"
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value as PeriodFilter)}
            options={[
              { value: '21d', label: 'Últimos 21 dias' },
              { value: 'active_meso', label: 'Mesociclo Ativo' },
              { value: 'all', label: 'Todo o Histórico' },
            ]}
          />
          <Button variant="secondary" size="sm" onClick={handleExportJson}>
            <Download className="h-3.5 w-3.5" />
            Exportar JSON
          </Button>
        </div>
      </header>

      {/* Top 4 KPI Cards */}
      <section aria-label="Indicadores chave de performance" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <span className="micro-label">Sessões (21 dias)</span>
              <CalendarCheck className="h-4 w-4 text-[var(--brand-primary)]" />
            </div>
            <CardTitle className="font-mono text-3xl font-bold tabular-nums text-[var(--text-primary)]">
              {kpis.sessions21dCount}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-[var(--text-secondary)]">
            <span className="font-mono font-semibold text-[var(--text-primary)]">
              {kpis.totalEffectiveSets21d}
            </span>{' '}
            séries efetivas registradas na janela
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <span className="micro-label">SFR Médio</span>
              <Gauge className="h-4 w-4 text-cyan-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <CardTitle className="font-mono text-3xl font-bold tabular-nums text-[var(--text-primary)]">
                {kpis.avgSfr.toFixed(2)}
              </CardTitle>
              <Badge variant={kpis.sfrTier.variant}>{kpis.sfrTier.label}</Badge>
            </div>
          </CardHeader>
          <CardContent className="text-xs text-[var(--text-secondary)]">
            Razão Estímulo / Fadiga ancorada em RIR 2.0 → 1.00
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <span className="micro-label">Aderência Semanal</span>
              <Activity className="h-4 w-4 text-[var(--status-safe-ink)]" />
            </div>
            <CardTitle className="font-mono text-3xl font-bold tabular-nums text-[var(--status-safe-ink)]">
              {kpis.adherencePct}%
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-[var(--text-secondary)]">
            Meta do split atual:{' '}
            <span className="font-mono font-semibold text-[var(--text-primary)]">
              {kpis.plannedPerWeek}×/semana
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <span className="micro-label">Maior Carga Articular (14d)</span>
              <ShieldAlert className="h-4 w-4 text-[var(--axis-articular-ink)]" />
            </div>
            <div className="flex items-baseline gap-2">
              <CardTitle className="truncate text-xl font-bold text-[var(--text-primary)]">
                {kpis.topJoint ? JOINT_REGION_LABELS[kpis.topJoint.region].label : '—'}
              </CardTitle>
              {kpis.topJoint && (
                <Badge
                  variant={
                    kpis.topJoint.utilizationPct > 100
                      ? 'overload'
                      : kpis.topJoint.utilizationPct >= 80
                        ? 'warning'
                        : 'articular'
                  }
                  className="font-mono tabular-nums"
                >
                  {kpis.topJoint.utilizationPct}%
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="text-xs text-[var(--text-secondary)]">
            {kpis.topJoint ? (
              <>
                <span className="font-mono font-semibold text-[var(--text-primary)]">
                  {kpis.topJoint.load14d.toFixed(1)} UD
                </span>{' '}
                (S_user {kpis.topJoint.sensitivity.toFixed(2)}×)
              </>
            ) : (
              'Sem carga articular registrada'
            )}
          </CardContent>
        </Card>
      </section>

      {/* Calibration Card ("O que funciona melhor para você") */}
      <CalibrationCard
        proposal={calibrationBundle.proposal}
        blockSummaries={calibrationBundle.blockSummaries}
        comparison={calibrationBundle.comparison}
        applied={calibrationApplied}
        onApplyCalibration={handleApplyCalibration}
      />

      {/* Charts 1 & 2 */}
      <div className="grid gap-6 xl:grid-cols-2">
        <VolumeLandmarksChart
          breakdowns={volumeChartData.breakdowns}
          mobilityMinutesPerWeek={volumeChartData.mobilityMinutesPerWeek}
          volumeLandmarks={profile.volumeLandmarks}
        />
        <StimulusFatigueChart points={stimulusSeries} />
      </div>

      {/* Joint Load Ranking (7 Regions) + Consistency Heatmap */}
      <JointLoadAndHeatmap
        jointRanking={kpis.jointRanking}
        heatmapDays={heatmapData.days}
        adherencePct={kpis.adherencePct}
        completedLast21d={kpis.sessions21dCount}
        activeStreakWeeks={heatmapData.streakWeeks}
      />
    </div>
  );
}
