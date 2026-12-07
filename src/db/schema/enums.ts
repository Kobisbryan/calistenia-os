import { pgEnum } from 'drizzle-orm/pg-core';

export const responsivenessStyleEnum = pgEnum('responsiveness_style', [
  'low_vol_high_int',
  'moderate_hybrid',
  'high_vol_controlled',
  'high_freq_skill',
]);

export const trainingAgeTierEnum = pgEnum('training_age_tier', [
  'beginner',
  'intermediate',
  'advanced',
]);

export const armTypeEnum = pgEnum('arm_type', [
  'straight_arm',
  'bent_arm',
  'explosive',
  'balance',
]);

export const movementPatternEnum = pgEnum('movement_pattern', [
  'horizontal_push',
  'vertical_push',
  'horizontal_pull',
  'vertical_pull',
  'legs',
  'core_compression',
  'mobility_prehab',
]);

export const metricTypeEnum = pgEnum('metric_type', [
  'reps',
  'hold_seconds',
  'tempo',
  'hybrid',
]);

export const formQualityEnum = pgEnum('form_quality', [
  'clean',
  'partial',
  'breakdown',
]);

export const mesocycleFocusEnum = pgEnum('mesocycle_focus', [
  'accumulation_hypertrophy',
  'strength_intensification',
  'skill_acquisition',
  'consolidation_peaking',
  'deload_resensitization',
]);

export const cycleStatusEnum = pgEnum('cycle_status', [
  'planned',
  'active',
  'completed',
  'archived',
]);

export const sessionStatusEnum = pgEnum('session_status', [
  'planned',
  'in_progress',
  'completed',
  'abandoned',
]);

export const readinessTimingEnum = pgEnum('readiness_timing', [
  'morning_daily',
  'pre_workout',
  'post_workout',
]);

export const skillStatusEnum = pgEnum('skill_status', [
  'locked',
  'available',
  'in_focus',
  'mastered',
]);

export const skillPrereqTypeEnum = pgEnum('skill_prereq_type', [
  'strength',
  'tendon_prep',
  'mobility',
  'balance',
]);
