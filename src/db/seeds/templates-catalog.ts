import {
  FATIGUE_FORMULA_VERSION,
  JOINT_REGIONS,
  type AthleteProfileContext,
  type FatigueCeilings,
  type JointDiscomfortMap,
  type JointRegion,
  type JointSensitivityMap,
  type JointStressProfile,
  type MacrocycleDefinition,
  type MesocycleDefinition,
  type MesocycleFocus,
  type MicrocycleDefinition,
  type PatternLandmarks,
  type ReadinessLogRecord,
  type ResponsivenessStyle,
  type SetLogRecord,
  type SkillStatus,
  type TemplateExerciseDefinition,
  type TrainingAgeTier,
  type UserSkillProgressRecord,
  type WorkoutSessionRecord,
  type WorkoutTemplateDefinition,
} from '@/domain/types';
import { getExerciseBySlug } from './exercises-catalog';
import { SKILL_NODES_BY_SLUG, SKILL_NODES_SEED } from './skills-catalog';

export const DEMO_USER_ID = '00000000-0000-4000-8000-000000000001';

// ============================================================================
// 1. Helpers de Marcos e Tetos Padrão (01 Seções 4.2 e 4.3 — autossuficientes)
// ============================================================================

const BASE_LANDMARKS_BY_STYLE: Record<ResponsivenessStyle, PatternLandmarks> = {
  low_vol_high_int: {
    horizontal_push: { MEV: 4, MAV_low: 6, MAV_high: 8, MRV: 10 },
    vertical_push: { MEV: 4, MAV_low: 5, MAV_high: 7, MRV: 9 },
    horizontal_pull: { MEV: 5, MAV_low: 7, MAV_high: 9, MRV: 11 },
    vertical_pull: { MEV: 5, MAV_low: 7, MAV_high: 9, MRV: 11 },
    legs: { MEV: 4, MAV_low: 6, MAV_high: 8, MRV: 11 },
    core_compression: { MEV: 4, MAV_low: 6, MAV_high: 8, MRV: 12 },
    mobility_prehab: { MEV: 30, MAV_low: 40, MAV_high: 60, MRV: null },
  },
  moderate_hybrid: {
    horizontal_push: { MEV: 6, MAV_low: 9, MAV_high: 12, MRV: 15 },
    vertical_push: { MEV: 6, MAV_low: 8, MAV_high: 11, MRV: 14 },
    horizontal_pull: { MEV: 6, MAV_low: 10, MAV_high: 13, MRV: 16 },
    vertical_pull: { MEV: 6, MAV_low: 10, MAV_high: 13, MRV: 16 },
    legs: { MEV: 6, MAV_low: 9, MAV_high: 13, MRV: 16 },
    core_compression: { MEV: 6, MAV_low: 8, MAV_high: 12, MRV: 16 },
    mobility_prehab: { MEV: 30, MAV_low: 45, MAV_high: 60, MRV: null },
  },
  high_vol_controlled: {
    horizontal_push: { MEV: 8, MAV_low: 12, MAV_high: 16, MRV: 20 },
    vertical_push: { MEV: 8, MAV_low: 11, MAV_high: 15, MRV: 18 },
    horizontal_pull: { MEV: 8, MAV_low: 13, MAV_high: 17, MRV: 22 },
    vertical_pull: { MEV: 8, MAV_low: 13, MAV_high: 17, MRV: 22 },
    legs: { MEV: 8, MAV_low: 12, MAV_high: 17, MRV: 22 },
    core_compression: { MEV: 8, MAV_low: 10, MAV_high: 15, MRV: 20 },
    mobility_prehab: { MEV: 30, MAV_low: 45, MAV_high: 60, MRV: null },
  },
  high_freq_skill: {
    horizontal_push: { MEV: 6, MAV_low: 10, MAV_high: 14, MRV: 18 },
    vertical_push: { MEV: 6, MAV_low: 9, MAV_high: 13, MRV: 16 },
    horizontal_pull: { MEV: 6, MAV_low: 10, MAV_high: 15, MRV: 19 },
    vertical_pull: { MEV: 6, MAV_low: 10, MAV_high: 15, MRV: 19 },
    legs: { MEV: 4, MAV_low: 6, MAV_high: 10, MRV: 14 },
    core_compression: { MEV: 6, MAV_low: 10, MAV_high: 14, MRV: 18 },
    mobility_prehab: { MEV: 45, MAV_low: 60, MAV_high: 90, MRV: null },
  },
};

const TIER_VOLUME_MULT: Record<TrainingAgeTier, number> = {
  beginner: 0.8,
  intermediate: 1.0,
  advanced: 1.15,
};

const TIER_JOINT_MULT: Record<TrainingAgeTier, number> = {
  beginner: 0.75,
  intermediate: 1.0,
  advanced: 1.2,
};

const SYSTEMIC_CAPS_BY_STYLE: Record<
  ResponsivenessStyle,
  {
    sessionMuscularMax: number;
    weeklyMuscularMax: number;
    sessionNeuralMax: number;
    weeklyNeuralMax: number;
    minStraightArmRestHours: number;
  }
> = {
  low_vol_high_int: {
    sessionMuscularMax: 20,
    weeklyMuscularMax: 54,
    sessionNeuralMax: 28,
    weeklyNeuralMax: 72,
    minStraightArmRestHours: 48,
  },
  moderate_hybrid: {
    sessionMuscularMax: 24,
    weeklyMuscularMax: 74,
    sessionNeuralMax: 25,
    weeklyNeuralMax: 76,
    minStraightArmRestHours: 48,
  },
  high_vol_controlled: {
    sessionMuscularMax: 28,
    weeklyMuscularMax: 94,
    sessionNeuralMax: 22,
    weeklyNeuralMax: 70,
    minStraightArmRestHours: 48,
  },
  high_freq_skill: {
    sessionMuscularMax: 18,
    weeklyMuscularMax: 70,
    sessionNeuralMax: 19,
    weeklyNeuralMax: 80,
    minStraightArmRestHours: 48,
  },
};

const BASE_JOINT_CAPS: Record<JointRegion, { session: number; weekly: number }> = {
  distal_biceps: { session: 18, weekly: 42 },
  wrist: { session: 20, weekly: 50 },
  elbow: { session: 22, weekly: 54 },
  shoulder: { session: 26, weekly: 68 },
  scapula: { session: 24, weekly: 64 },
  lower_back: { session: 20, weekly: 52 },
  knee: { session: 24, weekly: 64 },
};

const JOINT_STYLE_MULT: Record<ResponsivenessStyle, Record<JointRegion, number>> = {
  low_vol_high_int: {
    distal_biceps: 1.0,
    wrist: 1.0,
    elbow: 1.0,
    shoulder: 1.0,
    scapula: 1.0,
    lower_back: 1.0,
    knee: 1.0,
  },
  moderate_hybrid: {
    distal_biceps: 1.0,
    wrist: 1.0,
    elbow: 1.0,
    shoulder: 1.05,
    scapula: 1.05,
    lower_back: 1.0,
    knee: 1.05,
  },
  high_vol_controlled: {
    distal_biceps: 1.0,
    wrist: 1.0,
    elbow: 1.0,
    shoulder: 1.05,
    scapula: 1.05,
    lower_back: 1.0,
    knee: 1.1,
  },
  high_freq_skill: {
    distal_biceps: 0.9,
    wrist: 1.05,
    elbow: 0.95,
    shoulder: 1.0,
    scapula: 1.05,
    lower_back: 0.95,
    knee: 1.0,
  },
};

export function buildDefaultVolumeLandmarks(
  style: ResponsivenessStyle,
  tier: TrainingAgeTier = 'intermediate',
): PatternLandmarks {
  const base = BASE_LANDMARKS_BY_STYLE[style];
  const mult = TIER_VOLUME_MULT[tier];
  const roundVal = (n: number) => Math.max(2, Math.min(30, Math.round(n * mult)));

  return {
    horizontal_push: {
      MEV: roundVal(base.horizontal_push.MEV),
      MAV_low: roundVal(base.horizontal_push.MAV_low),
      MAV_high: roundVal(base.horizontal_push.MAV_high),
      MRV: roundVal(base.horizontal_push.MRV ?? 15),
    },
    vertical_push: {
      MEV: roundVal(base.vertical_push.MEV),
      MAV_low: roundVal(base.vertical_push.MAV_low),
      MAV_high: roundVal(base.vertical_push.MAV_high),
      MRV: roundVal(base.vertical_push.MRV ?? 14),
    },
    horizontal_pull: {
      MEV: roundVal(base.horizontal_pull.MEV),
      MAV_low: roundVal(base.horizontal_pull.MAV_low),
      MAV_high: roundVal(base.horizontal_pull.MAV_high),
      MRV: roundVal(base.horizontal_pull.MRV ?? 16),
    },
    vertical_pull: {
      MEV: roundVal(base.vertical_pull.MEV),
      MAV_low: roundVal(base.vertical_pull.MAV_low),
      MAV_high: roundVal(base.vertical_pull.MAV_high),
      MRV: roundVal(base.vertical_pull.MRV ?? 16),
    },
    legs: {
      MEV: roundVal(base.legs.MEV),
      MAV_low: roundVal(base.legs.MAV_low),
      MAV_high: roundVal(base.legs.MAV_high),
      MRV: roundVal(base.legs.MRV ?? 16),
    },
    core_compression: {
      MEV: roundVal(base.core_compression.MEV),
      MAV_low: roundVal(base.core_compression.MAV_low),
      MAV_high: roundVal(base.core_compression.MAV_high),
      MRV: roundVal(base.core_compression.MRV ?? 16),
    },
    mobility_prehab: { ...base.mobility_prehab },
  };
}

