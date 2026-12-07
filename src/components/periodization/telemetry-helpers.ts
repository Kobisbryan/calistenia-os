import {
  computeExpectedSrpe,
  computeReadinessIndex,
  FATIGUE_FORMULA_VERSION,
  JOINT_REGIONS,
  MOVEMENT_PATTERNS,
  type AthleteProfileContext,
  type EffectiveExercise,
  type JointRegion,
  type JointStressProfile,
  type MesocycleDefinition,
  type MesocycleFocus,
  type MovementPattern,
  type ReadinessLogRecord,
  type SessionFatigueSummary,
  type SetLogRecord,
  type WeeklyTelemetryPoint,
  type WorkoutSessionRecord,
} from '@/domain';
import { SKILL_NODES_BY_ID } from '@/db/seeds';

export const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const MESOCYCLE_FOCUS_COLORS: Record<
  MesocycleFocus,
  { hex: string; cssVar: string; badgeClass: string; borderClass: string }
> = {
  accumulation_hypertrophy: {
    hex: '#3b82f6',
    cssVar: 'var(--meso-accumulation)',
    badgeClass: 'border-blue-500/40 bg-blue-500/15 text-blue-300',
    borderClass: 'border-blue-500/60',
  },
  strength_intensification: {
    hex: '#a855f7',
    cssVar: 'var(--meso-strength)',
    badgeClass: 'border-purple-500/40 bg-purple-500/15 text-purple-300',
    borderClass: 'border-purple-500/60',
  },
  skill_acquisition: {
    hex: '#14b8a6',
    cssVar: 'var(--meso-skill)',
    badgeClass: 'border-teal-500/40 bg-teal-500/15 text-teal-300',
    borderClass: 'border-teal-500/60',
  },
  consolidation_peaking: {
    hex: '#f59e0b',
    cssVar: 'var(--meso-peaking)',
    badgeClass: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
    borderClass: 'border-amber-500/60',
  },
  deload_resensitization: {
    hex: '#64748b',
    cssVar: 'var(--meso-deload)',
    badgeClass: 'border-slate-500/40 bg-slate-500/20 text-slate-300',
    borderClass: 'border-slate-500/60',
  },
};

