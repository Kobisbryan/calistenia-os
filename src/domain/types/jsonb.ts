/**
 * Interfaces estruturadas de domínio e payloads JSONB.
 * Compartilhadas entre src/domain/, src/db/, src/lib/offline/ e src/components/.
 * Alinhadas 100% com 03-arquitetura-dados-tecnica.md (Seções 2.2 e 3.1–3.5).
 */

import type {
  AlertCode,
  AlertScope,
  AlertSeverity,
  ArmType,
  AutoRegulationZone,
  BandAssistanceCode,
  CycleStatus,
  DeloadTriggerRule,
  FormQuality,
  JointRegion,
  LandmarkStatus,
  MesocycleFocus,
  MetricType,
  MovementPattern,
  QuickFixAction,
  ReadinessTiming,
  ResponsivenessStyle,
  SessionStatus,
  SkillPrereqType,
  SkillStatus,
  TrainingAgeTier,
} from './canonical';

// ============================================================================
// 1. Perfis Articulares, Sensibilidade e Marcos de Volume
// ============================================================================

/** Coeficientes de desgaste articular por região (escala 0.0 a 2.0) */
export type JointStressProfile = Record<JointRegion, number>;

/**
 * Modificador de sensibilidade individual por região (S_user[j]):
 * 0.85 = resiliente; 1.00 = normal; 1.25 = sensível; 1.50 = protegida/histórico recente.
 * Aplicado uma única vez multiplicando o custo articular (sem penalizar o teto em duplicidade).
 */
export type JointSensitivityMap = Record<JointRegion, number>;

/** Dor/incômodo reportado no check-in (escala inteira 0 a 10 por região) */
export type JointDiscomfortMap = Partial<Record<JointRegion, number>>;

export interface VolumeLandmarks {
  MEV: number; // mínimo efetivo (séries/semana; para mobility_prehab, minutos/semana)
  MAV_low: number; // limite inferior da zona ótima de adaptação
  MAV_high: number; // limite superior da zona ótima de adaptação
  MRV: number | null; // teto recuperável (null para mobility_prehab)
}

export type PatternLandmarks = Record<MovementPattern, VolumeLandmarks>;
export type VolumeLandmarksByPattern = PatternLandmarks;

export interface FatigueCeilings {
  sessionMuscularMax: number;
  weeklyMuscularMax: number;
  sessionNeuralMax: number;
  weeklyNeuralMax: number;
  sessionJointMaxByRegion: Record<JointRegion, number>;
  weeklyJointMaxByRegion: Record<JointRegion, number>;
  minStraightArmRestHours: number; // ex.: 48h (ou 72h para perfil mais sensível)
}

export interface BandAssistanceSpec {
  code: BandAssistanceCode;
  estimatedAssistanceKg: number;
  label?: string;
}

export interface AthleteProfileContext {
  id?: string;
  displayName?: string;
  responsivenessStyle: ResponsivenessStyle;
  trainingAgeTier: TrainingAgeTier;
  advancedFatigueMode?: boolean;
  bodyweightKg: number;
  availableEquipment: string[];
  preferredRpeScale?: 'rpe' | 'rir';
  volumeLandmarks: PatternLandmarks;
  jointSensitivityMap: JointSensitivityMap;
  fatigueCeilings: FatigueCeilings;
  timezone?: string;
  onboardingCompleted?: boolean;
}

// ============================================================================
// 2. Biblioteca de Exercícios
// ============================================================================

export interface ExerciseDefinition {
  id: string;
  userId?: string | null;
  slug: string;
  name: string;
  aliases?: string[];
  movementPattern: MovementPattern;
  secondaryPatterns: MovementPattern[];
  armType: ArmType;
  metricType: MetricType;
  supportsAddedWeight?: boolean;
  supportsBandAssistance?: boolean;
  leverageOptions?: string[];
  muscularStressFactor: number; // 0.0 – 2.0 (já com override aplicado se EffectiveExercise)
  neuralStressFactor: number; // 0.0 – 2.0
  jointStressProfile: JointStressProfile; // 0.0 – 2.0 por região
  defaultRestSeconds: number;
  recommendedRestMinSeconds: number;
  recommendedRestMaxSeconds: number;
  cues?: string | null;
  hasUserOverride?: boolean;
  isArchived?: boolean;
}

