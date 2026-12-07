'use client';

import {
  BAND_ASSISTANCE_KG_MAP,
  JOINT_REGIONS,
  type ArmType,
  type AutoRegulationProposal,
  type AutoRegulationZone,
  type BandAssistanceCode,
  type DetailedSessionFatigueSummary,
  type EffectiveExercise,
  type FormQuality,
  type JointDiscomfortMap,
  type JointRegion,
  type SetLogRecord,
  type SetPerformanceInput,
  type SfrTier,
  type SkillEvaluationResult,
  type WorkoutSessionRecord,
  type WorkoutTemplateDefinition,
} from '@/domain';
import type { SeedSkillNodeDefinition } from '@/db/seeds';

export type WorkoutPhase = 'checkin' | 'active' | 'post_feedback' | 'completed';

export interface PreCheckinState {
  sleepScore: number;
  energyScore: number;
  jointDiscomfort: JointDiscomfortMap;
  skipped: boolean;
}

export interface WorkingSetDraft {
  localId: string;
  loggedSetId: string | null;
  setNumber: number;
  isWarmup: boolean;
  reps: number | null;
  holdSeconds: number | null;
  tempo: string | null;
  addedWeightKg: number;
  bandAssistance: BandAssistanceCode;
  bandAssistanceKg: number;
  leverageLevel: string | null;
  leverageFactor: number;
  rir: number;
  formQuality: FormQuality;
  completed: boolean;
  notes: string | null;
  /** Referência da última sessão para esta série (ex.: "12s @RIR 2") */
  previousReferenceLabel: string | null;
}

export interface WorkingExerciseBlock {
  blockId: string;
  templateExerciseId?: string;
  exercise: EffectiveExercise;
  restSeconds: number;
  targetDescription: string;
  lastSessionSummary: string | null;
  autoRegNote: string | null;
  sets: WorkingSetDraft[];
}

export interface ActiveRestTimerState {
  id: number;
  exerciseName: string;
  durationSeconds: number;
}

export interface IsoTimerTarget {
  blockId: string;
  setLocalId: string;
  exerciseName: string;
  setNumber: number;
  totalSets: number;
  targetHoldSeconds: number;
}

export interface SkillCelebrationItem {
  node: SeedSkillNodeDefinition;
  evaluation: SkillEvaluationResult;
}

export const BAND_ASSISTANCE_OPTIONS: Array<{
  code: BandAssistanceCode;
  label: string;
  short: string;
  kg: number;
}> = [
  { code: 'none', label: 'Sem elástico (0 kg)', short: 'Livre', kg: 0 },
  { code: 'extra_light', label: 'Extra Leve (-5 kg)', short: 'EL -5kg', kg: 5 },
  { code: 'light', label: 'Leve (-10 kg)', short: 'L -10kg', kg: 10 },
  { code: 'medium', label: 'Médio (-18 kg)', short: 'M -18kg', kg: 18 },
  { code: 'heavy', label: 'Pesado (-28 kg)', short: 'P -28kg', kg: 28 },
  { code: 'extra_heavy', label: 'Extra Pesado (-40 kg)', short: 'EP -40kg', kg: 40 },
];

export const FORM_QUALITY_META: Record<
  FormQuality,
  { label: string; short: string; description: string }
> = {
  clean: {
    label: 'Limpa',
    short: 'Limpa',
    description: 'Execução técnica controlada (válida para Skill Tree)',
  },
  partial: {
    label: 'Parcial',
    short: 'Parcial',
    description: 'Amplitude ou alinhamento ligeiramente reduzidos',
  },
  breakdown: {
    label: 'Quebra',
    short: 'Quebra',
    description: 'Perda técnica / compensação evidente',
  },
};

export const SFR_TIER_META: Record<
  SfrTier,
  { label: string; badgeVariant: 'safe' | 'bal' | 'warning' | 'overload' }
