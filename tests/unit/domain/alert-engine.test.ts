import { describe, expect, it } from 'vitest';
import {
  alertEngine,
  applyQuickFix,
  applyQuickFixToTemplates,
  evaluateMicrocycleAlerts,
  evaluateSessionAlerts,
} from '@/domain/alert-engine';
import { computeMicrocycleFatigue, computeSessionFatigue } from '@/domain/fatigue-engine';
import { createDefaultAthleteProfile } from '@/domain/presets';
import type {
  DeloadRecommendation,
  ExerciseDefinition,
  SessionFatigueInput,
  TemplateExerciseDefinition,
  WorkoutTemplateDefinition,
} from '@/domain/types';

const makeEx = (
  id: string,
  slug: string,
  name: string,
  movementPattern: ExerciseDefinition['movementPattern'],
  armType: ExerciseDefinition['armType'],
  metricType: ExerciseDefinition['metricType'],
  musc: number,
  neural: number,
  joints: ExerciseDefinition['jointStressProfile']
): ExerciseDefinition => ({
  id,
  slug,
  name,
  movementPattern,
  secondaryPatterns: [],
  armType,
  metricType,
  muscularStressFactor: musc,
  neuralStressFactor: neural,
  jointStressProfile: joints,
  defaultRestSeconds: 180,
  recommendedRestMinSeconds: 120,
  recommendedRestMaxSeconds: 240,
});

const STRADDLE_PLANCHE = makeEx(
  'ex-sp',
  'straddle_planche_hold',
  'Straddle Planche',
  'horizontal_push',
  'straight_arm',
  'hold_seconds',
  1.4,
  1.8,
  { wrist: 1.9, elbow: 1.6, distal_biceps: 1.9, shoulder: 2.0, scapula: 1.5, lower_back: 0.6, knee: 0 }
);

const WEIGHTED_DIP = makeEx(
  'ex-wd',
  'weighted_dip',
  'Weighted Dip',
  'vertical_push',
  'bent_arm',
  'reps',
  1.6,
  1.6,
  { wrist: 0.7, elbow: 1.1, distal_biceps: 0.3, shoulder: 1.4, scapula: 0.8, lower_back: 0.2, knee: 0 }
);

const BAR_MU = makeEx(
  'ex-bmu',
  'bar_muscle_up',
  'Bar Muscle-Up',
  'vertical_pull',
  'explosive',
  'reps',
  1.4,
  1.8,
  { wrist: 1.3, elbow: 1.6, distal_biceps: 0.9, shoulder: 1.5, scapula: 1.2, lower_back: 0.3, knee: 0 }
);

const PUSH_UP = makeEx(
  'ex-pu',
  'push_up_standard',
  'Flexão Clássica',
  'horizontal_push',
  'bent_arm',
  'reps',
  0.9,
  0.6,
  { wrist: 0.6, elbow: 0.6, distal_biceps: 0.2, shoulder: 0.7, scapula: 0.6, lower_back: 0.3, knee: 0 }
);

const PPPU = makeEx(
  'ex-pppu',
  'pseudo_planche_push_up',
  'PPPU',
  'horizontal_push',
  'bent_arm',
  'reps',
  1.3,
  1.2,
  { wrist: 1.4, elbow: 1.1, distal_biceps: 1.0, shoulder: 1.4, scapula: 1.1, lower_back: 0.4, knee: 0 }
);

const RING_DIP = makeEx(
  'ex-rdip',
  'ring_dip_rto',
  'Ring Dip RTO',
  'vertical_push',
  'bent_arm',
  'reps',
  1.5,
  1.3,
  { wrist: 0.6, elbow: 1.1, distal_biceps: 0.8, shoulder: 1.5, scapula: 1.2, lower_back: 0.2, knee: 0 }
);