export function buildDefaultFatigueCeilings(
  style: ResponsivenessStyle,
  tier: TrainingAgeTier = 'intermediate',
): FatigueCeilings {
  const sys = SYSTEMIC_CAPS_BY_STYLE[style];
  const jointTierMult = TIER_JOINT_MULT[tier];
  const styleJointMult = JOINT_STYLE_MULT[style];

  const sessionJointMaxByRegion = {} as Record<JointRegion, number>;
  const weeklyJointMaxByRegion = {} as Record<JointRegion, number>;

  for (const region of JOINT_REGIONS) {
    sessionJointMaxByRegion[region] = Number(
      (BASE_JOINT_CAPS[region].session * styleJointMult[region] * jointTierMult).toFixed(1),
    );
    weeklyJointMaxByRegion[region] = Number(
      (BASE_JOINT_CAPS[region].weekly * styleJointMult[region] * jointTierMult).toFixed(1),
    );
  }

  return {
    sessionMuscularMax: sys.sessionMuscularMax,
    weeklyMuscularMax: sys.weeklyMuscularMax,
    sessionNeuralMax: sys.sessionNeuralMax,
    weeklyNeuralMax: sys.weeklyNeuralMax,
    sessionJointMaxByRegion,
    weeklyJointMaxByRegion,
    minStraightArmRestHours: tier === 'beginner' ? 72 : sys.minStraightArmRestHours,
  };
}

// ============================================================================
// 2. Presets dos 5 Tipos de Mesociclo (02 Seção 3.3)
// ============================================================================

export interface MesocyclePresetSeed {
  focus: MesocycleFocus;
  name: string;
  typicalWeeksMin: number;
  typicalWeeksMax: number;
  defaultWeeks: number;
  volumeTargetSummary: string;
  targetRirMin: number;
  targetRirMax: number;
  targetRpeMin: number;
  targetRpeMax: number;
  repHoldRangeSummary: string;
  saRatioPct: number;
  baRatioPct: number;
  fatigueEngineModifier: string;
  exitCriteria: string;
  accentColor: string;
}

export const MESOCYCLE_PRESETS_SEED: MesocyclePresetSeed[] = [
  {
    focus: 'accumulation_hypertrophy',
    name: 'Acúmulo / Hipertrofia',
    typicalWeeksMin: 5,
    typicalWeeksMax: 7,
    defaultWeeks: 6,
    volumeTargetSummary: 'MEV (S1) → MRV (S5–6)',
    targetRirMin: 1.0,
    targetRirMax: 2.5,
    targetRpeMin: 7.5,
    targetRpeMax: 9.0,
    repHoldRangeSummary: '6–15 reps / 15–30s (alavanca moderada)',
    saRatioPct: 20,
    baRatioPct: 80,
    fatigueEngineModifier: 'Teto muscular +10%; alerta precoce se neural > 75% do teto',
    exitCriteria: 'Fadiga próxima ao MRV ou queda de prontidão → deload_resensitization',
    accentColor: '#3B82F6',
  },
  {
    focus: 'strength_intensification',
    name: 'Força / Intensificação',
    typicalWeeksMin: 4,
    typicalWeeksMax: 6,
    defaultWeeks: 5,
    volumeTargetSummary: 'MEV a MAV-baixo (65–80% do pico)',
    targetRirMin: 0.5,
    targetRirMax: 2.0,
    targetRpeMin: 8.0,
    targetRpeMax: 9.5,
    repHoldRangeSummary: '1–6 reps (+kg) / 5–10s (alavanca alta)',
    saRatioPct: 40,
    baRatioPct: 60,
    fatigueEngineModifier: 'Teto neural +10%; alerta rígido em articular se > 85%',
    exitCriteria:
      'Platô de carga/alavanca por 2 sessões ou SNC saturado → consolidation_peaking ou deload',
    accentColor: '#EF4444',
  },
  {
    focus: 'skill_acquisition',
    name: 'Aquisição de Skill',
    typicalWeeksMin: 4,
    typicalWeeksMax: 6,
    defaultWeeks: 6,
    volumeTargetSummary: 'MEV a MAV-médio',
    targetRirMin: 2.0,
    targetRirMax: 3.0,
    targetRpeMin: 7.0,
    targetRpeMax: 8.0,
    repHoldRangeSummary: '4–10s limpos / 2–5 reps técnicas',
    saRatioPct: 50,
    baRatioPct: 50,
    fatigueEngineModifier: 'Alerta de falha técnica se RIR < 1.5 em straight_arm/balance',
    exitCriteria: 'Consistência técnica ≥ 85% das séries limpas → strength_intensification',
    accentColor: '#A855F7',
  },
  {
    focus: 'consolidation_peaking',
    name: 'Consolidação / Peaking',
    typicalWeeksMin: 3,
    typicalWeeksMax: 4,
    defaultWeeks: 4,
    volumeTargetSummary: 'MEV (queda gradual de 25–35% no volume)',
    targetRirMin: 0.0,
    targetRirMax: 1.5,
    targetRpeMin: 8.5,
    targetRpeMax: 10.0,
    repHoldRangeSummary: '1–3RM (+kg) / Max Hold de validação',
    saRatioPct: 45,
    baRatioPct: 55,
    fatigueEngineModifier: 'Reduz teto muscular (-25%) para manter frescor neural',
    exitCriteria: 'Testes de PR e desbloqueio na Skill Tree concluídos → deload_resensitization',
    accentColor: '#F59E0B',
  },
  {
    focus: 'deload_resensitization',
    name: 'Deload / Ressensibilização',
    typicalWeeksMin: 1,
    typicalWeeksMax: 2,
    defaultWeeks: 1,
    volumeTargetSummary: '45–60% do volume do bloco anterior (< MEV)',
    targetRirMin: 3.5,
    targetRirMax: 4.0,
    targetRpeMin: 6.0,
    targetRpeMax: 6.5,
    repHoldRangeSummary: 'Manter cargas/alavancas leves ou moderadas',
    saRatioPct: 15,
    baRatioPct: 85,
    fatigueEngineModifier: 'Alerta imediato se qualquer série exceder RPE 7.5',
    exitCriteria: 'Prontidão R_pre ≥ 80 e dor articular ≤ 1/10 por 3 dias seguidos → novo bloco',
    accentColor: '#14B8A6',
  },
];

// ============================================================================
// 3. Os 4 Templates Completos por Perfil (02 Seção 4)
// ============================================================================

export interface SeedWorkoutTemplate extends WorkoutTemplateDefinition {
  responsivenessStyle: ResponsivenessStyle;
  splitSlug: string;
  splitName: string;
}

export interface TemplateSplitPreset {
  id: string;
  slug: string;
  name: string;
  responsivenessStyle: ResponsivenessStyle;
  daysPerWeek: number;
  summary: string;
  templates: SeedWorkoutTemplate[];
}

interface RawTemplateEx {
  slug: string;
  sets: number;
  repsMin?: number;
  repsMax?: number;
  holdSeconds?: number;
  tempo?: string;
  addedWeightKg?: number;
  leverageLevel?: string;
  rir?: number | null;
  restSeconds: number;
  notes?: string;
}

let templateExerciseSeq = 1;
function makeTemplateExerciseId(): string {
  const id = `31000000-0000-4000-8000-${String(templateExerciseSeq).padStart(12, '0')}`;
  templateExerciseSeq += 1;
  return id;
}

let templateSeq = 1;
function makeTemplateId(): string {
  const id = `30000000-0000-4000-8000-${String(templateSeq).padStart(12, '0')}`;
  templateSeq += 1;
  return id;
}

function buildTemplate(params: {
  responsivenessStyle: ResponsivenessStyle;
  splitSlug: string;
  splitName: string;
  name: string;
  splitTag: string;
  dayOfWeek: number;
  notes: string;
  exercises: RawTemplateEx[];
}): SeedWorkoutTemplate {
  const templateId = makeTemplateId();

  const exercises: TemplateExerciseDefinition[] = params.exercises.map((item, idx) => {
    const ex = getExerciseBySlug(item.slug);
    if (!ex) {
      throw new Error(`Invalid exerciseSlug "${item.slug}" in template "${params.name}"`);
    }
    const targetRir = item.rir === undefined ? 2.0 : item.rir;
    const targetRpe = targetRir === null ? null : Number((10 - targetRir).toFixed(1));

    return {
      id: makeTemplateExerciseId(),
      templateId,
      exerciseId: ex.id,
      exerciseSlug: ex.slug,
      orderIndex: idx,
      supersetGroup: null,
      targetSets: item.sets,
      targetRepsMin: item.repsMin ?? null,
      targetRepsMax: item.repsMax ?? null,
      targetHoldSeconds: item.holdSeconds ?? null,
      targetTempo: item.tempo ?? null,
      targetLeverageLevel: item.leverageLevel ?? null,
      targetLeverageFactor: 1.0,
      targetAddedWeightKg: item.addedWeightKg ?? null,
      targetBandAssistance: 'none',
      targetRpe,
      targetRir,
      restSeconds: item.restSeconds,
      notes: item.notes ?? null,
    };
  });

  return {
    id: templateId,
    userId: DEMO_USER_ID,
    mesocycleId: null,
    name: params.name,
    splitTag: params.splitTag,
    dayOfWeek: params.dayOfWeek,
    notes: params.notes,
    version: 1,
    exercises,
    responsivenessStyle: params.responsivenessStyle,
    splitSlug: params.splitSlug,
    splitName: params.splitName,
  };
}

