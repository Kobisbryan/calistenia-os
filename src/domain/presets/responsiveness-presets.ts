/**
 * Presets fisiológicos de individualização ("Training Fingerprint"),
 * marcos MEV/MAV/MRV, tetos de UD recalibrados e presets de Mesociclo.
 *
 * Alinhado 100% com:
 * - 01-motor-desgaste-individualizacao.md (Seções 1.3, 4.1–4.4)
 * - 02-biblioteca-skills-periodizacao.md (Seção 3.3)
 * - 03-arquitetura-dados-tecnica.md (Seção 3.1)
 */

import {
  BAND_ASSISTANCE_KG_MAP,
  JOINT_REGIONS,
  JOINT_SENSITIVITY_MULTIPLIERS,
  LOAD_MOVEMENT_PATTERNS,
  type AthleteProfileContext,
  type BandAssistanceCode,
  type FatigueCeilings,
  type JointRegion,
  type JointSensitivityLevel,
  type JointSensitivityMap,
  type MesocycleFocus,
  type MovementPattern,
  type PatternLandmarks,
  type ResponsivenessStyle,
  type TrainingAgeTier,
  type VolumeLandmarks,
} from '../types';

export { JOINT_SENSITIVITY_MULTIPLIERS };

/** Equivalência padrão de assistência de elásticos em kg (01 Seção 1.3). */
export const BAND_ASSISTANCE_KG: Record<Exclude<BandAssistanceCode, 'custom'>, number> = {
  ...BAND_ASSISTANCE_KG_MAP,
};

/** Fatores de condicionamento / experiência tendínea (01 Seção 4.2). */
export interface TrainingAgeTierModifiers {
  volumeMultiplier: number;
  jointCapMultiplier: number;
  minStraightArmRestHours: number;
  label: string;
}

export const TRAINING_AGE_TIER_MODIFIERS: Record<TrainingAgeTier, TrainingAgeTierModifiers> = {
  beginner: {
    volumeMultiplier: 0.8,
    jointCapMultiplier: 0.75,
    minStraightArmRestHours: 72,
    label: 'Iniciante (< 1 ano)',
  },
  intermediate: {
    volumeMultiplier: 1.0,
    jointCapMultiplier: 1.0,
    minStraightArmRestHours: 48,
    label: 'Intermediário (1–3 anos)',
  },
  advanced: {
    volumeMultiplier: 1.15,
    jointCapMultiplier: 1.2,
    minStraightArmRestHours: 48,
    label: 'Avançado (3+ anos)',
  },
};

export interface ResponsivenessProfileSpec {
  style: ResponsivenessStyle;
  targetRirRange: [number, number];
  targetRpeRange: [number, number];
  typicalRepRange: [number, number];
  typicalHoldSecondsRange: [number, number];
  weeklyFrequencyRange: [number, number];
  /** Proporção máxima (0–1) de séries em RPE >= 9.0 antes de alertar NEURAL_SESSION_SPIKE */
  maxHighRpeRatio: number;
  /** Limiar de séries efetivas do mesmo padrão numa sessão antes de JUNK_VOLUME_SESSION */
  junkVolumeSessionThreshold: number;
  /** Semanas consecutivas de acúmulo sem deload que ativam a Regra 6 do DeloadScore */
  deloadAccumulationWeeksThreshold: number;
  /** Marcos semanais base (nível intermediate) */
  baseVolumeLandmarks: PatternLandmarks;
  /** Tetos sistêmicos base (nível intermediate) */
  systemicCaps: {
    sessionMuscularCap: number;
    weeklyMuscularCap: number;
    sessionNeuralCap: number;
    weeklyNeuralCap: number;
  };
  /** Multiplicadores regionais sobre os tetos articulares base (01 Seção 4.3) */
  jointCapMultipliers: Record<JointRegion, number>;
}

/** Tetos articulares base por região (nível intermediate — 01 Seção 4.3). */
export const BASE_JOINT_CAPS: Record<
  JointRegion,
  { sessionJointCap: number; weeklyJointCap: number }