const WPU = makeEx(
  'ex-wpu',
  'weighted_pull_up',
  'Weighted Pull-Up',
  'vertical_pull',
  'bent_arm',
  'reps',
  1.6,
  1.6,
  { wrist: 0.5, elbow: 1.3, distal_biceps: 0.9, shoulder: 1.0, scapula: 1.1, lower_back: 0.2, knee: 0 }
);

const TUCK_FL_ROW = makeEx(
  'ex-tfl',
  'tuck_front_lever_row',
  'Tuck FL Row',
  'horizontal_pull',
  'bent_arm',
  'reps',
  1.4,
  1.3,
  { wrist: 0.5, elbow: 1.2, distal_biceps: 0.8, shoulder: 1.1, scapula: 1.3, lower_back: 0.4, knee: 0 }
);

const SCAP_PREHAB = makeEx(
  'ex-scap',
  'scapular_pulls_and_pushes',
  'Ativação Escapular',
  'mobility_prehab',
  'straight_arm',
  'reps',
  0.4,
  0.3,
  { wrist: 0.2, elbow: 0.2, distal_biceps: 0.1, shoulder: 0.4, scapula: 0.7, lower_back: 0.1, knee: 0 }
);

describe('AlertEngine — Session A, QuickFix A & Session B', () => {
  it('fires expected critical & warning alerts on Session A and zeroes all alerts after QuickFix A', () => {
    const athleteA = createDefaultAthleteProfile('low_vol_high_int', 'intermediate', 75, {
      jointSensitivities: { distal_biceps: 'sensitive' },
    });

    const sessionA: SessionFatigueInput = {
      templateId: 'tpl-a',
      mesocycleFocus: 'strength_intensification',
      athlete: athleteA,
      sets: [
        ...Array.from({ length: 3 }, () => ({
          orderIndex: 0,
          templateExerciseId: 'te-sp',
          exercise: STRADDLE_PLANCHE,
          isWarmup: false,
          holdSeconds: 7,
          rir: 1.0,
        })),
        {
          orderIndex: 0,
          templateExerciseId: 'te-sp',
          exercise: STRADDLE_PLANCHE,
          isWarmup: false,
          holdSeconds: 7,
          rir: 0.0,
        },
        ...Array.from({ length: 3 }, () => ({
          orderIndex: 1,
          templateExerciseId: 'te-wd',
          exercise: WEIGHTED_DIP,
          isWarmup: false,
          reps: 5,
          tempo: '2-1-1-0',
          addedWeightKg: 30,
          rir: 1.0,
        })),
        ...Array.from({ length: 3 }, () => ({
          orderIndex: 2,
          templateExerciseId: 'te-mu',
          exercise: BAR_MU,
          isWarmup: false,
          reps: 3,
          tempo: '1-0-X-0',
          rir: 1.0,
        })),
      ],
    };

    const alertsA = alertEngine.evaluateSession(sessionA);
    const codesA = new Set(alertsA.map((a) => a.code));

    expect(codesA.has('NEURAL_SESSION_SPIKE')).toBe(true);
    expect(codesA.has('JOINT_SESSION_OVERLOAD')).toBe(true);
    expect(codesA.has('SKILL_ORDER_FATIGUED')).toBe(true);
    expect(codesA.has('LOW_SFR_WARNING')).toBe(true);

    // Ordenação por severidade: critical antes de warning
    const firstWarningIdx = alertsA.findIndex((a) => a.severity === 'warning');
    const lastCriticalIdx = alertsA
      .map((a) => a.severity)
      .lastIndexOf('critical');
    expect(lastCriticalIdx).toBeLessThan(firstWarningIdx);

    // Após QuickFix A: 4x7s Planche @RIR 1.5 + 3x5 Dip @RIR 1.5 (BMU movido para outro dia)
    const quickFixSessionA: SessionFatigueInput = {
      templateId: 'tpl-a',
      mesocycleFocus: 'strength_intensification',
      athlete: athleteA,
      sets: [
        ...Array.from({ length: 4 }, () => ({
          orderIndex: 0,
          templateExerciseId: 'te-sp',
          exercise: STRADDLE_PLANCHE,
          isWarmup: false,
          holdSeconds: 7,
          rir: 1.5,
        })),
        ...Array.from({ length: 3 }, () => ({
          orderIndex: 1,
          templateExerciseId: 'te-wd',
          exercise: WEIGHTED_DIP,
          isWarmup: false,
          reps: 5,
          tempo: '2-1-1-0',
          addedWeightKg: 30,
          rir: 1.5,
        })),
      ],
    };

    const alertsQuickFix = alertEngine.evaluateSession(quickFixSessionA);
    expect(alertsQuickFix).toHaveLength(0);
  });

  it('produces zero alerts on healthy Session B (doc 01 Section 6.2)', () => {
    const athleteB = createDefaultAthleteProfile('high_vol_controlled', 'intermediate', 75);
    const sessionB: SessionFatigueInput = {
      templateId: 'tpl-b',
      mesocycleFocus: 'accumulation_hypertrophy',
      athlete: athleteB,
      sets: [
        ...Array.from({ length: 4 }, () => ({
          orderIndex: 0,
          exercise: PPPU,
          isWarmup: false,
          reps: 10,
          tempo: '3-1-1-0',
          rir: 2.5,
        })),
        ...Array.from({ length: 4 }, () => ({
          orderIndex: 1,
          exercise: RING_DIP,
          isWarmup: false,
          reps: 10,
          tempo: '2-0-1-0',
          rir: 2.5,
        })),
        ...Array.from({ length: 4 }, () => ({
          orderIndex: 2,
          exercise: WPU,
          isWarmup: false,
          reps: 8,
          tempo: '2-0-1-0',
          addedWeightKg: 10,
          rir: 2.5,
        })),
        ...Array.from({ length: 4 }, () => ({
          orderIndex: 3,
          exercise: TUCK_FL_ROW,
          isWarmup: false,
          reps: 8,
          tempo: '2-1-1-0',
          rir: 2.5,
        })),
        ...Array.from({ length: 2 }, () => ({
          orderIndex: 4,
          exercise: SCAP_PREHAB,
          isWarmup: false,
          reps: 12,
          tempo: '2-1-1-0',
          rir: 4.0,
        })),
      ],
    };

    expect(evaluateSessionAlerts(sessionB)).toHaveLength(0);
  });
});

