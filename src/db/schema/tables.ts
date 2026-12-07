import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import {
  armTypeEnum,
  cycleStatusEnum,
  formQualityEnum,
  mesocycleFocusEnum,
  metricTypeEnum,
  movementPatternEnum,
  readinessTimingEnum,
  responsivenessStyleEnum,
  sessionStatusEnum,
  skillPrereqTypeEnum,
  skillStatusEnum,
  trainingAgeTierEnum,
} from './enums';
import type {
  AutoRegulationAppliedRecord,
  FatigueCeilings,
  FatigueSummarySnapshot,
  JointDiscomfortMap,
  JointSensitivityMap,
  JointStressProfile,
  MovementPattern,
  SkillEvidenceSnapshot,
  UnlockCriteria,
  VolumeLandmarksByPattern,
} from '@/domain/types';

// 1. PERFIL DO ATLETA (1:1 com auth.users do Supabase)
export const userProfiles = pgTable('user_profiles', {
  id: uuid('id').primaryKey(), // Mesmo UUID de auth.users(id)
  displayName: text('display_name').notNull(),
  responsivenessStyle: responsivenessStyleEnum('responsiveness_style')
    .notNull()
    .default('moderate_hybrid'),
  trainingAgeTier: trainingAgeTierEnum('training_age_tier')
    .notNull()
    .default('intermediate'),
  advancedFatigueMode: boolean('advanced_fatigue_mode').notNull().default(false),
  bodyweightKg: numeric('bodyweight_kg', { precision: 5, scale: 2 }).notNull().default('75.00'),
  availableEquipment: jsonb('available_equipment').$type<string[]>().notNull().default([]),
  preferredRpeScale: text('preferred_rpe_scale').notNull().default('rir'), // 'rpe' | 'rir'
  volumeLandmarks: jsonb('volume_landmarks').$type<VolumeLandmarksByPattern>().notNull(),
  jointSensitivityMap: jsonb('joint_sensitivity_map').$type<JointSensitivityMap>().notNull(),
  fatigueCeilings: jsonb('fatigue_ceilings').$type<FatigueCeilings>().notNull(),
  timezone: text('timezone').notNull().default('America/Sao_Paulo'),
  onboardingCompleted: boolean('onboarding_completed').notNull().default(false),
  version: integer('version').notNull().default(1),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// 2. BIBLIOTECA DE EXERCÍCIOS (user_id NULL = catálogo global seed; preenchido = custom do usuário)
export const exercises = pgTable(
  'exercises',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => userProfiles.id, { onDelete: 'cascade' }),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    aliases: jsonb('aliases').$type<string[]>().notNull().default([]),
    movementPattern: movementPatternEnum('movement_pattern').notNull(),
    secondaryPatterns: jsonb('secondary_patterns').$type<MovementPattern[]>().notNull().default([]),
    armType: armTypeEnum('arm_type').notNull(),
    metricType: metricTypeEnum('metric_type').notNull(),
    supportsAddedWeight: boolean('supports_added_weight').notNull().default(true),
    supportsBandAssistance: boolean('supports_band_assistance').notNull().default(true),
    leverageOptions: jsonb('leverage_options').$type<string[]>().notNull().default([]),
    muscularStressFactor: numeric('muscular_stress_factor', { precision: 3, scale: 2 }).notNull(),
    neuralStressFactor: numeric('neural_stress_factor', { precision: 3, scale: 2 }).notNull(),
    jointStressProfile: jsonb('joint_stress_profile').$type<JointStressProfile>().notNull(),
    defaultRestSeconds: integer('default_rest_seconds').notNull().default(150),
    recommendedRestMinSeconds: integer('recommended_rest_min_seconds').notNull().default(120),
    recommendedRestMaxSeconds: integer('recommended_rest_max_seconds').notNull().default(180),
    cues: text('cues'),
    isArchived: boolean('is_archived').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('uq_exercises_global_slug')
      .on(table.slug)
      .where(sql`${table.userId} IS NULL`),
    uniqueIndex('uq_exercises_user_slug')
      .on(table.userId, table.slug)
      .where(sql`${table.userId} IS NOT NULL`),
    index('idx_exercises_pattern_arm').on(table.movementPattern, table.armType),
    check('chk_muscular_factor_range', sql`${table.muscularStressFactor} BETWEEN 0 AND 2.0`),
    check('chk_neural_factor_range', sql`${table.neuralStressFactor} BETWEEN 0 AND 2.0`),
  ],
);