export type EffectiveExercise = ExerciseDefinition & {
  hasUserOverride: boolean;
};

// ============================================================================
// 3. Motor de Desgaste (Set, Sessão e Microciclo/Semana)
// ============================================================================

export interface SetPerformanceInput {
  exercise: ExerciseDefinition;
  templateExerciseId?: string;
  isWarmup: boolean;
  reps?: number | null;
  holdSeconds?: number | null;
  tempo?: string | null; // ex.: "3-1-1-0"
  addedWeightKg?: number | null; // ex.: +25
  bandAssistance?: BandAssistanceCode | null;
  bandAssistanceKg?: number | null; // ex.: 10 (0, 5, 10, 18, 28, 40 kg)
  leverageLevel?: string | null; // tag nominal da Skill Tree (ex.: "adv_tuck", "straddle")
  leverageFactor?: number | null; // multiplicador numérico 0.75 – 1.35 (default 1.00)
  formQuality?: FormQuality | null; // default 'clean'
  rpe?: number | null; // 6.0 – 10.0 (passos de 0.5)
  rir?: number | null; // 0.0 – 4.0 (passos de 0.5; normalizado: rpe = 10 - rir)
}

export interface SetFatigueOutput {
  formulaVersion: string;
  normalizedRpe: number;
  normalizedRir: number;
  /** Peso da série na contagem semanal: 1.0 (RPE >= 7.0), 0.5 (RPE 6.0–6.9), 0 (warmup/prehab) */
  effectiveSetWeight: 0 | 0.5 | 1;
  muscularCost: number;
  neuralCost: number;
  articularTotalCost: number; // composto C_i^joint_total = 0.70*max + 0.30*(sum/4)
  articularCosts: JointStressProfile;
  articularPeakRegion: JointRegion | null;
  articularPeakValue: number;
  stimulusScore: number;
  weightedFatigueTotal: number;
  sfr: number; // stimulusScore / weightedFatigueTotal
  tutSeconds?: number;
}

export interface SessionFatigueInput {
  sessionId?: string;
  templateId?: string;
  scheduledDayOfWeek?: number;
  mesocycleFocus?: MesocycleFocus;
  sets: Array<SetPerformanceInput & { orderIndex: number }>;
  athlete: AthleteProfileContext;
}

export interface SessionFatigueSummary {
  formulaVersion: string;
  totalEffectiveSets: number;
  setsByPattern: Record<MovementPattern, number>;
  straightArmEffectiveSets: number;
  muscularCost: number;
  neuralCost: number;
  articularTotalCost: number;
  articularCosts: JointStressProfile;
  articularPeakRegion: JointRegion | null;
  articularPeakValue: number;
  totalStimulus: number;
  totalWeightedFatigue: number;
  sfr: number;
  highRpeSetCount: number;
  highRpeSharePct: number;
  /** Porcentagem de uso do orçamento de sessão (0 a 150%+) */
  budgetUtilizationPct: {
    muscular: number;
    neural: number;
    articularMax: number;
    articularByRegion: Record<JointRegion, number>;
  };
  perSetResults: SetFatigueOutput[];
}

export interface FatigueSummarySnapshot {
  formulaVersion: string;
  totalEffectiveSets: number;
  muscularCost: number;
  neuralCost: number;
  articularTotalCost: number;
  articularCostsByRegion: JointStressProfile;
  articularPeakRegion: JointRegion | null;
  articularPeakValue: number;
  totalStimulus: number;
  sfr: number;
}

export interface MicrocycleFatigueInput {
  sessions: Array<{
    sessionId: string;
    dayOfWeek: number; // 0-6
    startedAtIso?: string;
    summary: SessionFatigueSummary;
    hasHeavyStraightArm: boolean;
    highRpeSetCount: number; // séries com RPE >= 9.0
  }>;
  athlete: AthleteProfileContext;
  mesocycleFocus?: MesocycleFocus;
}

export interface WeeklyFatigueSummary {
  weeklySetsByPattern: Record<MovementPattern, number>;
  landmarkStatusByPattern: Record<MovementPattern, LandmarkStatus>;
  weeklyMuscularCost: number;
  weeklyNeuralCost: number;
  weeklyArticularCosts: JointStressProfile;
  weeklyArticularTotalCost: number;
  highRpeSharePct: number;
  straightArmSessionsCount: number;
  minHoursBetweenStraightArmSessions: number | null;
  weeklyStimulus: number;
  weeklySfr: number;
  budgetUtilizationPct?: {
    muscular: number;
    neural: number;
    articularMax: number;
    articularByRegion: Record<JointRegion, number>;
  };
}