// --- Split 1: SA / BA (low_vol_high_int — 4×/sem) ---
const SA_BA_TEMPLATES: SeedWorkoutTemplate[] = [
  buildTemplate({
    responsivenessStyle: 'low_vol_high_int',
    splitSlug: 'sa_ba_4x',
    splitName: 'SA / BA (4×/sem)',
    name: 'SA-1 — Straight-Arm + Equilíbrio',
    splitTag: 'SA',
    dayOfWeek: 1, // Seg
    notes: 'Alta alavanca em braço esticado com descanso neural completo (~50 min).',
    exercises: [
      { slug: 'wrist_prep_conditioning', sets: 2, repsMin: 12, repsMax: 12, rir: null, restSeconds: 45, notes: 'Pré-hab obrigatória de punhos' },
      { slug: 'freestanding_handstand', sets: 4, holdSeconds: 30, rir: 2.0, restSeconds: 120, notes: 'Equilíbrio com SNC fresco' },
      { slug: 'adv_tuck_planche_hold', sets: 4, holdSeconds: 10, leverageLevel: 'adv_tuck', rir: 1.0, restSeconds: 240, notes: 'Skill SA Push prioritária' },
      { slug: 'adv_tuck_front_lever_hold', sets: 4, holdSeconds: 10, leverageLevel: 'adv_tuck', rir: 1.0, restSeconds: 240, notes: 'Skill SA Pull antagonista' },
      { slug: 'l_sit_floor_parallettes', sets: 3, holdSeconds: 15, leverageLevel: 'floor_full', rir: 1.5, restSeconds: 150, notes: 'Compressão isométrica' },
    ],
  }),
  buildTemplate({
    responsivenessStyle: 'low_vol_high_int',
    splitSlug: 'sa_ba_4x',
    splitName: 'SA / BA (4×/sem)',
    name: 'BA-1 + Legs — Força Lastrada',
    splitTag: 'BA',
    dayOfWeek: 2, // Ter
    notes: 'Compostos pesados em braço flexionado + força unilateral de pernas (~55 min).',
    exercises: [
      { slug: 'scapular_pulls_and_pushes', sets: 2, repsMin: 10, repsMax: 10, rir: null, restSeconds: 45, notes: 'Ativação escapular' },
      { slug: 'weighted_pull_up', sets: 3, repsMin: 4, repsMax: 6, addedWeightKg: 20, rir: 1.0, restSeconds: 240, notes: 'Composto principal pesado' },
      { slug: 'weighted_dip', sets: 3, repsMin: 4, repsMax: 6, addedWeightKg: 25, rir: 1.0, restSeconds: 240, notes: 'Composto antagonista pesado' },
      { slug: 'pseudo_planche_push_up', sets: 2, repsMin: 6, repsMax: 8, rir: 1.0, restSeconds: 180, notes: 'Transferência BA para Planche' },
      { slug: 'pistol_squat', sets: 3, repsMin: 5, repsMax: 6, addedWeightKg: 10, rir: 1.5, restSeconds: 180, notes: 'Força unilateral de pernas' },
      { slug: 'ring_face_pull_external_rot', sets: 2, repsMin: 12, repsMax: 12, rir: 2.5, restSeconds: 90, notes: 'Saúde de ombro/escápula' },
    ],
  }),
  buildTemplate({
    responsivenessStyle: 'low_vol_high_int',
    splitSlug: 'sa_ba_4x',
    splitName: 'SA / BA (4×/sem)',
    name: 'SA-2 — Straight-Arm Dinâmico + Core',
    splitTag: 'SA',
    dayOfWeek: 4, // Qui
    notes: 'Segunda exposição SA após ≥ 72h de recuperação tendínea (~50 min).',
    exercises: [
      { slug: 'wrist_prep_conditioning', sets: 2, repsMin: 12, repsMax: 12, rir: null, restSeconds: 45, notes: 'Pré-hab obrigatória de punhos' },
      { slug: 'freestanding_handstand', sets: 4, holdSeconds: 30, rir: 2.0, restSeconds: 120, notes: 'Equilíbrio com SNC fresco' },
      { slug: 'tuck_planche_hold', sets: 4, holdSeconds: 12, leverageLevel: 'tuck', rir: 1.0, restSeconds: 240, notes: 'Consolidação de tempo em Planche' },
      { slug: 'front_lever_raises', sets: 3, repsMin: 5, repsMax: 5, leverageLevel: 'adv_tuck', rir: 1.0, restSeconds: 240, notes: 'Pulls de braço esticado' },
      { slug: 'dragon_flag', sets: 3, repsMin: 5, repsMax: 5, tempo: '3-1-1-0', rir: 1.5, restSeconds: 150, notes: 'Tensão corporal total' },
    ],
  }),
  buildTemplate({
    responsivenessStyle: 'low_vol_high_int',
    splitSlug: 'sa_ba_4x',
    splitName: 'SA / BA (4×/sem)',
    name: 'BA-2 + Legs — Push Prioritário',
    splitTag: 'BA',
    dayOfWeek: 5, // Sex
    notes: 'Alternância de ordem nos compostos lastrados + cadeia posterior (~55 min).',
    exercises: [
      { slug: 'scapular_pulls_and_pushes', sets: 2, repsMin: 10, repsMax: 10, rir: null, restSeconds: 45, notes: 'Ativação escapular' },
      { slug: 'weighted_dip', sets: 3, repsMin: 4, repsMax: 6, addedWeightKg: 25, rir: 1.0, restSeconds: 240, notes: 'Composto principal pesado' },
      { slug: 'weighted_pull_up', sets: 3, repsMin: 4, repsMax: 6, addedWeightKg: 20, rir: 1.0, restSeconds: 240, notes: 'Composto antagonista pesado' },
      { slug: 'tuck_front_lever_row', sets: 2, repsMin: 6, repsMax: 8, rir: 1.0, restSeconds: 180, notes: 'Transferência BA para Front Lever' },
      { slug: 'nordic_hamstring_curl', sets: 3, repsMin: 5, repsMax: 6, tempo: '4-0-1-0', rir: 1.5, restSeconds: 180, notes: 'Força excêntrica de posteriores' },
      { slug: 'ring_face_pull_external_rot', sets: 2, repsMin: 12, repsMax: 12, rir: 2.5, restSeconds: 90, notes: 'Saúde de ombro/escápula' },
    ],
  }),
];