describe('AlertEngine — Deterministic firing of remaining session & microcycle rules', () => {
  it('fires JUNK_VOLUME_SESSION and JOINT_PAIN_CONFLICT deterministically', () => {
    const athlete = createDefaultAthleteProfile('low_vol_high_int', 'intermediate', 75);
    const session: SessionFatigueInput = {
      templateId: 'tpl-junk',
      scheduledDayOfWeek: 1,
      athlete,
      sets: [
        ...Array.from({ length: 8 }, () => ({
          orderIndex: 0,
          templateExerciseId: 'te-pu',
          exercise: PUSH_UP,
          isWarmup: false,
          reps: 10,
          rir: 2.0,
        })),
        {
          orderIndex: 1,
          templateExerciseId: 'te-sp',
          exercise: STRADDLE_PLANCHE,
          isWarmup: false,
          holdSeconds: 8,
          rir: 2.0,
        },
      ],
    };

    const alerts = evaluateSessionAlerts(session, undefined, {
      jointDiscomfort: { wrist: 7 },
    });

    expect(alerts.some((a) => a.code === 'JUNK_VOLUME_SESSION')).toBe(true);
    const painAlert = alerts.find((a) => a.code === 'JOINT_PAIN_CONFLICT');
    expect(painAlert).toBeDefined();
    expect(painAlert?.severity).toBe('critical');
    expect(painAlert?.quickFix?.action.type).toBe('SWAP_EXERCISE');
  });

  it('fires all 7 microcycle/mesocycle AlertCodes deterministically', () => {
    const athlete = createDefaultAthleteProfile('low_vol_high_int', 'intermediate', 75);

    const makeHeavySaSession = (id: string, dayOfWeek: number): SessionFatigueInput => ({
      templateId: id,
      scheduledDayOfWeek: dayOfWeek,
      athlete,
      sets: [
        ...Array.from({ length: 4 }, () => ({
          orderIndex: 0,
          templateExerciseId: `${id}-sp`,
          exercise: STRADDLE_PLANCHE,
          isWarmup: false,
          holdSeconds: 8,
          rir: 0.5,
        })),
        ...Array.from({ length: 4 }, () => ({
          orderIndex: 1,
          templateExerciseId: `${id}-wd`,
          exercise: WEIGHTED_DIP,
          isWarmup: false,
          reps: 5,
          addedWeightKg: 25,
          rir: 1.0,
        })),
      ],
    });

    const inputs = [
      makeHeavySaSession('tpl-mon', 1),
      makeHeavySaSession('tpl-tue', 2), // < 48h de Segunda -> SA_CONSECUTIVE_DAYS
      makeHeavySaSession('tpl-wed', 3), // 3 dias consecutivos neural > 75% + weekly overload + MRV
    ];

    const microSummary = computeMicrocycleFatigue({
      athlete,
      sessions: inputs.map((si) => {
        const s = computeSessionFatigue(si);
        return {
          sessionId: si.templateId!,
          dayOfWeek: si.scheduledDayOfWeek!,
          summary: s,
          hasHeavyStraightArm: true,
          highRpeSetCount: s.highRpeSetCount,
        };
      }),
    });

    const deloadRec: DeloadRecommendation = {
      deloadScore: 75,
      shouldDeload: true,
      urgency: 'active_deload',
      triggeredRules: ['joint_pain_escalation', 'mrv_or_cap_overload', 'accumulation_duration'],
      recommendedProtocol: {
        durationDays: 7,
        volumeReductionPct: 45,
        maxRpeCap: 7.0,
        pauseStraightArmHeavy: true,
      },
      explanation: 'Teste de deload',
    };

    const alerts = evaluateMicrocycleAlerts(microSummary, inputs, {
      mesocycleId: 'meso-1',
      deloadRecommendation: deloadRec,
    });

    const codes = new Set(alerts.map((a) => a.code));
    expect(codes.has('SA_CONSECUTIVE_DAYS')).toBe(true);
    expect(codes.has('JOINT_WEEKLY_OVERLOAD')).toBe(true);
    expect(codes.has('NEURAL_WEEKLY_ACCUMULATION')).toBe(true);
    expect(codes.has('VOLUME_ABOVE_MRV')).toBe(true);
    expect(codes.has('VOLUME_BELOW_MEV')).toBe(true); // legs / pull / core estão em 0
    expect(codes.has('PUSH_PULL_IMBALANCE')).toBe(true); // 24 push vs 0 pull
    expect(codes.has('DELOAD_TRIGGERED')).toBe(true);
  });
});