export type MicrocycleFatigueSummary = WeeklyFatigueSummary;

// ============================================================================
// 4. Motor de Alertas em Tempo Real
// ============================================================================

export interface PlannerAlert {
  id: string; // determinístico: `${code}:${scopeKey}` para evitar flicker na UI
  code: AlertCode;
  severity: AlertSeverity;
  scope: AlertScope;
  title: string;
  message: string;
  affectedJoints?: JointRegion[];
  affectedPattern?: MovementPattern;
  affectedExerciseIds?: string[];
  quickFix?: {
    label: string;
    action: QuickFixAction;
  };
}

// ============================================================================
// 5. Biofeedback, Prontidão e Auto-Regulação (R_pre)
// ============================================================================

export interface ReadinessInput {
  sleepScore: number; // 1–10
  energyScore: number; // 1–10
  motivationScore?: number | null; // 1–10
  jointDiscomfort: JointDiscomfortMap; // 0–10 por região
}

export type PreWorkoutReadinessInput = ReadinessInput;

export interface AutoRegulationProposal {
  readinessIndex: number; // R_pre: 0–100
  /** 4 zonas alinhadas a 01 Seção 5.1: green (>=75), yellow (55-74), orange (35-54), red (<35) */
  status: AutoRegulationZone;
  recommendedVolumeDeltaPct: number; // ex.: 0, -20, -45, -100
  recommendedRirDelta: number; // ex.: 0, +0.5, +1.0, +2.0
  maxRpeCap?: number | null;
  flaggedJoints: JointRegion[]; // articulações com dor >= 3/10
  blockedJoints?: JointRegion[]; // articulações com dor >= 7/10
  suggestedModifications: string[];
}

export interface AutoRegulationAppliedRecord {
  accepted: boolean;
  zone?: AutoRegulationZone;
  volumeDeltaPct: number;
  rirDelta: number;
  reason: string;
}

// ============================================================================
// 6. Árvore de Habilidades (Skill Tree)
// ============================================================================

export interface SkillValidationGuardrails {
  requiredSessionsCount?: number; // default 2 (confirmar domínio em 2 sessões distintas)
  windowDays?: number; // default 14 dias entre sessões válidas
  requireCleanForm?: boolean; // default true (exige formQuality === 'clean')
  maxJointDiscomfort?: number; // default 3 (dor pós-sessão <= 3/10)
}

export type UnlockCriteria = SkillValidationGuardrails &
  (
    | {
        kind: 'isometric_sets';
        minSetsInSingleSession: number;
        minHoldSeconds: number;
        minRir?: number;
        requiredLeverageLevel?: string;
        minTechnicalQuality?: number;
      }
    | {
        kind: 'rep_sets';
        minSetsInSingleSession: number;
        minReps: number;
        minAddedWeightKg?: number;
        minAddedWeightPctBw?: number;
        minRir?: number;
        maxBandAssistanceKg?: number;
      }
    | {
        kind: 'single_max_hold';
        minHoldSeconds: number;
        minTechnicalQuality?: number;
      }
    | {
        kind: 'composite_all';
        subCriteria: Array<Exclude<UnlockCriteria, { kind: 'composite_all' }>>;
      }
  );

export interface SkillPrerequisiteLink {
  skillNodeId: string;
  prerequisiteNodeId: string;
  requirementType: SkillPrereqType;
  isStrict: boolean;
}

export interface SkillNodeDefinition {
  id: string;
  slug: string;
  branch: string; // ex.: 'planche', 'front_lever', 'handstand', 'oap', 'muscle_up'
  name: string;
  tierLevel: number; // 1 (base) a 6 (elite)
  primaryExerciseId: string | null;
  primaryExerciseSlug?: string | null;
  unlockCriteria: UnlockCriteria;
  strictPrerequisiteIds: string[];
  strictPrerequisiteSlugs?: string[];
  description?: string | null;
  canvasPosition?: { x: number; y: number };
}