// --- Split 2: Upper / Lower (moderate_hybrid — 4×/sem) ---
const UPPER_LOWER_TEMPLATES: SeedWorkoutTemplate[] = [
  buildTemplate({
    responsivenessStyle: 'moderate_hybrid',
    splitSlug: 'upper_lower_4x',
    splitName: 'Upper / Lower (4×/sem)',
    name: 'Upper A — Planche & Pull Lastrado',
    splitTag: 'Upper',
    dayOfWeek: 1, // Seg
    notes: 'Foco em Tuck Planche + Barra Fixa Lastrada com equilíbrio nos 3 eixos (~60 min).',
    exercises: [
      { slug: 'wrist_prep_conditioning', sets: 2, repsMin: 10, repsMax: 10, rir: null, restSeconds: 45, notes: 'Pré-hab de punhos' },
      { slug: 'tuck_planche_hold', sets: 4, holdSeconds: 12, leverageLevel: 'tuck', rir: 2.0, restSeconds: 180, notes: 'Skill SA prioritária' },
      { slug: 'weighted_pull_up', sets: 4, repsMin: 6, repsMax: 6, addedWeightKg: 17.5, rir: 2.0, restSeconds: 180, notes: 'Força vertical lastrada' },
      { slug: 'ring_dip_rto', sets: 3, repsMin: 8, repsMax: 10, rir: 2.0, restSeconds: 150, notes: 'Empurrar vertical em argolas' },
      { slug: 'tuck_front_lever_row', sets: 3, repsMin: 8, repsMax: 8, rir: 2.0, restSeconds: 150, notes: 'Remada específica de Front Lever' },
      { slug: 'ring_face_pull_external_rot', sets: 3, repsMin: 12, repsMax: 12, rir: 2.5, restSeconds: 90, notes: 'Equilíbrio posterior de ombro' },
    ],
  }),
  buildTemplate({
    responsivenessStyle: 'moderate_hybrid',
    splitSlug: 'upper_lower_4x',
    splitName: 'Upper / Lower (4×/sem)',
    name: 'Lower A + Core — Pistol & Compressão',
    splitTag: 'Lower',
    dayOfWeek: 2, // Ter
    notes: 'Alinhamento de Handstand + força unilateral de membros inferiores (~45 min).',
    exercises: [
      { slug: 'chest_to_wall_handstand', sets: 4, holdSeconds: 30, leverageLevel: 'ctw_10cm', rir: 2.5, restSeconds: 90, notes: 'Alinhamento invertido' },
      { slug: 'pistol_squat', sets: 4, repsMin: 6, repsMax: 8, addedWeightKg: 8, rir: 2.0, restSeconds: 150, notes: 'Força unilateral de pernas' },
      { slug: 'nordic_hamstring_curl', sets: 3, repsMin: 6, repsMax: 8, tempo: '4-0-1-0', rir: 2.0, restSeconds: 150, notes: 'Cadeia posterior' },
      { slug: 'bulgarian_split_squat', sets: 3, repsMin: 10, repsMax: 10, rir: 2.0, restSeconds: 120, notes: 'Hipertrofia unilateral' },
      { slug: 'hanging_leg_raise_toes_to_bar', sets: 3, repsMin: 10, repsMax: 10, rir: 2.0, restSeconds: 90, notes: 'Core dinâmico na barra' },
      { slug: 'seated_pike_straddle_compression', sets: 3, repsMin: 10, repsMax: 10, rir: 3.0, restSeconds: 90, notes: 'Compressão ativa para L/V-Sit' },
    ],
  }),
  buildTemplate({
    responsivenessStyle: 'moderate_hybrid',
    splitSlug: 'upper_lower_4x',
    splitName: 'Upper / Lower (4×/sem)',
    name: 'Upper B — Front Lever & Push Lastrado',
    splitTag: 'Upper',
    dayOfWeek: 4, // Qui
    notes: 'Foco em Adv. Tuck Front Lever + Weighted Dip + HSPU (~60 min).',
    exercises: [
      { slug: 'scapular_pulls_and_pushes', sets: 2, repsMin: 10, repsMax: 10, rir: null, restSeconds: 45, notes: 'Ativação escapular' },
      { slug: 'adv_tuck_front_lever_hold', sets: 4, holdSeconds: 10, leverageLevel: 'adv_tuck', rir: 2.0, restSeconds: 180, notes: 'Skill SA Pull prioritária' },
      { slug: 'weighted_dip', sets: 4, repsMin: 6, repsMax: 6, addedWeightKg: 20, rir: 2.0, restSeconds: 180, notes: 'Força vertical de empurrar' },
      { slug: 'wall_hspu_chest_to_wall', sets: 3, repsMin: 5, repsMax: 6, rir: 2.0, restSeconds: 180, notes: 'Força overhead estrita' },
      { slug: 'archer_ring_row', sets: 3, repsMin: 8, repsMax: 8, rir: 2.0, restSeconds: 120, notes: 'Remada unilateral nas argolas' },
      { slug: 'pseudo_planche_push_up', sets: 3, repsMin: 8, repsMax: 8, rir: 2.0, restSeconds: 150, notes: 'Empurrar horizontal específico' },
    ],
  }),
  buildTemplate({
    responsivenessStyle: 'moderate_hybrid',
    splitSlug: 'upper_lower_4x',
    splitName: 'Upper / Lower (4×/sem)',
    name: 'Lower B + Handstand — Shrimp & L-Sit',
    splitTag: 'Lower',
    dayOfWeek: 5, // Sex
    notes: 'Equilíbrio livre de Handstand + força de pernas + L-Sit e pré-hab tendíneo (~45 min).',
    exercises: [
      { slug: 'freestanding_handstand', sets: 4, holdSeconds: 30, rir: 2.5, restSeconds: 90, notes: 'Prática livre com SNC fresco' },
      { slug: 'shrimp_squat', sets: 4, repsMin: 6, repsMax: 8, rir: 2.0, restSeconds: 150, notes: 'Agachamento unilateral' },
      { slug: 'single_leg_rdl_weighted', sets: 4, repsMin: 10, repsMax: 10, addedWeightKg: 12, rir: 2.0, restSeconds: 120, notes: 'Hip hinge unilateral' },
      { slug: 'sissy_squat', sets: 3, repsMin: 12, repsMax: 12, rir: 2.0, restSeconds: 120, notes: 'Controle excêntrico de quadríceps' },
      { slug: 'l_sit_floor_parallettes', sets: 4, holdSeconds: 15, leverageLevel: 'floor_full', rir: 2.0, restSeconds: 90, notes: 'Sustentação de L-Sit' },
      { slug: 'german_hang_skin_the_cat', sets: 2, holdSeconds: 25, rir: 3.0, restSeconds: 90, notes: 'Condicionamento tendíneo (sem conflito SA)' },
    ],
  }),
];

// --- Split 3: Push / Pull / Legs (high_vol_controlled — 6×/sem) ---
const PPL_TEMPLATES: SeedWorkoutTemplate[] = [
  buildTemplate({
    responsivenessStyle: 'high_vol_controlled',
    splitSlug: 'ppl_6x',
    splitName: 'Push / Pull / Legs (6×/sem)',
    name: 'Push 1 — Skill SA + Força',
    splitTag: 'Push',
    dayOfWeek: 1, // Seg
    notes: 'Sessão Push com alavanca SA principal e volume controlado em RIR 2.0–2.5.',
    exercises: [
      { slug: 'wrist_prep_conditioning', sets: 2, repsMin: 12, repsMax: 12, rir: null, restSeconds: 45 },
      { slug: 'tuck_planche_hold', sets: 4, holdSeconds: 12, leverageLevel: 'tuck', rir: 2.5, restSeconds: 150 },
      { slug: 'weighted_dip', sets: 4, repsMin: 8, repsMax: 8, addedWeightKg: 15, rir: 2.0, restSeconds: 150 },
      { slug: 'pseudo_planche_push_up', sets: 4, repsMin: 10, repsMax: 10, rir: 2.5, restSeconds: 120 },
      { slug: 'ring_push_up_rto', sets: 3, repsMin: 12, repsMax: 12, rir: 2.5, restSeconds: 105 },
      { slug: 'l_sit_floor_parallettes', sets: 3, holdSeconds: 15, rir: 2.5, restSeconds: 90 },
    ],
  }),
  buildTemplate({
    responsivenessStyle: 'high_vol_controlled',
    splitSlug: 'ppl_6x',
    splitName: 'Push / Pull / Legs (6×/sem)',
    name: 'Pull 1 — Skill SA + Força',
    splitTag: 'Pull',
    dayOfWeek: 2, // Ter
    notes: 'Sessão Pull com Front Lever + Barra Fixa Lastrada e alto SFR.',
    exercises: [
      { slug: 'scapular_pulls_and_pushes', sets: 2, repsMin: 12, repsMax: 12, rir: null, restSeconds: 45 },
      { slug: 'adv_tuck_front_lever_hold', sets: 4, holdSeconds: 10, leverageLevel: 'adv_tuck', rir: 2.5, restSeconds: 150 },
      { slug: 'weighted_pull_up', sets: 4, repsMin: 8, repsMax: 8, addedWeightKg: 12.5, rir: 2.0, restSeconds: 150 },
      { slug: 'tuck_front_lever_row', sets: 4, repsMin: 8, repsMax: 10, rir: 2.5, restSeconds: 120 },
      { slug: 'australian_ring_row', sets: 4, repsMin: 12, repsMax: 15, rir: 2.5, restSeconds: 105 },
      { slug: 'ring_face_pull_external_rot', sets: 3, repsMin: 15, repsMax: 15, rir: 3.0, restSeconds: 90 },
    ],
  }),
  buildTemplate({
    responsivenessStyle: 'high_vol_controlled',
    splitSlug: 'ppl_6x',
    splitName: 'Push / Pull / Legs (6×/sem)',
    name: 'Legs 1 + Handstand',
    splitTag: 'Legs',
    dayOfWeek: 3, // Qua
    notes: 'Equilíbrio livre + volume estrutural unilateral de membros inferiores.',
    exercises: [
      { slug: 'freestanding_handstand', sets: 4, holdSeconds: 25, rir: 2.5, restSeconds: 90 },
      { slug: 'pistol_squat', sets: 4, repsMin: 8, repsMax: 8, rir: 2.5, restSeconds: 120 },
      { slug: 'nordic_hamstring_curl', sets: 4, repsMin: 6, repsMax: 8, tempo: '4-0-1-0', rir: 2.5, restSeconds: 120 },
      { slug: 'sissy_squat', sets: 4, repsMin: 12, repsMax: 12, rir: 2.5, restSeconds: 105 },
      { slug: 'hanging_leg_raise_toes_to_bar', sets: 4, repsMin: 10, repsMax: 10, rir: 2.5, restSeconds: 90 },
    ],
  }),
  buildTemplate({
    responsivenessStyle: 'high_vol_controlled',
    splitSlug: 'ppl_6x',
    splitName: 'Push / Pull / Legs (6×/sem)',
    name: 'Push 2 — Hipertrofia Controlada',
    splitTag: 'Push',
    dayOfWeek: 4, // Qui
    notes: 'Menor pico articular SA (Planche Lean) + alto volume hipertrófico em BA.',
    exercises: [
      { slug: 'wrist_prep_conditioning', sets: 2, repsMin: 12, repsMax: 12, rir: null, restSeconds: 45 },
      { slug: 'planche_lean', sets: 3, holdSeconds: 20, leverageLevel: 'lean_15cm', rir: 2.5, restSeconds: 150 },
      { slug: 'pike_push_up_elevated', sets: 4, repsMin: 10, repsMax: 10, rir: 2.5, restSeconds: 150 },
      { slug: 'ring_dip_rto', sets: 4, repsMin: 10, repsMax: 10, rir: 2.5, restSeconds: 120 },
      { slug: 'archer_push_up', sets: 4, repsMin: 8, repsMax: 8, rir: 3.0, restSeconds: 105 },
      { slug: 'push_up_standard', sets: 3, repsMin: 15, repsMax: 20, tempo: '3-1-1-0', rir: 2.5, restSeconds: 90 },
    ],
  }),
  buildTemplate({
    responsivenessStyle: 'high_vol_controlled',
    splitSlug: 'ppl_6x',
    splitName: 'Push / Pull / Legs (6×/sem)',
    name: 'Pull 2 — Hipertrofia Controlada',
    splitTag: 'Pull',
    dayOfWeek: 5, // Sex
    notes: 'Volume estrutural de costas/bíceps + condicionamento leve do tendão distal.',
    exercises: [
      { slug: 'scapular_pulls_and_pushes', sets: 2, repsMin: 12, repsMax: 12, rir: null, restSeconds: 45 },
      { slug: 'tuck_front_lever_hold', sets: 3, holdSeconds: 15, leverageLevel: 'tuck', rir: 2.5, restSeconds: 150 },
      { slug: 'chin_up_supinated', sets: 4, repsMin: 10, repsMax: 10, rir: 2.5, restSeconds: 150 },
      { slug: 'archer_ring_row', sets: 4, repsMin: 10, repsMax: 10, rir: 2.5, restSeconds: 120 },
      { slug: 'pull_up_pronated', sets: 3, repsMin: 10, repsMax: 10, tempo: '2-1-1-0', rir: 3.0, restSeconds: 105 },
      { slug: 'biceps_tendon_rto_eccentric_curl', sets: 2, repsMin: 8, repsMax: 8, tempo: '4-0-1-0', rir: 3.0, restSeconds: 90 },
    ],
  }),
  buildTemplate({
    responsivenessStyle: 'high_vol_controlled',
    splitSlug: 'ppl_6x',
    splitName: 'Push / Pull / Legs (6×/sem)',
    name: 'Legs 2 + Alinhamento',
    splitTag: 'Legs',
    dayOfWeek: 6, // Sáb
    notes: 'Alinhamento na parede + volume complementar de pernas e compressão ativa.',
    exercises: [
      { slug: 'chest_to_wall_handstand', sets: 4, holdSeconds: 35, rir: 2.5, restSeconds: 90 },
      { slug: 'bulgarian_split_squat', sets: 4, repsMin: 12, repsMax: 12, rir: 2.5, restSeconds: 120 },
      { slug: 'single_leg_rdl_weighted', sets: 4, repsMin: 12, repsMax: 12, addedWeightKg: 10, rir: 2.5, restSeconds: 120 },
      { slug: 'shrimp_squat', sets: 4, repsMin: 8, repsMax: 8, rir: 2.5, restSeconds: 105 },
      { slug: 'seated_pike_straddle_compression', sets: 4, repsMin: 12, repsMax: 12, rir: 2.5, restSeconds: 90 },
    ],
  }),
];

