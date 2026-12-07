import {
  BAND_ASSISTANCE_KG_MAP,
  JOINT_REGIONS,
  computeSessionFatigue,
  type ArmType,
  type AthleteProfileContext,
  type BandAssistanceCode,
  type DetailedSessionFatigueSummary,
  type EffectiveExercise,
  type JointRegion,
  type MesocycleFocus,
  type MicrocycleFatigueInput,
  type MovementPattern,
  type SessionFatigueInput,
  type SetPerformanceInput,
  type SfrTier,
  type TemplateExerciseDefinition,
  type WorkoutTemplateDefinition,
} from '@/domain';

export const DAY_NAMES_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

export const DAY_NAMES_FULL_PT = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
] as const;

export const ARM_TYPE_BADGE_VARIANT: Record<ArmType, 'sa' | 'ba' | 'exp' | 'bal'> = {
  straight_arm: 'sa',
  bent_arm: 'ba',
  explosive: 'exp',
  balance: 'bal',
};

export interface BandOptionItem {
  value: Exclude<BandAssistanceCode, 'custom'>;
  label: string;
  shortLabel: string;
  kg: number;
}

export const BAND_ASSISTANCE_OPTIONS: BandOptionItem[] = [
  { value: 'none', label: 'Sem elástico (0 kg)', shortLabel: 'Livre', kg: BAND_ASSISTANCE_KG_MAP.none },
  {
    value: 'extra_light',
    label: 'Extra Leve (-5 kg)',
    shortLabel: '-5 kg',
    kg: BAND_ASSISTANCE_KG_MAP.extra_light,
  },
  { value: 'light', label: 'Leve (-10 kg)', shortLabel: '-10 kg', kg: BAND_ASSISTANCE_KG_MAP.light },
  {
    value: 'medium',
    label: 'Médio (-18 kg)',
    shortLabel: '-18 kg',
    kg: BAND_ASSISTANCE_KG_MAP.medium,
  },
  { value: 'heavy', label: 'Pesado (-28 kg)', shortLabel: '-28 kg', kg: BAND_ASSISTANCE_KG_MAP.heavy },
  {
    value: 'extra_heavy',
    label: 'Extra Pesado (-40 kg)',
    shortLabel: '-40 kg',
    kg: BAND_ASSISTANCE_KG_MAP.extra_heavy,
  },
];

export const RIR_STEPS = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4] as const;

export interface SfrTierVisualMeta {
  tier: SfrTier;
  label: string;
  rangeLabel: string;
  description: string;
  textClass: string;
  bgClass: string;
  borderClass: string;
  barColor: string;
}

export const SFR_TIER_META: Record<SfrTier, SfrTierVisualMeta> = {
  excellent: {
    tier: 'excellent',
    label: 'Excelente',
    rangeLabel: '≥ 1.00',
    description: 'Alto estímulo útil com desgaste articular e neural controlado.',
    textClass: 'text-[var(--status-safe-ink)]',
    bgClass: 'bg-[var(--status-safe-bg)]',
    borderClass: 'border-[var(--status-safe)]/40',
    barColor: '#22c55e',
  },
  sustainable: {
    tier: 'sustainable',
    label: 'Sustentável',
    rangeLabel: '0.80–0.99',
    description: 'Relação estímulo/fadiga saudável para blocos de força e skill.',
    textClass: 'text-[#38bdf8]',
    bgClass: 'bg-[#38bdf8]/15',
    borderClass: 'border-[#38bdf8]/40',
    barColor: '#38bdf8',
  },
  high_cost: {
    tier: 'high_cost',
    label: 'Custo Elevado',
    rangeLabel: '0.65–0.79',
    description: 'Custo tendíneo/neural elevado para o estímulo gerado — monitore RIR e ordem.',
    textClass: 'text-[var(--status-warning-ink)]',
    bgClass: 'bg-[var(--status-warning-bg)]',
    borderClass: 'border-[var(--status-warning)]/40',
    barColor: '#f59e0b',
  },
  critical: {
    tier: 'critical',
    label: 'Crítico',
    rangeLabel: '< 0.65',
    description: 'Excesso de fadiga neural/articular ou volume lixo para retorno marginal.',
    textClass: 'text-[var(--status-overload-ink)]',
    bgClass: 'bg-[var(--status-overload-bg)]',
    borderClass: 'border-[var(--status-overload)]/40',
    barColor: '#ef4444',
  },
};

