import { describe, expect, it } from 'vitest';
import {
  BAND_ASSISTANCE_KG,
  BASE_JOINT_CAPS,
  JOINT_SENSITIVITY_MULTIPLIERS,
  MESOCYCLE_FOCUS_PRESETS,
  RESPONSIVENESS_PRESETS,
  TRAINING_AGE_TIER_MODIFIERS,
  buildFatigueCeilingsForProfile,
  buildVolumeLandmarksForProfile,
  createDefaultAthleteProfile,
  createJointSensitivityMap,
  getCombinedChainMrv,
} from '@/domain/presets';
import {
  JOINT_REGIONS,
  LOAD_MOVEMENT_PATTERNS,
  MESOCYCLE_FOCUSES,
  RESPONSIVENESS_STYLES,
  TRAINING_AGE_TIERS,
} from '@/domain/types';

describe('Responsiveness presets & Training Fingerprint', () => {
  it('enforces invariant 2 <= MEV < MAV_low <= MAV_high < MRV <= 30 across all 4 styles and 3 tiers', () => {
    for (const style of RESPONSIVENESS_STYLES) {
      for (const tier of TRAINING_AGE_TIERS) {
        const landmarks = buildVolumeLandmarksForProfile(style, tier);

        for (const pattern of LOAD_MOVEMENT_PATTERNS) {
          const lm = landmarks[pattern];
          expect(lm.MRV).not.toBeNull();
          expect(lm.MEV).toBeGreaterThanOrEqual(2);
          expect(lm.MEV).toBeLessThan(lm.MAV_low);
          expect(lm.MAV_low).toBeLessThanOrEqual(lm.MAV_high);
          expect(lm.MAV_high).toBeLessThan(lm.MRV as number);
          expect(lm.MRV as number).toBeLessThanOrEqual(30);
        }

        // mobility_prehab sempre possui MRV: null
        expect(landmarks.mobility_prehab.MRV).toBeNull();
        expect(landmarks.mobility_prehab.MEV).toBeGreaterThan(0);
      }
    }
  });

  it('matches recalibrated UD caps from doc 01 Section 4.3 for intermediate tier', () => {
    const lv = buildFatigueCeilingsForProfile('low_vol_high_int', 'intermediate');
    expect(lv.sessionMuscularMax).toBe(20.0);
    expect(lv.weeklyMuscularMax).toBe(54.0);
    expect(lv.sessionNeuralMax).toBe(28.0);
    expect(lv.weeklyNeuralMax).toBe(72.0);
    expect(lv.sessionJointMaxByRegion).toEqual({
      distal_biceps: 18.0,
      wrist: 20.0,
      elbow: 22.0,
      shoulder: 26.0,
      scapula: 24.0,
      lower_back: 20.0,
      knee: 24.0,
    });
    expect(lv.minStraightArmRestHours).toBe(48);

    const hv = buildFatigueCeilingsForProfile('high_vol_controlled', 'intermediate');
    expect(hv.sessionMuscularMax).toBe(28.0);
    expect(hv.weeklyMuscularMax).toBe(94.0);
    expect(hv.sessionNeuralMax).toBe(22.0);
    expect(hv.weeklyNeuralMax).toBe(70.0);
    expect(hv.sessionJointMaxByRegion.shoulder).toBe(27.3);
    expect(hv.sessionJointMaxByRegion.scapula).toBe(25.2);
    expect(hv.sessionJointMaxByRegion.knee).toBe(26.4);

    const hf = buildFatigueCeilingsForProfile('high_freq_skill', 'intermediate');
    expect(hf.sessionMuscularMax).toBe(18.0);
    expect(hf.weeklyMuscularMax).toBe(70.0);
    expect(hf.sessionNeuralMax).toBe(19.0);
    expect(hf.weeklyNeuralMax).toBe(80.0);
    expect(hf.sessionJointMaxByRegion.distal_biceps).toBe(16.2);
  });

  it('scales joint ceilings by training_age_tier (0.75x beginner, 1.0x intermediate, 1.2x advanced)', () => {
    const beg = buildFatigueCeilingsForProfile('low_vol_high_int', 'beginner');
    const adv = buildFatigueCeilingsForProfile('low_vol_high_int', 'advanced');

    expect(beg.minStraightArmRestHours).toBe(72);
    expect(adv.minStraightArmRestHours).toBe(48);

    for (const region of JOINT_REGIONS) {
      expect(beg.sessionJointMaxByRegion[region]).toBeCloseTo(
        BASE_JOINT_CAPS[region].sessionJointCap * 0.75,
        2
      );
      expect(adv.sessionJointMaxByRegion[region]).toBeCloseTo(
        BASE_JOINT_CAPS[region].sessionJointCap * 1.2,
        2
      );
    }

    expect(TRAINING_AGE_TIER_MODIFIERS.beginner.volumeMultiplier).toBe(0.8);
    expect(TRAINING_AGE_TIER_MODIFIERS.intermediate.volumeMultiplier).toBe(1.0);
    expect(TRAINING_AGE_TIER_MODIFIERS.advanced.volumeMultiplier).toBe(1.15);
  });

  it('exposes canonical band assistance kg, joint sensitivity multipliers, and 5 mesocycle presets', () => {
    expect(JOINT_SENSITIVITY_MULTIPLIERS).toEqual({
      resilient: 0.85,
      normal: 1.0,
      sensitive: 1.25,
      protected: 1.5,
    });
    expect(BAND_ASSISTANCE_KG).toEqual({
      none: 0,
      extra_light: 5,
      light: 10,
      medium: 18,
      heavy: 28,
      extra_heavy: 40,
    });

    for (const focus of MESOCYCLE_FOCUSES) {
      const preset = MESOCYCLE_FOCUS_PRESETS[focus];
      expect(preset.focus).toBe(focus);
      expect(preset.defaultPlannedWeeks).toBeGreaterThanOrEqual(1);
    }

    expect(RESPONSIVENESS_PRESETS.low_vol_high_int.maxHighRpeRatio).toBe(0.65);
    expect(RESPONSIVENESS_PRESETS.high_freq_skill.maxHighRpeRatio).toBe(0.15);
  });

  it('creates a ready-to-use AthleteProfileContext and computes combined push/pull chain MRV', () => {
    const profile = createDefaultAthleteProfile('moderate_hybrid', 'intermediate', 75, {
      jointSensitivities: { distal_biceps: 'sensitive', wrist: 'protected' },
    });

    expect(profile.bodyweightKg).toBe(75);
    expect(profile.jointSensitivityMap.distal_biceps).toBe(1.25);
    expect(profile.jointSensitivityMap.wrist).toBe(1.5);
    expect(profile.jointSensitivityMap.shoulder).toBe(1.0);

    // moderate_hybrid: MRV_hpush (15) + MRV_vpush (14) = 29 -> round(0.80 * 29) = 23
    expect(getCombinedChainMrv(profile.volumeLandmarks, 'push')).toBe(23);
    // MRV_hpull (16) + MRV_vpull (16) = 32 -> round(0.80 * 32) = 26
    expect(getCombinedChainMrv(profile.volumeLandmarks, 'pull')).toBe(26);

    const customMap = createJointSensitivityMap({ elbow: 1.25 });
    expect(customMap.elbow).toBe(1.25);
    expect(customMap.knee).toBe(1.0);
  });
});