> = {
  distal_biceps: { sessionJointCap: 18.0, weeklyJointCap: 42.0 },
  wrist: { sessionJointCap: 20.0, weeklyJointCap: 50.0 },
  elbow: { sessionJointCap: 22.0, weeklyJointCap: 54.0 },
  shoulder: { sessionJointCap: 26.0, weeklyJointCap: 68.0 },
  scapula: { sessionJointCap: 24.0, weeklyJointCap: 64.0 },
  lower_back: { sessionJointCap: 20.0, weeklyJointCap: 52.0 },
  knee: { sessionJointCap: 24.0, weeklyJointCap: 64.0 },
};

/** Presets completos para os 4 perfis de responsividade (01 Seções 4.1–4.3). */
export const RESPONSIVENESS_PRESETS: Record<ResponsivenessStyle, ResponsivenessProfileSpec> = {
  low_vol_high_int: {
    style: 'low_vol_high_int',
    targetRirRange: [0.5, 1.5],
    targetRpeRange: [8.5, 9.5],
    typicalRepRange: [1, 6],
    typicalHoldSecondsRange: [4, 10],
    weeklyFrequencyRange: [1.5, 2.0],
    maxHighRpeRatio: 0.65,
    junkVolumeSessionThreshold: 7,
    deloadAccumulationWeeksThreshold: 4,
    baseVolumeLandmarks: {
      horizontal_push: { MEV: 4, MAV_low: 6, MAV_high: 8, MRV: 10 },
      vertical_push: { MEV: 4, MAV_low: 5, MAV_high: 7, MRV: 9 },
      horizontal_pull: { MEV: 5, MAV_low: 7, MAV_high: 9, MRV: 11 },
      vertical_pull: { MEV: 5, MAV_low: 7, MAV_high: 9, MRV: 11 },
      legs: { MEV: 4, MAV_low: 6, MAV_high: 8, MRV: 11 },
      core_compression: { MEV: 4, MAV_low: 6, MAV_high: 8, MRV: 12 },
      mobility_prehab: { MEV: 30, MAV_low: 40, MAV_high: 60, MRV: null },
    },
    systemicCaps: {
      sessionMuscularCap: 20.0,
      weeklyMuscularCap: 54.0,
      sessionNeuralCap: 28.0,
      weeklyNeuralCap: 72.0,
    },
    jointCapMultipliers: {
      distal_biceps: 1.0,
      wrist: 1.0,
      elbow: 1.0,
      shoulder: 1.0,
      scapula: 1.0,
      lower_back: 1.0,
      knee: 1.0,
    },
  },
  moderate_hybrid: {
    style: 'moderate_hybrid',
    targetRirRange: [1.5, 2.5],
    targetRpeRange: [7.5, 8.5],
    typicalRepRange: [5, 12],
    typicalHoldSecondsRange: [8, 15],
    weeklyFrequencyRange: [2.0, 3.0],
    maxHighRpeRatio: 0.35,
    junkVolumeSessionThreshold: 9,
    deloadAccumulationWeeksThreshold: 6,
    baseVolumeLandmarks: {
      horizontal_push: { MEV: 6, MAV_low: 9, MAV_high: 12, MRV: 15 },
      vertical_push: { MEV: 6, MAV_low: 8, MAV_high: 11, MRV: 14 },
      horizontal_pull: { MEV: 6, MAV_low: 10, MAV_high: 13, MRV: 16 },
      vertical_pull: { MEV: 6, MAV_low: 10, MAV_high: 13, MRV: 16 },
      legs: { MEV: 6, MAV_low: 9, MAV_high: 13, MRV: 16 },
      core_compression: { MEV: 6, MAV_low: 8, MAV_high: 12, MRV: 16 },
      mobility_prehab: { MEV: 30, MAV_low: 40, MAV_high: 60, MRV: null },
    },
    systemicCaps: {
      sessionMuscularCap: 24.0,
      weeklyMuscularCap: 74.0,
      sessionNeuralCap: 25.0,
      weeklyNeuralCap: 76.0,
    },
    jointCapMultipliers: {
      distal_biceps: 1.0,
      wrist: 1.0,
      elbow: 1.0,
      shoulder: 1.05,
      scapula: 1.05,
      lower_back: 1.0,
      knee: 1.05,
    },
  },
  high_vol_controlled: {
    style: 'high_vol_controlled',
    targetRirRange: [2.0, 3.0],
    targetRpeRange: [7.0, 8.0],
    typicalRepRange: [8, 16],
    typicalHoldSecondsRange: [10, 20],
    weeklyFrequencyRange: [2.5, 3.5],
    maxHighRpeRatio: 0.2,
    junkVolumeSessionThreshold: 9,
    deloadAccumulationWeeksThreshold: 6,
    baseVolumeLandmarks: {
      horizontal_push: { MEV: 8, MAV_low: 12, MAV_high: 16, MRV: 20 },
      vertical_push: { MEV: 8, MAV_low: 11, MAV_high: 15, MRV: 18 },
      horizontal_pull: { MEV: 8, MAV_low: 13, MAV_high: 17, MRV: 22 },
      vertical_pull: { MEV: 8, MAV_low: 13, MAV_high: 17, MRV: 22 },
      legs: { MEV: 8, MAV_low: 12, MAV_high: 17, MRV: 22 },
      core_compression: { MEV: 8, MAV_low: 10, MAV_high: 15, MRV: 20 },
      mobility_prehab: { MEV: 30, MAV_low: 40, MAV_high: 60, MRV: null },
    },
    systemicCaps: {
      sessionMuscularCap: 28.0,
      weeklyMuscularCap: 94.0,
      sessionNeuralCap: 22.0,
      weeklyNeuralCap: 70.0,
    },
    jointCapMultipliers: {
      distal_biceps: 1.0,
      wrist: 1.0,
      elbow: 1.0,
      shoulder: 1.05,
      scapula: 1.05,
      lower_back: 1.0,
      knee: 1.1,
    },
  },
  high_freq_skill: {
    style: 'high_freq_skill',
    targetRirRange: [2.5, 4.0],
    targetRpeRange: [6.0, 7.5],
    typicalRepRange: [2, 6],
    typicalHoldSecondsRange: [5, 12],
    weeklyFrequencyRange: [4.0, 6.0],
    maxHighRpeRatio: 0.15,
    junkVolumeSessionThreshold: 6,
    deloadAccumulationWeeksThreshold: 6,
    baseVolumeLandmarks: {
      horizontal_push: { MEV: 6, MAV_low: 10, MAV_high: 14, MRV: 18 },
      vertical_push: { MEV: 6, MAV_low: 9, MAV_high: 13, MRV: 16 },
      horizontal_pull: { MEV: 6, MAV_low: 10, MAV_high: 15, MRV: 19 },
      vertical_pull: { MEV: 6, MAV_low: 10, MAV_high: 15, MRV: 19 },
      legs: { MEV: 4, MAV_low: 6, MAV_high: 10, MRV: 14 },
      core_compression: { MEV: 6, MAV_low: 10, MAV_high: 14, MRV: 18 },
      mobility_prehab: { MEV: 45, MAV_low: 60, MAV_high: 90, MRV: null },
    },
    systemicCaps: {
      sessionMuscularCap: 18.0,
      weeklyMuscularCap: 70.0,
      sessionNeuralCap: 19.0,
      weeklyNeuralCap: 80.0,
    },
    jointCapMultipliers: {
      distal_biceps: 0.9,
      wrist: 1.05,
      elbow: 0.95,
      shoulder: 1.0,
      scapula: 1.05,
      lower_back: 0.95,
      knee: 1.0,
    },
  },
};

