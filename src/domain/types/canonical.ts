/**
 * Contratos canônicos compartilhados do domínio puro (src/domain/).
 * Alinhado 100% com 01-motor-desgaste-individualizacao.md,
 * 02-biblioteca-skills-periodizacao.md, 03-arquitetura-dados-tecnica.md,
 * 04-ux-telas-design-system.md e 05-revisao-integracao.md (Seção 1.1).
 *
 * ZERO dependências de React, Next.js, Drizzle, Dexie ou Browser APIs.
 */

export const FATIGUE_FORMULA_VERSION = 'v1.0.0' as const;

// === 3 Eixos de Desgaste ===
export const FATIGUE_AXES = ['muscular', 'articular', 'neural'] as const;
export type FatigueAxis = (typeof FATIGUE_AXES)[number];

// === 7 Regiões Articulares Canônicas ===
export const JOINT_REGIONS = [
  'wrist',
  'elbow',
  'distal_biceps',
  'shoulder',
  'scapula',
  'lower_back',
  'knee',
] as const;
export type JointRegion = (typeof JOINT_REGIONS)[number];

// === Natureza Biomecânica (arm_type) ===
export const ARM_TYPES = [
  'straight_arm',
  'bent_arm',
  'explosive',
  'balance',
] as const;
export type ArmType = (typeof ARM_TYPES)[number];

// === Padrões de Movimento (movement_pattern) ===
export const MOVEMENT_PATTERNS = [
  'horizontal_push',
  'vertical_push',
  'horizontal_pull',
  'vertical_pull',
  'legs',
  'core_compression',
  'mobility_prehab',
] as const;
export type MovementPattern = (typeof MOVEMENT_PATTERNS)[number];

export const LOAD_MOVEMENT_PATTERNS = [
  'horizontal_push',
  'vertical_push',
  'horizontal_pull',
  'vertical_pull',
  'legs',
  'core_compression',
] as const;
export type LoadMovementPattern = (typeof LOAD_MOVEMENT_PATTERNS)[number];

// === Métricas de Execução (metric_type) ===
export const METRIC_TYPES = ['reps', 'hold_seconds', 'tempo', 'hybrid'] as const;
export type MetricType = (typeof METRIC_TYPES)[number];

// === Perfis de Responsividade (responsiveness_style) ===
export const RESPONSIVENESS_STYLES = [
  'low_vol_high_int',
  'moderate_hybrid',
  'high_vol_controlled',
  'high_freq_skill',
] as const;
export type ResponsivenessStyle = (typeof RESPONSIVENESS_STYLES)[number];

// === Experiência Tendínea / Idade de Treino (training_age_tier) ===
export const TRAINING_AGE_TIERS = ['beginner', 'intermediate', 'advanced'] as const;
export type TrainingAgeTier = (typeof TRAINING_AGE_TIERS)[number];

// === Focos de Mesociclo (mesocycle_focus) ===
export const MESOCYCLE_FOCUSES = [
  'accumulation_hypertrophy',
  'strength_intensification',
  'skill_acquisition',
  'consolidation_peaking',
  'deload_resensitization',
] as const;
export type MesocycleFocus = (typeof MESOCYCLE_FOCUSES)[number];

// === Estados da Skill Tree (SkillStatus) ===
export const SKILL_STATUSES = [
  'locked',
  'available',
  'in_focus',
  'mastered',
] as const;
export type SkillStatus = (typeof SKILL_STATUSES)[number];

// === Tipo de Pré-Requisito na Skill Tree ===
export const SKILL_PREREQ_TYPES = [
  'strength',
  'tendon_prep',
  'mobility',
  'balance',
] as const;
export type SkillPrereqType = (typeof SKILL_PREREQ_TYPES)[number];

// === Status de Ciclos e Sessões ===
export const CYCLE_STATUSES = ['planned', 'active', 'completed', 'archived'] as const;
export type CycleStatus = (typeof CYCLE_STATUSES)[number];

export const SESSION_STATUSES = [
  'planned',
  'in_progress',
  'completed',
  'abandoned',
] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const READINESS_TIMINGS = [
  'morning_daily',
  'pre_workout',
  'post_workout',
] as const;
export type ReadinessTiming = (typeof READINESS_TIMINGS)[number];

// === Qualidade Técnica da Série (form_quality) ===
export const FORM_QUALITIES = ['clean', 'partial', 'breakdown'] as const;
export type FormQuality = (typeof FORM_QUALITIES)[number];

// === Zonas de Auto-Regulação Pré-Treino (R_pre 0-100) ===
export const AUTO_REGULATION_ZONES = ['green', 'yellow', 'orange', 'red'] as const;
export type AutoRegulationZone = (typeof AUTO_REGULATION_ZONES)[number];