describe('QuickFix pure applicator — all 10 QuickFixAction types', () => {
  const baseExercises: TemplateExerciseDefinition[] = [
    {
      id: 'te-1',
      templateId: 'tpl-1',
      exerciseId: 'ex-wd',
      exerciseSlug: 'weighted_dip',
      orderIndex: 0,
      targetSets: 4,
      targetRepsMin: 5,
      targetRepsMax: 8,
      targetRir: 0.5,
      targetRpe: 9.5,
      restSeconds: 180,
    },
    {
      id: 'te-2',
      templateId: 'tpl-1',
      exerciseId: 'ex-bmu',
      exerciseSlug: 'bar_muscle_up',
      orderIndex: 1,
      targetSets: 3,
      targetRepsMin: 3,
      targetRepsMax: 5,
      targetRir: 1.0,
      targetRpe: 9.0,
      restSeconds: 180,
    },
  ];

  it('applies all 10 QuickFixAction types purely without mutating inputs', () => {
    const reduced = applyQuickFix(baseExercises, {
      type: 'REDUCE_SETS',
      templateExerciseId: 'te-1',
      newSets: 3,
    });
    expect(reduced[0].targetSets).toBe(3);
    expect(baseExercises[0].targetSets).toBe(4); // imutabilidade

    const added = applyQuickFix(baseExercises, {
      type: 'ADD_SETS',
      templateExerciseId: 'te-2',
      newSets: 5,
    });
    expect(added[1].targetSets).toBe(5);

    const increasedRir = applyQuickFix(baseExercises, {
      type: 'INCREASE_RIR',
      templateExerciseId: 'te-1',
      targetRir: 2.0,
    });
    expect(increasedRir[0].targetRir).toBe(2.0);
    expect(increasedRir[0].targetRpe).toBe(8.0);

    const cappedAcc = applyQuickFix(baseExercises, {
      type: 'CAP_ACCESSORIES_RIR',
      templateId: 'tpl-1',
      minRir: 2.0,
    });
    expect(cappedAcc[0].targetRir).toBe(0.5); // 1º exercício preservado
    expect(cappedAcc[1].targetRir).toBe(2.0);

    const reordered = applyQuickFix(baseExercises, {
      type: 'REORDER_EXERCISE_FIRST',
      templateExerciseId: 'te-2',
    });
    expect(reordered[0].id).toBe('te-2');
    expect(reordered[0].orderIndex).toBe(0);
    expect(reordered[1].orderIndex).toBe(1);

    const swapped = applyQuickFix(baseExercises, {
      type: 'SWAP_EXERCISE',
      templateExerciseId: 'te-1',
      suggestedExerciseSlug: 'parallel_bar_dip',
    });
    expect(swapped[0].exerciseSlug).toBe('parallel_bar_dip');

    const withAddedEx = applyQuickFix(baseExercises, {
      type: 'ADD_EXERCISE_SUGGESTION',
      templateId: 'tpl-1',
      pattern: 'horizontal_pull',
      suggestedExerciseSlug: 'australian_ring_row',
    });
    expect(withAddedEx).toHaveLength(3);
    expect(withAddedEx[2].exerciseSlug).toBe('australian_ring_row');

    const templates: WorkoutTemplateDefinition[] = [
      {
        id: 'tpl-1',
        name: 'Push A',
        dayOfWeek: 1,
        version: 1,
        exercises: baseExercises,
      },
    ];

    const shifted = applyQuickFixToTemplates(templates, {
      type: 'SHIFT_SESSION_DAY',
      templateId: 'tpl-1',
      suggestedDayOfWeek: 3,
    });
    expect(shifted.templates[0].dayOfWeek).toBe(3);

    const split = applyQuickFixToTemplates(templates, {
      type: 'SPLIT_VOLUME_TO_DAY',
      templateExerciseId: 'te-1',
      setsToMove: 2,
      targetDayOfWeek: 4,
    });
    expect(split.templates[0].exercises[0].targetSets).toBe(2);
    expect(split.templates).toHaveLength(2);
    expect(split.templates[1].dayOfWeek).toBe(4);
    expect(split.templates[1].exercises[0].targetSets).toBe(2);

    const deloaded = applyQuickFixToTemplates(templates, {
      type: 'INSERT_DELOAD_WEEK',
      mesocycleId: 'meso-1',
    });
    expect(deloaded.deloadInsertedForMesocycleId).toBe('meso-1');
    expect(deloaded.templates[0].exercises[0].targetSets).toBe(2);
    expect(deloaded.templates[0].exercises[0].targetRir).toBeGreaterThanOrEqual(3.0);
  });
});
