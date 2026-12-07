'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  FATIGUE_FORMULA_VERSION,
  JOINT_REGIONS,
  type BandAssistanceCode,
  type EffectiveExercise,
  type FatigueSummarySnapshot,
  type FormQuality,
  type JointDiscomfortMap,
  type JointRegion,
  type JointStressProfile,
  type MacrocycleDefinition,
  type MesocycleDefinition,
  type MesocycleFocus,
  type MicrocycleDefinition,
  type ReadinessLogRecord,
  type ReadinessTiming,
  type ResponsivenessStyle,
  type SetLogRecord,
  type SkillStatus,
  type TemplateExerciseDefinition,
  type TrainingAgeTier,
  type UserSkillProgressRecord,
  type WorkoutSessionRecord,
  type WorkoutTemplateDefinition,
  type AutoRegulationAppliedRecord,
} from '@/domain/types';
import {
  buildDefaultFatigueCeilings,
  buildDefaultVolumeLandmarks,
  DEMO_USER_ID,
  EXERCISES_SEED,
  getTemplatesForStyle,
  SAMPLE_DEMO_DATA,
  SKILL_NODES_BY_ID,
  SKILL_NODES_BY_SLUG,
  SKILL_NODES_SEED,
  type DemoAthleteProfile,
  type SeedExerciseDefinition,
} from '@/db/seeds';

export const APP_STORE_STORAGE_KEY = 'calistenia_os_v1';

export interface ExerciseOverrideData {
  exerciseId: string;
  muscularStressFactor?: number;
  neuralStressFactor?: number;
  jointStressProfile?: Partial<JointStressProfile>;
  defaultRestSeconds?: number;
  personalNotes?: string;
  updatedAt: string;
}

export interface PersistedAppState {
  schemaVersion: number;
  profile: DemoAthleteProfile;
  customExercises: SeedExerciseDefinition[];
  exerciseOverrides: Record<string, ExerciseOverrideData>;
  templates: WorkoutTemplateDefinition[];
  macrocycle: MacrocycleDefinition;
  mesocycles: MesocycleDefinition[];
  sessions: WorkoutSessionRecord[];
  setLogs: SetLogRecord[];
  readinessLogs: ReadinessLogRecord[];
  skillProgress: Record<string, UserSkillProgressRecord>;
}

export interface StartSessionInput {
  templateId?: string | null;
  microcycleId?: string | null;
  title: string;
  bodyweightAtSessionKg?: number | null;
  notes?: string | null;
}

export interface LogSetInput {
  sessionId: string;
  exerciseId: string;
  exerciseSlug?: string;
  setOrder?: number;
  isWarmup?: boolean;
  reps?: number | null;
  holdSeconds?: number | null;
  tempo?: string | null;
  addedWeightKg?: number;
  bandAssistance?: BandAssistanceCode | null;
  bandAssistanceKg?: number | null;
  leverageLevel?: string | null;
  leverageFactor?: number;
  formQuality?: FormQuality;
  rpe?: number | null;
  rir?: number | null;
  computedMuscularCost?: number;
  computedNeuralCost?: number;
  computedArticularCost?: number;
  computedArticularPeak?: number;
  computedJointCosts?: JointStressProfile;
  computedStimulus?: number;
  notes?: string | null;
}

export interface CompleteSessionPayload {
  sessionSrpe?: number | null;
  technicalQualityScore?: number | null;
  notes?: string | null;
  fatigueSummarySnapshot?: FatigueSummarySnapshot | null;
}

export interface LogReadinessInput {
  sessionId?: string | null;
  logDate?: string;
  timing: ReadinessTiming;
  sleepScore?: number | null;
  energyScore?: number | null;
  motivationScore?: number | null;
  jointDiscomfortScores: JointDiscomfortMap;
  autoRegulationApplied?: AutoRegulationAppliedRecord | null;
  notes?: string | null;
}

export interface CreateCustomExerciseInput {
  name: string;
  slug?: string;
  movementPattern: SeedExerciseDefinition['movementPattern'];
  secondaryPatterns?: SeedExerciseDefinition['secondaryPatterns'];
  armType: SeedExerciseDefinition['armType'];
  metricType: SeedExerciseDefinition['metricType'];
  muscularStressFactor: number;
  neuralStressFactor: number;
  jointStressProfile: JointStressProfile;
  recommendedRestMinSeconds?: number;
  recommendedRestMaxSeconds?: number;
  equipment?: string[];
  notes?: string;
}

export interface CreateMesocycleInput {
  name: string;
  focus: MesocycleFocus;
  plannedWeeks: number;
  startDate: string;
  prioritySkillNodeIds?: string[];
  notes?: string | null;
  includeDeloadWeek?: boolean;
}