// === Escala de Esforço Preferida ===
export const PREFERRED_EFFORT_SCALES = ['rpe', 'rir'] as const;
export type PreferredEffortScale = (typeof PREFERRED_EFFORT_SCALES)[number];

// === Faixas Semânticas de SFR (ancoradas em RIR 2.0 -> SFR 1.00) ===
export const SFR_TIERS = ['excellent', 'sustainable', 'high_cost', 'critical'] as const;
export type SfrTier = (typeof SFR_TIERS)[number];

// === Status de Volume vs. Marcos (MEV / MAV / MRV) ===
export const LANDMARK_STATUSES = [
  'below_mev',
  'mev_to_mav',
  'mav_to_mrv',
  'above_mrv',
] as const;
export type LandmarkStatus = (typeof LANDMARK_STATUSES)[number];

// === Assistência de Elásticos (band_assistance) ===
export const BAND_ASSISTANCE_CODES = [
  'none',
  'extra_light',
  'light',
  'medium',
  'heavy',
  'extra_heavy',
  'custom',
] as const;
export type BandAssistanceCode = (typeof BAND_ASSISTANCE_CODES)[number];

export const BAND_ASSISTANCE_KG_MAP: Record<Exclude<BandAssistanceCode, 'custom'>, number> = {
  none: 0,
  extra_light: 5,
  light: 10,
  medium: 18,
  heavy: 28,
  extra_heavy: 40,
};

// === Sensibilidade Articular Individual (S_user[j]) ===
export const JOINT_SENSITIVITY_LEVELS = [
  'resilient',
  'normal',
  'sensitive',
  'protected',
] as const;
export type JointSensitivityLevel = (typeof JOINT_SENSITIVITY_LEVELS)[number];

/**
 * Multiplicador de custo articular S_user[j] (aplicado 1x no numerador do custo):
 * resilient = 0.85x | normal = 1.00x | sensitive = 1.25x | protected = 1.50x
 */
export const JOINT_SENSITIVITY_MULTIPLIERS: Record<JointSensitivityLevel, number> = {
  resilient: 0.85,
  normal: 1.0,
  sensitive: 1.25,
  protected: 1.5,
};

// === Motor de Alertas (12 códigos canônicos de 01 Seção 3 + JOINT_PAIN_CONFLICT) ===
export const ALERT_CODES = [
  'SA_CONSECUTIVE_DAYS',
  'JOINT_SESSION_OVERLOAD',
  'JOINT_WEEKLY_OVERLOAD',
  'NEURAL_SESSION_SPIKE',
  'NEURAL_WEEKLY_ACCUMULATION',
  'SKILL_ORDER_FATIGUED',
  'VOLUME_ABOVE_MRV',
  'VOLUME_BELOW_MEV',
  'JUNK_VOLUME_SESSION',
  'LOW_SFR_WARNING',
  'PUSH_PULL_IMBALANCE',
  'DELOAD_TRIGGERED',
  'JOINT_PAIN_CONFLICT',
] as const;
export type AlertCode = (typeof ALERT_CODES)[number];

export const ALERT_SEVERITIES = ['info', 'warning', 'critical'] as const;
export type AlertSeverity = (typeof ALERT_SEVERITIES)[number];

export const ALERT_SCOPES = [
  'exercise',
  'session',
  'microcycle',
  'mesocycle',
] as const;
export type AlertScope = (typeof ALERT_SCOPES)[number];

// === 10 Ações Discriminadas de Quick-Fix ===
export type QuickFixAction =
  | { type: 'REDUCE_SETS'; templateExerciseId: string; newSets: number }
  | { type: 'ADD_SETS'; templateExerciseId: string; newSets: number }
  | { type: 'INCREASE_RIR'; templateExerciseId: string; targetRir: number }
  | { type: 'CAP_ACCESSORIES_RIR'; templateId: string; minRir: number }
  | { type: 'REORDER_EXERCISE_FIRST'; templateExerciseId: string }
  | { type: 'SHIFT_SESSION_DAY'; templateId: string; suggestedDayOfWeek: number }
  | { type: 'SWAP_EXERCISE'; templateExerciseId: string; suggestedExerciseSlug: string }
  | {
      type: 'SPLIT_VOLUME_TO_DAY';
      templateExerciseId: string;
      setsToMove: number;
      targetDayOfWeek: number;
    }
  | {
      type: 'ADD_EXERCISE_SUGGESTION';
      templateId: string;
      pattern: MovementPattern;
      suggestedExerciseSlug: string;
    }
  | { type: 'INSERT_DELOAD_WEEK'; mesocycleId: string };

