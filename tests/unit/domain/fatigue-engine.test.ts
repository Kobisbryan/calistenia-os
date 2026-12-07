import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  computeAutoRegulation,
  computeExponentialDecay,
  computeMicrocycleFatigue,
  computeResidualFatigue,
  computeSessionFatigue,
  computeSetFatigue,
  getArticularHalfLifeHours,
  getNeuralHalfLifeHours,
  normalizeEffort,
  rirEffortMultipliers,
} from '@/domain/fatigue-engine';
import { createDefaultAthleteProfile } from '@/domain/presets';
import {
  JOINT_REGIONS,
  type ExerciseDefinition,
  type JointStressProfile,
  type SessionFatigueInput,
  type SetPerformanceInput,
} from '@/domain/types';

// ============================================================================
// Seed exercises matching doc 02 & Golden Fixtures of doc 01 Section 6
// ============================================================================

const makeExercise = (
  overrides: Partial<ExerciseDefinition> & {
    id: string;
    slug: string;
    name: string;
    movementPattern: ExerciseDefinition['movementPattern'];
    armType: ExerciseDefinition['armType'];
    metricType: ExerciseDefinition['metricType'];
    muscularStressFactor: number;
    neuralStressFactor: number;
    jointStressProfile: JointStressProfile;
  }
): ExerciseDefinition => ({
  secondaryPatterns: [],
  defaultRestSeconds: 180,
  recommendedRestMinSeconds: 120,
  recommendedRestMaxSeconds: 240,
  ...overrides,
});

const STRADDLE_PLANCHE = makeExercise({
  id: 'ex-straddle-planche',
  slug: 'straddle_planche_hold',
  name: 'Straddle / Full Planche (Isometria)',
  movementPattern: 'horizontal_push',
  armType: 'straight_arm',
  metricType: 'hold_seconds',
  muscularStressFactor: 1.4,
  neuralStressFactor: 1.8,
  jointStressProfile: {
    wrist: 1.9,
    elbow: 1.6,
    distal_biceps: 1.9,
    shoulder: 2.0,
    scapula: 1.5,
    lower_back: 0.6,
    knee: 0.0,
  },
});

const WEIGHTED_DIP = makeExercise({
  id: 'ex-weighted-dip',
  slug: 'weighted_dip',
  name: 'Paralela Lastrada (Weighted Dip +kg)',
  movementPattern: 'vertical_push',
  armType: 'bent_arm',
  metricType: 'reps',
  muscularStressFactor: 1.6,
  neuralStressFactor: 1.6,
  jointStressProfile: {
    wrist: 0.7,
    elbow: 1.1,
    distal_biceps: 0.3,
    shoulder: 1.4,
    scapula: 0.8,
    lower_back: 0.2,
    knee: 0.0,
  },
});

const BAR_MUSCLE_UP = makeExercise({
  id: 'ex-bar-mu',
  slug: 'bar_muscle_up',
  name: 'Muscle-Up na Barra Fixa (Estrito)',
  movementPattern: 'vertical_pull',
  armType: 'explosive',
  metricType: 'reps',
  muscularStressFactor: 1.4,
  neuralStressFactor: 1.8,
  jointStressProfile: {
    wrist: 1.3,
    elbow: 1.6,
    distal_biceps: 0.9,
    shoulder: 1.5,
    scapula: 1.2,
    lower_back: 0.3,
    knee: 0.0,
  },
});

const PPPU = makeExercise({
  id: 'ex-pppu',
  slug: 'pseudo_planche_push_up',
  name: 'Pseudo Planche Push-Up (PPPU)',
  movementPattern: 'horizontal_push',
  armType: 'bent_arm',
  metricType: 'reps',
  muscularStressFactor: 1.3,
  neuralStressFactor: 1.2,
  jointStressProfile: {
    wrist: 1.4,
    elbow: 1.1,
    distal_biceps: 1.0,
    shoulder: 1.4,
    scapula: 1.1,
    lower_back: 0.4,
    knee: 0.0,
  },
});

