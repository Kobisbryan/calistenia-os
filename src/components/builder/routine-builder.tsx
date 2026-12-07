'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  Check,
  Flame,
  Layers,
  Play,
  Plus,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Undo2,
  Wand2,
} from 'lucide-react';
import {
  MESOCYCLE_FOCUSES,
  MESOCYCLE_FOCUS_LABELS,
  RESPONSIVENESS_STYLE_LABELS,
  applyQuickFix,
  applyQuickFixToTemplates,
  computeMicrocycleFatigue,
  computeSessionFatigue,
  evaluateMicrocycleAlerts,
  evaluateSessionAlerts,
  type EffectiveExercise,
  type MesocycleFocus,
  type MovementPattern,
  type PlannerAlert,
  type ResponsivenessStyle,
  type TemplateExerciseDefinition,
  type WorkoutTemplateDefinition,
} from '@/domain';
import { SKILL_NODES_SEED, TEMPLATE_SPLITS_SEED } from '@/db/seeds';
import { useAppStore } from '@/lib/store/app-store';
import {
  Badge,
  Button,
  Card,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  Switch,
} from '@/components/ui';
import { cn } from '@/lib/utils';
import {
  DEMO_OVERLOAD_TEMPLATE_ID,
  DAY_NAMES_PT,
  autoSortExercisesForCns,
  buildExerciseLookup,
  buildMicrocycleEvaluationInputs,
  buildOverloadDemoTemplate,
  buildSessionFatigueInput,
  createDefaultTemplateExercise,
  resolveEffectiveExercise,
} from './builder-helpers';
import { ExercisePickerDialog } from './exercise-picker-dialog';
import { ExerciseRowCard } from './exercise-row-card';
import {
  FatigueAnalyzerPanel,
  type AnalyzerScope,
} from './fatigue-analyzer-panel';

interface UndoSnapshot {
  previousTemplates: WorkoutTemplateDefinition[];
  previousActiveTemplateId: string;
  description: string;
}