export function createEmptyPatternMap(): Record<MovementPattern, number> {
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

export function createEmptyJointMap(): JointStressProfile {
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

/** Retorna data de referência ancorada na sessão concluída mais recente (garante que dados demo e reais funcionem igualmente). */
export function getReferenceTimestampMs(sessions: WorkoutSessionRecord[]): number {
  const completed = sessions.filter((s) => !s.deletedAt && s.status === 'completed');
  if (completed.length === 0) return Date.now();
  let latest = 0;
  for (const s of completed) {
    const ts = Date.parse(s.completedAt ?? s.startedAt);
    if (Number.isFinite(ts) && ts > latest) latest = ts;
  }
  return latest > 0 ? latest : Date.now();
}

export function formatShortDatePt(isoDateOrTs: string | null | undefined): string {
  if (!isoDateOrTs) return '—';
  const normalized = isoDateOrTs.length === 10 ? `${isoDateOrTs}T12:00:00.000Z` : isoDateOrTs;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return isoDateOrTs;
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', timeZone: 'UTC' });
}

export function computeWeeksBetween(startIso: string, endIso: string): number {
  const start = Date.parse(`${startIso.slice(0, 10)}T00:00:00.000Z`);
  const end = Date.parse(`${endIso.slice(0, 10)}T00:00:00.000Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return 1;
  return Math.max(1, Math.round((end - start + MS_PER_DAY) / (7 * MS_PER_DAY)));
}

/** Conta quantas skills straight_arm estão selecionadas num conjunto de skillNodeIds. */
export function countStraightArmSkills(
  skillNodeIds: string[],
  exercisesById: Map<string, EffectiveExercise>,
): { count: number; names: string[] } {
  const names: string[] = [];
  for (const nodeId of skillNodeIds) {
    const node = SKILL_NODES_BY_ID[nodeId];
    if (!node?.primaryExerciseId) continue;
    const ex = exercisesById.get(node.primaryExerciseId);
    if (ex?.armType === 'straight_arm') {
      names.push(node.name);
    }
  }
  return { count: names.length, names };
}

function getMaxPainFromLog(log: ReadinessLogRecord): { maxPain: number; region: JointRegion | null } {
  let maxPain = 0;
  let region: JointRegion | null = null;
  for (const r of JOINT_REGIONS) {
    const val = log.jointDiscomfortScores[r];
    if (typeof val === 'number' && Number.isFinite(val) && val > maxPain) {
      maxPain = val;
      region = r;
    }
  }
  return { maxPain, region };
}

function buildMinimalSessionSummary(
  session: WorkoutSessionRecord,
  sessionSets: SetLogRecord[],
): SessionFatigueSummary {
  const snap = session.fatigueSummarySnapshot;
  const articularCosts = snap?.articularCostsByRegion
    ? { ...snap.articularCostsByRegion }
    : createEmptyJointMap();

  if (!snap) {
    for (const st of sessionSets) {
      for (const r of JOINT_REGIONS) {
        articularCosts[r] += st.computedJointCosts[r] ?? 0;
      }
    }
  }

  const muscularCost =
    snap?.muscularCost ?? sessionSets.reduce((a, s) => a + s.computedMuscularCost, 0);
  const neuralCost =
    snap?.neuralCost ?? sessionSets.reduce((a, s) => a + s.computedNeuralCost, 0);
  const articularTotalCost =
    snap?.articularTotalCost ?? sessionSets.reduce((a, s) => a + s.computedArticularCost, 0);
  const totalStimulus =
    snap?.totalStimulus ?? sessionSets.reduce((a, s) => a + s.computedStimulus, 0);

  return {
    formulaVersion: snap?.formulaVersion ?? FATIGUE_FORMULA_VERSION,
    totalEffectiveSets: snap?.totalEffectiveSets ?? sessionSets.filter((s) => !s.isWarmup).length,
    setsByPattern: createEmptyPatternMap(),
    straightArmEffectiveSets: 0,
    muscularCost,
    neuralCost,
    articularTotalCost,
    articularCosts,
    articularPeakRegion: snap?.articularPeakRegion ?? null,
    articularPeakValue: snap?.articularPeakValue ?? 0,
    totalStimulus,
    totalWeightedFatigue: 0.35 * muscularCost + 0.35 * articularTotalCost + 0.3 * neuralCost,
    sfr: snap?.sfr ?? 0.9,
    highRpeSetCount: sessionSets.filter((s) => !s.isWarmup && (s.rpe ?? 8) >= 9).length,
    highRpeSharePct: 0,
    budgetUtilizationPct: {
      muscular: 0,
      neural: 0,
      articularMax: 0,
      articularByRegion: createEmptyJointMap(),
    },
    perSetResults: [],
  };
}

export interface BuiltTelemetrySeries {
  weeks: WeeklyTelemetryPoint[];
  recentSessionReadiness: number[];
  recentSessionPeakPain: number[];
  avgWeeklySfr: number;
}

/**
 * Converte o histórico do store (`sessions`, `setLogs`, `readinessLogs`) em `WeeklyTelemetryPoint[]`
 * prontos para `evaluateDeloadNeed`, `summarizeMesocycle` e `proposeCalibration` de `@/domain`.
 */
export function buildWeeklyTelemetryFromStore(params: {
  sessions: WorkoutSessionRecord[];
  setLogs: SetLogRecord[];
  readinessLogs: ReadinessLogRecord[];
  exercises: EffectiveExercise[];
  athlete: AthleteProfileContext;
  mesocycle?: MesocycleDefinition | null;
}): BuiltTelemetrySeries {
  const { sessions, setLogs, readinessLogs, exercises, athlete, mesocycle } = params;

  const completedSessions = sessions
    .filter((s) => !s.deletedAt && s.status === 'completed')
    .sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));

  if (completedSessions.length === 0) {
    return {
      weeks: [],
      recentSessionReadiness: [],
      recentSessionPeakPain: [],
      avgWeeklySfr: 0.9,
    };
  }

  const exercisesById = new Map(exercises.map((e) => [e.id, e]));
  const setsBySession = new Map<string, SetLogRecord[]>();
  for (const st of setLogs) {
    if (st.deletedAt) continue;
    const list = setsBySession.get(st.sessionId);
    if (list) list.push(st);
    else setsBySession.set(st.sessionId, [st]);
  }

  const readinessBySession = new Map<string, ReadinessLogRecord[]>();
  for (const r of readinessLogs) {
    if (r.deletedAt || !r.sessionId) continue;
    const list = readinessBySession.get(r.sessionId);
    if (list) list.push(r);
    else readinessBySession.set(r.sessionId, [r]);
  }

  // Recent session arrays for DeloadEvalOptions
  const recentSessionReadiness: number[] = [];
  const recentSessionPeakPain: number[] = [];

  for (const sess of completedSessions) {
    const logs = readinessBySession.get(sess.id) ?? [];
    const pre = logs.find((l) => l.timing === 'pre_workout') ?? logs[0];
    if (pre) {
      const rPre = computeReadinessIndex({
        sleepScore: pre.sleepScore ?? 7,
        energyScore: pre.energyScore ?? 7,
        motivationScore: pre.motivationScore ?? 7,
        jointDiscomfort: pre.jointDiscomfortScores,
      });
      recentSessionReadiness.push(rPre.readinessIndex);
    }
    let sessionMaxPain = 0;
    for (const l of logs) {
      const { maxPain } = getMaxPainFromLog(l);
      if (maxPain > sessionMaxPain) sessionMaxPain = maxPain;
    }
    recentSessionPeakPain.push(sessionMaxPain);
  }

  // Group sessions into week buckets (by microcycle if present, else 7-day windows)
  const microById = new Map((mesocycle?.microcycles ?? []).map((m) => [m.id, m]));
  const firstSessionMs = Date.parse(completedSessions[0].startedAt);

  const buckets = new Map<
    number,
    {
      weekNumber: number;
      isDeload: boolean;
      sessions: WorkoutSessionRecord[];
    }
  >();

  for (const sess of completedSessions) {
    const micro = sess.microcycleId ? microById.get(sess.microcycleId) : undefined;
    const weekNumber = micro
      ? micro.weekNumber
      : Math.floor(Math.max(0, Date.parse(sess.startedAt) - firstSessionMs) / (7 * MS_PER_DAY)) + 1;
    const isDeload = micro?.isDeload ?? false;

    const existing = buckets.get(weekNumber);
    if (existing) {
      existing.sessions.push(sess);
    } else {
      buckets.set(weekNumber, { weekNumber, isDeload, sessions: [sess] });
    }
  }

  const orderedBuckets = Array.from(buckets.values()).sort((a, b) => a.weekNumber - b.weekNumber);

  // Track best performance metric per exercise per week to compute real performanceTrendPct
  const prevWeekBestByExercise = new Map<string, number>();
  const weeks: WeeklyTelemetryPoint[] = [];
  let totalSfrSum = 0;
  let totalSfrCount = 0;

  for (const bucket of orderedBuckets) {
    const effectiveSetsByPattern = createEmptyPatternMap();
    const weeklyJointCosts = createEmptyJointMap();
    let weeklyNeuralCost = 0;
    let readinessSum = 0;
    let readinessCount = 0;
    let peakJointDiscomfort = 0;
    let peakDiscomfortRegion: JointRegion | null = null;
    let srpeSum = 0;
    let srpeCount = 0;
    let srpeDivSum = 0;
    let srpeDivCount = 0;
    let techSum = 0;
    let techCount = 0;

    const currentWeekBestByExercise = new Map<string, number>();

    for (const sess of bucket.sessions) {
      const sSets = setsBySession.get(sess.id) ?? [];
      const summary = buildMinimalSessionSummary(sess, sSets);

      weeklyNeuralCost += summary.neuralCost;
      for (const region of JOINT_REGIONS) {
        weeklyJointCosts[region] += summary.articularCosts[region] ?? 0;
      }

      if (summary.sfr > 0) {
        totalSfrSum += summary.sfr;
        totalSfrCount += 1;
      }

      if (typeof sess.sessionSrpe === 'number') {
        srpeSum += sess.sessionSrpe;
        srpeCount += 1;
        const expected = computeExpectedSrpe(summary, athlete.fatigueCeilings);
        srpeDivSum += sess.sessionSrpe - expected;
        srpeDivCount += 1;
      }

      if (typeof sess.technicalQualityScore === 'number') {
        techSum += sess.technicalQualityScore;
        techCount += 1;
      }

      for (const st of sSets) {
        const ex = exercisesById.get(st.exerciseId);
        if (!ex) continue;

        if (ex.movementPattern === 'mobility_prehab') {
          effectiveSetsByPattern.mobility_prehab += 2.5;
        } else if (!st.isWarmup) {
          const rpe = st.rpe ?? (st.rir != null ? 10 - st.rir : 8);
          const weight = rpe >= 7 ? 1 : rpe >= 6 ? 0.5 : 0;
          effectiveSetsByPattern[ex.movementPattern] += weight;

          // Performance score for trend calculation
          const bw = sess.bodyweightAtSessionKg ?? athlete.bodyweightKg;
          const perfScore =
            st.holdSeconds != null && st.holdSeconds > 0
              ? st.holdSeconds * (1 + (st.addedWeightKg ?? 0) / Math.max(40, bw))
              : (st.reps ?? 0) * (1 + (st.addedWeightKg ?? 0) / Math.max(40, bw));
          if (perfScore > 0) {
            const prevBest = currentWeekBestByExercise.get(st.exerciseId) ?? 0;
            if (perfScore > prevBest) {
              currentWeekBestByExercise.set(st.exerciseId, perfScore);
            }
          }
        }
      }

      const logs = readinessBySession.get(sess.id) ?? [];
      const pre = logs.find((l) => l.timing === 'pre_workout');
      if (pre) {
        const rPre = computeReadinessIndex({
          sleepScore: pre.sleepScore ?? 7,
          energyScore: pre.energyScore ?? 7,
          motivationScore: pre.motivationScore ?? 7,
          jointDiscomfort: pre.jointDiscomfortScores,
        });
        readinessSum += rPre.readinessIndex;
        readinessCount += 1;
      }
      for (const l of logs) {
        const { maxPain, region } = getMaxPainFromLog(l);
        if (maxPain > peakJointDiscomfort) {
          peakJointDiscomfort = maxPain;
          peakDiscomfortRegion = region;
        }
      }
    }

    // Compute performance trend vs previous week across matched exercises
    let trendSum = 0;
    let trendMatches = 0;
    for (const [exId, curBest] of currentWeekBestByExercise.entries()) {
      const prevBest = prevWeekBestByExercise.get(exId);
      if (prevBest && prevBest > 0) {
        trendSum += ((curBest - prevBest) / prevBest) * 100;
        trendMatches += 1;
      }
      prevWeekBestByExercise.set(exId, Math.max(prevBest ?? 0, curBest));
    }

    const performanceTrendPct =
      trendMatches > 0 ? Math.round((trendSum / trendMatches) * 10) / 10 : 2.5;

    let weeklyArticularPeak = 0;
    for (const region of JOINT_REGIONS) {
      if (weeklyJointCosts[region] > weeklyArticularPeak) {
        weeklyArticularPeak = weeklyJointCosts[region];
      }
    }

    for (const p of MOVEMENT_PATTERNS) {
      effectiveSetsByPattern[p] = Math.round(effectiveSetsByPattern[p] * 10) / 10;
    }

    weeks.push({
      weekNumber: bucket.weekNumber,
      isDeload: bucket.isDeload,
      effectiveSetsByPattern,
      weeklyNeuralCost: Math.round(weeklyNeuralCost * 10) / 10,
      weeklyArticularPeak: Math.round(weeklyArticularPeak * 10) / 10,
      avgReadinessScore: readinessCount > 0 ? Math.round((readinessSum / readinessCount) * 10) / 10 : 78,
      peakJointDiscomfort,
      peakDiscomfortRegion,
      avgSessionSrpe: srpeCount > 0 ? Math.round((srpeSum / srpeCount) * 10) / 10 : 7.5,
      avgSrpeDivergence: srpeDivCount > 0 ? Math.round((srpeDivSum / srpeDivCount) * 100) / 100 : 0,
      avgTechnicalQuality: techCount > 0 ? Math.round((techSum / techCount) * 10) / 10 : 4.2,
      performanceTrendPct,
    });
  }

  return {
    weeks,
    recentSessionReadiness,
    recentSessionPeakPain,
    avgWeeklySfr: totalSfrCount > 0 ? Math.round((totalSfrSum / totalSfrCount) * 100) / 100 : 0.9,
  };
}