const RING_DIP_RTO = makeExercise({
  id: 'ex-ring-dip',
  slug: 'ring_dip_rto',
  name: 'Paralela nas Argolas (Ring Dip + RTO)',
  movementPattern: 'vertical_push',
  armType: 'bent_arm',
  metricType: 'reps',
  muscularStressFactor: 1.5,
  neuralStressFactor: 1.3,
  jointStressProfile: {
    wrist: 0.6,
    elbow: 1.1,
    distal_biceps: 0.8,
    shoulder: 1.5,
    scapula: 1.2,
    lower_back: 0.2,
    knee: 0.0,
  },
});

const WEIGHTED_PULL_UP = makeExercise({
  id: 'ex-wpu',
  slug: 'weighted_pull_up',
  name: 'Barra Fixa Lastrada (Weighted Pull-Up +kg)',
  movementPattern: 'vertical_pull',
  armType: 'bent_arm',
  metricType: 'reps',
  muscularStressFactor: 1.6,
  neuralStressFactor: 1.6,
  jointStressProfile: {
    wrist: 0.5,
    elbow: 1.3,
    distal_biceps: 0.9,
    shoulder: 1.0,
    scapula: 1.1,
    lower_back: 0.2,
    knee: 0.0,
  },
});

const TUCK_FL_ROW = makeExercise({
  id: 'ex-tfl-row',
  slug: 'tuck_front_lever_row',
  name: 'Remada em Tuck Front Lever',
  movementPattern: 'horizontal_pull',
  armType: 'bent_arm',
  metricType: 'reps',
  muscularStressFactor: 1.4,
  neuralStressFactor: 1.3,
  jointStressProfile: {
    wrist: 0.5,
    elbow: 1.2,
    distal_biceps: 0.8,
    shoulder: 1.1,
    scapula: 1.3,
    lower_back: 0.4,
    knee: 0.0,
  },
});

const SCAPULAR_PREHAB = makeExercise({
  id: 'ex-scap-prehab',
  slug: 'scapular_pulls_and_pushes',
  name: 'Ativação Escapular',
  movementPattern: 'mobility_prehab',
  armType: 'straight_arm',
  metricType: 'reps',
  muscularStressFactor: 0.4,
  neuralStressFactor: 0.3,
  jointStressProfile: {
    wrist: 0.2,
    elbow: 0.2,
    distal_biceps: 0.1,
    shoulder: 0.4,
    scapula: 0.7,
    lower_back: 0.1,
    knee: 0.0,
  },
});