> = {
  excellent: { label: 'Excelente', badgeVariant: 'safe' },
  sustainable: { label: 'Sustentável', badgeVariant: 'bal' },
  high_cost: { label: 'Custo Elevado', badgeVariant: 'warning' },
  critical: { label: 'Crítico', badgeVariant: 'overload' },
};

export const ZONE_UI_META: Record<
  AutoRegulationZone,
  {
    label: string;
    shortLabel: string;
    borderClass: string;
    bgClass: string;
    textClass: string;
    badgeVariant: 'safe' | 'warning' | 'overload';
    summary: string;
  }
> = {
  green: {
    label: 'Zona Verde — Prontidão Ótima',
    shortLabel: 'Verde',
    borderClass: 'border-[var(--status-safe)]/50',
    bgClass: 'bg-[var(--status-safe-bg)]',
    textClass: 'text-[var(--status-safe-ink)]',
    badgeVariant: 'safe',
    summary: 'Libera 100% do treino planejado sem restrições.',
  },
  yellow: {
    label: 'Zona Amarela — Atenção Moderada',
    shortLabel: 'Amarela',
    borderClass: 'border-[var(--status-warning)]/50',
    bgClass: 'bg-[var(--status-warning-bg)]',
    textClass: 'text-[var(--status-warning-ink)]',
    badgeVariant: 'warning',
    summary: 'Reduzir volume em ~20%, elevar +1.0 RIR e proteger articulações sensíveis.',
  },
  orange: {
    label: 'Zona Laranja — Auto-Regulação Forte',
    shortLabel: 'Laranja',
    borderClass: 'border-orange-500/60',
    bgClass: 'bg-orange-500/15',
    textClass: 'text-orange-300',
    badgeVariant: 'warning',
    summary: 'Micro-sessão técnica (-40–45% volume), travar RIR ≥ 2.5 e evitar straight-arm nas articulações doloridas.',
  },
  red: {
    label: 'Zona Vermelha — Proteção / Recuperação',
    shortLabel: 'Vermelha',
    borderClass: 'border-[var(--status-overload)]/60',
    bgClass: 'bg-[var(--status-overload-bg)]',
    textClass: 'text-[var(--status-overload-ink)]',
    badgeVariant: 'overload',
    summary: 'Suspender cargas pesadas e substituir por bloco leve de mobilidade & pré-hab (RPE ≤ 6.0).',
  },
};

export function getArmBadgeVariant(armType: ArmType): 'sa' | 'ba' | 'exp' | 'bal' {
  switch (armType) {
    case 'straight_arm':
      return 'sa';
    case 'bent_arm':
      return 'ba';
    case 'explosive':
      return 'exp';
    case 'balance':
      return 'bal';
  }
}

export function getBandKg(code: BandAssistanceCode | null | undefined, customKg?: number | null): number {
  if (!code || code === 'none') return 0;
  if (code === 'custom') return Math.max(0, customKg ?? 0);
  return BAND_ASSISTANCE_KG_MAP[code] ?? 0;
}

export function formatClockMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatSetCompact(set: Pick<SetLogRecord, 'reps' | 'holdSeconds' | 'addedWeightKg' | 'bandAssistance' | 'rir'>): string {
  const main =
    set.holdSeconds != null && set.holdSeconds > 0
      ? `${set.holdSeconds}s`
      : `${set.reps ?? 0}r`;
  const load =
    set.addedWeightKg > 0
      ? ` +${set.addedWeightKg}kg`
      : set.bandAssistance && set.bandAssistance !== 'none'
        ? ` (${BAND_ASSISTANCE_OPTIONS.find((b) => b.code === set.bandAssistance)?.short ?? set.bandAssistance})`
        : '';
  const rir = set.rir != null ? ` R${set.rir}` : '';
  return `${main}${load}${rir}`;
}