// --- Split 4: Full Body Submáximo (high_freq_skill — 5×/sem) ---
function createFullBodyA(dayOfWeek: number, label: string): SeedWorkoutTemplate {
  return buildTemplate({
    responsivenessStyle: 'high_freq_skill',
    splitSlug: 'full_body_5x',
    splitName: 'Full Body Skill-First (5×/sem)',
    name: `Full Body A (${label})`,
    splitTag: 'FullBody',
    dayOfWeek,
    notes: 'Alta frequência submáxima (RIR 2.5–3.0) com baixíssima fadiga residual (~45 min).',
    exercises: [
      { slug: 'wrist_prep_conditioning', sets: 2, repsMin: 10, repsMax: 10, rir: null, restSeconds: 45 },
      { slug: 'freestanding_handstand', sets: 4, holdSeconds: 28, rir: 3.0, restSeconds: 90 },
      { slug: 'tuck_planche_hold', sets: 3, holdSeconds: 10, leverageLevel: 'tuck', rir: 3.0, restSeconds: 150 },
      { slug: 'adv_tuck_front_lever_hold', sets: 3, holdSeconds: 8, leverageLevel: 'adv_tuck', rir: 3.0, restSeconds: 150 },
      { slug: 'weighted_pull_up', sets: 2, repsMin: 5, repsMax: 5, addedWeightKg: 15, rir: 2.5, restSeconds: 180 },
      { slug: 'pistol_squat', sets: 2, repsMin: 6, repsMax: 6, rir: 3.0, restSeconds: 120 },
    ],
  });
}

function createFullBodyB(dayOfWeek: number, label: string): SeedWorkoutTemplate {
  return buildTemplate({
    responsivenessStyle: 'high_freq_skill',
    splitSlug: 'full_body_5x',
    splitName: 'Full Body Skill-First (5×/sem)',
    name: `Full Body B (${label})`,
    splitTag: 'FullBody',
    dayOfWeek,
    notes: 'Reforço técnico de skills sem pico tendíneo + manutenção de força (~45 min).',
    exercises: [
      { slug: 'scapular_pulls_and_pushes', sets: 2, repsMin: 10, repsMax: 10, rir: null, restSeconds: 45 },
      { slug: 'freestanding_handstand', sets: 4, holdSeconds: 28, rir: 3.0, restSeconds: 90 },
      { slug: 'planche_lean', sets: 3, holdSeconds: 15, leverageLevel: 'lean_15cm', rir: 3.0, restSeconds: 150 },
      { slug: 'front_lever_raises', sets: 3, repsMin: 4, repsMax: 4, leverageLevel: 'tuck', rir: 3.0, restSeconds: 150 },
      { slug: 'weighted_dip', sets: 2, repsMin: 5, repsMax: 5, addedWeightKg: 18, rir: 2.5, restSeconds: 180 },
      { slug: 'nordic_hamstring_curl', sets: 2, repsMin: 5, repsMax: 5, tempo: '4-0-1-0', rir: 3.0, restSeconds: 120 },
      { slug: 'l_sit_floor_parallettes', sets: 2, holdSeconds: 15, rir: 3.0, restSeconds: 120 },
    ],
  });
}

const FULL_BODY_TEMPLATES: SeedWorkoutTemplate[] = [
  createFullBodyA(1, 'Seg'),
  createFullBodyB(2, 'Ter'),
  createFullBodyA(3, 'Qua'),
  createFullBodyB(5, 'Sex'),
  createFullBodyA(6, 'Sáb'),
];

export const TEMPLATE_SPLITS_SEED: TemplateSplitPreset[] = [
  {
    id: 'split-sa-ba',
    slug: 'sa_ba_4x',
    name: 'SA / BA (Straight-Arm / Bent-Arm — 4×/sem)',
    responsivenessStyle: 'low_vol_high_int',
    daysPerWeek: 4,
    summary: 'Baixo volume (6–10 séries/padrão), alta intensidade (RIR 1.0) e descanso neural completo.',
    templates: SA_BA_TEMPLATES,
  },
  {
    id: 'split-upper-lower',
    slug: 'upper_lower_4x',
    name: 'Upper / Lower (Híbrido — 4×/sem)',
    responsivenessStyle: 'moderate_hybrid',
    daysPerWeek: 4,
    summary: 'Equilíbrio ideal entre skills SA, força lastrada (+kg) e hipertrofia em RIR 2.0.',
    templates: UPPER_LOWER_TEMPLATES,
  },
  {
    id: 'split-ppl',
    slug: 'ppl_6x',
    name: 'Push / Pull / Legs (Alto Volume — 6×/sem)',
    responsivenessStyle: 'high_vol_controlled',
    daysPerWeek: 6,
    summary: 'Alto volume estrutural (16–22 séries/padrão) em RIR 2.5–3.0 com proteção tendínea.',
    templates: PPL_TEMPLATES,
  },
  {
    id: 'split-full-body',
    slug: 'full_body_5x',
    name: 'Full Body Submáximo (Skill-First — 5×/sem)',
    responsivenessStyle: 'high_freq_skill',
    daysPerWeek: 5,
    summary: '4–5 exposições neurais limpas por semana (RIR 2.5–3.0) sem fadiga residual.',
    templates: FULL_BODY_TEMPLATES,
  },
];

export const TEMPLATES_SEED: SeedWorkoutTemplate[] = [
  ...SA_BA_TEMPLATES,
  ...UPPER_LOWER_TEMPLATES,
  ...PPL_TEMPLATES,
  ...FULL_BODY_TEMPLATES,
];

export function getTemplatesForStyle(style: ResponsivenessStyle): SeedWorkoutTemplate[] {
  const split = TEMPLATE_SPLITS_SEED.find((s) => s.responsivenessStyle === style);
  return split ? split.templates : UPPER_LOWER_TEMPLATES;
}

// ============================================================================
// 4. SAMPLE_DEMO_DATA — Macrociclo 16 sem, 10 Sessões Históricas (21 dias)
// ============================================================================

export interface DemoAthleteProfile extends AthleteProfileContext {
  id: string;
  displayName: string;
  advancedFatigueMode: boolean;
  preferredRpeScale: 'rpe' | 'rir';
  timezone: string;
  onboardingCompleted: boolean;
  outdoorContrast: boolean;
}

export interface SampleDemoDataset {
  profile: DemoAthleteProfile;
  templates: WorkoutTemplateDefinition[];
  macrocycle: MacrocycleDefinition;
  mesocycles: MesocycleDefinition[];
  sessions: WorkoutSessionRecord[];
  setLogs: SetLogRecord[];
  readinessLogs: ReadinessLogRecord[];
  skillProgress: Record<string, UserSkillProgressRecord>;
}

function isoDateDaysAgo(daysAgo: number): string {
  const base = new Date('2026-04-12T12:00:00.000Z');
  base.setUTCDate(base.getUTCDate() - daysAgo);
  return base.toISOString().slice(0, 10);
}