// 3. OVERRIDE DE COEFICIENTES POR USUÁRIO (sem duplicar o seed global)
export const userExerciseOverrides = pgTable(
  'user_exercise_overrides',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => userProfiles.id, { onDelete: 'cascade' }),
    exerciseId: uuid('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    muscularStressFactor: numeric('muscular_stress_factor', { precision: 3, scale: 2 }),
    neuralStressFactor: numeric('neural_stress_factor', { precision: 3, scale: 2 }),
    jointStressProfile: jsonb('joint_stress_profile').$type<Partial<JointStressProfile>>(),
    defaultRestSeconds: integer('default_rest_seconds'),
    personalNotes: text('personal_notes'),
    version: integer('version').notNull().default(1),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('uq_user_exercise_override').on(table.userId, table.exerciseId),
    check(
      'chk_override_muscular_factor_range',
      sql`${table.muscularStressFactor} IS NULL OR (${table.muscularStressFactor} BETWEEN 0 AND 2.0)`,
    ),
    check(
      'chk_override_neural_factor_range',
      sql`${table.neuralStressFactor} IS NULL OR (${table.neuralStressFactor} BETWEEN 0 AND 2.0)`,
    ),
  ],
);

// 4. PERIODIZAÇÃO: MACROCICLOS
export const macrocycles = pgTable(
  'macrocycles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => userProfiles.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description'),
    startDate: date('start_date').notNull(),
    endDate: date('end_date').notNull(),
    primaryGoals: jsonb('primary_goals').$type<string[]>().notNull().default([]),
    status: cycleStatusEnum('status').notNull().default('planned'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('idx_macrocycles_user_status').on(table.userId, table.status)],
);

// 5. PERIODIZAÇÃO: MESOCICLOS
export const mesocycles = pgTable(
  'mesocycles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => userProfiles.id, { onDelete: 'cascade' }),
    macrocycleId: uuid('macrocycle_id').references(() => macrocycles.id, {
      onDelete: 'set null',
    }),
    name: text('name').notNull(),
    focus: mesocycleFocusEnum('focus').notNull(),
    plannedWeeks: integer('planned_weeks').notNull().default(5),
    orderIndex: integer('order_index').notNull().default(0),
    startDate: date('start_date').notNull(),
    endDate: date('end_date'),
    status: cycleStatusEnum('status').notNull().default('planned'),
    prioritySkillNodeIds: jsonb('priority_skill_node_ids').$type<string[]>().notNull().default([]),
    targetVolumeOverrides: jsonb('target_volume_overrides').$type<
      Partial<VolumeLandmarksByPattern>
    >(),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_mesocycles_user_status').on(table.userId, table.status),
    index('idx_mesocycles_macro_order').on(table.macrocycleId, table.orderIndex),
  ],
);

// 6. PERIODIZAÇÃO: MICROCICLOS
export const microcycles = pgTable(
  'microcycles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => userProfiles.id, { onDelete: 'cascade' }),
    mesocycleId: uuid('mesocycle_id')
      .notNull()
      .references(() => mesocycles.id, { onDelete: 'cascade' }),
    weekNumber: integer('week_number').notNull(),
    isDeload: boolean('is_deload').notNull().default(false),
    targetRpeCeiling: numeric('target_rpe_ceiling', { precision: 3, scale: 1 }),
    startDate: date('start_date').notNull(),
    endDate: date('end_date').notNull(),
    notes: text('notes'),
  },
  (table) => [
    uniqueIndex('uq_microcycle_meso_week').on(table.mesocycleId, table.weekNumber),
    index('idx_microcycles_user_dates').on(table.userId, table.startDate, table.endDate),
  ],
);

// 7. TEMPLATES DE ROTINAS
export const workoutTemplates = pgTable(
  'workout_templates',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => userProfiles.id, { onDelete: 'cascade' }),
    mesocycleId: uuid('mesocycle_id').references(() => mesocycles.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    splitTag: text('split_tag'), // ex.: 'SA', 'BA', 'Upper', 'Push', 'FullBody'
    dayOfWeek: integer('day_of_week'), // 0 (Dom) a 6 (Sáb), opcional
    notes: text('notes'),
    version: integer('version').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    index('idx_templates_user_meso')
      .on(table.userId, table.mesocycleId)
      .where(sql`${table.deletedAt} IS NULL`),
  ],
);