export function getLastSessionSetsForExercise(
  exerciseId: string,
  sessions: WorkoutSessionRecord[],
  setLogs: SetLogRecord[],
  excludeSessionId?: string | null,
): SetLogRecord[] {
  const completedSessionDates = new Map<string, number>();
  for (const s of sessions) {
    if (s.deletedAt || s.status !== 'completed') continue;
    if (excludeSessionId && s.id === excludeSessionId) continue;
    completedSessionDates.set(s.id, Date.parse(s.completedAt ?? s.startedAt) || 0);
  }

  const matching = setLogs.filter(
    (log) =>
      !log.deletedAt &&
      !log.isWarmup &&
      log.exerciseId === exerciseId &&
      completedSessionDates.has(log.sessionId),
  );

  if (matching.length === 0) return [];

  // Encontrar a sessão mais recente que contém este exercício
  let latestSessionId = matching[0].sessionId;
  let latestTs = completedSessionDates.get(latestSessionId) ?? 0;
  for (const log of matching) {
    const ts = completedSessionDates.get(log.sessionId) ?? 0;
    if (ts > latestTs) {
      latestTs = ts;
      latestSessionId = log.sessionId;
    }
  }

  return matching
    .filter((l) => l.sessionId === latestSessionId)
    .sort((a, b) => a.setOrder - b.setOrder);
}

export function formatLastSessionSummary(lastSets: SetLogRecord[]): string | null {
  if (lastSets.length === 0) return null;
  const values = lastSets.map((s) =>
    s.holdSeconds != null && s.holdSeconds > 0 ? `${s.holdSeconds}s` : `${s.reps ?? 0}r`,
  );
  const weight = lastSets[0]?.addedWeightKg ?? 0;
  const rir = lastSets[0]?.rir;
  const weightPart = weight > 0 ? ` • +${weight}kg` : '';
  const rirPart = rir != null ? ` @RIR ${rir}` : '';
  return `${values.join(', ')}${weightPart}${rirPart}`;
}

export function createLocalId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Converte um template em blocos executáveis, com pré-preenchimento da última sessão
 * e aplicação opcional da proposta determinística de auto-regulação.
 */