export interface SensitivityVisualMeta {
  level: 'resilient' | 'normal' | 'sensitive' | 'protected';
  label: string;
  multiplierText: string;
  isElevated: boolean;
  badgeVariant: 'articular' | 'secondary' | 'warning' | 'overload';
  tooltip: string;
}

export function getSensitivityMeta(multiplier: number): SensitivityVisualMeta {
  if (multiplier >= 1.4) {
    return {
      level: 'protected',
      label: 'Protegida',
      multiplierText: `${multiplier.toFixed(2)}×`,
      isElevated: true,
      badgeVariant: 'overload',
      tooltip: `Sensibilidade Protegida (${multiplier.toFixed(2)}×): +50% no custo articular e alertas priorizados.`,
    };
  }
  if (multiplier >= 1.15) {
    return {
      level: 'sensitive',
      label: 'Sensível',
      multiplierText: `${multiplier.toFixed(2)}×`,
      isElevated: true,
      badgeVariant: 'warning',
      tooltip: `Sensibilidade Elevada (${multiplier.toFixed(2)}×): +25% no custo articular efetivo.`,
    };
  }
  if (multiplier <= 0.92) {
    return {
      level: 'resilient',
      label: 'Resiliente',
      multiplierText: `${multiplier.toFixed(2)}×`,
      isElevated: false,
      badgeVariant: 'articular',
      tooltip: `Região Resiliente (${multiplier.toFixed(2)}×): -15% no custo articular efetivo.`,
    };
  }
  return {
    level: 'normal',
    label: 'Normal',
    multiplierText: '1.00×',
    isElevated: false,
    badgeVariant: 'secondary',
    tooltip: 'Sensibilidade normal (1.00×).',
  };
}

