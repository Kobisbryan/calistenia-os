import { describe, expect, it } from 'vitest';
import {
  calibrationEngine,
  compareMesocycles,
  computeExpectedSrpe,
  computeSrpeDivergence,
  evaluateDeloadNeed,
  proposeCalibration,
  summarizeMesocycle,
} from '@/domain/calibration-engine';
import { computeSessionFatigue } from '@/domain/fatigue-engine';
import { createDefaultAthleteProfile } from '@/domain/presets';
import {
  LOAD_MOVEMENT_PATTERNS,
  type ExerciseDefinition,
  type WeeklyTelemetryPoint,
} from '@/domain/types';

const makeWeek = (
  weekNumber: number,
  overrides: Partial<WeeklyTelemetryPoint> = {}
): WeeklyTelemetryPoint => ({
  weekNumber,
  isDeload: false,
  effectiveSetsByPattern: {
    horizontal_push: 10,
    vertical_push: 9,
    horizontal_pull: 11,
    vertical_pull: 11,
    legs: 10,
    core_compression: 9,
    mobility_prehab: 40,
  },
  weeklyNeuralCost: 50,
  weeklyArticularPeak: 35,
  avgReadinessScore: 82,
  peakJointDiscomfort: 1,
  peakDiscomfortRegion: null,
  avgSessionSrpe: 7.5,
  avgSrpeDivergence: 0.1,
  avgTechnicalQuality: 4.5,
  performanceTrendPct: 1.5,
  ...overrides,
});

describe('CalibrationEngine — DeloadScore (01 Section 5.3) & sRPE Divergence', () => {
  const athlete = createDefaultAthleteProfile('moderate_hybrid', 'intermediate', 75);

  it('computes expected sRPE and ΔsRPE cleanly (doc 01 Section 5.2)', () => {
    const dip: ExerciseDefinition = {
      id: 'ex-dip',
      slug: 'parallel_bar_dip',
      name: 'Dip',
      movementPattern: 'vertical_push',
      secondaryPatterns: [],
      armType: 'bent_arm',
      metricType: 'reps',
      muscularStressFactor: 1.2,
      neuralStressFactor: 0.9,
      jointStressProfile: {
        wrist: 0.5,
        elbow: 0.8,
        distal_biceps: 0.2,
        shoulder: 1.1,
        scapula: 0.7,
        lower_back: 0.1,
        knee: 0,
      },
      defaultRestSeconds: 120,
      recommendedRestMinSeconds: 90,
      recommendedRestMaxSeconds: 150,
    };

    const summary = computeSessionFatigue({
      athlete,
      sets: Array.from({ length: 10 }, () => ({
        orderIndex: 0,
        exercise: dip,
        isWarmup: false,
        reps: 8,
        rir: 2.0,
      })),
    });

    const expected = computeExpectedSrpe(summary, athlete.fatigueCeilings);
    expect(expected).toBeGreaterThanOrEqual(4.0);
    expect(expected).toBeLessThanOrEqual(10.0);

    const delta = computeSrpeDivergence(expected + 1.8, summary, athlete.fatigueCeilings);
    expect(delta).toBeCloseTo(1.8, 4);
  });

  it('returns none (<35), preventive_amber (35-59), active_deload (>=60), and acute pain override (>=6/10)', () => {
    // Cenário saudável (< 35)
    const healthy = evaluateDeloadNeed([makeWeek(1), makeWeek(2), makeWeek(3)], athlete);
    expect(healthy.deloadScore).toBe(0);
    expect(healthy.shouldDeload).toBe(false);
    expect(healthy.urgency).toBe('none');

    // Alerta preventivo âmbar (35–59): apenas dor articular >= 4 (+35)
    const amber = evaluateDeloadNeed(
      [
        makeWeek(1, { peakJointDiscomfort: 1 }),
        makeWeek(2, { peakJointDiscomfort: 4, peakDiscomfortRegion: 'elbow' }),
      ],
      athlete
    );
    expect(amber.deloadScore).toBe(35);
    expect(amber.shouldDeload).toBe(false);
    expect(amber.urgency).toBe('preventive_amber');
    expect(amber.triggeredRules).toContain('joint_pain_escalation');

    // Deload ativo (>= 60): prontidão baixa (+30) + regressão >= 5% (+30) + qualidade técnica <= 2 (+20) = 80
    const active = evaluateDeloadNeed(
      [
        makeWeek(1, { avgReadinessScore: 78 }),
        makeWeek(2, { avgReadinessScore: 68 }),
        makeWeek(3, {
          avgReadinessScore: 55,
          performanceTrendPct: -6.0,
          avgTechnicalQuality: 2.0,
        }),
      ],
      athlete
    );
    expect(active.deloadScore).toBe(80);
    expect(active.shouldDeload).toBe(true);
    expect(active.urgency).toBe('active_deload');
    expect(active.triggeredRules).toEqual(
      expect.arrayContaining([
        'readiness_drop_streak',
        'performance_regression',
        'tech_quality_or_srpe_divergence',
      ])
    );

    // Override imediato de dor aguda >= 6/10 (mesmo com deloadScore < 60)
    const override = evaluateDeloadNeed(
      [makeWeek(1, { peakJointDiscomfort: 6, peakDiscomfortRegion: 'distal_biceps' })],
      athlete
    );
    expect(override.deloadScore).toBe(35);
    expect(override.shouldDeload).toBe(true);
    expect(override.urgency).toBe('active_deload');
    expect(override.triggeredRules).toContain('acute_joint_pain_override');
  });

  it('triggers accumulation_duration at 4 weeks for low_vol_high_int and 6 weeks for moderate_hybrid', () => {
    const lvAthlete = createDefaultAthleteProfile('low_vol_high_int', 'intermediate', 75);
    const fourWeeks = [1, 2, 3, 4].map((w) => makeWeek(w));

    const lvEval = evaluateDeloadNeed(fourWeeks, lvAthlete, {
      mesocycleFocus: 'strength_intensification',
    });
    expect(lvEval.triggeredRules).toContain('accumulation_duration');

    const modEval4 = evaluateDeloadNeed(fourWeeks, athlete);
    expect(modEval4.triggeredRules).not.toContain('accumulation_duration');

    const sixWeeks = [1, 2, 3, 4, 5, 6].map((w) => makeWeek(w));
    const modEval6 = evaluateDeloadNeed(sixWeeks, athlete);
    expect(modEval6.triggeredRules).toContain('accumulation_duration');
  });
});