function isoTimestampDaysAgo(daysAgo: number, hourUtc = 18, minuteUtc = 0): string {
  const base = new Date('2026-04-12T00:00:00.000Z');
  base.setUTCDate(base.getUTCDate() - daysAgo);
  base.setUTCHours(hourUtc, minuteUtc, 0, 0);
  return base.toISOString();
}

function buildDemoSetLog(params: {
  idIndex: number;
  sessionId: string;
  exerciseSlug: string;
  setOrder: number;
  completedAt: string;
  isWarmup?: boolean;
  reps?: number | null;
  holdSeconds?: number | null;
  addedWeightKg?: number;
  leverageLevel?: string | null;
  rir: number;
  jointSensitivity: JointSensitivityMap;
}): SetLogRecord {
  const ex = getExerciseBySlug(params.exerciseSlug);
  if (!ex) {
    throw new Error(`Invalid demo exerciseSlug: ${params.exerciseSlug}`);
  }
  const rpe = Number((10 - params.rir).toFixed(1));
  const isWarmup = params.isWarmup ?? false;
  const effortMult = isWarmup
    ? 0.2
    : params.rir <= 1.0
      ? 1.28
      : params.rir <= 1.5
        ? 1.12
        : params.rir <= 2.0
          ? 1.0
          : params.rir <= 2.5
            ? 0.88
            : 0.72;

  const loadMult = params.addedWeightKg ? 1 + (params.addedWeightKg / 74) * 0.45 : 1.0;

  const computedJointCosts = {} as JointStressProfile;
  let maxJoint = 0;
  let sumJoint = 0;
  for (const region of JOINT_REGIONS) {
    const val = Number(
      (
        ex.jointStressProfile[region] *
        params.jointSensitivity[region] *
        effortMult *
        loadMult
      ).toFixed(3),
    );
    computedJointCosts[region] = val;
    if (val > maxJoint) maxJoint = val;
    sumJoint += val;
  }

  const computedMuscularCost = Number((ex.muscularStressFactor * effortMult * loadMult).toFixed(3));
  const computedNeuralCost = Number((ex.neuralStressFactor * effortMult * loadMult).toFixed(3));
  const computedArticularCost = Number((0.7 * maxJoint + 0.3 * (sumJoint / 4)).toFixed(3));
  const computedArticularPeak = Number(maxJoint.toFixed(3));
  const stimulusWeight = isWarmup || ex.movementPattern === 'mobility_prehab' ? 0 : 1.0;
  const computedStimulus = Number(
    (stimulusWeight * (0.65 * ex.muscularStressFactor + 0.35 * ex.neuralStressFactor) * (params.rir <= 2.5 ? 1.05 : 0.85)).toFixed(3),
  );

  const id = `50000000-0000-4000-8000-${String(params.idIndex).padStart(12, '0')}`;
  const mutationId = `51000000-0000-4000-8000-${String(params.idIndex).padStart(12, '0')}`;

  return {
    id,
    userId: DEMO_USER_ID,
    sessionId: params.sessionId,
    exerciseId: ex.id,
    exerciseSlug: ex.slug,
    setOrder: params.setOrder,
    isWarmup,
    reps: params.reps ?? null,
    holdSeconds: params.holdSeconds ?? null,
    tempo: null,
    addedWeightKg: params.addedWeightKg ?? 0,
    bandAssistance: 'none',
    bandAssistanceKg: 0,
    leverageLevel: params.leverageLevel ?? null,
    leverageFactor: 1.0,
    formQuality: 'clean',
    rpe,
    rir: params.rir,
    computedMuscularCost,
    computedNeuralCost,
    computedArticularCost,
    computedArticularPeak,
    computedJointCosts,
    computedStimulus,
    formulaVersion: FATIGUE_FORMULA_VERSION,
    notes: null,
    completedAt: params.completedAt,
    clientMutationId: mutationId,
    version: 1,
    updatedAt: params.completedAt,
    deletedAt: null,
  };
}

