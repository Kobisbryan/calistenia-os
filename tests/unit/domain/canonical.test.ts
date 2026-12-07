import { describe, expect, it } from 'vitest';
import {
  ALERT_CODES,
  ARM_TYPES,
  BAND_ASSISTANCE_CODES,
  BAND_ASSISTANCE_KG_MAP,
  FATIGUE_AXES,
  FATIGUE_FORMULA_VERSION,
  JOINT_REGIONS,
  JOINT_SENSITIVITY_MULTIPLIERS,
  MESOCYCLE_FOCUSES,
  METRIC_TYPES,
  MOVEMENT_PATTERNS,
  QUICK_FIX_ACTION_TYPES,
  RESPONSIVENESS_STYLES,
  SKILL_STATUSES,
  TRAINING_AGE_TIERS,
} from '@/domain/types/canonical';

describe('Canonical domain contracts', () => {
  it('exposes exact canonical counts aligned with 05-revisao-integracao.md', () => {
    expect(FATIGUE_FORMULA_VERSION).toBe('v1.0.0');
    expect(FATIGUE_AXES).toHaveLength(3);
    expect(JOINT_REGIONS).toHaveLength(7);
    expect(ARM_TYPES).toHaveLength(4);
    expect(MOVEMENT_PATTERNS).toHaveLength(7);
    expect(METRIC_TYPES).toHaveLength(4);
    expect(RESPONSIVENESS_STYLES).toHaveLength(4);
    expect(TRAINING_AGE_TIERS).toHaveLength(3);
    expect(MESOCYCLE_FOCUSES).toHaveLength(5);
    expect(SKILL_STATUSES).toHaveLength(4);
    expect(ALERT_CODES).toHaveLength(13);
    expect(QUICK_FIX_ACTION_TYPES).toHaveLength(10);
    expect(BAND_ASSISTANCE_CODES).toHaveLength(7);
  });

  it('preserves canonical band assistance kg and joint sensitivity multipliers', () => {
    expect(BAND_ASSISTANCE_KG_MAP).toEqual({
      none: 0,
      extra_light: 5,
      light: 10,
      medium: 18,
      heavy: 28,
      extra_heavy: 40,
    });
    expect(JOINT_SENSITIVITY_MULTIPLIERS).toEqual({
      resilient: 0.85,
      normal: 1.0,
      sensitive: 1.25,
      protected: 1.5,
    });
  });
});