export const QUICK_FIX_ACTION_TYPES = [
  'REDUCE_SETS',
  'ADD_SETS',
  'INCREASE_RIR',
  'CAP_ACCESSORIES_RIR',
  'REORDER_EXERCISE_FIRST',
  'SHIFT_SESSION_DAY',
  'SWAP_EXERCISE',
  'SPLIT_VOLUME_TO_DAY',
  'ADD_EXERCISE_SUGGESTION',
  'INSERT_DELOAD_WEEK',
] as const;
export type QuickFixActionType = (typeof QUICK_FIX_ACTION_TYPES)[number];

// === Regras de Gatilho de Deload (6 objetivas + override de dor aguda) ===
export const DELOAD_TRIGGER_RULES = [
  'readiness_drop_streak',
  'performance_regression',
  'joint_pain_escalation',
  'mrv_or_cap_overload',
  'tech_quality_or_srpe_divergence',
  'accumulation_duration',
  'acute_joint_pain_override',
] as const;
export type DeloadTriggerRule = (typeof DELOAD_TRIGGER_RULES)[number];

// === Rótulos Canônicos PT-BR (04 Seção 1) ===
export const FATIGUE_AXIS_LABELS: Record<FatigueAxis, { label: string; short: string }> = {
  muscular: { label: 'Muscular / Local', short: 'MUS' },
  articular: { label: 'Articular / Tendíneo', short: 'ART' },
  neural: { label: 'Neural (SNC)', short: 'SNC' },
};

export const JOINT_REGION_LABELS: Record<JointRegion, { label: string; short: string }> = {
  wrist: { label: 'Punhos', short: 'Punho' },
  elbow: { label: 'Cotovelos', short: 'Cotovelo' },
  distal_biceps: { label: 'Bíceps Distal', short: 'Bíc. Distal' },
  shoulder: { label: 'Ombros', short: 'Ombro' },
  scapula: { label: 'Escápula', short: 'Escápula' },
  lower_back: { label: 'Lombar', short: 'Lombar' },
  knee: { label: 'Joelhos', short: 'Joelho' },
};

export const ARM_TYPE_LABELS: Record<ArmType, { label: string; badge: string }> = {
  straight_arm: { label: 'Braço Esticado', badge: 'SA' },
  bent_arm: { label: 'Braço Flexionado', badge: 'BA' },
  explosive: { label: 'Explosivo / Dinâmico', badge: 'EXP' },
  balance: { label: 'Equilíbrio / Controle', badge: 'BAL' },
};

export const MOVEMENT_PATTERN_LABELS: Record<MovementPattern, { label: string; badge: string }> = {
  horizontal_push: { label: 'Empurrar Horizontal', badge: 'Emp. H' },
  vertical_push: { label: 'Empurrar Vertical', badge: 'Emp. V' },
  horizontal_pull: { label: 'Puxar Horizontal', badge: 'Pux. H' },
  vertical_pull: { label: 'Puxar Vertical', badge: 'Pux. V' },
  legs: { label: 'Membros Inferiores', badge: 'Pernas' },
  core_compression: { label: 'Core & Compressão', badge: 'Core' },
  mobility_prehab: { label: 'Mobilidade & Pré-hab', badge: 'Pré-hab' },
};

export const RESPONSIVENESS_STYLE_LABELS: Record<
  ResponsivenessStyle,
  { label: string; badge: string; summary: string }
> = {
  low_vol_high_int: {
    label: 'Baixo Volume / Alta Intensidade',
    badge: 'LV-HI',
    summary: '6–10 séries/padrão • RPE 8.5–9.5 • Descanso longo',
  },
  moderate_hybrid: {
    label: 'Volume Moderado / Híbrido',
    badge: 'Híbrido',
    summary: '10–16 séries/padrão • RPE 7.5–8.5 • Equilíbrio força + volume',
  },
  high_vol_controlled: {
    label: 'Alto Volume / Esforço Controlado',
    badge: 'HV-Ctrl',
    summary: '14–22 séries/padrão • RIR 2–3 • Alto estímulo estrutural',
  },
  high_freq_skill: {
    label: 'Alta Frequência / Skill-First',
    badge: 'Skill-Freq',
    summary: 'Freq 4–6×/sem • SNC fresco • Baixa fadiga por sessão',
  },
};

export const MESOCYCLE_FOCUS_LABELS: Record<MesocycleFocus, { label: string; short: string }> = {
  accumulation_hypertrophy: { label: 'Acúmulo / Hipertrofia', short: 'Acúmulo' },
  strength_intensification: { label: 'Força / Intensificação', short: 'Força' },
  skill_acquisition: { label: 'Aquisição de Skill', short: 'Skill' },
  consolidation_peaking: { label: 'Consolidação / Peaking', short: 'Peaking' },
  deload_resensitization: { label: 'Deload / Ressensibilização', short: 'Deload' },
};

export const SKILL_STATUS_LABELS: Record<SkillStatus, string> = {
  locked: 'Bloqueada',
  available: 'Disponível',
  in_focus: 'Em Foco',
  mastered: 'Dominada',
};