function buildDemoDataset(): SampleDemoDataset {
  const jointSensitivityMap: JointSensitivityMap = {
    wrist: 1.0,
    elbow: 1.0,
    distal_biceps: 1.25, // Sensível — demonstra destaque visual e proteção SA
    shoulder: 1.0,
    scapula: 1.0,
    lower_back: 1.0,
    knee: 1.0,
  };

  const profile: DemoAthleteProfile = {
    id: DEMO_USER_ID,
    displayName: 'Lucas Andrade',
    responsivenessStyle: 'moderate_hybrid',
    trainingAgeTier: 'intermediate',
    advancedFatigueMode: false,
    bodyweightKg: 74,
    availableEquipment: ['pullup_bar', 'rings', 'parallettes', 'parallel_bars', 'dip_belt', 'bands', 'wall', 'floor'],
    preferredRpeScale: 'rir',
    volumeLandmarks: buildDefaultVolumeLandmarks('moderate_hybrid', 'intermediate'),
    jointSensitivityMap,
    fatigueCeilings: buildDefaultFatigueCeilings('moderate_hybrid', 'intermediate'),
    timezone: 'America/Sao_Paulo',
    onboardingCompleted: true,
    outdoorContrast: false,
  };

  const macroId = '40000000-0000-4000-8000-000000000001';
  const meso1Id = '41000000-0000-4000-8000-000000000001';
  const meso2Id = '41000000-0000-4000-8000-000000000002';
  const meso3Id = '41000000-0000-4000-8000-000000000003';

  const activeMicrocycles: MicrocycleDefinition[] = [1, 2, 3, 4, 5, 6].map((weekNum) => ({
    id: `42000000-0000-4000-8000-${String(weekNum).padStart(12, '0')}`,
    userId: DEMO_USER_ID,
    mesocycleId: meso2Id,
    weekNumber: weekNum,
    isDeload: weekNum === 6,
    targetRpeCeiling: weekNum === 6 ? 6.5 : weekNum >= 4 ? 8.5 : 8.0,
    startDate: isoDateDaysAgo(21 - (weekNum - 1) * 7),
    endDate: isoDateDaysAgo(15 - (weekNum - 1) * 7),
    notes:
      weekNum === 6
        ? 'Semana de Deload: -45% séries, RIR ≥ 3.5, pausa em SA pesado.'
        : weekNum === 3
          ? 'Semana atual — Consolidação de alavanca limpa @RIR 2.0.'
          : null,
  }));

  const mesocycles: MesocycleDefinition[] = [
    {
      id: meso1Id,
      userId: DEMO_USER_ID,
      macrocycleId: macroId,
      name: 'Bloco 1 — Acúmulo & Base Estrutural',
      focus: 'accumulation_hypertrophy',
      plannedWeeks: 5,
      orderIndex: 0,
      startDate: isoDateDaysAgo(56),
      endDate: isoDateDaysAgo(22),
      status: 'completed',
      prioritySkillNodeIds: [SKILL_NODES_BY_SLUG['pl_lean'].id, SKILL_NODES_BY_SLUG['fl_tuck'].id],
      targetVolumeOverrides: null,
      notes: 'Base hipertrófica e remodelagem tendínea de punhos/bíceps distal concluída sem incidentes.',
      microcycles: [],
    },
    {
      id: meso2Id,
      userId: DEMO_USER_ID,
      macrocycleId: macroId,
      name: 'Bloco 2 — Aquisição Planche & Front Lever',
      focus: 'skill_acquisition',
      plannedWeeks: 6,
      orderIndex: 1,
      startDate: isoDateDaysAgo(21),
      endDate: isoDateDaysAgo(-20),
      status: 'active',
      prioritySkillNodeIds: [
        SKILL_NODES_BY_SLUG['pl_tuck'].id,
        SKILL_NODES_BY_SLUG['fl_adv_tuck'].id,
      ],
      targetVolumeOverrides: null,
      notes: 'Foco em Tuck Planche (3×15s) e Adv. Tuck Front Lever (3×15s) com antagonismo SA seguro.',
      microcycles: activeMicrocycles,
    },
    {
      id: meso3Id,
      userId: DEMO_USER_ID,
      macrocycleId: macroId,
      name: 'Bloco 3 — Força Lastrada & Peaking',
      focus: 'strength_intensification',
      plannedWeeks: 5,
      orderIndex: 2,
      startDate: isoDateDaysAgo(-21),
      endDate: isoDateDaysAgo(-55),
      status: 'planned',
      prioritySkillNodeIds: [
        SKILL_NODES_BY_SLUG['oap_wpu_50'].id,
        SKILL_NODES_BY_SLUG['pl_adv_tuck'].id,
      ],
      targetVolumeOverrides: null,
      notes: 'Intensificação em Weighted Pull-Up (+50% PC) e transição para Adv. Tuck Planche.',
      microcycles: [],
    },
  ];

  const macrocycle: MacrocycleDefinition = {
    id: macroId,
    userId: DEMO_USER_ID,
    title: 'Macrociclo 2026 — Planche, Front Lever & Força Lastrada',
    description:
      'Ciclo de 16 semanas com 2 skills SA antagonistas (Planche + Front Lever) e progressão de puxada/dip lastrado.',
    startDate: isoDateDaysAgo(56),
    endDate: isoDateDaysAgo(-55),
    primaryGoals: [
      'Dominar Tuck Planche 3×15s @RIR 2',
      'Dominar Adv. Tuck Front Lever 3×15s @RIR 2',
      'Weighted Pull-Up +35kg (3×5)',
      'Handstand Livre 3×30s',
    ],
    status: 'active',
    mesocycles,
  };

  // Templates ativos vinculados ao mesociclo ativo (Upper / Lower 4×)
  const activeTemplates: WorkoutTemplateDefinition[] = UPPER_LOWER_TEMPLATES.map((tpl) => ({
    ...tpl,
    mesocycleId: meso2Id,
  }));

  const [upperATpl, lowerATpl, upperBTpl, lowerBTpl] = activeTemplates;

  // 10 sessões históricas realistas nos últimos 21 dias
  interface DemoSessionBlueprint {
    daysAgo: number;
    template: WorkoutTemplateDefinition;
    microcycleWeek: number;
    srpe: number;
    techQuality: number;
    sleep: number;
    energy: number;
    motivation: number;
    preDiscomfort: JointDiscomfortMap;
    postDiscomfort: JointDiscomfortMap;
    sets: Array<{
      slug: string;
      count: number;
      reps?: number;
      holdSeconds?: number;
      addedWeightKg?: number;
      leverageLevel?: string;
      rir: number;
      isWarmup?: boolean;
    }>;
  }

  const blueprints: DemoSessionBlueprint[] = [
    // Semana 1 (20, 19, 17, 16 dias atrás)
    {
      daysAgo: 20,
      template: upperATpl,
      microcycleWeek: 1,
      srpe: 7,
      techQuality: 4,
      sleep: 8,
      energy: 8,
      motivation: 9,
      preDiscomfort: { wrist: 1, distal_biceps: 1 },
      postDiscomfort: { wrist: 1, distal_biceps: 2 },
      sets: [
        { slug: 'wrist_prep_conditioning', count: 2, reps: 10, rir: 4.0, isWarmup: true },
        { slug: 'tuck_planche_hold', count: 4, holdSeconds: 11, leverageLevel: 'tuck', rir: 2.5 },
        { slug: 'weighted_pull_up', count: 4, reps: 6, addedWeightKg: 15, rir: 2.5 },
        { slug: 'ring_dip_rto', count: 3, reps: 8, rir: 2.0 },
        { slug: 'tuck_front_lever_row', count: 3, reps: 8, rir: 2.0 },
      ],
    },
    {
      daysAgo: 19,
      template: lowerATpl,
      microcycleWeek: 1,
      srpe: 7,
      techQuality: 5,
      sleep: 8,
      energy: 8,
      motivation: 8,
      preDiscomfort: { knee: 0 },
      postDiscomfort: { knee: 1, wrist: 1 },
      sets: [
        { slug: 'chest_to_wall_handstand', count: 4, holdSeconds: 35, leverageLevel: 'ctw_10cm', rir: 2.5 },
        { slug: 'pistol_squat', count: 4, reps: 7, addedWeightKg: 6, rir: 2.0 },
        { slug: 'nordic_hamstring_curl', count: 3, reps: 6, rir: 2.0 },
        { slug: 'hanging_leg_raise_toes_to_bar', count: 3, reps: 10, rir: 2.0 },
      ],
    },
    {
      daysAgo: 17,
      template: upperBTpl,
      microcycleWeek: 1,
      srpe: 8,
      techQuality: 4,
      sleep: 7,
      energy: 8,
      motivation: 8,
      preDiscomfort: { shoulder: 1, elbow: 1 },
      postDiscomfort: { shoulder: 2, elbow: 1 },
      sets: [
        { slug: 'scapular_pulls_and_pushes', count: 2, reps: 10, rir: 4.0, isWarmup: true },
        { slug: 'adv_tuck_front_lever_hold', count: 4, holdSeconds: 10, leverageLevel: 'adv_tuck', rir: 2.0 },
        { slug: 'weighted_dip', count: 4, reps: 6, addedWeightKg: 17.5, rir: 2.0 },
        { slug: 'wall_hspu_chest_to_wall', count: 3, reps: 5, rir: 2.0 },
        { slug: 'pseudo_planche_push_up', count: 3, reps: 8, rir: 2.0 },
      ],
    },
    {
      daysAgo: 16,
      template: lowerBTpl,
      microcycleWeek: 1,
      srpe: 6,
      techQuality: 5,
      sleep: 8,
      energy: 9,
      motivation: 8,
      preDiscomfort: { wrist: 1 },
      postDiscomfort: { wrist: 1, knee: 1 },
      sets: [
        { slug: 'freestanding_handstand', count: 4, holdSeconds: 26, rir: 2.5 },
        { slug: 'shrimp_squat', count: 4, reps: 7, rir: 2.0 },
        { slug: 'l_sit_floor_parallettes', count: 4, holdSeconds: 18, leverageLevel: 'floor_full', rir: 2.0 },
      ],
    },
    // Semana 2 (13, 12, 10, 9 dias atrás)
    {
      daysAgo: 13,
      template: upperATpl,
      microcycleWeek: 2,
      srpe: 8,
      techQuality: 5,
      sleep: 8,
      energy: 8,
      motivation: 9,
      preDiscomfort: { wrist: 1, distal_biceps: 1 },
      postDiscomfort: { wrist: 2, distal_biceps: 2 },
      sets: [
        { slug: 'wrist_prep_conditioning', count: 2, reps: 10, rir: 4.0, isWarmup: true },
        { slug: 'tuck_planche_hold', count: 4, holdSeconds: 13, leverageLevel: 'tuck', rir: 2.0 },
        { slug: 'weighted_pull_up', count: 4, reps: 6, addedWeightKg: 17.5, rir: 2.0 },
        { slug: 'ring_dip_rto', count: 3, reps: 9, rir: 2.0 },
        { slug: 'tuck_front_lever_row', count: 3, reps: 8, rir: 2.0 },
      ],
    },
    {
      daysAgo: 12,
      template: lowerATpl,
      microcycleWeek: 2,
      srpe: 7,
      techQuality: 4,
      sleep: 7,
      energy: 7,
      motivation: 8,
      preDiscomfort: { knee: 1 },
      postDiscomfort: { knee: 2 },
      sets: [
        { slug: 'chest_to_wall_handstand', count: 4, holdSeconds: 40, leverageLevel: 'ctw_10cm', rir: 2.0 },
        { slug: 'pistol_squat', count: 4, reps: 8, addedWeightKg: 8, rir: 2.0 },
        { slug: 'nordic_hamstring_curl', count: 3, reps: 7, rir: 2.0 },
        { slug: 'hanging_leg_raise_toes_to_bar', count: 3, reps: 11, rir: 2.0 },
      ],
    },
    {
      daysAgo: 10,
      template: upperBTpl,
      microcycleWeek: 2,
      srpe: 8,
      techQuality: 4,
      sleep: 7,
      energy: 7,
      motivation: 8,
      preDiscomfort: { elbow: 2, distal_biceps: 2 },
      postDiscomfort: { elbow: 2, distal_biceps: 3 },
      sets: [
        { slug: 'scapular_pulls_and_pushes', count: 2, reps: 10, rir: 4.0, isWarmup: true },
        { slug: 'adv_tuck_front_lever_hold', count: 4, holdSeconds: 12, leverageLevel: 'adv_tuck', rir: 2.0 },
        { slug: 'weighted_dip', count: 4, reps: 6, addedWeightKg: 20, rir: 1.5 },
        { slug: 'wall_hspu_chest_to_wall', count: 3, reps: 6, rir: 2.0 },
        { slug: 'pseudo_planche_push_up', count: 3, reps: 9, rir: 1.5 },
      ],
    },
    {
      daysAgo: 9,
      template: lowerBTpl,
      microcycleWeek: 2,
      srpe: 7,
      techQuality: 5,
      sleep: 8,
      energy: 8,
      motivation: 9,
      preDiscomfort: { wrist: 1 },
      postDiscomfort: { wrist: 2 },
      sets: [
        { slug: 'freestanding_handstand', count: 4, holdSeconds: 29, rir: 2.0 },
        { slug: 'shrimp_squat', count: 4, reps: 8, rir: 2.0 },
        { slug: 'l_sit_floor_parallettes', count: 4, holdSeconds: 20, leverageLevel: 'floor_full', rir: 2.0 },
      ],
    },
    // Semana 3 (6 e 3 dias atrás — semana atual em andamento)
    {
      daysAgo: 6,
      template: upperATpl,
      microcycleWeek: 3,
      srpe: 8,
      techQuality: 5,
      sleep: 7,
      energy: 8,
      motivation: 9,
      preDiscomfort: { wrist: 2, distal_biceps: 2 },
      postDiscomfort: { wrist: 3, distal_biceps: 4 }, // Marcador de atenção articular >= 4/10 no gráfico!
      sets: [
        { slug: 'wrist_prep_conditioning', count: 2, reps: 10, rir: 4.0, isWarmup: true },
        { slug: 'tuck_planche_hold', count: 4, holdSeconds: 15, leverageLevel: 'tuck', rir: 2.0 },
        { slug: 'weighted_pull_up', count: 4, reps: 6, addedWeightKg: 20, rir: 1.5 },
        { slug: 'ring_dip_rto', count: 3, reps: 10, rir: 2.0 },
        { slug: 'tuck_front_lever_row', count: 3, reps: 9, rir: 2.0 },
      ],
    },
    {
      daysAgo: 3,
      template: upperBTpl,
      microcycleWeek: 3,
      srpe: 8,
      techQuality: 4,
      sleep: 8,
      energy: 8,
      motivation: 8,
      preDiscomfort: { distal_biceps: 2, elbow: 1 },
      postDiscomfort: { distal_biceps: 2, elbow: 2 },
      sets: [
        { slug: 'scapular_pulls_and_pushes', count: 2, reps: 10, rir: 4.0, isWarmup: true },
        { slug: 'adv_tuck_front_lever_hold', count: 4, holdSeconds: 13, leverageLevel: 'adv_tuck', rir: 2.0 },
        { slug: 'weighted_dip', count: 4, reps: 6, addedWeightKg: 22.5, rir: 1.5 },
        { slug: 'wall_hspu_chest_to_wall', count: 3, reps: 6, rir: 2.0 },
        { slug: 'archer_ring_row', count: 3, reps: 8, rir: 2.0 },
      ],
    },
  ];

  const sessions: WorkoutSessionRecord[] = [];
  const setLogs: SetLogRecord[] = [];
  const readinessLogs: ReadinessLogRecord[] = [];

  let setLogCounter = 1;
  let readinessCounter = 1;

  blueprints.forEach((bp, idx) => {
    const sessionNum = idx + 1;
    const sessionId = `45000000-0000-4000-8000-${String(sessionNum).padStart(12, '0')}`;
    const startedAt = isoTimestampDaysAgo(bp.daysAgo, 17, 30);
    const completedAt = isoTimestampDaysAgo(bp.daysAgo, 18, 25);
    const logDate = isoDateDaysAgo(bp.daysAgo);

    const sessionSets: SetLogRecord[] = [];
    let setOrder = 1;
    for (const block of bp.sets) {
      for (let s = 0; s < block.count; s += 1) {
        const log = buildDemoSetLog({
          idIndex: setLogCounter,
          sessionId,
          exerciseSlug: block.slug,
          setOrder,
          completedAt: isoTimestampDaysAgo(bp.daysAgo, 17, 35 + Math.min(48, setOrder * 2)),
          isWarmup: block.isWarmup,
          reps: block.reps ?? null,
          holdSeconds: block.holdSeconds ?? null,
          addedWeightKg: block.addedWeightKg ?? 0,
          leverageLevel: block.leverageLevel ?? null,
          rir: block.rir,
          jointSensitivity: jointSensitivityMap,
        });
        sessionSets.push(log);
        setLogs.push(log);
        setLogCounter += 1;
        setOrder += 1;
      }
    }

    // Agregar snapshot da sessão
    const articularCostsByRegion: JointStressProfile = {
      wrist: 0,
      elbow: 0,
      distal_biceps: 0,
      shoulder: 0,
      scapula: 0,
      lower_back: 0,
      knee: 0,
    };
    let muscularCost = 0;
    let neuralCost = 0;
    let articularTotalCost = 0;
    let totalStimulus = 0;
    let totalEffectiveSets = 0;

    for (const st of sessionSets) {
      muscularCost += st.computedMuscularCost;
      neuralCost += st.computedNeuralCost;
      articularTotalCost += st.computedArticularCost;
      totalStimulus += st.computedStimulus;
      if (!st.isWarmup) {
        totalEffectiveSets += (st.rpe ?? 8) >= 7 ? 1 : 0.5;
      }
      for (const region of JOINT_REGIONS) {
        articularCostsByRegion[region] = Number(
          (articularCostsByRegion[region] + st.computedJointCosts[region]).toFixed(2),
        );
      }
    }

    let articularPeakRegion: JointRegion | null = null;
    let articularPeakValue = 0;
    for (const region of JOINT_REGIONS) {
      if (articularCostsByRegion[region] > articularPeakValue) {
        articularPeakValue = articularCostsByRegion[region];
        articularPeakRegion = region;
      }
    }

    const weightedFatigue = 0.35 * muscularCost + 0.35 * articularTotalCost + 0.3 * neuralCost;
    const sfr = weightedFatigue > 0 ? Number((totalStimulus / weightedFatigue).toFixed(2)) : 1.0;

    sessions.push({
      id: sessionId,
      userId: DEMO_USER_ID,
      templateId: bp.template.id,
      microcycleId: activeMicrocycles[bp.microcycleWeek - 1]?.id ?? null,
      title: bp.template.name,
      status: 'completed',
      startedAt,
      completedAt,
      bodyweightAtSessionKg: 74,
      sessionSrpe: bp.srpe,
      technicalQualityScore: bp.techQuality,
      notes: null,
      fatigueSummarySnapshot: {
        formulaVersion: FATIGUE_FORMULA_VERSION,
        totalEffectiveSets,
        muscularCost: Number(muscularCost.toFixed(2)),
        neuralCost: Number(neuralCost.toFixed(2)),
        articularTotalCost: Number(articularTotalCost.toFixed(2)),
        articularCostsByRegion,
        articularPeakRegion,
        articularPeakValue: Number(articularPeakValue.toFixed(2)),
        totalStimulus: Number(totalStimulus.toFixed(2)),
        sfr,
      },
      clientMutationId: `46000000-0000-4000-8000-${String(sessionNum).padStart(12, '0')}`,
      version: 1,
      updatedAt: completedAt,
      deletedAt: null,
    });

    // Check-in pré-treino
    readinessLogs.push({
      id: `60000000-0000-4000-8000-${String(readinessCounter).padStart(12, '0')}`,
      userId: DEMO_USER_ID,
      sessionId,
      logDate,
      timing: 'pre_workout',
      sleepScore: bp.sleep,
      energyScore: bp.energy,
      motivationScore: bp.motivation,
      jointDiscomfortScores: bp.preDiscomfort,
      autoRegulationApplied: null,
      notes: null,
      clientMutationId: `61000000-0000-4000-8000-${String(readinessCounter).padStart(12, '0')}`,
      version: 1,
      updatedAt: startedAt,
      deletedAt: null,
    });
    readinessCounter += 1;

    // Feedback pós-treino
    readinessLogs.push({
      id: `60000000-0000-4000-8000-${String(readinessCounter).padStart(12, '0')}`,
      userId: DEMO_USER_ID,
      sessionId,
      logDate,
      timing: 'post_workout',
      sleepScore: bp.sleep,
      energyScore: Math.max(4, bp.energy - 1),
      motivationScore: bp.motivation,
      jointDiscomfortScores: bp.postDiscomfort,
      autoRegulationApplied: null,
      notes: null,
      clientMutationId: `61000000-0000-4000-8000-${String(readinessCounter).padStart(12, '0')}`,
      version: 1,
      updatedAt: completedAt,
      deletedAt: null,
    });
    readinessCounter += 1;
  });

  // Progresso inicial realista nos 51 nós da Skill Tree
  const MASTERED_SLUGS = new Set([
    'hs_wall_plank',
    'hs_chest_to_wall',
    'hspu_elevated_pike',
    'pl_lean',
    'pu_strict_base',
    'fl_tuck',
    'bl_german_hang',
    'oap_wpu_35',
    'ls_tuck',
    'ls_floor',
    'leg_bulgarian',
    'leg_pistol_assist',
    'leg_pistol_full',
  ]);

  const IN_FOCUS_SLUGS: Record<string, { progressPct: number; summary: string; metric: number; target: number }> = {
    pl_tuck: { progressPct: 86, summary: '4×15s @RIR 2.0 (1/2 sessões validadas)', metric: 15, target: 15 },
    fl_adv_tuck: { progressPct: 78, summary: '4×13s @RIR 2.0 (meta: 3×15s)', metric: 13, target: 15 },
    hs_freestanding: { progressPct: 90, summary: '4×29s livre (meta: 3×30s)', metric: 29, target: 30 },
  };

  const skillProgress: Record<string, UserSkillProgressRecord> = {};
  const nowIso = isoTimestampDaysAgo(0, 12, 0);

  for (const node of SKILL_NODES_SEED) {
    const isMastered = MASTERED_SLUGS.has(node.slug);
    const focusInfo = IN_FOCUS_SLUGS[node.slug];
    const allPrereqsMastered = node.prerequisiteSlugs.every((p) => MASTERED_SLUGS.has(p));

    let status: SkillStatus = 'locked';
    let progressPct = 0;

    if (isMastered) {
      status = 'mastered';
      progressPct = 100;
    } else if (focusInfo) {
      status = 'in_focus';
      progressPct = focusInfo.progressPct;
    } else if (allPrereqsMastered) {
      status = 'available';
      progressPct = 20;
    }

    skillProgress[node.id] = {
      id: `70000000-0000-4000-8000-${node.id.slice(-12)}`,
      userId: DEMO_USER_ID,
      skillNodeId: node.id,
      status,
      progressPct,
      isPriorityFocus: Boolean(focusInfo),
      unlockedAt: isMastered ? isoTimestampDaysAgo(28, 18, 0) : null,
      bestEvidenceSnapshot: isMastered
        ? {
            sessionId: sessions[0]?.id ?? 'demo',
            setLogIds: [],
            achievedAtIso: isoTimestampDaysAgo(28, 18, 0),
            summaryText: node.criteriaSummary,
            metricValue: 100,
            targetValue: 100,
          }
        : focusInfo
          ? {
              sessionId: sessions[sessions.length - 1]?.id ?? 'demo',
              setLogIds: [],
              achievedAtIso: isoTimestampDaysAgo(3, 18, 0),
              summaryText: focusInfo.summary,
              metricValue: focusInfo.metric,
              targetValue: focusInfo.target,
            }
          : null,
      manualOverrideMastered: false,
      updatedAt: nowIso,
    };
  }

  return {
    profile,
    templates: activeTemplates,
    macrocycle,
    mesocycles,
    sessions,
    setLogs,
    readinessLogs,
    skillProgress,
  };
}

export const SAMPLE_DEMO_DATA: SampleDemoDataset = buildDemoDataset();