// 8. PRESCRIÇÕES DE EXERCÍCIOS NOS TEMPLATES
export const templateExercises = pgTable(
  'template_exercises',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => userProfiles.id, { onDelete: 'cascade' }),
    templateId: uuid('template_id')
      .notNull()
      .references(() => workoutTemplates.id, { onDelete: 'cascade' }),
    exerciseId: uuid('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'restrict' }),
    orderIndex: integer('order_index').notNull(),
    supersetGroup: text('superset_group'), // ex.: 'A', 'B'
    targetSets: integer('target_sets').notNull().default(3),
    targetRepsMin: integer('target_reps_min'),
    targetRepsMax: integer('target_reps_max'),
    targetHoldSeconds: integer('target_hold_seconds'),
    targetTempo: text('target_tempo'), // ex.: '3-1-1-0'
    targetLeverageLevel: text('target_leverage_level'),
    targetLeverageFactor: numeric('target_leverage_factor', { precision: 3, scale: 2 }).default(
      '1.00',
    ),
    targetAddedWeightKg: numeric('target_added_weight_kg', { precision: 5, scale: 2 }),
    targetBandAssistance: text('target_band_assistance'),
    targetRpe: numeric('target_rpe', { precision: 3, scale: 1 }),
    targetRir: numeric('target_rir', { precision: 2, scale: 1 }), // passos de 0.5 (ex.: 0.5, 1.5, 2.5)
    restSeconds: integer('rest_seconds').notNull().default(150),
    notes: text('notes'),
  },
  (table) => [
    index('idx_template_exercises_order').on(table.templateId, table.orderIndex),
    check(
      'chk_template_leverage_factor',
      sql`${table.targetLeverageFactor} IS NULL OR (${table.targetLeverageFactor} BETWEEN 0.75 AND 1.35)`,
    ),
    check(
      'chk_template_rir_range',
      sql`${table.targetRir} IS NULL OR (${table.targetRir} >= 0.0 AND ${table.targetRir} <= 4.0)`,
    ),
  ],
);

// 9. SESSÕES DE TREINO (OFFLINE-FIRST)
export const workoutSessions = pgTable(
  'workout_sessions',
  {
    id: uuid('id').primaryKey(), // UUIDv7 gerado no cliente para suporte offline
    userId: uuid('user_id')
      .notNull()
      .references(() => userProfiles.id, { onDelete: 'cascade' }),
    templateId: uuid('template_id').references(() => workoutTemplates.id, {
      onDelete: 'set null',
    }),
    microcycleId: uuid('microcycle_id').references(() => microcycles.id, {
      onDelete: 'set null',
    }),
    title: text('title').notNull(),
    status: sessionStatusEnum('status').notNull().default('in_progress'),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    bodyweightAtSessionKg: numeric('bodyweight_at_session_kg', { precision: 5, scale: 2 }),
    sessionSrpe: integer('session_srpe'), // 1 a 10
    technicalQualityScore: integer('technical_quality_score'), // 1 a 5
    notes: text('notes'),
    fatigueSummarySnapshot: jsonb('fatigue_summary_snapshot').$type<FatigueSummarySnapshot>(),
    clientMutationId: uuid('client_mutation_id').notNull(),
    version: integer('version').notNull().default(1),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('uq_sessions_user_mutation').on(table.userId, table.clientMutationId),
    index('idx_sessions_user_started')
      .on(table.userId, table.startedAt.desc())
      .where(sql`${table.deletedAt} IS NULL`),
    index('idx_sessions_user_updated').on(table.userId, table.updatedAt),
    check(
      'chk_srpe_range',
      sql`${table.sessionSrpe} IS NULL OR ${table.sessionSrpe} BETWEEN 1 AND 10`,
    ),
    check(
      'chk_technical_quality_range',
      sql`${table.technicalQualityScore} IS NULL OR ${table.technicalQualityScore} BETWEEN 1 AND 5`,
    ),
  ],
);