export interface AppStoreContextValue {
  isHydrated: boolean;
  profile: DemoAthleteProfile;
  exercises: SeedExerciseDefinition[];
  effectiveExercises: EffectiveExercise[];
  exerciseOverrides: Record<string, ExerciseOverrideData>;
  templates: WorkoutTemplateDefinition[];
  macrocycle: MacrocycleDefinition;
  mesocycles: MesocycleDefinition[];
  activeMesocycle: MesocycleDefinition | null;
  sessions: WorkoutSessionRecord[];
  setLogs: SetLogRecord[];
  readinessLogs: ReadinessLogRecord[];
  skillProgress: Record<string, UserSkillProgressRecord>;

  // Perfil
  updateProfile: (patch: Partial<DemoAthleteProfile>) => void;
  applyResponsivenessPreset: (style: ResponsivenessStyle, tier?: TrainingAgeTier) => void;
  setJointSensitivity: (region: JointRegion, multiplier: number) => void;
  toggleOutdoorContrast: (enabled?: boolean) => void;

  // Exercícios & Overrides (Modo Avançado)
  addCustomExercise: (input: CreateCustomExerciseInput) => SeedExerciseDefinition;
  upsertExerciseOverride: (
    exerciseId: string,
    override: Omit<ExerciseOverrideData, 'exerciseId' | 'updatedAt'>,
  ) => void;
  resetExerciseOverride: (exerciseId: string) => void;
  resetAllExerciseOverrides: () => void;

  // Templates de Rotinas
  createTemplate: (input: {
    name: string;
    splitTag?: string | null;
    dayOfWeek?: number | null;
    mesocycleId?: string | null;
    notes?: string | null;
    exercises?: TemplateExerciseDefinition[];
  }) => WorkoutTemplateDefinition;
  updateTemplate: (
    templateId: string,
    patch: Partial<Omit<WorkoutTemplateDefinition, 'id'>>,
  ) => void;
  deleteTemplate: (templateId: string) => void;
  addTemplateExercise: (
    templateId: string,
    input: Omit<TemplateExerciseDefinition, 'id' | 'templateId' | 'orderIndex'> & {
      orderIndex?: number;
    },
  ) => TemplateExerciseDefinition | null;
  updateTemplateExercise: (
    templateId: string,
    templateExerciseId: string,
    patch: Partial<TemplateExerciseDefinition>,
  ) => void;
  removeTemplateExercise: (templateId: string, templateExerciseId: string) => void;
  reorderTemplateExercises: (templateId: string, orderedExerciseIds: string[]) => void;
  loadTemplateSplit: (style: ResponsivenessStyle) => void;

  // Sessões, Séries e Biofeedback
  startSession: (input: StartSessionInput) => WorkoutSessionRecord;
  logSet: (input: LogSetInput) => SetLogRecord;
  updateSetLog: (setLogId: string, patch: Partial<SetLogRecord>) => void;
  deleteSetLog: (setLogId: string) => void;
  completeSession: (sessionId: string, payload?: CompleteSessionPayload) => void;
  abandonSession: (sessionId: string) => void;
  logReadiness: (input: LogReadinessInput) => ReadinessLogRecord;

  // Periodização
  updateMacrocycle: (patch: Partial<MacrocycleDefinition>) => void;
  createMesocycle: (input: CreateMesocycleInput) => MesocycleDefinition;
  updateMesocycle: (mesocycleId: string, patch: Partial<MesocycleDefinition>) => void;
  setActiveMesocycle: (mesocycleId: string) => void;
  deleteMesocycle: (mesocycleId: string) => void;
  insertDeloadWeek: (mesocycleId: string) => void;

  // Skill Tree
  setSkillFocus: (nodeIdOrSlug: string, isFocus: boolean) => void;
  toggleSkillMastered: (nodeIdOrSlug: string, mastered?: boolean) => void;
  updateSkillProgress: (
    nodeIdOrSlug: string,
    patch: Partial<UserSkillProgressRecord>,
  ) => void;

  // Utilitários
  resetToDemoData: () => void;
  exportAllDataJson: () => string;
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const hex = () => Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0');
  return `${hex()}${hex()}-${hex()}-4${hex().slice(1)}-8${hex().slice(1)}-${hex()}${hex()}${hex()}`;
}

function createZeroJointProfile(): JointStressProfile {
  return {
    wrist: 0,
    elbow: 0,
    distal_biceps: 0,
    shoulder: 0,
    scapula: 0,
    lower_back: 0,
    knee: 0,
  };
}