export function formatRestSeconds(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function buildExerciseLookup(
  exercises: ReadonlyArray<EffectiveExercise>,
): Map<string, EffectiveExercise> {
  const map = new Map<string, EffectiveExercise>();
  for (const ex of exercises) {
    map.set(ex.id, ex);
    map.set(ex.slug, ex);
  }
  return map;
}

export function resolveEffectiveExercise(
  item: Pick<TemplateExerciseDefinition, 'exerciseId' | 'exerciseSlug'>,
  lookup: Map<string, EffectiveExercise>,
): EffectiveExercise | undefined {
  return (
    lookup.get(item.exerciseId) ??
    (item.exerciseSlug ? lookup.get(item.exerciseSlug) : undefined)
  );
}

/**
 * Converte um WorkoutTemplateDefinition no contrato SessionFatigueInput consumido
 * por FatigueEngine e AlertEngine.
 */
export function buildSessionFatigueInput(params: {
  template: WorkoutTemplateDefinition;
  exerciseLookup: Map<string, EffectiveExercise>;
  athlete: AthleteProfileContext;
  mesocycleFocus?: MesocycleFocus;
}): SessionFatigueInput {
  const { template, exerciseLookup, athlete, mesocycleFocus } = params;
  const sets: Array<SetPerformanceInput & { orderIndex: number }> = [];

  const ordered = [...template.exercises].sort((a, b) => a.orderIndex - b.orderIndex);

  for (let exIdx = 0; exIdx < ordered.length; exIdx += 1) {
    const item = ordered[exIdx];
    const exercise = resolveEffectiveExercise(item, exerciseLookup);
    if (!exercise) continue;

    const setCount = Math.max(1, Math.min(12, Math.round(item.targetSets || 1)));
    const isPrehabUnrated =
      exercise.movementPattern === 'mobility_prehab' &&
      item.targetRir == null &&
      item.targetRpe == null;

    let reps: number | null = null;
    if (exercise.metricType !== 'hold_seconds') {
      if (item.targetRepsMin != null && item.targetRepsMax != null) {
        reps = Math.round((item.targetRepsMin + item.targetRepsMax) / 2);
      } else {
        reps = item.targetRepsMin ?? item.targetRepsMax ?? 8;
      }
    }

    const holdSeconds =
      exercise.metricType === 'hold_seconds' || exercise.metricType === 'hybrid'
        ? (item.targetHoldSeconds ?? 10)
        : null;

    const bandCode = item.targetBandAssistance ?? 'none';
    const bandAssistanceKg =
      bandCode !== 'custom' ? BAND_ASSISTANCE_KG_MAP[bandCode] : 0;

    for (let s = 0; s < setCount; s += 1) {
      sets.push({
        exercise,
        templateExerciseId: item.id,
        orderIndex: exIdx,
        isWarmup: isPrehabUnrated,
        reps,
        holdSeconds,
        tempo: item.targetTempo ?? null,
        addedWeightKg: item.targetAddedWeightKg ?? 0,
        bandAssistance: bandCode,
        bandAssistanceKg,
        leverageLevel: item.targetLeverageLevel ?? null,
        leverageFactor: item.targetLeverageFactor ?? 1.0,
        formQuality: 'clean',
        rir: isPrehabUnrated ? 4.0 : (item.targetRir ?? (item.targetRpe == null ? 2.0 : null)),
        rpe: isPrehabUnrated ? 6.0 : (item.targetRpe ?? null),
      });
    }
  }

  return {
    sessionId: template.id,
    templateId: template.id,
    scheduledDayOfWeek: template.dayOfWeek ?? 1,
    mesocycleFocus,
    sets,
    athlete,
  };
}

export interface EvaluatedTemplateWeek {
  sessionInputs: SessionFatigueInput[];
  sessionSummariesById: Record<string, DetailedSessionFatigueSummary>;
  microcycleInput: MicrocycleFatigueInput;
}

export function buildMicrocycleEvaluationInputs(params: {
  templates: ReadonlyArray<WorkoutTemplateDefinition>;
  exerciseLookup: Map<string, EffectiveExercise>;
  athlete: AthleteProfileContext;
  mesocycleFocus?: MesocycleFocus;
}): EvaluatedTemplateWeek {
  const { templates, exerciseLookup, athlete, mesocycleFocus } = params;
  const sessionInputs: SessionFatigueInput[] = [];
  const sessionSummariesById: Record<string, DetailedSessionFatigueSummary> = {};
  const microSessions: MicrocycleFatigueInput['sessions'] = [];

  templates.forEach((tpl, idx) => {
    const input = buildSessionFatigueInput({
      template: tpl,
      exerciseLookup,
      athlete,
      mesocycleFocus,
    });
    const summary = computeSessionFatigue(input);
    const saPeakTendon = Math.max(
      summary.straightArmArticularByRegion.distal_biceps,
      summary.straightArmArticularByRegion.wrist,
      summary.straightArmArticularByRegion.elbow,
    );

    sessionInputs.push(input);
    sessionSummariesById[tpl.id] = summary;
    microSessions.push({
      sessionId: tpl.id,
      dayOfWeek: tpl.dayOfWeek ?? idx % 7,
      summary,
      hasHeavyStraightArm: saPeakTendon >= 4.0,
      highRpeSetCount: summary.highRpeSetCount,
    });
  });

  return {
    sessionInputs,
    sessionSummariesById,
    microcycleInput: {
      sessions: microSessions,
      athlete,
      mesocycleFocus,
    },
  };
}

export const DEMO_OVERLOAD_TEMPLATE_ID = 'demo-overload-session-a';

/**
 * Gera a "Demo Sobrecarga (Sessão A)" usando exercícios reais do catálogo
 * para demonstrar ao vivo: sobrecarga de distal_biceps (>100%), pico neural (SNC),
 * ordem subótima de skill após fadiga (SKILL_ORDER_FATIGUED) e baixo SFR.
 */
export function buildOverloadDemoTemplate(
  exerciseLookup: Map<string, EffectiveExercise>,
  mesocycleId?: string | null,
): WorkoutTemplateDefinition {
  const now = new Date().toISOString();

  const specs: Array<{
    id: string;
    slug: string;
    targetSets: number;
    targetRepsMin?: number | null;
    targetRepsMax?: number | null;
    targetHoldSeconds?: number | null;
    targetAddedWeightKg?: number;
    targetLeverageLevel?: string | null;
    targetLeverageFactor?: number;
    targetRir: number;
    restSeconds: number;
    notes: string;
  }> = [
    {
      id: 'demo-ex-1-weighted-dip',
      slug: 'weighted_dip',
      targetSets: 3,
      targetRepsMin: 5,
      targetRepsMax: 5,
      targetAddedWeightKg: 20,
      targetRir: 0.0,
      restSeconds: 180,
      notes: 'Intencionalmente 1º na sessão à falha (RIR 0) — drena SNC antes das skills.',
    },
    {
      id: 'demo-ex-2-straddle-planche',
      slug: 'straddle_planche_hold',
      targetSets: 3,
      targetHoldSeconds: 8,
      targetLeverageLevel: 'straddle',
      targetLeverageFactor: 1.05,
      targetRir: 1.0,
      restSeconds: 210,
      notes: 'Skill SA de altíssima demanda tendínea posicionada após fadiga neural.',
    },
    {
      id: 'demo-ex-3-back-lever',
      slug: 'back_lever_progression_hold',
      targetSets: 3,
      targetHoldSeconds: 10,
      targetLeverageLevel: 'adv_tuck',
      targetLeverageFactor: 1.0,
      targetRir: 2.0,
      restSeconds: 180,
      notes: 'Acúmulo extremo em bíceps distal + cotovelo na mesma sessão.',
    },
    {
      id: 'demo-ex-4-face-pull',
      slug: 'ring_face_pull_external_rot',
      targetSets: 3,
      targetRepsMin: 15,
      targetRepsMax: 15,
      targetRir: 3.0,
      restSeconds: 75,
      notes: 'Pré-hab escapular — mantém volume muscular moderado enquanto tendões/SNC estouram.',
    },
  ];

  const exercises: TemplateExerciseDefinition[] = [];
  specs.forEach((spec, idx) => {
    const ex = exerciseLookup.get(spec.slug);
    if (!ex) return;
    exercises.push({
      id: spec.id,
      templateId: DEMO_OVERLOAD_TEMPLATE_ID,
      exerciseId: ex.id,
      exerciseSlug: ex.slug,
      orderIndex: idx,
      targetSets: spec.targetSets,
      targetRepsMin: spec.targetRepsMin ?? null,
      targetRepsMax: spec.targetRepsMax ?? null,
      targetHoldSeconds: spec.targetHoldSeconds ?? null,
      targetTempo: null,
      targetLeverageLevel: spec.targetLeverageLevel ?? ex.leverageOptions?.[0] ?? null,
      targetLeverageFactor: spec.targetLeverageFactor ?? 1.0,
      targetAddedWeightKg: spec.targetAddedWeightKg ?? 0,
      targetBandAssistance: 'none',
      targetRir: spec.targetRir,
      targetRpe: Number((10 - spec.targetRir).toFixed(1)),
      restSeconds: spec.restSeconds,
      notes: spec.notes,
    });
  });

  return {
    id: DEMO_OVERLOAD_TEMPLATE_ID,
    mesocycleId: mesocycleId ?? null,
    name: 'Demo Sobrecarga — Sessão A',
    splitTag: 'SA-Demo',
    dayOfWeek: 1,
    notes:
      'Cenário demonstrativo de sobrecarga: bíceps distal acima do teto, pico neural (RIR 0) e skill SA fora de ordem.',
    version: 1,
    exercises,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
}

/**
 * Cria um TemplateExerciseDefinition padrão ao adicionar um exercício pelo Picker.
 */
export function createDefaultTemplateExercise(
  exercise: EffectiveExercise,
  templateId: string,
  orderIndex: number,
): TemplateExerciseDefinition {
  const isIso = exercise.metricType === 'hold_seconds';
  const isHybrid = exercise.metricType === 'hybrid';
  const isPrehab = exercise.movementPattern === 'mobility_prehab';
  const defaultRir = isPrehab ? 3.5 : 2.0;

  return {
    id: `tpl-ex-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    templateId,
    exerciseId: exercise.id,
    exerciseSlug: exercise.slug,
    orderIndex,
    targetSets: isPrehab ? 2 : 4,
    targetRepsMin: isIso ? null : isPrehab ? 12 : 6,
    targetRepsMax: isIso ? null : isPrehab ? 15 : 10,
    targetHoldSeconds: isIso || isHybrid ? 10 : null,
    targetTempo: null,
    targetLeverageLevel: exercise.leverageOptions?.[0] ?? null,
    targetLeverageFactor: 1.0,
    targetAddedWeightKg: 0,
    targetBandAssistance: 'none',
    targetRir: defaultRir,
    targetRpe: Number((10 - defaultRir).toFixed(1)),
    restSeconds: exercise.defaultRestSeconds ?? 150,
    notes: null,
  };
}

/**
 * Auto-ordena exercícios para proteger o SNC:
 * 1) Balance / Explosive / Straight-Arm com neural >= 1.2 (exigem SNC fresco)
 * 2) Demais Straight-Arm
 * 3) Bent-Arm compostos (ordenados por neuralStressFactor desc)
 * 4) Mobility / Prehab (preparação ou finalização — mantido no fim para não atrapalhar contagem ou mantido separado)
 */
export function autoSortExercisesForCns(
  exercises: ReadonlyArray<TemplateExerciseDefinition>,
  exerciseLookup: Map<string, EffectiveExercise>,
): TemplateExerciseDefinition[] {
  const rank = (item: TemplateExerciseDefinition): number => {
    const ex = resolveEffectiveExercise(item, exerciseLookup);
    if (!ex) return 50;
    if (ex.movementPattern === 'mobility_prehab') return 90;
    if (ex.armType === 'balance') return 10;
    if (ex.armType === 'explosive') return 15;
    if (ex.armType === 'straight_arm' && ex.neuralStressFactor >= 1.2) return 20;
    if (ex.armType === 'straight_arm') return 30;
    return 40 + Math.round((2 - ex.neuralStressFactor) * 10);
  };

  return [...exercises]
    .sort((a, b) => rank(a) - rank(b) || a.orderIndex - b.orderIndex)
    .map((ex, idx) => ({ ...ex, orderIndex: idx }));
}

export function getTopJointStressRegions(
  profile: Record<JointRegion, number>,
  limit = 2,
): Array<{ region: JointRegion; value: number }> {
  return JOINT_REGIONS.map((region) => ({ region, value: profile[region] ?? 0 }))
    .filter((entry) => entry.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);
}

export function formatLeverageLabel(raw: string): string {
  return raw
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getPatternShortColor(pattern: MovementPattern): string {
  switch (pattern) {
    case 'horizontal_push':
    case 'vertical_push':
      return 'text-[#60a5fa]';
    case 'horizontal_pull':
    case 'vertical_pull':
      return 'text-[#2dd4bf]';
    case 'legs':
      return 'text-[#c084fc]';
    case 'core_compression':
      return 'text-[#fbbf24]';
    case 'mobility_prehab':
      return 'text-[var(--text-secondary)]';
  }
}