// 10. REGISTRO DE SÉRIES (OFFLINE-FIRST)
export const setLogs = pgTable(
  'set_logs',
  {
    id: uuid('id').primaryKey(), // UUIDv7 gerado no cliente
    userId: uuid('user_id')
      .notNull()
      .references(() => userProfiles.id, { onDelete: 'cascade' }),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => workoutSessions.id, { onDelete: 'cascade' }),
    exerciseId: uuid('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'restrict' }),
    setOrder: integer('set_order').notNull(),
    isWarmup: boolean('is_warmup').notNull().default(false),

    // Métricas canônicas da série
    reps: integer('reps'),
    holdSeconds: integer('hold_seconds'),
    tempo: text('tempo'), // ex.: '3-1-1-0'
    addedWeightKg: numeric('added_weight_kg', { precision: 5, scale: 2 }).default('0.00'),
    bandAssistance: text('band_assistance'),
    leverageLevel: text('leverage_level'),
    leverageFactor: numeric('leverage_factor', { precision: 3, scale: 2 })
      .notNull()
      .default('1.00'),
    formQuality: formQualityEnum('form_quality').notNull().default('clean'),
    rpe: numeric('rpe', { precision: 3, scale: 1 }), // 6.0 a 10.0 (passos de 0.5)
    rir: numeric('rir', { precision: 2, scale: 1 }), // 0.0 a 4.0 (passos de 0.5)

    // Custos materializados (snapshot da fórmula na data da execução)
    computedMuscularCost: numeric('computed_muscular_cost', { precision: 6, scale: 3 })
      .notNull()
      .default('0'),
    computedNeuralCost: numeric('computed_neural_cost', { precision: 6, scale: 3 })
      .notNull()
      .default('0'),
    computedArticularCost: numeric('computed_articular_cost', { precision: 6, scale: 3 })
      .notNull()
      .default('0'),
    computedArticularPeak: numeric('computed_articular_peak', { precision: 6, scale: 3 })
      .notNull()
      .default('0'),
    computedJointCosts: jsonb('computed_joint_costs').$type<JointStressProfile>().notNull(),
    computedStimulus: numeric('computed_stimulus', { precision: 6, scale: 3 })
      .notNull()
      .default('0'),
    formulaVersion: text('formula_version').notNull().default('v1.0.0'),

    notes: text('notes'),
    completedAt: timestamp('completed_at', { withTimezone: true }).notNull().defaultNow(),
    clientMutationId: uuid('client_mutation_id').notNull(),
    version: integer('version').notNull().default(1),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('uq_set_logs_user_mutation').on(table.userId, table.clientMutationId),
    index('idx_set_logs_user_exercise_time')
      .on(table.userId, table.exerciseId, table.completedAt.desc())
      .where(sql`${table.deletedAt} IS NULL AND ${table.isWarmup} = false`),
    index('idx_set_logs_user_completed')
      .on(table.userId, table.completedAt.desc())
      .where(sql`${table.deletedAt} IS NULL AND ${table.isWarmup} = false`),
    index('idx_set_logs_session_order').on(table.sessionId, table.setOrder),
    index('idx_set_logs_user_updated').on(table.userId, table.updatedAt),
    check(
      'chk_rpe_range',
      sql`${table.rpe} IS NULL OR (${table.rpe} >= 6.0 AND ${table.rpe} <= 10.0)`,
    ),
    check(
      'chk_rir_range',
      sql`${table.rir} IS NULL OR (${table.rir} >= 0.0 AND ${table.rir} <= 4.0)`,
    ),
    check('chk_leverage_factor_range', sql`${table.leverageFactor} BETWEEN 0.75 AND 1.35`),
  ],
);

// 11. BIOFEEDBACK E PRONTIDÃO (OFFLINE-FIRST)
export const readinessLogs = pgTable(
  'readiness_logs',
  {
    id: uuid('id').primaryKey(), // UUIDv7 gerado no cliente
    userId: uuid('user_id')
      .notNull()
      .references(() => userProfiles.id, { onDelete: 'cascade' }),
    sessionId: uuid('session_id').references(() => workoutSessions.id, {
      onDelete: 'set null',
    }),
    logDate: date('log_date').notNull(),
    timing: readinessTimingEnum('timing').notNull().default('pre_workout'),
    sleepScore: integer('sleep_score'), // 1 a 10
    energyScore: integer('energy_score'), // 1 a 10
    motivationScore: integer('motivation_score'), // 1 a 10
    jointDiscomfortScores: jsonb('joint_discomfort_scores')
      .$type<JointDiscomfortMap>()
      .notNull()
      .default({}),
    autoRegulationApplied: jsonb('auto_regulation_applied').$type<AutoRegulationAppliedRecord | null>(),
    notes: text('notes'),
    clientMutationId: uuid('client_mutation_id').notNull(),
    version: integer('version').notNull().default(1),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('uq_readiness_user_mutation').on(table.userId, table.clientMutationId),
    index('idx_readiness_user_date')
      .on(table.userId, table.logDate.desc())
      .where(sql`${table.deletedAt} IS NULL`),
    index('idx_readiness_user_updated').on(table.userId, table.updatedAt),
  ],
);