describe('FatigueEngine v1.0.0 — Effort Curve & Golden Fixtures (doc 01 Section 6)', () => {
  it('matches all 8 reference points of the RPE/RIR non-linear effort table (doc 01 Sec 1.1)', () => {
    const expectedTable: Array<[number, number, number, number, number]> = [
      [4.0, 0.65, 0.64, 0.49, 0.64],
      [3.0, 0.79, 0.78, 0.67, 0.85],
      [2.5, 0.89, 0.87, 0.81, 0.93],
      [2.0, 1.0, 1.0, 1.0, 1.0],
      [1.5, 1.14, 1.16, 1.27, 1.05],
      [1.0, 1.3, 1.38, 1.64, 1.09],
      [0.5, 1.5, 1.65, 2.16, 1.11],
      [0.0, 1.74, 2.01, 2.87, 1.12],
    ];

    for (const [rir, musc, joint, neural, stim] of expectedTable) {
      const m = rirEffortMultipliers(rir);
      expect(m.muscular).toBeCloseTo(musc, 2);
      expect(m.articular).toBeCloseTo(joint, 2);
      expect(m.neural).toBeCloseTo(neural, 2);
      expect(m.stimulus).toBeCloseTo(stim, 2);
    }

    expect(normalizeEffort({ rpe: 8.5 })).toEqual({
      rpe: 8.5,
      rir: 1.5,
      isSubThreshold: false,
    });
    expect(normalizeEffort({ rir: 2.5 })).toEqual({
      rpe: 7.5,
      rir: 2.5,
      isSubThreshold: false,
    });
  });

  it('Golden Fixture 1: Sessão A Bruta (SFR ~0.52, exact subtotals & joint map)', () => {
    const athleteA = createDefaultAthleteProfile('low_vol_high_int', 'intermediate', 75, {
      jointSensitivities: { distal_biceps: 'sensitive' },
    });

    const sessionA: SessionFatigueInput = {
      sessionId: 'session-a-raw',
      mesocycleFocus: 'strength_intensification',
      athlete: athleteA,
      sets: [
        // 3x7s @RIR 1.0 + 1x7s @RIR 0.0 Straddle Planche
        ...Array.from({ length: 3 }, () => ({
          orderIndex: 0,
          templateExerciseId: 'te-planche',
          exercise: STRADDLE_PLANCHE,
          isWarmup: false,
          holdSeconds: 7,
          leverageLevel: 'straddle',
          leverageFactor: 1.0,
          rir: 1.0,
        })),
        {
          orderIndex: 0,
          templateExerciseId: 'te-planche',
          exercise: STRADDLE_PLANCHE,
          isWarmup: false,
          holdSeconds: 7,
          leverageLevel: 'straddle',
          leverageFactor: 1.0,
          rir: 0.0,
        },
        // 3x5 +30kg, 2-1-1-0 @RIR 1.0 Weighted Dip
        ...Array.from({ length: 3 }, () => ({
          orderIndex: 1,
          templateExerciseId: 'te-dip',
          exercise: WEIGHTED_DIP,
          isWarmup: false,
          reps: 5,
          tempo: '2-1-1-0',
          addedWeightKg: 30,
          rir: 1.0,
        })),
        // 3x3 BW, 1-0-X-0 @RIR 1.0 Bar Muscle-Up (em 3º lugar -> M_order = 0.80)
        ...Array.from({ length: 3 }, () => ({
          orderIndex: 2,
          templateExerciseId: 'te-mu',
          exercise: BAR_MUSCLE_UP,
          isWarmup: false,
          reps: 3,
          tempo: '1-0-X-0',
          rir: 1.0,
        })),
      ],
    };

    const res = computeSessionFatigue(sessionA);

    // Subtotais por exercício
    const [planche, dip, mu] = res.exerciseBreakdowns;
    expect(planche.muscularCost).toBeCloseTo(6.22, 1);
    expect(planche.articularTotalCost).toBeCloseTo(15.52, 1);
    expect(planche.neuralCost).toBeCloseTo(16.44, 1);
    expect(planche.stimulusScore).toBeCloseTo(6.52, 1);
    expect(planche.sfr).toBeCloseTo(0.52, 2);
    expect(planche.orderPenaltyApplied).toBe(false);

    expect(dip.muscularCost).toBeCloseTo(6.67, 1);
    expect(dip.articularTotalCost).toBeCloseTo(7.65, 1);
    expect(dip.neuralCost).toBeCloseTo(11.48, 1);
    expect(dip.stimulusScore).toBeCloseTo(4.86, 1);
    expect(dip.sfr).toBeCloseTo(0.57, 2);

    expect(mu.muscularCost).toBeCloseTo(3.82, 1);
    expect(mu.articularTotalCost).toBeCloseTo(8.59, 1);
    expect(mu.neuralCost).toBeCloseTo(13.09, 1);
    expect(mu.stimulusScore).toBeCloseTo(3.88, 1);
    expect(mu.sfr).toBeCloseTo(0.47, 2);
    expect(mu.orderPenaltyApplied).toBe(true);

    // Totais Sessão A Bruta (tolerância +-0.02 exigida; confere em +-0.01)
    expect(res.totalEffectiveSets).toBe(10);
    expect(res.muscularCost).toBeCloseTo(16.71, 1);
    expect(res.articularTotalCost).toBeCloseTo(31.77, 1);
    expect(res.neuralCost).toBeCloseTo(41.02, 1);
    expect(res.totalStimulus).toBeCloseTo(15.26, 1);
    expect(res.totalWeightedFatigue).toBeCloseTo(29.28, 1);
    expect(Math.abs(res.sfr - 0.52)).toBeLessThanOrEqual(0.01);
    expect(res.sfrZone).toBe('critical');
    expect(res.highRpeSharePct).toBe(100);

    // Mapa articular Sessão A
    expect(res.articularCosts.distal_biceps).toBeCloseTo(23.33, 1);
    expect(res.articularCosts.wrist).toBeCloseTo(23.07, 1);
    expect(res.articularCosts.elbow).toBeCloseTo(25.02, 1);
    expect(res.articularCosts.shoulder).toBeCloseTo(28.8, 1);
    expect(res.articularCosts.scapula).toBeCloseTo(20.55, 1);
    expect(res.articularCosts.lower_back).toBeCloseTo(6.59, 1);
    expect(res.articularCosts.knee).toBe(0);
  });

  it('Golden Fixture 2: QuickFix Sessão A (SFR ~0.68, custos dentro do orçamento)', () => {
    const athleteA = createDefaultAthleteProfile('low_vol_high_int', 'intermediate', 75, {
      jointSensitivities: { distal_biceps: 'sensitive' },
    });

    const quickFixSessionA: SessionFatigueInput = {
      sessionId: 'session-a-quickfix',
      mesocycleFocus: 'strength_intensification',
      athlete: athleteA,
      sets: [
        ...Array.from({ length: 4 }, () => ({
          orderIndex: 0,
          templateExerciseId: 'te-planche',
          exercise: STRADDLE_PLANCHE,
          isWarmup: false,
          holdSeconds: 7,
          leverageLevel: 'straddle',
          leverageFactor: 1.0,
          rir: 1.5,
        })),
        ...Array.from({ length: 3 }, () => ({
          orderIndex: 1,
          templateExerciseId: 'te-dip',
          exercise: WEIGHTED_DIP,
          isWarmup: false,
          reps: 5,
          tempo: '2-1-1-0',
          addedWeightKg: 30,
          rir: 1.5,
        })),
      ],
    };

    const res = computeSessionFatigue(quickFixSessionA);

    expect(res.totalEffectiveSets).toBe(7);
    expect(res.muscularCost).toBeCloseTo(10.84, 1);
    expect(res.articularTotalCost).toBeCloseTo(18.25, 1);
    expect(res.neuralCost).toBeCloseTo(19.59, 1);
    expect(res.articularCosts.distal_biceps).toBeCloseTo(13.44, 1);
    expect(res.articularCosts.shoulder).toBeCloseTo(16.62, 1);
    expect(res.articularCosts.wrist).toBeCloseTo(12.71, 1);
    expect(res.articularCosts.elbow).toBeCloseTo(13.2, 1);
    expect(res.totalStimulus).toBeCloseTo(10.94, 1);
    expect(res.totalWeightedFatigue).toBeCloseTo(16.06, 1);
    expect(Math.abs(res.sfr - 0.68)).toBeLessThanOrEqual(0.01);
    expect(res.sfrZone).toBe('high_cost');
  });

  it('Golden Fixture 3: Sessão B Alto Volume Controlado (SFR ~1.01, 16 séries efetivas + 2 pré-hab)', () => {
    const athleteB = createDefaultAthleteProfile('high_vol_controlled', 'intermediate', 75);

    const sessionB: SessionFatigueInput = {
      sessionId: 'session-b',
      mesocycleFocus: 'accumulation_hypertrophy',
      athlete: athleteB,
      sets: [
        ...Array.from({ length: 4 }, () => ({
          orderIndex: 0,
          templateExerciseId: 'te-pppu',
          exercise: PPPU,
          isWarmup: false,
          reps: 10,
          tempo: '3-1-1-0',
          rir: 2.5,
        })),
        ...Array.from({ length: 4 }, () => ({
          orderIndex: 1,
          templateExerciseId: 'te-rdip',
          exercise: RING_DIP_RTO,
          isWarmup: false,
          reps: 10,
          tempo: '2-0-1-0',
          rir: 2.5,
        })),
        ...Array.from({ length: 4 }, () => ({
          orderIndex: 2,
          templateExerciseId: 'te-wpu',
          exercise: WEIGHTED_PULL_UP,
          isWarmup: false,
          reps: 8,
          tempo: '2-0-1-0',
          addedWeightKg: 10,
          rir: 2.5,
        })),
        ...Array.from({ length: 4 }, () => ({
          orderIndex: 3,
          templateExerciseId: 'te-tfl',
          exercise: TUCK_FL_ROW,
          isWarmup: false,
          reps: 8,
          tempo: '2-1-1-0',
          rir: 2.5,
        })),
        ...Array.from({ length: 2 }, () => ({
          orderIndex: 4,
          templateExerciseId: 'te-prehab',
          exercise: SCAPULAR_PREHAB,
          isWarmup: false,
          reps: 12,
          tempo: '2-1-1-0',
          rir: 4.0,
        })),
      ],
    };

    const res = computeSessionFatigue(sessionB);

    expect(res.totalEffectiveSets).toBe(16);
    expect(res.muscularCost).toBeCloseTo(22.57, 1);
    expect(res.articularTotalCost).toBeCloseTo(21.6, 1);
    expect(res.neuralCost).toBeCloseTo(18.52, 1);
    expect(res.totalStimulus).toBeCloseTo(21.24, 1);
    expect(res.totalWeightedFatigue).toBeCloseTo(21.02, 1);
    expect(Math.abs(res.sfr - 1.01)).toBeLessThanOrEqual(0.01);
    expect(res.sfrZone).toBe('excellent');

    expect(res.articularCosts.elbow).toBeCloseTo(17.93, 1);
    expect(res.articularCosts.distal_biceps).toBeCloseTo(13.32, 1);
    expect(res.articularCosts.scapula).toBeCloseTo(18.68, 1);
    expect(res.articularCosts.shoulder).toBeCloseTo(19.33, 1);
    expect(res.articularCosts.wrist).toBeCloseTo(11.74, 1);
    expect(res.articularCosts.lower_back).toBeCloseTo(4.69, 1);
    expect(res.budgetUtilizationPct.muscular).toBeLessThan(85);
    expect(res.budgetUtilizationPct.neural).toBeLessThan(85);
    expect(res.budgetUtilizationPct.articularMax).toBeLessThan(85);
  });
});

