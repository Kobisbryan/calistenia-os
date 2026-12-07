/**
 * Aplicador puro e imutável das 10 QuickFixAction sobre listas de exercícios
 * ou coleções de WorkoutTemplateDefinition.
 * Alinhado a 01 Seção 3 e 03 Seção 3.3.
 */

import { clamp } from '../fatigue-engine/effort';
import type {
  ExerciseDefinition,
  QuickFixAction,
  TemplateExerciseDefinition,
  WorkoutTemplateDefinition,
} from '../types';

export interface QuickFixContext {
  /** Catálogo opcional de exercícios indexado por slug ou id para resolver SWAP / ADD / acessórios */
  exerciseCatalog?: ReadonlyArray<ExerciseDefinition>;
  /** ID do template atual (quando operando sobre uma lista única de exercícios) */
  templateId?: string;
}

export interface QuickFixTemplatesResult {
  templates: WorkoutTemplateDefinition[];
  deloadInsertedForMesocycleId?: string;
}

function findExerciseInCatalog(
  catalog: ReadonlyArray<ExerciseDefinition> | undefined,
  identifier: string
): ExerciseDefinition | undefined {
  if (!catalog) return undefined;
  return catalog.find((e) => e.slug === identifier || e.id === identifier);
}

function reindexExercises(
  exercises: TemplateExerciseDefinition[]
): TemplateExerciseDefinition[] {
  return exercises.map((ex, idx) => ({
    ...ex,
    orderIndex: idx,
  }));
}

/**
 * Aplica uma das 10 QuickFixAction sobre uma lista de exercícios de sessão/template,
 * retornando uma nova lista imutável (nunca muta o array original).
 */
export function applyQuickFix(
  exercises: ReadonlyArray<TemplateExerciseDefinition>,
  action: QuickFixAction,
  context: QuickFixContext = {}
): TemplateExerciseDefinition[] {
  const cloned = exercises.map((ex) => ({ ...ex }));

  switch (action.type) {
    case 'REDUCE_SETS': {
      const targetSets = Math.max(1, Math.round(action.newSets));
      return cloned.map((ex) =>
        ex.id === action.templateExerciseId || ex.exerciseId === action.templateExerciseId
          ? { ...ex, targetSets }
          : ex
      );
    }

    case 'ADD_SETS': {
      const targetSets = Math.max(1, Math.round(action.newSets));
      return cloned.map((ex) =>
        ex.id === action.templateExerciseId || ex.exerciseId === action.templateExerciseId
          ? { ...ex, targetSets }
          : ex
      );
    }

    case 'INCREASE_RIR': {
      const targetRir = clamp(action.targetRir, 0, 4);
      const targetRpe = clamp(10 - targetRir, 6, 10);
      return cloned.map((ex) =>
        ex.id === action.templateExerciseId || ex.exerciseId === action.templateExerciseId
          ? { ...ex, targetRir, targetRpe }
          : ex
      );
    }

    case 'CAP_ACCESSORIES_RIR': {
      const minRir = clamp(action.minRir, 0, 4);
      return cloned.map((ex, idx) => {
        if (context.templateId && ex.templateId && ex.templateId !== action.templateId) {
          return ex;
        }
        const catalogEx = findExerciseInCatalog(
          context.exerciseCatalog,
          ex.exerciseSlug ?? ex.exerciseId
        );
        const isAccessory = catalogEx
          ? catalogEx.neuralStressFactor < 1.3 || idx > 0
          : idx > 0;
        if (!isAccessory) return ex;

        const currentRir =
          ex.targetRir ?? (ex.targetRpe != null ? clamp(10 - ex.targetRpe, 0, 4) : 2.0);
        const nextRir = Math.max(currentRir, minRir);
        return {
          ...ex,
          targetRir: nextRir,
          targetRpe: clamp(10 - nextRir, 6, 10),
        };
      });
    }

    case 'REORDER_EXERCISE_FIRST': {
      const idx = cloned.findIndex(
        (ex) =>
          ex.id === action.templateExerciseId || ex.exerciseId === action.templateExerciseId
      );
      if (idx <= 0) return reindexExercises(cloned);
      const [moved] = cloned.splice(idx, 1);
      cloned.unshift(moved);
      return reindexExercises(cloned);
    }

    case 'SWAP_EXERCISE': {
      const replacement = findExerciseInCatalog(
        context.exerciseCatalog,
        action.suggestedExerciseSlug
      );
      return cloned.map((ex) => {
        if (
          ex.id !== action.templateExerciseId &&
          ex.exerciseId !== action.templateExerciseId
        ) {
          return ex;
        }
        return {
          ...ex,
          exerciseId: replacement?.id ?? action.suggestedExerciseSlug,
          exerciseSlug: action.suggestedExerciseSlug,
          restSeconds: replacement?.defaultRestSeconds ?? ex.restSeconds,
        };
      });
    }

    case 'SPLIT_VOLUME_TO_DAY': {
      return cloned.map((ex) => {
        if (
          ex.id !== action.templateExerciseId &&
          ex.exerciseId !== action.templateExerciseId
        ) {
          return ex;
        }
        const remaining = Math.max(1, ex.targetSets - Math.max(1, Math.round(action.setsToMove)));
        return { ...ex, targetSets: remaining };
      });
    }

    case 'ADD_EXERCISE_SUGGESTION': {
      const catalogEx = findExerciseInCatalog(
        context.exerciseCatalog,
        action.suggestedExerciseSlug
      );
      const nextOrder = cloned.length;
      const newEntry: TemplateExerciseDefinition = {
        id: `qf-add-${action.suggestedExerciseSlug}-${nextOrder}`,
        templateId: action.templateId,
        exerciseId: catalogEx?.id ?? action.suggestedExerciseSlug,
        exerciseSlug: action.suggestedExerciseSlug,
        orderIndex: nextOrder,
        targetSets: 3,
        targetRepsMin: catalogEx?.metricType === 'hold_seconds' ? null : 8,
        targetRepsMax: catalogEx?.metricType === 'hold_seconds' ? null : 12,
        targetHoldSeconds: catalogEx?.metricType === 'hold_seconds' ? 15 : null,
        targetTempo: '2-0-1-0',
        targetLeverageFactor: 1.0,
        targetAddedWeightKg: 0,
        targetBandAssistance: 'none',
        targetRir: 2.0,
        targetRpe: 8.0,
        restSeconds: catalogEx?.defaultRestSeconds ?? 120,
      };
      return reindexExercises([...cloned, newEntry]);
    }

    case 'SHIFT_SESSION_DAY': {
      // Operação de calendário no nível do template; na lista isolada preserva exercícios intactos.
      return reindexExercises(cloned);
    }

    case 'INSERT_DELOAD_WEEK': {
      // Converte prescrição em semana de deload (-45% volume, RIR >= 3.0 / RPE <= 7.0)
      return cloned.map((ex) => {
        const deloadSets = Math.max(1, Math.round(ex.targetSets * 0.55));
        const currentRir =
          ex.targetRir ?? (ex.targetRpe != null ? clamp(10 - ex.targetRpe, 0, 4) : 2.0);
        const deloadRir = Math.max(3.0, currentRir);
        return {
          ...ex,
          targetSets: deloadSets,
          targetRir: deloadRir,
          targetRpe: clamp(10 - deloadRir, 6, 10),
        };
      });
    }
  }
}