/** Presets dos 5 tipos de Mesociclo (02 Seção 3.3 e 01 Seções 2.2 & 3). */
export interface MesocycleFocusPreset {
  focus: MesocycleFocus;
  name: string;
  typicalWeeksRange: [number, number];
  defaultPlannedWeeks: number;
  targetRirRange: [number, number];
  targetRpeRange: [number, number];
  typicalRepRange: [number, number];
  typicalHoldSecondsRange: [number, number];
  straightArmSharePct: number;
  bentArmSharePct: number;
  /** Limiar de LOW_SFR_WARNING para este bloco */
  lowSfrThreshold: number;
  /** Pesos específicos do bloco (opcional; o painel padrão do Montador usa 0.35 / 0.35 / 0.30) */
  focusFatigueWeights: { muscular: number; articular: number; neural: number };
  /** Ajustes de alerta do bloco */
  capAdjustments: {
    muscularCapMultiplier: number;
    neuralCapMultiplier: number;
    articularAlertPct: number;
    maxRpeHardAlert: number | null;
  };
  exitCriteria: string;
}

export const MESOCYCLE_FOCUS_PRESETS: Record<MesocycleFocus, MesocycleFocusPreset> = {
  accumulation_hypertrophy: {
    focus: 'accumulation_hypertrophy',
    name: 'Acúmulo / Hipertrofia',
    typicalWeeksRange: [5, 7],
    defaultPlannedWeeks: 6,
    targetRirRange: [1.0, 2.5],
    targetRpeRange: [7.5, 9.0],
    typicalRepRange: [6, 15],
    typicalHoldSecondsRange: [15, 30],
    straightArmSharePct: 20,
    bentArmSharePct: 80,
    lowSfrThreshold: 0.72,
    focusFatigueWeights: { muscular: 0.4, articular: 0.35, neural: 0.25 },
    capAdjustments: {
      muscularCapMultiplier: 1.1,
      neuralCapMultiplier: 1.0,
      articularAlertPct: 85,
      maxRpeHardAlert: null,
    },
    exitCriteria: 'Fadiga próxima ao MRV ou queda de prontidão -> deload_resensitization',
  },
  strength_intensification: {
    focus: 'strength_intensification',
    name: 'Força / Intensificação',
    typicalWeeksRange: [4, 6],
    defaultPlannedWeeks: 5,
    targetRirRange: [0.5, 2.0],
    targetRpeRange: [8.0, 9.5],
    typicalRepRange: [1, 6],
    typicalHoldSecondsRange: [5, 10],
    straightArmSharePct: 40,
    bentArmSharePct: 60,
    lowSfrThreshold: 0.65,
    focusFatigueWeights: { muscular: 0.35, articular: 0.35, neural: 0.3 },
    capAdjustments: {
      muscularCapMultiplier: 1.0,
      neuralCapMultiplier: 1.1,
      articularAlertPct: 85,
      maxRpeHardAlert: null,
    },
    exitCriteria: 'Platô de carga/alavanca por 2 sessões ou SNC saturado -> consolidation_peaking ou deload_resensitization',
  },
  skill_acquisition: {
    focus: 'skill_acquisition',
    name: 'Aquisição de Skill',
    typicalWeeksRange: [4, 6],
    defaultPlannedWeeks: 6,
    targetRirRange: [2.0, 3.0],
    targetRpeRange: [7.0, 8.0],
    typicalRepRange: [2, 5],
    typicalHoldSecondsRange: [4, 10],
    straightArmSharePct: 50,
    bentArmSharePct: 50,
    lowSfrThreshold: 0.72,
    focusFatigueWeights: { muscular: 0.2, articular: 0.4, neural: 0.4 },
    capAdjustments: {
      muscularCapMultiplier: 1.0,
      neuralCapMultiplier: 1.0,
      articularAlertPct: 85,
      maxRpeHardAlert: 8.5,
    },
    exitCriteria: 'Consistência técnica >= 85% das séries limpas -> strength_intensification',
  },
  consolidation_peaking: {
    focus: 'consolidation_peaking',
    name: 'Consolidação / Peaking',
    typicalWeeksRange: [3, 4],
    defaultPlannedWeeks: 4,
    targetRirRange: [0.0, 1.5],
    targetRpeRange: [8.5, 10.0],
    typicalRepRange: [1, 3],
    typicalHoldSecondsRange: [4, 10],
    straightArmSharePct: 45,
    bentArmSharePct: 55,
    lowSfrThreshold: 0.65,
    focusFatigueWeights: { muscular: 0.35, articular: 0.35, neural: 0.3 },
    capAdjustments: {
      muscularCapMultiplier: 0.75,
      neuralCapMultiplier: 1.0,
      articularAlertPct: 85,
      maxRpeHardAlert: null,
    },
    exitCriteria: 'Testes de PR e desbloqueio na Skill Tree concluídos -> deload_resensitization',
  },
  deload_resensitization: {
    focus: 'deload_resensitization',
    name: 'Deload / Ressensibilização',
    typicalWeeksRange: [1, 2],
    defaultPlannedWeeks: 1,
    targetRirRange: [3.5, 4.0],
    targetRpeRange: [6.0, 6.5],
    typicalRepRange: [5, 10],
    typicalHoldSecondsRange: [6, 12],
    straightArmSharePct: 15,
    bentArmSharePct: 85,
    lowSfrThreshold: 0.65,
    focusFatigueWeights: { muscular: 0.35, articular: 0.35, neural: 0.3 },
    capAdjustments: {
      muscularCapMultiplier: 0.6,
      neuralCapMultiplier: 0.6,
      articularAlertPct: 70,
      maxRpeHardAlert: 7.5,
    },
    exitCriteria: 'Prontidão >= 80 e dor articular <= 1/10 por 3 dias seguidos -> novo bloco',
  },
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Garante o invariante estrito para padrões de carga:
 * 2 <= MEV < MAV_low <= MAV_high < MRV <= 30.
 */
export function enforceLoadLandmarkInvariants(landmarks: VolumeLandmarks): VolumeLandmarks {
  if (landmarks.MRV === null) {
    const mev = Math.max(10, Math.round(landmarks.MEV));
    const mavLow = Math.max(mev + 5, Math.round(landmarks.MAV_low));
    const mavHigh = Math.max(mavLow, Math.round(landmarks.MAV_high));
    return { MEV: mev, MAV_low: mavLow, MAV_high: mavHigh, MRV: null };
  }

  const mrv = Math.max(5, Math.min(30, Math.round(landmarks.MRV)));
  const mev = Math.max(2, Math.min(mrv - 2, Math.round(landmarks.MEV)));
  const mavLow = Math.max(mev + 1, Math.min(mrv - 1, Math.round(landmarks.MAV_low)));
  const mavHigh = Math.max(mavLow, Math.min(mrv - 1, Math.round(landmarks.MAV_high)));

  return { MEV: mev, MAV_low: mavLow, MAV_high: mavHigh, MRV: mrv };
}

/** Calcula os marcos MEV/MAV_low/MAV_high/MRV para perfil + experiência. */
export function buildVolumeLandmarksForProfile(
  style: ResponsivenessStyle,
  tier: TrainingAgeTier
): PatternLandmarks {
  const preset = RESPONSIVENESS_PRESETS[style];
  const mult = TRAINING_AGE_TIER_MODIFIERS[tier].volumeMultiplier;

  const result = {} as PatternLandmarks;

  for (const pattern of LOAD_MOVEMENT_PATTERNS) {
    const base = preset.baseVolumeLandmarks[pattern];
    result[pattern] = enforceLoadLandmarkInvariants({
      MEV: Math.round(base.MEV * mult),
      MAV_low: Math.round(base.MAV_low * mult),
      MAV_high: Math.round(base.MAV_high * mult),
      MRV: base.MRV === null ? null : Math.round(base.MRV * mult),
    });
  }

  const baseMobility = preset.baseVolumeLandmarks.mobility_prehab;
  result.mobility_prehab = {
    MEV: baseMobility.MEV,
    MAV_low: baseMobility.MAV_low,
    MAV_high: baseMobility.MAV_high,
    MRV: null,
  };

  return result;
}

/** Calcula os tetos de UD de sessão e semana para perfil + experiência (01 Seção 4.3). */
export function buildFatigueCeilingsForProfile(
  style: ResponsivenessStyle,
  tier: TrainingAgeTier
): FatigueCeilings {
  const preset = RESPONSIVENESS_PRESETS[style];
  const tierMod = TRAINING_AGE_TIER_MODIFIERS[tier];

  const sessionJointMaxByRegion = {} as Record<JointRegion, number>;
  const weeklyJointMaxByRegion = {} as Record<JointRegion, number>;

  for (const region of JOINT_REGIONS) {
    const base = BASE_JOINT_CAPS[region];
    const profileMult = preset.jointCapMultipliers[region];
    sessionJointMaxByRegion[region] = round2(
      base.sessionJointCap * profileMult * tierMod.jointCapMultiplier
    );
    weeklyJointMaxByRegion[region] = round2(
      base.weeklyJointCap * profileMult * tierMod.jointCapMultiplier
    );
  }

  return {
    sessionMuscularMax: preset.systemicCaps.sessionMuscularCap,
    weeklyMuscularMax: preset.systemicCaps.weeklyMuscularCap,
    sessionNeuralMax: preset.systemicCaps.sessionNeuralCap,
    weeklyNeuralMax: preset.systemicCaps.weeklyNeuralCap,
    sessionJointMaxByRegion,
    weeklyJointMaxByRegion,
    minStraightArmRestHours: tierMod.minStraightArmRestHours,
  };
}

/** Cria um mapa de sensibilidade articular padrão (todas 'normal' = 1.00) com overrides opcionais. */
export function createJointSensitivityMap(
  overrides?: Partial<Record<JointRegion, JointSensitivityLevel | number>>
): JointSensitivityMap {
  const map = {} as JointSensitivityMap;
  for (const region of JOINT_REGIONS) {
    const override = overrides?.[region];
    if (typeof override === 'number') {
      map[region] = override;
    } else if (typeof override === 'string') {
      map[region] = JOINT_SENSITIVITY_MULTIPLIERS[override];
    } else {
      map[region] = JOINT_SENSITIVITY_MULTIPLIERS.normal;
    }
  }
  return map;
}

/** Calcula o teto combinado semanal de empurrar ou puxar (01 Seção 4.2: round(0.80 * (MRV_h + MRV_v))). */
export function getCombinedChainMrv(
  landmarks: PatternLandmarks,
  chain: 'push' | 'pull'
): number {
  const hPattern: MovementPattern = chain === 'push' ? 'horizontal_push' : 'horizontal_pull';
  const vPattern: MovementPattern = chain === 'push' ? 'vertical_push' : 'vertical_pull';
  const mrvH = landmarks[hPattern].MRV ?? 0;
  const mrvV = landmarks[vPattern].MRV ?? 0;
  return Math.round(0.8 * (mrvH + mrvV));
}

/**
 * Helper canônico para construir um `AthleteProfileContext` pronto para uso
 * no Motor de Desgaste, Motor de Alertas e Onboarding.
 */
export function createDefaultAthleteProfile(
  style: ResponsivenessStyle = 'moderate_hybrid',
  tier: TrainingAgeTier = 'intermediate',
  bodyweightKg = 75,
  options?: {
    jointSensitivities?: Partial<Record<JointRegion, JointSensitivityLevel | number>>;
    availableEquipment?: string[];
    displayName?: string;
  }
): AthleteProfileContext {
  const safeBw = Number.isFinite(bodyweightKg) && bodyweightKg > 0 ? bodyweightKg : 75;
  return {
    displayName: options?.displayName,
    responsivenessStyle: style,
    trainingAgeTier: tier,
    advancedFatigueMode: false,
    bodyweightKg: safeBw,
    availableEquipment: options?.availableEquipment ?? [
      'pullup_bar',
      'parallel_bars',
      'rings',
      'parallettes',
      'dip_belt',
      'bands',
    ],
    preferredRpeScale: 'rir',
    volumeLandmarks: buildVolumeLandmarksForProfile(style, tier),
    jointSensitivityMap: createJointSensitivityMap(options?.jointSensitivities),
    fatigueCeilings: buildFatigueCeilingsForProfile(style, tier),
    timezone: 'America/Sao_Paulo',
    onboardingCompleted: true,
  };
}