export interface SetLogForSkillEval {
  id: string;
  sessionId: string;
  exerciseId: string;
  exerciseSlug?: string;
  completedAtIso: string;
  isWarmup: boolean;
  reps: number | null;
  holdSeconds: number | null;
  addedWeightKg: number;
  bandAssistanceKg: number;
  leverageLevel: string | null;
  leverageFactor: number;
  formQuality: FormQuality;
  rir: number | null;
  sessionTechnicalQuality: number | null;
  postSessionMaxJointDiscomfort: number | null;
  bodyweightAtSessionKg: number;
}

export interface SkillEvidenceSnapshot {
  sessionId: string;
  setLogIds: string[];
  achievedAtIso: string;
  summaryText: string;
  metricValue: number;
  targetValue: number;
}

export interface SkillEvaluationResult {
  skillNodeId: string;
  previousStatus: SkillStatus;
  computedStatus: SkillStatus;
  progressPct: number; // 0 a 100
  newlyMastered: boolean;
  newlyAvailable: boolean;
  missingStrictPrerequisiteIds: string[];
  bestEvidence: SkillEvidenceSnapshot | null;
}

export interface UserSkillProgressRecord {
  id: string;
  userId: string;
  skillNodeId: string;
  status: SkillStatus;
  progressPct: number;
  isPriorityFocus: boolean;
  unlockedAt: string | null;
  bestEvidenceSnapshot: SkillEvidenceSnapshot | null;
  manualOverrideMastered: boolean;
  updatedAt: string;
}

// ============================================================================
// 7. Templates, Sessões, Séries e Biofeedback (Registros)
// ============================================================================

export interface TemplateExerciseDefinition {
  id: string;
  templateId?: string;
  exerciseId: string;
  exerciseSlug?: string;
  orderIndex: number;
  supersetGroup?: string | null;
  targetSets: number;
  targetRepsMin?: number | null;
  targetRepsMax?: number | null;
  targetHoldSeconds?: number | null;
  targetTempo?: string | null;
  targetLeverageLevel?: string | null;
  targetLeverageFactor?: number | null;
  targetAddedWeightKg?: number | null;
  targetBandAssistance?: BandAssistanceCode | null;
  targetRpe?: number | null;
  targetRir?: number | null;
  restSeconds: number;
  notes?: string | null;
}

export interface WorkoutTemplateDefinition {
  id: string;
  userId?: string;
  mesocycleId?: string | null;
  name: string;
  splitTag?: string | null; // ex.: 'SA', 'BA', 'Upper', 'Push', 'FullBody'
  dayOfWeek?: number | null; // 0 (Dom) a 6 (Sáb)
  notes?: string | null;
  version: number;
  exercises: TemplateExerciseDefinition[];
  createdAt?: string;
  updatedAt?: string;
  deletedAt?: string | null;
}