export function buildWorkingBlocksFromTemplate(params: {
  template: WorkoutTemplateDefinition;
  exercisesById: Map<string, EffectiveExercise>;
  allExercises: EffectiveExercise[];
  sessions: WorkoutSessionRecord[];
  setLogs: SetLogRecord[];
  autoRegProposal?: AutoRegulationProposal | null;
  applyAutoReg?: boolean;
}): WorkingExerciseBlock[] {
  const {
    template,
    exercisesById,
    allExercises,
    sessions,
    setLogs,
    autoRegProposal,
    applyAutoReg = false,
  } = params;

  // Zona Vermelha com auto-regulação aceita -> substitui por bloco leve de mobilidade & pré-hab
  if (applyAutoReg && autoRegProposal?.status === 'red') {
    const prehabExercises = allExercises
      .filter((e) => e.movementPattern === 'mobility_prehab' && !e.isArchived)
      .slice(0, 4);

    return prehabExercises.map((ex, idx) => ({
      blockId: createLocalId(`prehab_${idx}`),
      exercise: ex,
      restSeconds: Math.max(45, ex.recommendedRestMinSeconds || 60),
      targetDescription:
        ex.metricType === 'hold_seconds'
          ? '2×30s • Recuperação ativa (RPE ≤ 6.0)'
          : '2×12–15 reps • Mobilidade leve (RPE ≤ 6.0)',
      lastSessionSummary: formatLastSessionSummary(
        getLastSessionSetsForExercise(ex.id, sessions, setLogs),
      ),
      autoRegNote: 'Zona Vermelha: substituído por recuperação / pré-hab',
      sets: [1, 2].map((setNum) => ({
        localId: createLocalId(`s_${idx}_${setNum}`),
        loggedSetId: null,
        setNumber: setNum,
        isWarmup: false,
        reps: ex.metricType === 'hold_seconds' ? null : 12,
        holdSeconds: ex.metricType === 'hold_seconds' ? 30 : null,
        tempo: null,
        addedWeightKg: 0,
        bandAssistance: 'none',
        bandAssistanceKg: 0,
        leverageLevel: null,
        leverageFactor: 1.0,
        rir: 4.0,
        formQuality: 'clean',
        completed: false,
        notes: null,
        previousReferenceLabel: null,
      })),
    }));
  }

  const flaggedJoints = new Set<JointRegion>(autoRegProposal?.flaggedJoints ?? []);
  const sortedTemplateExercises = [...template.exercises].sort(
    (a, b) => a.orderIndex - b.orderIndex,
  );

  const blocks: WorkingExerciseBlock[] = [];

  for (const tplEx of sortedTemplateExercises) {
    const exercise = exercisesById.get(tplEx.exerciseId);
    if (!exercise) continue;

    const stressesFlaggedJoint =
      flaggedJoints.size > 0 &&
      Array.from(flaggedJoints).some((j) => (exercise.jointStressProfile[j] ?? 0) >= 0.85);

    let adjustedSetsCount = Math.max(1, tplEx.targetSets);
    let baseRir =
      tplEx.targetRir ??
      (tplEx.targetRpe != null ? Math.max(0, Math.min(4, 10 - tplEx.targetRpe)) : 2.0);
    let autoRegNote: string | null = null;
    let skipExercise = false;

    if (applyAutoReg && autoRegProposal && autoRegProposal.status !== 'green') {
      const volFactor = 1 + autoRegProposal.recommendedVolumeDeltaPct / 100;
      const nextSets = Math.max(1, Math.round(tplEx.targetSets * volFactor));
      const minRirFromCap =
        autoRegProposal.maxRpeCap != null ? Math.max(0, 10 - autoRegProposal.maxRpeCap) : 0;
      const nextRir = Math.min(
        4.0,
        Math.round(Math.max(baseRir + autoRegProposal.recommendedRirDelta, minRirFromCap) * 2) / 2,
      );

      const notes: string[] = [];

      // Em zona Laranja, evitar straight_arm com alta carga em articulações doloridas
      if (
        autoRegProposal.status === 'orange' &&
        exercise.armType === 'straight_arm' &&
        stressesFlaggedJoint
      ) {
        skipExercise = true;
      }

      if (!skipExercise) {
        if (nextSets < tplEx.targetSets) {
          notes.push(`${tplEx.targetSets}→${nextSets} séries`);
          adjustedSetsCount = nextSets;
        }
        if (nextRir > baseRir) {
          notes.push(`RIR ≥ ${nextRir.toFixed(1)}`);
          baseRir = nextRir;
        }
        if (stressesFlaggedJoint && exercise.armType === 'straight_arm') {
          notes.push('Usar assistência/variação leve (SA)');
        }
        if (notes.length > 0) {
          autoRegNote = `Auto-reg: ${notes.join(' • ')}`;
        }
      }
    }

    if (skipExercise) continue;

    const lastSets = getLastSessionSetsForExercise(exercise.id, sessions, setLogs);
    const lastSummary = formatLastSessionSummary(lastSets);

    const isIso = exercise.metricType === 'hold_seconds';
    const isHybrid = exercise.metricType === 'hybrid';
    const defaultReps = tplEx.targetRepsMin ?? tplEx.targetRepsMax ?? (isIso ? null : 8);
    const defaultHold = tplEx.targetHoldSeconds ?? (isIso || isHybrid ? 12 : null);

    const restSeconds =
      tplEx.restSeconds > 0
        ? tplEx.restSeconds
        : exercise.recommendedRestMinSeconds || exercise.defaultRestSeconds || 120;

    const targetMetricStr = isIso
      ? `${defaultHold ?? 12}s`
      : tplEx.targetRepsMin && tplEx.targetRepsMax && tplEx.targetRepsMin !== tplEx.targetRepsMax
        ? `${tplEx.targetRepsMin}–${tplEx.targetRepsMax} reps`
        : `${defaultReps ?? 8} reps`;

    const sets: WorkingSetDraft[] = Array.from({ length: adjustedSetsCount }, (_, idx) => {
      const prevSet = lastSets[idx] ?? lastSets[lastSets.length - 1] ?? null;
      const bandCode: BandAssistanceCode =
        (tplEx.targetBandAssistance ?? prevSet?.bandAssistance ?? 'none') as BandAssistanceCode;

      return {
        localId: createLocalId(`set_${tplEx.id}_${idx + 1}`),
        loggedSetId: null,
        setNumber: idx + 1,
        isWarmup: false,
        reps: isIso ? null : (prevSet?.reps ?? defaultReps),
        holdSeconds: isIso || isHybrid ? (prevSet?.holdSeconds ?? defaultHold) : null,
        tempo: tplEx.targetTempo ?? prevSet?.tempo ?? null,
        addedWeightKg:
          prevSet?.addedWeightKg != null
            ? prevSet.addedWeightKg
            : (tplEx.targetAddedWeightKg ?? 0),
        bandAssistance: bandCode,
        bandAssistanceKg: getBandKg(bandCode, prevSet?.bandAssistanceKg),
        leverageLevel: tplEx.targetLeverageLevel ?? prevSet?.leverageLevel ?? exercise.leverageOptions?.[0] ?? null,
        leverageFactor: tplEx.targetLeverageFactor ?? prevSet?.leverageFactor ?? 1.0,
        rir: baseRir,
        formQuality: 'clean',
        completed: false,
        notes: null,
        previousReferenceLabel: lastSets[idx] ? formatSetCompact(lastSets[idx]) : null,
      };
    });

    blocks.push({
      blockId: createLocalId(`blk_${tplEx.id}`),
      templateExerciseId: tplEx.id,
      exercise,
      restSeconds,
      targetDescription: `${adjustedSetsCount}×${targetMetricStr} @RIR ${baseRir.toFixed(1)}`,
      lastSessionSummary: lastSummary,
      autoRegNote,
      sets,
    });
  }

  return blocks;
}