describe('FatigueEngine — Microcycle, Decay & Auto-Regulation', () => {
  it('computes exponential decay half-lives and sensitivity multipliers accurately', () => {
    expect(computeExponentialDecay(10, 30, 30)).toBeCloseTo(5, 5);
    expect(computeExponentialDecay(10, 60, 30)).toBeCloseTo(2.5, 5);
    expect(getArticularHalfLifeHours(false, 1.0)).toBe(42);
    expect(getArticularHalfLifeHours(true, 1.0)).toBe(60);
    expect(getArticularHalfLifeHours(true, 1.25)).toBeCloseTo(69, 2);
    expect(getArticularHalfLifeHours(true, 1.5)).toBeCloseTo(78, 2);
    expect(getNeuralHalfLifeHours(20)).toBe(24);
    expect(getNeuralHalfLifeHours(35)).toBe(36);

    const athlete = createDefaultAthleteProfile('moderate_hybrid', 'intermediate', 75);
    const s1 = computeSessionFatigue({
      athlete,
      sets: [
        {
          orderIndex: 0,
          exercise: WEIGHTED_DIP,
          isWarmup: false,
          reps: 8,
          rir: 2.0,
        },
      ],
    });

    const residual30h = computeResidualFatigue(
      [{ timeHours: 0, summary: s1, hasHeavyTendonLoad: false }],
      30,
      athlete.jointSensitivityMap
    );
    expect(residual30h.muscular).toBeCloseTo(s1.muscularCost * 0.5, 4);
    expect(residual30h.neural).toBeLessThan(s1.neuralCost * 0.5);
  });

  it('aggregates multiple sessions on the same day, secondary pattern 0.5 credits, and weekly SFR MRV penalty', () => {
    const athlete = createDefaultAthleteProfile('low_vol_high_int', 'intermediate', 75);
    const muWithSecondary: ExerciseDefinition = {
      ...BAR_MUSCLE_UP,
      secondaryPatterns: ['vertical_push'],
    };

    const s1 = computeSessionFatigue({
      sessionId: 's1',
      athlete,
      sets: Array.from({ length: 6 }, () => ({
        orderIndex: 0,
        exercise: muWithSecondary,
        isWarmup: false,
        reps: 3,
        rir: 2.0,
      })),
    });

    expect(s1.setsByPattern.vertical_pull).toBe(6);
    expect(s1.setsByPattern.vertical_push).toBe(3); // 0.5 * 6

    const micro = computeMicrocycleFatigue({
      athlete,
      sessions: [
        {
          sessionId: 's1',
          dayOfWeek: 1,
          summary: s1,
          hasHeavyStraightArm: true,
          highRpeSetCount: 0,
        },
        {
          sessionId: 's2',
          dayOfWeek: 1, // mesma data (2 sessões no mesmo dia)
          summary: s1,
          hasHeavyStraightArm: true,
          highRpeSetCount: 0,
        },
      ],
    });

    expect(micro.weeklySetsByPattern.vertical_pull).toBe(12); // > MRV (11)
    expect(micro.landmarkStatusByPattern.vertical_pull).toBe('above_mrv');
    expect(micro.minHoursBetweenStraightArmSessions).toBe(0);
    expect(micro.weeklySfr).toBeLessThan(s1.sfr); // penalidade por excesso de MRV
  });

  it('classifies R_pre into all 4 deterministic zones (green, yellow, orange, red)', () => {
    const green = computeAutoRegulation({
      sleepScore: 9,
      energyScore: 9,
      jointDiscomfort: { shoulder: 1 },
    });
    expect(green.readinessIndex).toBe(90);
    expect(green.status).toBe('green');
    expect(green.recommendedVolumeDeltaPct).toBe(0);

    const yellowByPain = computeAutoRegulation({
      sleepScore: 9,
      energyScore: 9,
      jointDiscomfort: { elbow: 3 },
    });
    expect(yellowByPain.readinessIndex).toBe(80);
    expect(yellowByPain.status).toBe('yellow');
    expect(yellowByPain.recommendedVolumeDeltaPct).toBe(-20);
    expect(yellowByPain.flaggedJoints).toContain('elbow');

    const orange = computeAutoRegulation({
      sleepScore: 7,
      energyScore: 7,
      jointDiscomfort: { wrist: 5 },
    });
    expect(orange.readinessIndex).toBe(45);
    expect(orange.status).toBe('orange');
    expect(orange.recommendedVolumeDeltaPct).toBe(-45);
    expect(orange.maxRpeCap).toBe(7.5);

    const redByAcutePain = computeAutoRegulation({
      sleepScore: 8,
      energyScore: 8,
      jointDiscomfort: { distal_biceps: 7 },
    });
    expect(redByAcutePain.status).toBe('red');
    expect(redByAcutePain.recommendedVolumeDeltaPct).toBe(-100);
    expect(redByAcutePain.blockedJoints).toContain('distal_biceps');
  });
});