// 12. ÁRVORE DE HABILIDADES: NÓS
export const skillNodes = pgTable(
  'skill_nodes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    slug: text('slug').notNull().unique(),
    branch: text('branch').notNull(), // ex.: 'planche', 'front_lever', 'handstand', 'oap', 'muscle_up'
    name: text('name').notNull(),
    tierLevel: integer('tier_level').notNull(), // 1 (base) a 6 (elite)
    primaryExerciseId: uuid('primary_exercise_id').references(() => exercises.id, {
      onDelete: 'set null',
    }),
    unlockCriteria: jsonb('unlock_criteria').$type<UnlockCriteria>().notNull(),
    description: text('description'),
    canvasPosition: jsonb('canvas_position').$type<{ x: number; y: number }>().notNull(),
  },
  (table) => [index('idx_skill_nodes_branch_tier').on(table.branch, table.tierLevel)],
);

// 13. ÁRVORE DE HABILIDADES: PRÉ-REQUISITOS
export const skillPrerequisites = pgTable(
  'skill_prerequisites',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    skillNodeId: uuid('skill_node_id')
      .notNull()
      .references(() => skillNodes.id, { onDelete: 'cascade' }),
    prerequisiteNodeId: uuid('prerequisite_node_id')
      .notNull()
      .references(() => skillNodes.id, { onDelete: 'cascade' }),
    requirementType: skillPrereqTypeEnum('requirement_type').notNull().default('strength'),
    isStrict: boolean('is_strict').notNull().default(true),
  },
  (table) => [
    uniqueIndex('uq_skill_prereq_pair').on(table.skillNodeId, table.prerequisiteNodeId),
  ],
);

// 14. ÁRVORE DE HABILIDADES: PROGRESSO DO ATLETA
export const userSkillProgress = pgTable(
  'user_skill_progress',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => userProfiles.id, { onDelete: 'cascade' }),
    skillNodeId: uuid('skill_node_id')
      .notNull()
      .references(() => skillNodes.id, { onDelete: 'cascade' }),
    status: skillStatusEnum('status').notNull().default('locked'),
    progressPct: numeric('progress_pct', { precision: 5, scale: 2 }).notNull().default('0'),
    isPriorityFocus: boolean('is_priority_focus').notNull().default(false),
    unlockedAt: timestamp('unlocked_at', { withTimezone: true }),
    bestEvidenceSnapshot: jsonb('best_evidence_snapshot').$type<SkillEvidenceSnapshot | null>(),
    manualOverrideMastered: boolean('manual_override_mastered').notNull().default(false),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('uq_user_skill_progress').on(table.userId, table.skillNodeId),
    index('idx_user_skill_focus').on(table.userId, table.isPriorityFocus, table.status),
  ],
);

// 15. HISTÓRICO DE CALIBRAÇÃO DE MESOCICLO
export const calibrationSnapshots = pgTable(
  'calibration_snapshots',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => userProfiles.id, { onDelete: 'cascade' }),
    mesocycleId: uuid('mesocycle_id').references(() => mesocycles.id, {
      onDelete: 'set null',
    }),
    triggerReason: text('trigger_reason').notNull(), // 'mesocycle_completed' | 'deload_triggered' | 'manual_review'
    previousLandmarks: jsonb('previous_landmarks').$type<VolumeLandmarksByPattern>().notNull(),
    proposedLandmarks: jsonb('proposed_landmarks').$type<VolumeLandmarksByPattern>().notNull(),
    previousJointSensitivity: jsonb('previous_joint_sensitivity')
      .$type<JointSensitivityMap>()
      .notNull(),
    proposedJointSensitivity: jsonb('proposed_joint_sensitivity').$type<JointSensitivityMap | null>(),
    metricsSummary: jsonb('metrics_summary')
      .$type<{
        avgReadiness: number;
        peakJointDiscomfort: number;
        strengthGainPct: number;
        avgWeeklySfr: number;
        efficiencyIndex: number;
        deloadWeeksNeeded: number;
      }>()
      .notNull(),
    rationale: text('rationale').notNull(),
    acceptedByUser: boolean('accepted_by_user'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('idx_calibration_user_created').on(table.userId, table.createdAt.desc())],
);