describe('CalibrationEngine — 5-Scenario Recalibration Matrix & EfficiencyIndex (01 Section 5.4)', () => {
  const athlete = createDefaultAthleteProfile('moderate_hybrid', 'intermediate', 75);

  it('Scenario 1: High progress + Optimal recovery within MAV -> proposes MRV + 1', () => {
    const weeks = [1, 2, 3, 4, 5].map((w) =>
      makeWeek(w, {
        avgReadinessScore: 84,
        peakJointDiscomfort: 1,
        performanceTrendPct: 1.4, // +7.0% total
      })
    );

    const proposal = proposeCalibration({
      mesocycleMeta: { id: 'm1', name: 'Acúmulo 1', focus: 'accumulation_hypertrophy' },
      weeks,
      athlete,
    });

    expect(proposal.acceptedByUser).toBeNull();
    expect(proposal.proposedLandmarks.horizontal_push.MRV).toBe(
      (athlete.volumeLandmarks.horizontal_push.MRV as number) + 1
    );
    expect(proposal.proposedLandmarks.horizontal_push.MEV).toBe(
      athlete.volumeLandmarks.horizontal_push.MEV
    );
    expect(proposal.metricsSummary.efficiencyIndex).toBeGreaterThan(0);
  });

  it('Scenario 2: Stagnant progress + Optimal recovery near MEV -> raises MEV +1 and MAV +1/+2', () => {
    const weeks = [1, 2, 3, 4].map((w) =>
      makeWeek(w, {
        effectiveSetsByPattern: {
          horizontal_push: 6, // == MEV
          vertical_push: 6,
          horizontal_pull: 6,
          vertical_pull: 6,
          legs: 6,
          core_compression: 6,
          mobility_prehab: 40,
        },
        avgReadinessScore: 85,
        peakJointDiscomfort: 1,
        performanceTrendPct: 0.2, // +0.8% total (< 2%)
      })
    );

    const proposal = proposeCalibration({
      mesocycleMeta: { id: 'm2', name: 'Baixo Vol', focus: 'accumulation_hypertrophy' },
      weeks,
      athlete,
    });

    expect(proposal.proposedLandmarks.horizontal_push.MEV).toBe(7);
    expect(proposal.proposedLandmarks.horizontal_push.MAV_low).toBe(10);
    expect(proposal.proposedLandmarks.horizontal_push.MAV_high).toBe(14);
  });

  it('Scenario 4 & 5: Stagnant + Overload + recurring joint pain >= 4 -> MRV -2 and S_user[j*] +0.25', () => {
    const weeks = [1, 2, 3, 4].map((w) =>
      makeWeek(w, {
        effectiveSetsByPattern: {
          horizontal_push: 14,
          vertical_push: 13,
          horizontal_pull: 15,
          vertical_pull: 15,
          legs: 14,
          core_compression: 14,
          mobility_prehab: 30,
        },
        avgReadinessScore: 56,
        avgSrpeDivergence: 1.5,
        peakJointDiscomfort: w >= 2 ? 5 : 2,
        peakDiscomfortRegion: w >= 2 ? 'distal_biceps' : null,
        performanceTrendPct: -0.5, // -2% total
      })
    );

    const proposal = calibrationEngine.proposeCalibration({
      mesocycleMeta: { id: 'm4', name: 'Overreach', focus: 'strength_intensification' },
      weeks,
      athlete,
    });

    // MRV reduzido em 2 séries respeitando invariante
    for (const pattern of LOAD_MOVEMENT_PATTERNS) {
      const prevMrv = athlete.volumeLandmarks[pattern].MRV as number;
      const next = proposal.proposedLandmarks[pattern];
      expect(next.MRV).toBe(prevMrv - 2);
      expect(next.MEV).toBeLessThan(next.MAV_low);
      expect(next.MAV_low).toBeLessThanOrEqual(next.MAV_high);
      expect(next.MAV_high).toBeLessThan(next.MRV as number);
    }

    // Sensibilidade articular distal_biceps: 1.00 -> 1.25
    expect(proposal.proposedJointSensitivity?.distal_biceps).toBe(1.25);
    expect(proposal.jointSensitivityProposals).toHaveLength(1);
    expect(proposal.jointSensitivityProposals[0].region).toBe('distal_biceps');
  });

  it('compares mesocycles by EfficiencyIndex and recommends style when advantage >= 25%', () => {
    const blockLowVol = {
      ...summarizeMesocycle(
        { id: 'b1', name: 'Força LV-HI', focus: 'strength_intensification' },
        [1, 2, 3, 4].map((w) =>
          makeWeek(w, {
            weeklyNeuralCost: 42,
            weeklyArticularPeak: 28,
            peakJointDiscomfort: 1,
            performanceTrendPct: 2.2,
          })
        )
      ),
      responsivenessStyle: 'low_vol_high_int' as const,
    };

    const blockHighVol = {
      ...summarizeMesocycle(
        { id: 'b2', name: 'Alto Volume', focus: 'accumulation_hypertrophy' },
        [1, 2, 3, 4].map((w) =>
          makeWeek(w, {
            weeklyNeuralCost: 65,
            weeklyArticularPeak: 55,
            peakJointDiscomfort: 4,
            performanceTrendPct: 0.9,
          })
        )
      ),
      responsivenessStyle: 'high_vol_controlled' as const,
    };

    const cmp = compareMesocycles([blockHighVol, blockLowVol]);
    expect(cmp.bestPerformingBlockId).toBe('b1');
    expect(cmp.lowestJointStressBlockId).toBe('b1');
    expect(cmp.recommendedResponsivenessStyle).toBe('low_vol_high_int');
  });
});