describe('FatigueEngine — Property-Based Invariants (fast-check)', () => {
  const athlete = createDefaultAthleteProfile('moderate_hybrid', 'intermediate', 75);

  it('guarantees strict monotonicity as RIR decreases (4 -> 0) and decreasing SFR for RIR <= 2.5', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 20 }),
        fc.double({ min: 0.2, max: 2.0, noNaN: true }),
        fc.double({ min: 0.2, max: 2.0, noNaN: true }),
        fc.double({ min: 0.75, max: 1.35, noNaN: true }),
        (reps, fMusc, fNeural, levFactor) => {
          const ex = makeExercise({
            id: 'prop-ex',
            slug: 'prop_ex',
            name: 'Prop Ex',
            movementPattern: 'horizontal_push',
            armType: 'bent_arm',
            metricType: 'reps',
            muscularStressFactor: fMusc,
            neuralStressFactor: fNeural,
            jointStressProfile: {
              wrist: 1.0,
              elbow: 1.0,
              distal_biceps: 0.5,
              shoulder: 1.2,
              scapula: 0.8,
              lower_back: 0.2,
              knee: 0.0,
            },
          });

          const rirs = [4.0, 3.0, 2.5, 2.0, 1.5, 1.0, 0.5, 0.0];
          const results = rirs.map((rir) =>
            computeSetFatigue(
              { exercise: ex, isWarmup: false, reps, leverageFactor: levFactor, rir },
              athlete
            )
          );

          for (let i = 1; i < results.length; i += 1) {
            expect(results[i].muscularCost).toBeGreaterThan(results[i - 1].muscularCost);
            expect(results[i].articularTotalCost).toBeGreaterThan(
              results[i - 1].articularTotalCost
            );
            expect(results[i].neuralCost).toBeGreaterThan(results[i - 1].neuralCost);
          }

          // Para RIR <= 2.5 (índices 2..7), SFR deve ser estritamente decrescente
          for (let i = 3; i < results.length; i += 1) {
            expect(results[i].sfr).toBeLessThan(results[i - 1].sfr);
          }
        }
      ),
      { numRuns: 50 }
    );
  });

  it('never produces NaN or Infinity across arbitrary valid & extreme inputs', () => {
    fc.assert(
      fc.property(
        fc.option(fc.integer({ min: 0, max: 50 }), { nil: null }),
        fc.option(fc.integer({ min: 0, max: 120 }), { nil: null }),
        fc.double({ min: -5, max: 15, noNaN: true }),
        fc.double({ min: 0, max: 100, noNaN: true }),
        fc.double({ min: 0, max: 50, noNaN: true }),
        fc.double({ min: 0.5, max: 2.0, noNaN: true }),
        fc.boolean(),
        (reps, holdSeconds, rir, addedWeightKg, bandAssistanceKg, leverageFactor, isWarmup) => {
          const input: SetPerformanceInput = {
            exercise: WEIGHTED_DIP,
            isWarmup,
            reps,
            holdSeconds,
            rir,
            addedWeightKg,
            bandAssistanceKg,
            leverageFactor,
          };
          const out = computeSetFatigue(input, athlete);
          expect(Number.isFinite(out.muscularCost)).toBe(true);
          expect(Number.isFinite(out.neuralCost)).toBe(true);
          expect(Number.isFinite(out.articularTotalCost)).toBe(true);
          expect(Number.isFinite(out.stimulusScore)).toBe(true);
          expect(Number.isFinite(out.sfr)).toBe(true);
          for (const r of JOINT_REGIONS) {
            expect(Number.isFinite(out.articularCosts[r])).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('isolates joint sensitivity S_user[j] exclusively to articular region j and articularTotalCost', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...JOINT_REGIONS),
        fc.double({ min: 0.85, max: 1.5, noNaN: true }),
        (targetRegion, newFactor) => {
          const baseAthlete = createDefaultAthleteProfile('moderate_hybrid', 'intermediate', 75);
          const modAthlete = {
            ...baseAthlete,
            jointSensitivityMap: {
              ...baseAthlete.jointSensitivityMap,
              [targetRegion]: newFactor,
            },
          };

          const setInput: SetPerformanceInput = {
            exercise: STRADDLE_PLANCHE,
            isWarmup: false,
            holdSeconds: 10,
            rir: 2.0,
          };

          const baseOut = computeSetFatigue(setInput, baseAthlete);
          const modOut = computeSetFatigue(setInput, modAthlete);

          // Muscular e neural são 100% invariantes a S_user[j]
          expect(modOut.muscularCost).toBe(baseOut.muscularCost);
          expect(modOut.neuralCost).toBe(baseOut.neuralCost);

          // Outras regiões articulares permanecem idênticas
          for (const r of JOINT_REGIONS) {
            if (r === targetRegion) {
              expect(modOut.articularCosts[r]).toBeCloseTo(
                baseOut.articularCosts[r] * newFactor,
                6
              );
            } else {
              expect(modOut.articularCosts[r]).toBe(baseOut.articularCosts[r]);
            }
          }
        }
      ),
      { numRuns: 40 }
    );
  });

  it('never applies M_order penalty to the 1st exercise of a session regardless of set count', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 8 }), (numSets) => {
        const res = computeSessionFatigue({
          athlete,
          sets: Array.from({ length: numSets }, () => ({
            orderIndex: 0,
            templateExerciseId: 'te-first',
            exercise: STRADDLE_PLANCHE,
            isWarmup: false,
            holdSeconds: 8,
            rir: 0.5,
          })),
        });
        expect(res.exerciseBreakdowns[0].orderPenaltyApplied).toBe(false);
        expect(res.exerciseBreakdowns[0].preExNeural).toBe(0);
      }),
      { numRuns: 15 }
    );
  });
});