/**
 * Aplica qualquer uma das 10 QuickFixAction sobre um conjunto de templates semanais,
 * suportando inclusive SHIFT_SESSION_DAY, SPLIT_VOLUME_TO_DAY (movendo séries entre dias)
 * e INSERT_DELOAD_WEEK.
 */
export function applyQuickFixToTemplates(
  templates: ReadonlyArray<WorkoutTemplateDefinition>,
  action: QuickFixAction,
  context: QuickFixContext = {}
): QuickFixTemplatesResult {
  const cloned: WorkoutTemplateDefinition[] = templates.map((t) => ({
    ...t,
    exercises: t.exercises.map((e) => ({ ...e })),
  }));

  if (action.type === 'SHIFT_SESSION_DAY') {
    const normalizedDay = ((action.suggestedDayOfWeek % 7) + 7) % 7;
    return {
      templates: cloned.map((t) =>
        t.id === action.templateId ? { ...t, dayOfWeek: normalizedDay } : t
      ),
    };
  }

  if (action.type === 'SPLIT_VOLUME_TO_DAY') {
    const targetDay = ((action.targetDayOfWeek % 7) + 7) % 7;
    let movedExercise: TemplateExerciseDefinition | null = null;
    const setsToMove = Math.max(1, Math.round(action.setsToMove));

    const afterSource = cloned.map((t) => {
      const idx = t.exercises.findIndex(
        (e) =>
          e.id === action.templateExerciseId || e.exerciseId === action.templateExerciseId
      );
      if (idx === -1) return t;
      const source = t.exercises[idx];
      movedExercise = {
        ...source,
        id: `${source.id}-split-d${targetDay}`,
        targetSets: setsToMove,
      };
      return {
        ...t,
        exercises: applyQuickFix(t.exercises, action, { ...context, templateId: t.id }),
      };
    });

    if (!movedExercise) {
      return { templates: afterSource };
    }

    const existingDestIdx = afterSource.findIndex((t) => t.dayOfWeek === targetDay);
    if (existingDestIdx !== -1) {
      const dest = afterSource[existingDestIdx];
      const nextExercises = reindexExercises([
        ...dest.exercises,
        { ...(movedExercise as TemplateExerciseDefinition), templateId: dest.id },
      ]);
      afterSource[existingDestIdx] = { ...dest, exercises: nextExercises };
      return { templates: afterSource };
    }

    const newTemplateId = `template-split-day-${targetDay}`;
    afterSource.push({
      id: newTemplateId,
      name: `Sessão Redistribuída (Dia ${targetDay})`,
      dayOfWeek: targetDay,
      version: 1,
      exercises: [
        {
          ...(movedExercise as TemplateExerciseDefinition),
          templateId: newTemplateId,
          orderIndex: 0,
        },
      ],
    });

    return { templates: afterSource };
  }

  if (action.type === 'INSERT_DELOAD_WEEK') {
    return {
      templates: cloned.map((t) => ({
        ...t,
        exercises: applyQuickFix(t.exercises, action, { ...context, templateId: t.id }),
      })),
      deloadInsertedForMesocycleId: action.mesocycleId,
    };
  }

  // Demais ações atuam sobre o template correspondente
  return {
    templates: cloned.map((t) => {
      if (
        (action.type === 'CAP_ACCESSORIES_RIR' || action.type === 'ADD_EXERCISE_SUGGESTION') &&
        t.id !== action.templateId
      ) {
        return t;
      }
      return {
        ...t,
        exercises: applyQuickFix(t.exercises, action, { ...context, templateId: t.id }),
      };
    }),
  };
}