/**
 * Converte blocos de treino em array plano `SetPerformanceInput` para o `FatigueEngine`.
 */
export function blocksToFatigueSetInputs(
  blocks: WorkingExerciseBlock[],
  onlyCompleted: boolean,
): Array<SetPerformanceInput & { orderIndex: number }> {
  const result: Array<SetPerformanceInput & { orderIndex: number }> = [];
  let order = 0;

  for (const block of blocks) {
    for (const set of block.sets) {
      if (onlyCompleted && !set.completed) continue;
      result.push({
        orderIndex: order,
        exercise: block.exercise,
        templateExerciseId: block.templateExerciseId ?? block.blockId,
        isWarmup: set.isWarmup,
        reps: set.reps,
        holdSeconds: set.holdSeconds,
        tempo: set.tempo,
        addedWeightKg: set.addedWeightKg,
        bandAssistance: set.bandAssistance,
        bandAssistanceKg: set.bandAssistanceKg,
        leverageLevel: set.leverageLevel,
        leverageFactor: set.leverageFactor,
        formQuality: set.formQuality,
        rir: set.rir,
      });
      order += 1;
    }
  }

  return result;
}

export function getMaxJointPain(discomfort: JointDiscomfortMap): number {
  let max = 0;
  for (const region of JOINT_REGIONS) {
    const val = discomfort[region];
    if (typeof val === 'number' && Number.isFinite(val) && val > max) {
      max = val;
    }
  }
  return max;
}

export function getTopJointUtilization(
  summary: DetailedSessionFatigueSummary,
): Array<{ region: JointRegion; pct: number; cost: number }> {
  return [...JOINT_REGIONS]
    .map((region) => ({
      region,
      pct: summary.budgetUtilizationPct.articularByRegion[region] ?? 0,
      cost: summary.articularCosts[region] ?? 0,
    }))
    .sort((a, b) => b.pct - a.pct);
}