export interface WorkoutSessionRecord {
  id: string;
  userId: string;
  templateId?: string | null;
  microcycleId?: string | null;
  title: string;
  status: SessionStatus;
  startedAt: string;
  completedAt?: string | null;
  bodyweightAtSessionKg?: number | null;
  sessionSrpe?: number | null; // 1 a 10
  technicalQualityScore?: number | null; // 1 a 5
  notes?: string | null;
  fatigueSummarySnapshot?: FatigueSummarySnapshot | null;
  clientMutationId: string;
  version: number;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface SetLogRecord {
  id: string;
  userId: string;
  sessionId: string;
  exerciseId: string;
  exerciseSlug?: string;
  setOrder: number;
  isWarmup: boolean;
  reps?: number | null;
  holdSeconds?: number | null;
  tempo?: string | null;
  addedWeightKg: number;
  bandAssistance?: BandAssistanceCode | null;
  bandAssistanceKg?: number | null;
  leverageLevel?: string | null;
  leverageFactor: number;
  formQuality: FormQuality;
  rpe?: number | null;
  rir?: number | null;
  computedMuscularCost: number;
  computedNeuralCost: number;
  computedArticularCost: number;
  computedArticularPeak: number;
  computedJointCosts: JointStressProfile;
  computedStimulus: number;
  formulaVersion: string;
  notes?: string | null;
  completedAt: string;
  clientMutationId: string;
  version: number;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface ReadinessLogRecord {
  id: string;
  userId: string;
  sessionId?: string | null;
  logDate: string; // YYYY-MM-DD
  timing: ReadinessTiming;
  sleepScore?: number | null; // 1–10
  energyScore?: number | null; // 1–10
  motivationScore?: number | null; // 1–10
  jointDiscomfortScores: JointDiscomfortMap;
  autoRegulationApplied?: AutoRegulationAppliedRecord | null;
  notes?: string | null;
  clientMutationId: string;
  version: number;
  updatedAt: string;
  deletedAt?: string | null;
}

// ============================================================================
// 8. Periodização (Macrociclo, Mesociclo e Microciclo)
// ============================================================================

export interface MicrocycleDefinition {
  id: string;
  userId?: string;
  mesocycleId: string;
  weekNumber: number;
  isDeload: boolean;
  targetRpeCeiling?: number | null;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  notes?: string | null;
}

export interface MesocycleDefinition {
  id: string;
  userId?: string;
  macrocycleId?: string | null;
  name: string;
  focus: MesocycleFocus;
  plannedWeeks: number;
  orderIndex: number;
  startDate: string; // YYYY-MM-DD
  endDate?: string | null;
  status: CycleStatus;
  prioritySkillNodeIds: string[];
  targetVolumeOverrides?: Partial<PatternLandmarks> | null;
  notes?: string | null;
  microcycles?: MicrocycleDefinition[];
}

export interface MacrocycleDefinition {
  id: string;
  userId?: string;
  title: string;
  description?: string | null;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  primaryGoals: string[];
  status: CycleStatus;
  mesocycles?: MesocycleDefinition[];
}

// ============================================================================
// 9. Deload Reativo e Calibração de Mesociclo
// ============================================================================

export interface WeeklyTelemetryPoint {
  weekNumber: number;
  isDeload: boolean;
  effectiveSetsByPattern: Record<MovementPattern, number>;
  weeklyNeuralCost: number;
  weeklyArticularPeak: number;
  avgReadinessScore: number; // R_pre médio: 0–100
  peakJointDiscomfort: number; // 0–10
  peakDiscomfortRegion: JointRegion | null;
  avgSessionSrpe: number; // 1–10
  avgSrpeDivergence: number; // média de ΔsRPE = session_srpe - expected_srpe
  avgTechnicalQuality: number; // 1–5
  performanceTrendPct: number; // variação de e1RM / hold max vs. semana anterior
}

export interface DeloadRecommendation {
  deloadScore: number; // 0–100
  shouldDeload: boolean;
  urgency: 'none' | 'preventive_amber' | 'active_deload';
  triggeredRules: DeloadTriggerRule[];
  recommendedProtocol: {
    durationDays: number; // 5–7 dias
    volumeReductionPct: number; // 40–50%
    maxRpeCap: number; // <= 7.0 (RIR >= 3.0)
    pauseStraightArmHeavy: boolean;
  };
  explanation: string;
}

export interface MesocycleOutcomeSummary {
  mesocycleId: string;
  name: string;
  focus: MesocycleFocus;
  weeksCompleted: number;
  avgWeeklySetsByPattern: Record<MovementPattern, number>;
  avgRpe: number;
  strengthOrSkillGainPct: number;
  avgReadiness: number;
  jointIncidentWeeks: number; // semanas com dor articular >= 4/10
  efficiencyIndex: number; // progresso ajustado por fadiga/dor
}

export interface LandmarkCalibrationProposal {
  pattern: MovementPattern;
  current: VolumeLandmarks;
  proposed: VolumeLandmarks;
  confidence: 'low' | 'medium' | 'high';
  rationale: string;
}

export interface JointSensitivityCalibrationProposal {
  region: JointRegion;
  currentFactor: number;
  proposedFactor: number;
  rationale: string;
}

export interface CalibrationProposal {
  mesocycleId?: string;
  triggerReason: 'mesocycle_completed' | 'deload_triggered' | 'manual_review';
  previousLandmarks: PatternLandmarks;
  proposedLandmarks: PatternLandmarks;
  landmarkProposals: LandmarkCalibrationProposal[];
  previousJointSensitivity: JointSensitivityMap;
  proposedJointSensitivity: JointSensitivityMap | null;
  jointSensitivityProposals: JointSensitivityCalibrationProposal[];
  metricsSummary: {
    avgReadiness: number;
    peakJointDiscomfort: number;
    strengthGainPct: number;
    avgWeeklySfr: number;
    efficiencyIndex: number;
    deloadWeeksNeeded: number;
  };
  rationale: string;
  acceptedByUser?: boolean | null;
}