function addDaysToIsoDate(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function buildInitialState(): PersistedAppState {
  return {
    schemaVersion: 1,
    profile: structuredClone(SAMPLE_DEMO_DATA.profile),
    customExercises: [],
    exerciseOverrides: {},
    templates: structuredClone(SAMPLE_DEMO_DATA.templates),
    macrocycle: structuredClone(SAMPLE_DEMO_DATA.macrocycle),
    mesocycles: structuredClone(SAMPLE_DEMO_DATA.mesocycles),
    sessions: structuredClone(SAMPLE_DEMO_DATA.sessions),
    setLogs: structuredClone(SAMPLE_DEMO_DATA.setLogs),
    readinessLogs: structuredClone(SAMPLE_DEMO_DATA.readinessLogs),
    skillProgress: structuredClone(SAMPLE_DEMO_DATA.skillProgress),
  };
}

function resolveSkillNodeId(nodeIdOrSlug: string): string | null {
  if (SKILL_NODES_BY_ID[nodeIdOrSlug]) return nodeIdOrSlug;
  const bySlug = SKILL_NODES_BY_SLUG[nodeIdOrSlug];
  return bySlug ? bySlug.id : null;
}

function recomputeUnlockedSkills(
  progressMap: Record<string, UserSkillProgressRecord>,
): Record<string, UserSkillProgressRecord> {
  const next: Record<string, UserSkillProgressRecord> = { ...progressMap };
  const masteredIds = new Set<string>();

  for (const [nodeId, rec] of Object.entries(next)) {
    if (rec.status === 'mastered' || rec.manualOverrideMastered) {
      masteredIds.add(nodeId);
    }
  }

  for (const node of SKILL_NODES_SEED) {
    const existing = next[node.id];
    if (!existing) continue;
    if (existing.status === 'mastered' || existing.manualOverrideMastered) continue;

    const allPrereqsMet = node.strictPrerequisiteIds.every((prereqId) =>
      masteredIds.has(prereqId),
    );
    let nextStatus: SkillStatus = existing.status;

    if (!allPrereqsMet) {
      nextStatus = 'locked';
    } else if (existing.isPriorityFocus) {
      nextStatus = 'in_focus';
    } else {
      nextStatus = 'available';
    }

    if (nextStatus !== existing.status) {
      next[node.id] = {
        ...existing,
        status: nextStatus,
        isPriorityFocus: nextStatus === 'in_focus',
        updatedAt: new Date().toISOString(),
      };
    }
  }

  return next;
}

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedAppState>(() => buildInitialState());
  const [isHydrated, setIsHydrated] = useState(false);

  // Hidratação SSR-safe do localStorage
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(APP_STORE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
        if (parsed && parsed.schemaVersion === 1 && parsed.profile) {
          setState((prev) => ({
            ...prev,
            ...parsed,
            profile: { ...prev.profile, ...parsed.profile },
            customExercises: Array.isArray(parsed.customExercises) ? parsed.customExercises : [],
            exerciseOverrides: parsed.exerciseOverrides ?? {},
            templates: Array.isArray(parsed.templates) ? parsed.templates : prev.templates,
            macrocycle: parsed.macrocycle ?? prev.macrocycle,
            mesocycles: Array.isArray(parsed.mesocycles) ? parsed.mesocycles : prev.mesocycles,
            sessions: Array.isArray(parsed.sessions) ? parsed.sessions : prev.sessions,
            setLogs: Array.isArray(parsed.setLogs) ? parsed.setLogs : prev.setLogs,
            readinessLogs: Array.isArray(parsed.readinessLogs)
              ? parsed.readinessLogs
              : prev.readinessLogs,
            skillProgress: parsed.skillProgress ?? prev.skillProgress,
          }));
        }
      }
    } catch {
      // Se o localStorage estiver corrompido ou indisponível, mantém dados demo limpos
    } finally {
      setIsHydrated(true);
    }
  }, []);

  // Persistência automática após hidratação
  useEffect(() => {
    if (!isHydrated) return;
    try {
      window.localStorage.setItem(APP_STORE_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignora quota exceeded / modo privado restrito
    }
  }, [state, isHydrated]);

  // Sincronização da classe CSS `.outdoor-contrast` ("Modo Sol")
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle(
      'outdoor-contrast',
      Boolean(state.profile.outdoorContrast),
    );
  }, [state.profile.outdoorContrast]);

  // Catálogo unificado (60 seed + customizados)
  const exercises = useMemo<SeedExerciseDefinition[]>(
    () => [...EXERCISES_SEED, ...state.customExercises],
    [state.customExercises],
  );

  // Exercícios efetivos com overrides do Modo Avançado aplicados
  const effectiveExercises = useMemo<EffectiveExercise[]>(() => {
    return exercises.map((ex) => {
      const ov = state.exerciseOverrides[ex.id];
      if (!ov) {
        return { ...ex, hasUserOverride: false };
      }
      const mergedJoints: JointStressProfile = { ...ex.jointStressProfile };
      if (ov.jointStressProfile) {
        for (const region of JOINT_REGIONS) {
          const val = ov.jointStressProfile[region];
          if (typeof val === 'number' && Number.isFinite(val)) {
            mergedJoints[region] = Math.max(0, Math.min(2, val));
          }
        }
      }
      return {
        ...ex,
        muscularStressFactor:
          typeof ov.muscularStressFactor === 'number'
            ? Math.max(0, Math.min(2, ov.muscularStressFactor))
            : ex.muscularStressFactor,
        neuralStressFactor:
          typeof ov.neuralStressFactor === 'number'
            ? Math.max(0, Math.min(2, ov.neuralStressFactor))
            : ex.neuralStressFactor,
        jointStressProfile: mergedJoints,
        defaultRestSeconds: ov.defaultRestSeconds ?? ex.defaultRestSeconds,
        cues: ov.personalNotes ?? ex.cues,
        hasUserOverride: true,
      };
    });
  }, [exercises, state.exerciseOverrides]);

  const activeMesocycle = useMemo(
    () => state.mesocycles.find((m) => m.status === 'active') ?? state.mesocycles[0] ?? null,
    [state.mesocycles],
  );

  // === Ações de Perfil ===
  const updateProfile = useCallback((patch: Partial<DemoAthleteProfile>) => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        ...patch,
      },
    }));
  }, []);

  const applyResponsivenessPreset = useCallback(
    (style: ResponsivenessStyle, tier?: TrainingAgeTier) => {
      setState((prev) => {
        const nextTier = tier ?? prev.profile.trainingAgeTier;
        return {
          ...prev,
          profile: {
            ...prev.profile,
            responsivenessStyle: style,
            trainingAgeTier: nextTier,
            volumeLandmarks: buildDefaultVolumeLandmarks(style, nextTier),
            fatigueCeilings: buildDefaultFatigueCeilings(style, nextTier),
          },
        };
      });
    },
    [],
  );

  const setJointSensitivity = useCallback((region: JointRegion, multiplier: number) => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        jointSensitivityMap: {
          ...prev.profile.jointSensitivityMap,
          [region]: multiplier,
        },
      },
    }));
  }, []);

  const toggleOutdoorContrast = useCallback((enabled?: boolean) => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        outdoorContrast: enabled !== undefined ? enabled : !prev.profile.outdoorContrast,
      },
    }));
  }, []);

  // === Ações de Exercícios & Overrides ===
  const addCustomExercise = useCallback((input: CreateCustomExerciseInput) => {
    const id = generateId();
    const baseSlug =
      input.slug ??
      input.name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '');
    const restMin = input.recommendedRestMinSeconds ?? 120;
    const restMax = input.recommendedRestMaxSeconds ?? 180;

    const newExercise: SeedExerciseDefinition = {
      id,
      userId: DEMO_USER_ID,
      slug: `${baseSlug}_${id.slice(0, 4)}`,
      name: input.name,
      aliases: [],
      movementPattern: input.movementPattern,
      secondaryPatterns: input.secondaryPatterns ?? [],
      armType: input.armType,
      metricType: input.metricType,
      supportsAddedWeight: true,
      supportsBandAssistance: true,
      leverageOptions: [],
      muscularStressFactor: Math.max(0, Math.min(2, input.muscularStressFactor)),
      neuralStressFactor: Math.max(0, Math.min(2, input.neuralStressFactor)),
      jointStressProfile: input.jointStressProfile,
      defaultRestSeconds: Math.round((restMin + restMax) / 2),
      recommendedRestMinSeconds: restMin,
      recommendedRestMaxSeconds: restMax,
      cues: input.notes ?? null,
      notes: input.notes ?? '',
      equipment: input.equipment ?? ['floor'],
      hasUserOverride: false,
      isArchived: false,
    };

    setState((prev) => ({
      ...prev,
      customExercises: [...prev.customExercises, newExercise],
    }));

    return newExercise;
  }, []);

  const upsertExerciseOverride = useCallback(
    (exerciseId: string, override: Omit<ExerciseOverrideData, 'exerciseId' | 'updatedAt'>) => {
      setState((prev) => ({
        ...prev,
        exerciseOverrides: {
          ...prev.exerciseOverrides,
          [exerciseId]: {
            ...prev.exerciseOverrides[exerciseId],
            ...override,
            exerciseId,
            jointStressProfile: {
              ...(prev.exerciseOverrides[exerciseId]?.jointStressProfile ?? {}),
              ...(override.jointStressProfile ?? {}),
            },
            updatedAt: new Date().toISOString(),
          },
        },
      }));
    },
    [],
  );

  const resetExerciseOverride = useCallback((exerciseId: string) => {
    setState((prev) => {
      const next = { ...prev.exerciseOverrides };
      delete next[exerciseId];
      return { ...prev, exerciseOverrides: next };
    });
  }, []);

  const resetAllExerciseOverrides = useCallback(() => {
    setState((prev) => ({ ...prev, exerciseOverrides: {} }));
  }, []);

  // === Ações de Templates ===
  const createTemplate = useCallback(
    (input: {
      name: string;
      splitTag?: string | null;
      dayOfWeek?: number | null;
      mesocycleId?: string | null;
      notes?: string | null;
      exercises?: TemplateExerciseDefinition[];
    }): WorkoutTemplateDefinition => {
      const now = new Date().toISOString();
      const created: WorkoutTemplateDefinition = {
        id: generateId(),
        userId: DEMO_USER_ID,
        mesocycleId: input.mesocycleId ?? activeMesocycle?.id ?? null,
        name: input.name,
        splitTag: input.splitTag ?? null,
        dayOfWeek: input.dayOfWeek ?? null,
        notes: input.notes ?? null,
        version: 1,
        exercises: input.exercises ?? [],
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      setState((prev) => ({
        ...prev,
        templates: [...prev.templates, created],
      }));
      return created;
    },
    [activeMesocycle?.id],
  );

  const updateTemplate = useCallback(
    (templateId: string, patch: Partial<Omit<WorkoutTemplateDefinition, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        templates: prev.templates.map((tpl) =>
          tpl.id === templateId
            ? {
                ...tpl,
                ...patch,
                version: tpl.version + 1,
                updatedAt: new Date().toISOString(),
              }
            : tpl,
        ),
      }));
    },
    [],
  );

  const deleteTemplate = useCallback((templateId: string) => {
    setState((prev) => ({
      ...prev,
      templates: prev.templates.filter((tpl) => tpl.id !== templateId),
    }));
  }, []);

  const addTemplateExercise = useCallback(
    (
      templateId: string,
      input: Omit<TemplateExerciseDefinition, 'id' | 'templateId' | 'orderIndex'> & {
        orderIndex?: number;
      },
    ): TemplateExerciseDefinition | null => {
      let created: TemplateExerciseDefinition | null = null;
      setState((prev) => {
        const templates = prev.templates.map((tpl) => {
          if (tpl.id !== templateId) return tpl;
          const newItem: TemplateExerciseDefinition = {
            ...input,
            id: generateId(),
            templateId,
            orderIndex: input.orderIndex ?? tpl.exercises.length,
          };
          created = newItem;
          const nextExercises = [...tpl.exercises, newItem].map((item, idx) => ({
            ...item,
            orderIndex: idx,
          }));
          return {
            ...tpl,
            exercises: nextExercises,
            version: tpl.version + 1,
            updatedAt: new Date().toISOString(),
          };
        });
        return { ...prev, templates };
      });
      return created;
    },
    [],
  );

  const updateTemplateExercise = useCallback(
    (
      templateId: string,
      templateExerciseId: string,
      patch: Partial<TemplateExerciseDefinition>,
    ) => {
      setState((prev) => ({
        ...prev,
        templates: prev.templates.map((tpl) => {
          if (tpl.id !== templateId) return tpl;
          return {
            ...tpl,
            exercises: tpl.exercises.map((ex) =>
              ex.id === templateExerciseId ? { ...ex, ...patch } : ex,
            ),
            version: tpl.version + 1,
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
    },
    [],
  );

  const removeTemplateExercise = useCallback(
    (templateId: string, templateExerciseId: string) => {
      setState((prev) => ({
        ...prev,
        templates: prev.templates.map((tpl) => {
          if (tpl.id !== templateId) return tpl;
          const remaining = tpl.exercises
            .filter((ex) => ex.id !== templateExerciseId)
            .map((ex, idx) => ({ ...ex, orderIndex: idx }));
          return {
            ...tpl,
            exercises: remaining,
            version: tpl.version + 1,
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
    },
    [],
  );

  const reorderTemplateExercises = useCallback(
    (templateId: string, orderedExerciseIds: string[]) => {
      setState((prev) => ({
        ...prev,
        templates: prev.templates.map((tpl) => {
          if (tpl.id !== templateId) return tpl;
          const byId = new Map(tpl.exercises.map((item) => [item.id, item]));
          const reordered: TemplateExerciseDefinition[] = [];
          for (const id of orderedExerciseIds) {
            const found = byId.get(id);
            if (found) {
              reordered.push(found);
              byId.delete(id);
            }
          }
          for (const leftover of byId.values()) {
            reordered.push(leftover);
          }
          return {
            ...tpl,
            exercises: reordered.map((item, idx) => ({ ...item, orderIndex: idx })),
            version: tpl.version + 1,
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
    },
    [],
  );

  const loadTemplateSplit = useCallback(
    (style: ResponsivenessStyle) => {
      const splitTemplates = getTemplatesForStyle(style).map((tpl) => ({
        ...structuredClone(tpl),
        mesocycleId: activeMesocycle?.id ?? null,
        updatedAt: new Date().toISOString(),
      }));
      setState((prev) => ({
        ...prev,
        templates: splitTemplates,
      }));
    },
    [activeMesocycle?.id],
  );

  // === Ações de Sessões, Séries e Biofeedback ===
  const startSession = useCallback((input: StartSessionInput): WorkoutSessionRecord => {
    const now = new Date().toISOString();
    const session: WorkoutSessionRecord = {
      id: generateId(),
      userId: DEMO_USER_ID,
      templateId: input.templateId ?? null,
      microcycleId: input.microcycleId ?? null,
      title: input.title,
      status: 'in_progress',
      startedAt: now,
      completedAt: null,
      bodyweightAtSessionKg: input.bodyweightAtSessionKg ?? state.profile.bodyweightKg,
      sessionSrpe: null,
      technicalQualityScore: null,
      notes: input.notes ?? null,
      fatigueSummarySnapshot: null,
      clientMutationId: generateId(),
      version: 1,
      updatedAt: now,
      deletedAt: null,
    };

    setState((prev) => ({
      ...prev,
      sessions: [session, ...prev.sessions],
    }));

    return session;
  }, [state.profile.bodyweightKg]);

  const logSet = useCallback((input: LogSetInput): SetLogRecord => {
    const now = new Date().toISOString();
    const rir = input.rir ?? (input.rpe !== undefined && input.rpe !== null ? Number((10 - input.rpe).toFixed(1)) : 2.0);
    const rpe = input.rpe ?? Number((10 - rir).toFixed(1));

    const record: SetLogRecord = {
      id: generateId(),
      userId: DEMO_USER_ID,
      sessionId: input.sessionId,
      exerciseId: input.exerciseId,
      exerciseSlug: input.exerciseSlug,
      setOrder: input.setOrder ?? 1,
      isWarmup: input.isWarmup ?? false,
      reps: input.reps ?? null,
      holdSeconds: input.holdSeconds ?? null,
      tempo: input.tempo ?? null,
      addedWeightKg: input.addedWeightKg ?? 0,
      bandAssistance: input.bandAssistance ?? 'none',
      bandAssistanceKg: input.bandAssistanceKg ?? 0,
      leverageLevel: input.leverageLevel ?? null,
      leverageFactor: input.leverageFactor ?? 1.0,
      formQuality: input.formQuality ?? 'clean',
      rpe,
      rir,
      computedMuscularCost: input.computedMuscularCost ?? 0,
      computedNeuralCost: input.computedNeuralCost ?? 0,
      computedArticularCost: input.computedArticularCost ?? 0,
      computedArticularPeak: input.computedArticularPeak ?? 0,
      computedJointCosts: input.computedJointCosts ?? createZeroJointProfile(),
      computedStimulus: input.computedStimulus ?? 0,
      formulaVersion: FATIGUE_FORMULA_VERSION,
      notes: input.notes ?? null,
      completedAt: now,
      clientMutationId: generateId(),
      version: 1,
      updatedAt: now,
      deletedAt: null,
    };

    setState((prev) => {
      const existingInSession = prev.setLogs.filter(
        (s) => s.sessionId === input.sessionId && !s.deletedAt,
      );
      const finalRecord: SetLogRecord = {
        ...record,
        setOrder: input.setOrder ?? existingInSession.length + 1,
      };
      return {
        ...prev,
        setLogs: [...prev.setLogs, finalRecord],
      };
    });

    return record;
  }, []);

  const updateSetLog = useCallback((setLogId: string, patch: Partial<SetLogRecord>) => {
    setState((prev) => ({
      ...prev,
      setLogs: prev.setLogs.map((s) =>
        s.id === setLogId
          ? { ...s, ...patch, version: s.version + 1, updatedAt: new Date().toISOString() }
          : s,
      ),
    }));
  }, []);

  const deleteSetLog = useCallback((setLogId: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      setLogs: prev.setLogs.map((s) =>
        s.id === setLogId ? { ...s, deletedAt: now, version: s.version + 1, updatedAt: now } : s,
      ),
    }));
  }, []);

  const completeSession = useCallback((sessionId: string, payload?: CompleteSessionPayload) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((sess) =>
        sess.id === sessionId
          ? {
              ...sess,
              status: 'completed',
              completedAt: now,
              sessionSrpe: payload?.sessionSrpe ?? sess.sessionSrpe ?? null,
              technicalQualityScore:
                payload?.technicalQualityScore ?? sess.technicalQualityScore ?? null,
              notes: payload?.notes !== undefined ? payload.notes : sess.notes,
              fatigueSummarySnapshot:
                payload?.fatigueSummarySnapshot !== undefined
                  ? payload.fatigueSummarySnapshot
                  : sess.fatigueSummarySnapshot,
              version: sess.version + 1,
              updatedAt: now,
            }
          : sess,
      ),
    }));
  }, []);

  const abandonSession = useCallback((sessionId: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((sess) =>
        sess.id === sessionId && sess.status !== 'completed'
          ? { ...sess, status: 'abandoned', version: sess.version + 1, updatedAt: now }
          : sess,
      ),
    }));
  }, []);

  const logReadiness = useCallback((input: LogReadinessInput): ReadinessLogRecord => {
    const now = new Date().toISOString();
    const record: ReadinessLogRecord = {
      id: generateId(),
      userId: DEMO_USER_ID,
      sessionId: input.sessionId ?? null,
      logDate: input.logDate ?? now.slice(0, 10),
      timing: input.timing,
      sleepScore: input.sleepScore ?? null,
      energyScore: input.energyScore ?? null,
      motivationScore: input.motivationScore ?? null,
      jointDiscomfortScores: input.jointDiscomfortScores,
      autoRegulationApplied: input.autoRegulationApplied ?? null,
      notes: input.notes ?? null,
      clientMutationId: generateId(),
      version: 1,
      updatedAt: now,
      deletedAt: null,
    };

    setState((prev) => ({
      ...prev,
      readinessLogs: [record, ...prev.readinessLogs],
    }));

    return record;
  }, []);

  // === Ações de Periodização ===
  const updateMacrocycle = useCallback((patch: Partial<MacrocycleDefinition>) => {
    setState((prev) => ({
      ...prev,
      macrocycle: { ...prev.macrocycle, ...patch },
    }));
  }, []);

  const createMesocycle = useCallback((input: CreateMesocycleInput): MesocycleDefinition => {
    const id = generateId();
    const includeDeload = input.includeDeloadWeek ?? true;
    const microcycles: MicrocycleDefinition[] = Array.from(
      { length: input.plannedWeeks },
      (_, idx) => {
        const weekNumber = idx + 1;
        const isDeload =
          input.focus === 'deload_resensitization' ||
          (includeDeload && input.plannedWeeks >= 4 && weekNumber === input.plannedWeeks);
        return {
          id: generateId(),
          userId: DEMO_USER_ID,
          mesocycleId: id,
          weekNumber,
          isDeload,
          targetRpeCeiling: isDeload ? 6.5 : 8.5,
          startDate: addDaysToIsoDate(input.startDate, idx * 7),
          endDate: addDaysToIsoDate(input.startDate, idx * 7 + 6),
          notes: isDeload ? 'Semana de Deload planejada (-45% vol, RIR ≥ 3.5)' : null,
        };
      },
    );

    const created: MesocycleDefinition = {
      id,
      userId: DEMO_USER_ID,
      macrocycleId: state.macrocycle.id,
      name: input.name,
      focus: input.focus,
      plannedWeeks: input.plannedWeeks,
      orderIndex: state.mesocycles.length,
      startDate: input.startDate,
      endDate: addDaysToIsoDate(input.startDate, input.plannedWeeks * 7 - 1),
      status: 'planned',
      prioritySkillNodeIds: input.prioritySkillNodeIds ?? [],
      targetVolumeOverrides: null,
      notes: input.notes ?? null,
      microcycles,
    };

    setState((prev) => ({
      ...prev,
      mesocycles: [...prev.mesocycles, created],
    }));

    return created;
  }, [state.macrocycle.id, state.mesocycles.length]);

  const updateMesocycle = useCallback(
    (mesocycleId: string, patch: Partial<MesocycleDefinition>) => {
      setState((prev) => ({
        ...prev,
        mesocycles: prev.mesocycles.map((m) => (m.id === mesocycleId ? { ...m, ...patch } : m)),
      }));
    },
    [],
  );

  const setActiveMesocycle = useCallback((mesocycleId: string) => {
    setState((prev) => ({
      ...prev,
      mesocycles: prev.mesocycles.map((m) => ({
        ...m,
        status:
          m.id === mesocycleId
            ? 'active'
            : m.status === 'active'
              ? 'planned'
              : m.status,
      })),
    }));
  }, []);

  const deleteMesocycle = useCallback((mesocycleId: string) => {
    setState((prev) => ({
      ...prev,
      mesocycles: prev.mesocycles.filter((m) => m.id !== mesocycleId),
    }));
  }, []);

  const insertDeloadWeek = useCallback((mesocycleId: string) => {
    setState((prev) => ({
      ...prev,
      mesocycles: prev.mesocycles.map((meso) => {
        if (meso.id !== mesocycleId) return meso;
        const existingMicros = meso.microcycles ?? [];
        const nextWeekNumber = existingMicros.length + 1;
        const lastEndDate =
          existingMicros[existingMicros.length - 1]?.endDate ?? meso.startDate;
        const deloadStart = addDaysToIsoDate(lastEndDate, 1);
        const deloadEnd = addDaysToIsoDate(deloadStart, 6);

        const deloadWeek: MicrocycleDefinition = {
          id: generateId(),
          userId: DEMO_USER_ID,
          mesocycleId: meso.id,
          weekNumber: nextWeekNumber,
          isDeload: true,
          targetRpeCeiling: 6.5,
          startDate: deloadStart,
          endDate: deloadEnd,
          notes: 'Semana de Deload inserida (-45% séries, RIR ≥ 3.5, pausa em SA pesado).',
        };

        return {
          ...meso,
          plannedWeeks: Math.max(meso.plannedWeeks + 1, nextWeekNumber),
          endDate: deloadEnd,
          microcycles: [...existingMicros, deloadWeek],
        };
      }),
    }));
  }, []);

  // === Ações da Skill Tree ===
  const setSkillFocus = useCallback((nodeIdOrSlug: string, isFocus: boolean) => {
    const nodeId = resolveSkillNodeId(nodeIdOrSlug);
    if (!nodeId) return;

    setState((prev) => {
      const existing = prev.skillProgress[nodeId];
      if (!existing || existing.status === 'locked' || existing.status === 'mastered') {
        return prev;
      }
      const nextProgress: Record<string, UserSkillProgressRecord> = {
        ...prev.skillProgress,
        [nodeId]: {
          ...existing,
          isPriorityFocus: isFocus,
          status: isFocus ? 'in_focus' : 'available',
          updatedAt: new Date().toISOString(),
        },
      };
      return { ...prev, skillProgress: nextProgress };
    });
  }, []);

  const toggleSkillMastered = useCallback((nodeIdOrSlug: string, mastered?: boolean) => {
    const nodeId = resolveSkillNodeId(nodeIdOrSlug);
    if (!nodeId) return;

    setState((prev) => {
      const existing = prev.skillProgress[nodeId];
      if (!existing) return prev;
      const nextMastered =
        mastered !== undefined ? mastered : existing.status !== 'mastered';
      const now = new Date().toISOString();

      const updated: Record<string, UserSkillProgressRecord> = {
        ...prev.skillProgress,
        [nodeId]: {
          ...existing,
          status: nextMastered ? 'mastered' : 'available',
          progressPct: nextMastered ? 100 : Math.min(existing.progressPct, 80),
          isPriorityFocus: nextMastered ? false : existing.isPriorityFocus,
          manualOverrideMastered: nextMastered,
          unlockedAt: nextMastered ? existing.unlockedAt ?? now : null,
          updatedAt: now,
        },
      };

      return {
        ...prev,
        skillProgress: recomputeUnlockedSkills(updated),
      };
    });
  }, []);

  const updateSkillProgress = useCallback(
    (nodeIdOrSlug: string, patch: Partial<UserSkillProgressRecord>) => {
      const nodeId = resolveSkillNodeId(nodeIdOrSlug);
      if (!nodeId) return;
      setState((prev) => {
        const existing = prev.skillProgress[nodeId];
        if (!existing) return prev;
        const updated: Record<string, UserSkillProgressRecord> = {
          ...prev.skillProgress,
          [nodeId]: {
            ...existing,
            ...patch,
            updatedAt: new Date().toISOString(),
          },
        };
        return {
          ...prev,
          skillProgress: recomputeUnlockedSkills(updated),
        };
      });
    },
    [],
  );

  // === Utilitários ===
  const resetToDemoData = useCallback(() => {
    const fresh = buildInitialState();
    setState(fresh);
    try {
      window.localStorage.setItem(APP_STORE_STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignora erro de storage
    }
  }, []);

  const exportAllDataJson = useCallback(() => {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        app: 'Calistenia OS',
        formulaVersion: FATIGUE_FORMULA_VERSION,
        ...state,
      },
      null,
      2,
    );
  }, [state]);

  const value = useMemo<AppStoreContextValue>(
    () => ({
      isHydrated,
      profile: state.profile,
      exercises,
      effectiveExercises,
      exerciseOverrides: state.exerciseOverrides,
      templates: state.templates,
      macrocycle: state.macrocycle,
      mesocycles: state.mesocycles,
      activeMesocycle,
      sessions: state.sessions,
      setLogs: state.setLogs,
      readinessLogs: state.readinessLogs,
      skillProgress: state.skillProgress,
      updateProfile,
      applyResponsivenessPreset,
      setJointSensitivity,
      toggleOutdoorContrast,
      addCustomExercise,
      upsertExerciseOverride,
      resetExerciseOverride,
      resetAllExerciseOverrides,
      createTemplate,
      updateTemplate,
      deleteTemplate,
      addTemplateExercise,
      updateTemplateExercise,
      removeTemplateExercise,
      reorderTemplateExercises,
      loadTemplateSplit,
      startSession,
      logSet,
      updateSetLog,
      deleteSetLog,
      completeSession,
      abandonSession,
      logReadiness,
      updateMacrocycle,
      createMesocycle,
      updateMesocycle,
      setActiveMesocycle,
      deleteMesocycle,
      insertDeloadWeek,
      setSkillFocus,
      toggleSkillMastered,
      updateSkillProgress,
      resetToDemoData,
      exportAllDataJson,
    }),
    [
      isHydrated,
      state,
      exercises,
      effectiveExercises,
      activeMesocycle,
      updateProfile,
      applyResponsivenessPreset,
      setJointSensitivity,
      toggleOutdoorContrast,
      addCustomExercise,
      upsertExerciseOverride,
      resetExerciseOverride,
      resetAllExerciseOverrides,
      createTemplate,
      updateTemplate,
      deleteTemplate,
      addTemplateExercise,
      updateTemplateExercise,
      removeTemplateExercise,
      reorderTemplateExercises,
      loadTemplateSplit,
      startSession,
      logSet,
      updateSetLog,
      deleteSetLog,
      completeSession,
      abandonSession,
      logReadiness,
      updateMacrocycle,
      createMesocycle,
      updateMesocycle,
      setActiveMesocycle,
      deleteMesocycle,
      insertDeloadWeek,
      setSkillFocus,
      toggleSkillMastered,
      updateSkillProgress,
      resetToDemoData,
      exportAllDataJson,
    ],
  );

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
}

export function useAppStore(): AppStoreContextValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) {
    throw new Error('useAppStore deve ser usado dentro de <AppStoreProvider>.');
  }
  return ctx;
}