export function RoutineBuilder() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryTemplateId = searchParams.get('templateId');

  const {
    isHydrated,
    profile,
    effectiveExercises,
    templates: storeTemplates,
    activeMesocycle,
    skillProgress,
    updateProfile,
    createTemplate,
    updateTemplate,
    deleteTemplate,
    loadTemplateSplit,
    updateMesocycle,
    upsertExerciseOverride,
    resetExerciseOverride,
  } = useAppStore();

  const [draftTemplates, setDraftTemplates] = useState<WorkoutTemplateDefinition[]>(() =>
    structuredClone(storeTemplates),
  );
  const [activeTemplateId, setActiveTemplateId] = useState<string>(
    () => queryTemplateId ?? storeTemplates[0]?.id ?? '',
  );
  const [selectedFocus, setSelectedFocus] = useState<MesocycleFocus>(
    () => activeMesocycle?.focus ?? 'skill_acquisition',
  );
  const [analyzerScope, setAnalyzerScope] = useState<AnalyzerScope>('session');
  const [isDirty, setIsDirty] = useState(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [undoSnapshot, setUndoSnapshot] = useState<UndoSnapshot | null>(null);
  const [dismissedAlertIds, setDismissedAlertIds] = useState<Set<string>>(() => new Set());
  const [highlightedExerciseId, setHighlightedExerciseId] = useState<string | null>(null);

  // Dialogs & Drawers
  const [pickerOpen, setPickerOpen] = useState(false);
  const [swapTargetId, setSwapTargetId] = useState<string | null>(null);
  const [newRoutineDialogOpen, setNewRoutineDialogOpen] = useState(false);
  const [newRoutineName, setNewRoutineName] = useState('');
  const [newRoutineDay, setNewRoutineDay] = useState<number>(1);
  const [newRoutineTag, setNewRoutineTag] = useState('SA');
  const [mobileAnalyzerOpen, setMobileAnalyzerOpen] = useState(false);

  const hydratedSyncedRef = useRef(false);

  // Sincroniza rascunho após hidratação do localStorage (apenas 1x se ainda não editou)
  useEffect(() => {
    if (!isHydrated || hydratedSyncedRef.current) return;
    hydratedSyncedRef.current = true;
    if (!isDirty && storeTemplates.length > 0) {
      setDraftTemplates(structuredClone(storeTemplates));
      const matched =
        queryTemplateId && storeTemplates.some((t) => t.id === queryTemplateId)
          ? queryTemplateId
          : storeTemplates[0].id;
      setActiveTemplateId(matched);
      if (activeMesocycle?.focus) {
        setSelectedFocus(activeMesocycle.focus);
      }
    }
  }, [isHydrated, isDirty, storeTemplates, queryTemplateId, activeMesocycle?.focus]);

  const exerciseLookup = useMemo(
    () => buildExerciseLookup(effectiveExercises),
    [effectiveExercises],
  );

  // Mapa de exercícios ligados a skills marcadas como "Em Foco" na Skill Tree
  const focusedExerciseIds = useMemo(() => {
    const ids = new Set<string>();
    for (const node of SKILL_NODES_SEED) {
      const prog = skillProgress[node.id];
      const isFocus =
        prog?.isPriorityFocus ||
        prog?.status === 'in_focus' ||
        (activeMesocycle?.prioritySkillNodeIds.includes(node.id) ?? false);
      if (isFocus) {
        if (node.primaryExerciseId) ids.add(node.primaryExerciseId);
        if (node.primaryExerciseSlug) ids.add(node.primaryExerciseSlug);
      }
    }
    return ids;
  }, [skillProgress, activeMesocycle?.prioritySkillNodeIds]);

  const activeTemplate = useMemo(
    () =>
      draftTemplates.find((t) => t.id === activeTemplateId) ??
      draftTemplates[0] ??
      null,
    [draftTemplates, activeTemplateId],
  );

  // Avaliação ao vivo via FatigueEngine & AlertEngine reais de @/domain
  const {
    sessionSummary,
    weeklySummary,
    sessionAlerts,
    weeklyAlerts,
    sessionSummariesById,
    sessionAlertsCountById,
  } = useMemo(() => {
    const evaluatedWeek = buildMicrocycleEvaluationInputs({
      templates: draftTemplates,
      exerciseLookup,
      athlete: profile,
      mesocycleFocus: selectedFocus,
    });

    const weeklySum = computeMicrocycleFatigue(evaluatedWeek.microcycleInput);
    const rawWeeklyAlerts = evaluateMicrocycleAlerts(
      weeklySum,
      evaluatedWeek.sessionInputs,
      {
        mesocycleId: activeMesocycle?.id,
        mesocycleFocus: selectedFocus,
      },
    );

    const activeIdx = activeTemplate
      ? draftTemplates.findIndex((t) => t.id === activeTemplate.id)
      : -1;
    const activeInput =
      activeIdx >= 0
        ? evaluatedWeek.sessionInputs[activeIdx]
        : buildSessionFatigueInput({
            template: {
              id: 'empty',
              name: 'Vazia',
              version: 1,
              exercises: [],
            },
            exerciseLookup,
            athlete: profile,
            mesocycleFocus: selectedFocus,
          });

    const activeSummary =
      activeTemplate && evaluatedWeek.sessionSummariesById[activeTemplate.id]
        ? evaluatedWeek.sessionSummariesById[activeTemplate.id]
        : computeSessionFatigue(activeInput);

    const rawSessionAlerts = evaluateSessionAlerts(activeInput, activeSummary);

    const countById: Record<string, number> = {};
    draftTemplates.forEach((tpl, idx) => {
      const inp = evaluatedWeek.sessionInputs[idx];
      const sum = evaluatedWeek.sessionSummariesById[tpl.id];
      if (inp && sum) {
        countById[tpl.id] = evaluateSessionAlerts(inp, sum).length;
      }
    });

    return {
      sessionSummary: activeSummary,
      weeklySummary: weeklySum,
      sessionAlerts: rawSessionAlerts.filter((a) => !dismissedAlertIds.has(a.id)),
      weeklyAlerts: rawWeeklyAlerts.filter((a) => !dismissedAlertIds.has(a.id)),
      sessionSummariesById: evaluatedWeek.sessionSummariesById,
      sessionAlertsCountById: countById,
    };
  }, [
    draftTemplates,
    activeTemplate,
    exerciseLookup,
    profile,
    selectedFocus,
    activeMesocycle?.id,
    dismissedAlertIds,
  ]);

  // Mapa rápido de breakdown individual por templateExerciseId
  const breakdownByItemId = useMemo(() => {
    const map = new Map<string, (typeof sessionSummary.exerciseBreakdowns)[number]>();
    for (const br of sessionSummary.exerciseBreakdowns) {
      if (br.templateExerciseId) {
        map.set(br.templateExerciseId, br);
      }
    }
    return map;
  }, [sessionSummary.exerciseBreakdowns]);

  const showToast = (msg: string) => {
    setSavedToast(msg);
    window.setTimeout(() => {
      setSavedToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const flashHighlight = (exerciseItemId?: string | null) => {
    if (!exerciseItemId) return;
    setHighlightedExerciseId(exerciseItemId);
    window.setTimeout(() => {
      setHighlightedExerciseId((prev) => (prev === exerciseItemId ? null : prev));
    }, 2400);
  };

  // === Mutações no Rascunho ===
  const updateActiveTemplateDraft = (
    updater: (tpl: WorkoutTemplateDefinition) => WorkoutTemplateDefinition,
  ) => {
    if (!activeTemplate) return;
    setDraftTemplates((prev) =>
      prev.map((t) => (t.id === activeTemplate.id ? updater(t) : t)),
    );
    setIsDirty(true);
    setDismissedAlertIds(new Set());
  };

  const handleUpdateExercise = (
    itemId: string,
    patch: Partial<TemplateExerciseDefinition>,
  ) => {
    updateActiveTemplateDraft((tpl) => ({
      ...tpl,
      exercises: tpl.exercises.map((ex) =>
        ex.id === itemId ? { ...ex, ...patch } : ex,
      ),
    }));
  };

  const handleMoveExercise = (index: number, direction: -1 | 1) => {
    updateActiveTemplateDraft((tpl) => {
      const sorted = [...tpl.exercises].sort((a, b) => a.orderIndex - b.orderIndex);
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= sorted.length) return tpl;
      const [moved] = sorted.splice(index, 1);
      sorted.splice(targetIndex, 0, moved);
      return {
        ...tpl,
        exercises: sorted.map((ex, idx) => ({ ...ex, orderIndex: idx })),
      };
    });
  };

  const handleDuplicateExercise = (item: TemplateExerciseDefinition) => {
    const copyId = `tpl-ex-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    updateActiveTemplateDraft((tpl) => {
      const sorted = [...tpl.exercises].sort((a, b) => a.orderIndex - b.orderIndex);
      const idx = sorted.findIndex((e) => e.id === item.id);
      const duplicate: TemplateExerciseDefinition = {
        ...item,
        id: copyId,
      };
      sorted.splice(idx + 1, 0, duplicate);
      return {
        ...tpl,
        exercises: sorted.map((ex, i) => ({ ...ex, orderIndex: i })),
      };
    });
    flashHighlight(copyId);
  };

  const handleRemoveExercise = (itemId: string) => {
    updateActiveTemplateDraft((tpl) => ({
      ...tpl,
      exercises: tpl.exercises
        .filter((ex) => ex.id !== itemId)
        .map((ex, idx) => ({ ...ex, orderIndex: idx })),
    }));
  };

  const handleSelectExerciseFromPicker = (exercise: EffectiveExercise) => {
    if (!activeTemplate) return;
    if (swapTargetId) {
      const targetId = swapTargetId;
      updateActiveTemplateDraft((tpl) => ({
        ...tpl,
        exercises: tpl.exercises.map((ex) =>
          ex.id === targetId
            ? {
                ...ex,
                exerciseId: exercise.id,
                exerciseSlug: exercise.slug,
                restSeconds: exercise.defaultRestSeconds ?? ex.restSeconds,
                targetRepsMin:
                  exercise.metricType === 'hold_seconds'
                    ? null
                    : (ex.targetRepsMin ?? 8),
                targetRepsMax:
                  exercise.metricType === 'hold_seconds'
                    ? null
                    : (ex.targetRepsMax ?? 10),
                targetHoldSeconds:
                  exercise.metricType === 'hold_seconds' ||
                  exercise.metricType === 'hybrid'
                    ? (ex.targetHoldSeconds ?? 10)
                    : null,
                targetLeverageLevel: exercise.leverageOptions?.[0] ?? null,
              }
            : ex,
        ),
      }));
      flashHighlight(targetId);
      setSwapTargetId(null);
      return;
    }

    const created = createDefaultTemplateExercise(
      exercise,
      activeTemplate.id,
      activeTemplate.exercises.length,
    );
    updateActiveTemplateDraft((tpl) => ({
      ...tpl,
      exercises: [...tpl.exercises, created].map((ex, idx) => ({
        ...ex,
        orderIndex: idx,
      })),
    }));
    flashHighlight(created.id);
  };

  const handleAutoOrderCns = () => {
    if (!activeTemplate || activeTemplate.exercises.length < 2) return;
    setUndoSnapshot({
      previousTemplates: structuredClone(draftTemplates),
      previousActiveTemplateId: activeTemplate.id,
      description: 'Auto-ordenação por demanda de SNC aplicada (Skills/SA primeiro).',
    });
    updateActiveTemplateDraft((tpl) => ({
      ...tpl,
      exercises: autoSortExercisesForCns(tpl.exercises, exerciseLookup),
    }));
  };

  // === Carregar um dos 4 Splits Nativos ===
  const handleLoadNativeSplit = (style: ResponsivenessStyle) => {
    const split = TEMPLATE_SPLITS_SEED.find((s) => s.responsivenessStyle === style);
    if (!split) return;
    loadTemplateSplit(style);
    const cloned = split.templates.map((tpl) => ({
      ...structuredClone(tpl),
      mesocycleId: activeMesocycle?.id ?? null,
    }));
    setDraftTemplates(cloned);
    setActiveTemplateId(cloned[0]?.id ?? '');
    setIsDirty(false);
    setUndoSnapshot(null);
    setDismissedAlertIds(new Set());
    showToast(`Split "${split.name}" carregado.`);
  };

  // === Carregar Demo Sobrecarga (Sessão A) ===
  const handleLoadOverloadDemo = () => {
    const demoTpl = buildOverloadDemoTemplate(exerciseLookup, activeMesocycle?.id);
    setUndoSnapshot({
      previousTemplates: structuredClone(draftTemplates),
      previousActiveTemplateId: activeTemplateId,
      description: 'Demo Sobrecarga (Sessão A) carregada para demonstração do motor.',
    });
    setDraftTemplates((prev) => {
      const withoutPrevDemo = prev.filter((t) => t.id !== DEMO_OVERLOAD_TEMPLATE_ID);
      return [demoTpl, ...withoutPrevDemo];
    });
    setActiveTemplateId(DEMO_OVERLOAD_TEMPLATE_ID);
    setAnalyzerScope('session');
    setIsDirty(true);
    setDismissedAlertIds(new Set());
    showToast('Demo Sobrecarga (Sessão A) carregada — veja os alertas ao vivo!');
  };

  // === Criar Nova Rotina ===
  const handleCreateNewRoutine = () => {
    const trimmed = newRoutineName.trim() || `Nova Sessão (${DAY_NAMES_PT[newRoutineDay]})`;
    const created = createTemplate({
      name: trimmed,
      dayOfWeek: newRoutineDay,
      splitTag: newRoutineTag.trim() || 'Custom',
      mesocycleId: activeMesocycle?.id ?? null,
      exercises: [],
    });
    setDraftTemplates((prev) => [...prev, structuredClone(created)]);
    setActiveTemplateId(created.id);
    setNewRoutineName('');
    setNewRoutineDialogOpen(false);
    showToast(`Rotina "${trimmed}" criada.`);
  };

  const handleDeleteActiveTemplate = () => {
    if (!activeTemplate || draftTemplates.length <= 1) return;
    const remaining = draftTemplates.filter((t) => t.id !== activeTemplate.id);
    setDraftTemplates(remaining);
    setActiveTemplateId(remaining[0]?.id ?? '');
    setIsDirty(true);
  };

  // === QuickFix 1-Clique com Undo ===
  const handleApplyQuickFix = (alert: PlannerAlert) => {
    if (!alert.quickFix || !activeTemplate) return;
    const { action, label } = alert.quickFix;

    // Salva estado anterior para Undo em 1 clique
    setUndoSnapshot({
      previousTemplates: structuredClone(draftTemplates),
      previousActiveTemplateId: activeTemplate.id,
      description: `${alert.title} → ${label}`,
    });

    const isWeekLevelAction =
      action.type === 'SHIFT_SESSION_DAY' ||
      action.type === 'SPLIT_VOLUME_TO_DAY' ||
      action.type === 'INSERT_DELOAD_WEEK';

    if (isWeekLevelAction) {
      const result = applyQuickFixToTemplates(draftTemplates, action, {
        exerciseCatalog: effectiveExercises,
        templateId: activeTemplate.id,
      });
      setDraftTemplates(result.templates);
    } else {
      const nextExercises = applyQuickFix(activeTemplate.exercises, action, {
        exerciseCatalog: effectiveExercises,
        templateId: activeTemplate.id,
      });
      setDraftTemplates((prev) =>
        prev.map((tpl) =>
          tpl.id === activeTemplate.id
            ? { ...tpl, exercises: nextExercises }
            : tpl,
        ),
      );
    }

    // Destaca o card afetado quando a ação aponta para um templateExerciseId
    if ('templateExerciseId' in action) {
      flashHighlight(action.templateExerciseId);
    }

    setIsDirty(true);
    setDismissedAlertIds(new Set());
  };

  const handleUndo = () => {
    if (!undoSnapshot) return;
    setDraftTemplates(undoSnapshot.previousTemplates);
    setActiveTemplateId(undoSnapshot.previousActiveTemplateId);
    setUndoSnapshot(null);
    setDismissedAlertIds(new Set());
    showToast('Correção desfeita.');
  };

  // === Salvar Alterações no Store ===
  const persistDraftToStore = (): string => {
    const storeIds = new Set(storeTemplates.map((t) => t.id));
    const draftIds = new Set(draftTemplates.map((t) => t.id));
    let resolvedActiveId = activeTemplateId;

    const remappedDraft: WorkoutTemplateDefinition[] = draftTemplates.map((tpl) => {
      if (storeIds.has(tpl.id)) {
        updateTemplate(tpl.id, {
          name: tpl.name,
          splitTag: tpl.splitTag,
          dayOfWeek: tpl.dayOfWeek,
          notes: tpl.notes,
          exercises: tpl.exercises,
        });
        return tpl;
      }
      const created = createTemplate({
        name: tpl.name,
        splitTag: tpl.splitTag,
        dayOfWeek: tpl.dayOfWeek,
        mesocycleId: activeMesocycle?.id ?? null,
        notes: tpl.notes,
        exercises: tpl.exercises,
      });
      if (tpl.id === activeTemplateId) {
        resolvedActiveId = created.id;
      }
      return { ...tpl, id: created.id };
    });

    for (const st of storeTemplates) {
      if (!draftIds.has(st.id)) {
        deleteTemplate(st.id);
      }
    }

    if (activeMesocycle && activeMesocycle.focus !== selectedFocus) {
      updateMesocycle(activeMesocycle.id, { focus: selectedFocus });
    }

    setDraftTemplates(remappedDraft);
    setActiveTemplateId(resolvedActiveId);
    setIsDirty(false);
    return resolvedActiveId;
  };

  const handleSave = () => {
    persistDraftToStore();
    showToast('Alterações salvas com sucesso!');
  };

  const handleTrainThisSession = () => {
    const savedId = isDirty ? persistDraftToStore() : activeTemplate?.id;
    router.push(savedId ? `/workout?templateId=${encodeURIComponent(savedId)}` : '/workout');
  };

  const swapTargetExercise = useMemo(() => {
    if (!swapTargetId || !activeTemplate) return null;
    const item = activeTemplate.exercises.find((e) => e.id === swapTargetId);
    if (!item) return null;
    return resolveEffectiveExercise(item, exerciseLookup) ?? null;
  }, [swapTargetId, activeTemplate, exerciseLookup]);

  const orderedExercises = useMemo(() => {
    if (!activeTemplate) return [];
    return [...activeTemplate.exercises].sort((a, b) => a.orderIndex - b.orderIndex);
  }, [activeTemplate]);

  const activeSplitStyle = useMemo<string>(() => {
    const firstId = draftTemplates[0]?.id ?? '';
    for (const split of TEMPLATE_SPLITS_SEED) {
      if (split.templates.some((t) => t.id === firstId)) {
        return split.responsivenessStyle;
      }
    }
    return 'custom';
  }, [draftTemplates]);

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-5 pb-36 lg:pb-8 space-y-4">
      {/* === 1. CABEÇALHO DO MONTADOR === */}
      <Card className="p-4 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="brand">Montador &amp; Telemetria</Badge>
              <Badge variant="outline" className="font-mono text-[11px]">
                {RESPONSIVENESS_STYLE_LABELS[profile.responsivenessStyle].badge} ·{' '}
                {profile.bodyweightKg} kg
              </Badge>
              {isDirty && (
                <Badge variant="warning" className="text-[11px]">
                  Alterações não salvas
                </Badge>
              )}
              {savedToast && (
                <Badge variant="safe" className="text-[11px]">
                  <Check className="h-3 w-3" />
                  {savedToast}
                </Badge>
              )}
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              Montador de Rotinas com Analisador em Tempo Real
            </h1>
          </div>

          {/* Ações Principais do Cabeçalho */}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="warning"
              size="sm"
              onClick={handleLoadOverloadDemo}
              title="Carrega uma sessão sobrecarregada para testar os alertas de bíceps distal, pico neural e ordem de skill"
            >
              <Flame className="h-3.5 w-3.5" />
              <span>Carregar Demo Sobrecarga (Sessão A)</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => setNewRoutineDialogOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>+ Nova Rotina</span>
            </Button>

            <Button
              variant={isDirty ? 'primary' : 'secondary'}
              size="sm"
              onClick={handleSave}
            >
              <Save className="h-3.5 w-3.5" />
              <span>Salvar Alterações</span>
            </Button>

            <Button variant="primary" size="sm" onClick={handleTrainThisSession}>
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Treinar Esta Sessão</span>
            </Button>
          </div>
        </div>

        {/* Barra de Seletores: Split Nativo (4 templates de 02) + Foco do Mesociclo + Modo Avançado */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-3 border-t border-[var(--border-subtle)]">
          {/* Seletor dos 4 Templates Nativos */}
          <div className="md:col-span-5">
            <label className="micro-label block mb-1.5" htmlFor="builder-split-select">
              Template / Split Nativo (Semana Completa)
            </label>
            <Select
              id="builder-split-select"
              value={activeSplitStyle}
              onChange={(e) => {
                const val = e.target.value;
                if (val !== 'custom') {
                  handleLoadNativeSplit(val as ResponsivenessStyle);
                }
              }}
              options={[
                ...(activeSplitStyle === 'custom'
                  ? [{ value: 'custom', label: 'Rotina Personalizada Atual' }]
                  : []),
                ...TEMPLATE_SPLITS_SEED.map((split) => ({
                  value: split.responsivenessStyle,
                  label: `${split.name} — ${RESPONSIVENESS_STYLE_LABELS[split.responsivenessStyle].badge}`,
                })),
              ]}
            />
          </div>

          {/* Seletor de MesocycleFocus Ativo (Recalcula M_goal e SFR ao vivo) */}
          <div className="md:col-span-4">
            <label className="micro-label block mb-1.5" htmlFor="builder-focus-select">
              Foco do Mesociclo (Recalcula M_goal &amp; SFR ao vivo)
            </label>
            <Select
              id="builder-focus-select"
              value={selectedFocus}
              onChange={(e) => {
                setSelectedFocus(e.target.value as MesocycleFocus);
                setIsDirty(true);
              }}
              options={MESOCYCLE_FOCUSES.map((focus) => ({
                value: focus,
                label: MESOCYCLE_FOCUS_LABELS[focus].label,
              }))}
            />
          </div>

          {/* Toggle Modo Avançado */}
          <div className="md:col-span-3 flex items-end">
            <div className="flex h-9 w-full items-center justify-between rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-2)] px-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)]">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                Modo Avançado
              </span>
              <Switch
                checked={profile.advancedFatigueMode}
                onCheckedChange={(checked) =>
                  updateProfile({ advancedFatigueMode: checked })
                }
                aria-label="Ativar modo avançado de alavanca e coeficientes"
              />
            </div>
          </div>
        </div>

        {/* Seletor de Dia / Sessão dentro do Template */}
        <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
          <div className="flex items-center justify-between gap-2">
            <span className="micro-label flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
              Dias / Sessões do Template ({draftTemplates.length})
            </span>
            <Link
              href="/profile"
              className="text-[11px] text-[var(--text-secondary)] hover:text-[var(--brand-primary)] transition-colors"
            >
              Ajustar sensibilidade articular &amp; MEV/MAV/MRV →
            </Link>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {draftTemplates.map((tpl) => {
              const isActive = tpl.id === activeTemplate?.id;
              const sum = sessionSummariesById[tpl.id];
              const alertCount = sessionAlertsCountById[tpl.id] ?? 0;
              const dayLabel =
                tpl.dayOfWeek != null ? DAY_NAMES_PT[tpl.dayOfWeek] : 'Flex';
              const hasSa = (sum?.straightArmEffectiveSets ?? 0) >= 3;

              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setActiveTemplateId(tpl.id)}
                  className={cn(
                    'flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-left transition-all cursor-pointer',
                    isActive
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)] text-[var(--text-primary)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]',
                  )}
                >
                  <span
                    className={cn(
                      'rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase',
                      isActive
                        ? 'bg-[var(--brand-primary)] text-[var(--text-inverse)]'
                        : 'bg-[var(--bg-surface-3)] text-[var(--text-primary)]',
                    )}
                  >
                    {dayLabel}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate max-w-[160px]">
                      {tpl.name}
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
                      <span>{tpl.exercises.length} ex</span>
                      {hasSa && (
                        <span className="text-[var(--arm-sa-ink)] font-semibold">SA</span>
                      )}
                      {alertCount > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[var(--status-warning-ink)] font-semibold">
                          <AlertTriangle className="h-2.5 w-2.5" />
                          {alertCount}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      {/* === BANNER DE UNDO (DESFAZER QUICKFIX) === */}
      {undoSnapshot && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--brand-primary)]/50 bg-[var(--bg-surface-2)] px-4 py-2.5 shadow-lg"
        >
          <div className="flex items-center gap-2 text-xs sm:text-sm text-[var(--text-primary)]">
            <Sparkles className="h-4 w-4 text-[var(--brand-primary)] shrink-0" />
            <span>
              <strong className="text-[var(--brand-primary)]">Ação aplicada:</strong>{' '}
              {undoSnapshot.description}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="primary" onClick={handleUndo}>
              <Undo2 className="h-3.5 w-3.5" />
              <span>Desfazer (Undo)</span>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setUndoSnapshot(null)}
            >
              Dispensar
            </Button>
          </div>
        </div>
      )}

      {/* === 2. SPLIT VIEW PRINCIPAL (62% Editor / 38% Analisador Sticky) === */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.55fr)_minmax(350px,1fr)] gap-5 items-start">
        {/* COLUNA PRINCIPAL: EDITOR DE EXERCÍCIOS DA SESSÃO */}
        <section aria-label="Editor de Exercícios da Sessão" className="space-y-3.5">
          {activeTemplate ? (
            <>
              {/* Barra de Metadados e Ações da Sessão */}
              <Card className="p-3.5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex flex-1 items-center gap-2 min-w-0">
                    <Input
                      value={activeTemplate.name}
                      onChange={(e) =>
                        updateActiveTemplateDraft((tpl) => ({
                          ...tpl,
                          name: e.target.value,
                        }))
                      }
                      aria-label="Nome da sessão"
                      className="font-display font-semibold text-base h-9 max-w-md"
                    />
                    <Select
                      aria-label="Dia da semana da sessão"
                      value={String(activeTemplate.dayOfWeek ?? 1)}
                      onChange={(e) =>
                        updateActiveTemplateDraft((tpl) => ({
                          ...tpl,
                          dayOfWeek: Number(e.target.value),
                        }))
                      }
                      wrapperClassName="w-24 shrink-0"
                      className="h-9 text-xs font-mono"
                      options={DAY_NAMES_PT.map((d, idx) => ({
                        value: String(idx),
                        label: d,
                      }))}
                    />
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        setSwapTargetId(null);
                        setPickerOpen(true);
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Adicionar Exercício</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={handleAutoOrderCns}
                      disabled={orderedExercises.length < 2}
                      title="Move skills, exercícios explosivos e Straight-Arm exigentes para o início com SNC fresco"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      <span>Auto-ordenar SNC</span>
                    </Button>
                    {draftTemplates.length > 1 && (
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        onClick={handleDeleteActiveTemplate}
                        title="Remover esta sessão do template"
                        className="text-[var(--text-muted)] hover:text-[var(--status-overload-ink)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>

                {/* Mini-resumo da sessão */}
                <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)] font-mono tabular-nums">
                  <span>
                    <strong className="text-[var(--text-primary)]">{orderedExercises.length}</strong>{' '}
                    exercícios
                  </span>
                  <span className="text-[var(--border-strong)]">•</span>
                  <span>
                    <strong className="text-[var(--text-primary)]">
                      {sessionSummary.totalEffectiveSets % 1 === 0
                        ? sessionSummary.totalEffectiveSets
                        : sessionSummary.totalEffectiveSets.toFixed(1)}
                    </strong>{' '}
                    séries efetivas
                  </span>
                  <span className="text-[var(--border-strong)]">•</span>
                  <span className="text-[var(--arm-sa-ink)]">
                    <strong>{sessionSummary.straightArmEffectiveSets}</strong> séries SA
                  </span>
                  <span className="text-[var(--border-strong)]">•</span>
                  <span>
                    RPE ≥ 9.0:{' '}
                    <strong
                      className={cn(
                        sessionSummary.highRpeSharePct > 35
                          ? 'text-[var(--status-warning-ink)]'
                          : 'text-[var(--text-primary)]',
                      )}
                    >
                      {Math.round(sessionSummary.highRpeSharePct)}%
                    </strong>
                  </span>
                </div>
              </Card>

              {/* Lista de Cards de Exercício */}
              {orderedExercises.length === 0 ? (
                <Card className="p-10 text-center border-dashed space-y-3">
                  <p className="font-display text-base font-semibold text-[var(--text-primary)]">
                    Esta sessão ainda não possui exercícios
                  </p>
                  <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
                    Adicione exercícios do catálogo de 60+ movimentos ou carregue a Demo Sobrecarga para ver o motor de 3 eixos em ação.
                  </p>
                  <div className="flex items-center justify-center gap-2 pt-2 flex-wrap">
                    <Button
                      variant="primary"
                      onClick={() => {
                        setSwapTargetId(null);
                        setPickerOpen(true);
                      }}
                    >
                      <Plus className="h-4 w-4" />
                      Adicionar Primeiro Exercício
                    </Button>
                    <Button variant="warning" onClick={handleLoadOverloadDemo}>
                      <Flame className="h-4 w-4" />
                      Carregar Demo Sobrecarga
                    </Button>
                  </div>
                </Card>
              ) : (
                <div className="space-y-3">
                  {orderedExercises.map((item, idx) => {
                    const ex = resolveEffectiveExercise(item, exerciseLookup);
                    if (!ex) return null;
                    const isFocus =
                      focusedExerciseIds.has(ex.id) ||
                      focusedExerciseIds.has(ex.slug);
                    return (
                      <ExerciseRowCard
                        key={item.id}
                        item={item}
                        exercise={ex}
                        index={idx}
                        totalCount={orderedExercises.length}
                        breakdown={breakdownByItemId.get(item.id)}
                        isSkillFocus={isFocus}
                        isHighlighted={highlightedExerciseId === item.id}
                        advancedMode={profile.advancedFatigueMode}
                        onChange={(patch) => handleUpdateExercise(item.id, patch)}
                        onMoveUp={() => handleMoveExercise(idx, -1)}
                        onMoveDown={() => handleMoveExercise(idx, 1)}
                        onDuplicate={() => handleDuplicateExercise(item)}
                        onSwap={() => {
                          setSwapTargetId(item.id);
                          setPickerOpen(true);
                        }}
                        onRemove={() => handleRemoveExercise(item.id)}
                        onUpsertOverride={upsertExerciseOverride}
                        onResetOverride={resetExerciseOverride}
                      />
                    );
                  })}

                  <Button
                    variant="outline"
                    className="w-full h-11 border-dashed"
                    onClick={() => {
                      setSwapTargetId(null);
                      setPickerOpen(true);
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    Adicionar Exercício à Sessão
                  </Button>
                </div>
              )}
            </>
          ) : (
            <Card className="p-8 text-center">
              <p className="text-sm text-[var(--text-secondary)]">
                Selecione ou crie uma rotina para começar.
              </p>
            </Card>
          )}
        </section>

        {/* COLUNA LATERAL STICKY / DRAWER MOBILE: ANALISADOR DE DESGASTE */}
        <FatigueAnalyzerPanel
          scope={analyzerScope}
          onScopeChange={setAnalyzerScope}
          sessionSummary={sessionSummary}
          weeklySummary={weeklySummary}
          athlete={profile}
          mesocycleFocus={selectedFocus}
          sessionAlerts={sessionAlerts}
          weeklyAlerts={weeklyAlerts}
          onApplyQuickFix={handleApplyQuickFix}
          onDismissAlert={(alertId) =>
            setDismissedAlertIds((prev) => new Set(prev).add(alertId))
          }
          mobileOpen={mobileAnalyzerOpen}
          onMobileOpenChange={setMobileAnalyzerOpen}
        />
      </div>

      {/* === MODAL PICKER DE EXERCÍCIOS (60+ exercícios) === */}
      <ExercisePickerDialog
        open={pickerOpen}
        onOpenChange={(open) => {
          setPickerOpen(open);
          if (!open) setSwapTargetId(null);
        }}
        exercises={effectiveExercises}
        onSelectExercise={handleSelectExerciseFromPicker}
        mode={swapTargetId ? 'swap' : 'add'}
        initialPatternFilter={
          (swapTargetExercise?.movementPattern as MovementPattern | undefined) ?? 'all'
        }
        swapTargetName={swapTargetExercise?.name}
      />

      {/* === MODAL + NOVA ROTINA === */}
      <Dialog open={newRoutineDialogOpen} onOpenChange={setNewRoutineDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Nova Sessão / Rotina</DialogTitle>
            <DialogDescription>
              Adicione um novo dia de treino ao planejamento semanal atual.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4 space-y-3">
            <div>
              <label className="micro-label block mb-1" htmlFor="new-routine-name">
                Nome da Sessão
              </label>
              <Input
                id="new-routine-name"
                value={newRoutineName}
                onChange={(e) => setNewRoutineName(e.target.value)}
                placeholder="Ex.: Quarta — Skill SA & Core"
                autoFocus
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="micro-label block mb-1" htmlFor="new-routine-day">
                  Dia da Semana
                </label>
                <Select
                  id="new-routine-day"
                  value={String(newRoutineDay)}
                  onChange={(e) => setNewRoutineDay(Number(e.target.value))}
                  options={DAY_NAMES_PT.map((d, idx) => ({
                    value: String(idx),
                    label: d,
                  }))}
                />
              </div>

              <div>
                <label className="micro-label block mb-1" htmlFor="new-routine-tag">
                  Tag do Split
                </label>
                <Input
                  id="new-routine-tag"
                  value={newRoutineTag}
                  onChange={(e) => setNewRoutineTag(e.target.value)}
                  placeholder="SA, BA, Upper..."
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => setNewRoutineDialogOpen(false)}
            >
              Cancelar
            </Button>
            <Button variant="primary" onClick={handleCreateNewRoutine}>
              <Plus className="h-4 w-4" />
              Criar Sessão
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
