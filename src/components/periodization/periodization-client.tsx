'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Layers,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import {
  evaluateDeloadNeed,
  MESOCYCLE_FOCUSES,
  MESOCYCLE_FOCUS_LABELS,
  MESOCYCLE_FOCUS_PRESETS,
  type MesocycleDefinition,
  type MicrocycleDefinition,
} from '@/domain';
import { SKILL_NODES_BY_ID } from '@/db/seeds';
import { useAppStore, type CreateMesocycleInput } from '@/lib/store/app-store';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Progress,
} from '@/components/ui';
import { cn } from '@/lib/utils';
import {
  buildWeeklyTelemetryFromStore,
  computeWeeksBetween,
  countStraightArmSkills,
  formatShortDatePt,
  getReferenceTimestampMs,
  MESOCYCLE_FOCUS_COLORS,
  MS_PER_DAY,
} from './telemetry-helpers';
import { DeloadMonitorCard } from './deload-monitor-card';
import { CreateMesocycleDialog } from './create-mesocycle-dialog';

const DAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate.slice(0, 10)}T12:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function getVolumeProgressionLabel(weekIndex: number, totalWorkWeeks: number, isDeload: boolean): string {
  if (isDeload) return 'Deload (-45% vol / RIR ≥ 3.5)';
  if (totalWorkWeeks <= 1) return 'Alvo: MAV';
  const ratio = weekIndex / Math.max(1, totalWorkWeeks - 1);
  if (ratio <= 0.15) return 'Alvo: MEV';
  if (ratio <= 0.45) return 'Alvo: MEV → MAV';
  if (ratio <= 0.72) return 'Alvo: MAV';
  if (ratio < 0.95) return 'Alvo: MAV → MRV';
  return 'Pico: Próx. MRV';
}

function resolveMicrocycles(meso: MesocycleDefinition): MicrocycleDefinition[] {
  if (meso.microcycles && meso.microcycles.length > 0) {
    return [...meso.microcycles].sort((a, b) => a.weekNumber - b.weekNumber);
  }
  return Array.from({ length: meso.plannedWeeks }, (_, idx) => {
    const weekNumber = idx + 1;
    const isDeload =
      meso.focus === 'deload_resensitization' ||
      (meso.plannedWeeks >= 4 && weekNumber === meso.plannedWeeks);
    return {
      id: `${meso.id}-w-${weekNumber}`,
      mesocycleId: meso.id,
      weekNumber,
      isDeload,
      targetRpeCeiling: isDeload ? 6.5 : weekNumber >= meso.plannedWeeks - 1 ? 8.5 : 8.0,
      startDate: addDaysIso(meso.startDate, idx * 7),
      endDate: addDaysIso(meso.startDate, idx * 7 + 6),
      notes: isDeload ? 'Semana de Deload planejada (-45% vol).' : null,
    };
  });
}

export function PeriodizationClient() {
  const {
    profile,
    effectiveExercises,
    macrocycle,
    mesocycles,
    activeMesocycle,
    templates,
    sessions,
    setLogs,
    readinessLogs,
    updateMacrocycle,
    createMesocycle,
    updateMesocycle,
    setActiveMesocycle,
    deleteMesocycle,
    insertDeloadWeek,
  } = useAppStore();

  const [inspectedMesoId, setInspectedMesoId] = useState<string | null>(null);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editMacroOpen, setEditMacroOpen] = useState(false);
  const [deloadInsertedFeedback, setDeloadInsertedFeedback] = useState(false);

  // Edit macrocycle local form state
  const [macroTitle, setMacroTitle] = useState(macrocycle.title);
  const [macroDescription, setMacroDescription] = useState(macrocycle.description ?? '');
  const [macroGoalsText, setMacroGoalsText] = useState(macrocycle.primaryGoals.join('\n'));

  const exercisesById = useMemo(
    () => new Map(effectiveExercises.map((e) => [e.id, e])),
    [effectiveExercises],
  );

  const orderedMesocycles = useMemo(
    () => [...mesocycles].sort((a, b) => a.orderIndex - b.orderIndex),
    [mesocycles],
  );

  const inspectedMesocycle = useMemo(() => {
    if (inspectedMesoId) {
      const found = orderedMesocycles.find((m) => m.id === inspectedMesoId);
      if (found) return found;
    }
    return activeMesocycle ?? orderedMesocycles[0] ?? null;
  }, [inspectedMesoId, orderedMesocycles, activeMesocycle]);

  const refTimestampMs = useMemo(() => getReferenceTimestampMs(sessions), [sessions]);

  // Macrocycle week progress
  const macroMetrics = useMemo(() => {
    const totalWeeks = Math.max(
      orderedMesocycles.reduce((acc, m) => acc + m.plannedWeeks, 0),
      computeWeeksBetween(macrocycle.startDate, macrocycle.endDate),
    );
    const startMs = Date.parse(`${macrocycle.startDate.slice(0, 10)}T00:00:00.000Z`);
    const elapsedWeeks = Number.isFinite(startMs)
      ? Math.max(1, Math.min(totalWeeks, Math.floor((refTimestampMs - startMs) / (7 * MS_PER_DAY)) + 1))
      : 1;
    const progressPct = Math.round((elapsedWeeks / Math.max(1, totalWeeks)) * 100);
    return { totalWeeks, elapsedWeeks, progressPct };
  }, [macrocycle, orderedMesocycles, refTimestampMs]);

  // Live Deload evaluation via @/domain evaluateDeloadNeed
  const telemetry = useMemo(
    () =>
      buildWeeklyTelemetryFromStore({
        sessions,
        setLogs,
        readinessLogs,
        exercises: effectiveExercises,
        athlete: profile,
        mesocycle: activeMesocycle,
      }),
    [sessions, setLogs, readinessLogs, effectiveExercises, profile, activeMesocycle],
  );

  const deloadRecommendation = useMemo(
    () =>
      evaluateDeloadNeed(telemetry.weeks, profile, {
        mesocycleFocus: activeMesocycle?.focus,
        recentSessionReadiness: telemetry.recentSessionReadiness,
        recentSessionPeakPain: telemetry.recentSessionPeakPain,
      }),
    [telemetry, profile, activeMesocycle?.focus],
  );

  const inspectedMicrocycles = useMemo(
    () => (inspectedMesocycle ? resolveMicrocycles(inspectedMesocycle) : []),
    [inspectedMesocycle],
  );

  const sessionsByMicrocycleId = useMemo(() => {
    const map = new Map<string, typeof sessions>();
    for (const s of sessions) {
      if (s.deletedAt || s.status !== 'completed' || !s.microcycleId) continue;
      const list = map.get(s.microcycleId) ?? [];
      list.push(s);
      map.set(s.microcycleId, list);
    }
    return map;
  }, [sessions]);

  const sortedTemplates = useMemo(
    () =>
      [...templates]
        .filter((t) => !t.deletedAt)
        .sort((a, b) => (a.dayOfWeek ?? 9) - (b.dayOfWeek ?? 9)),
    [templates],
  );

  const defaultNewMesoStart = useMemo(() => {
    const last = orderedMesocycles[orderedMesocycles.length - 1];
    if (last?.endDate) return addDaysIso(last.endDate, 1);
    return new Date(refTimestampMs).toISOString().slice(0, 10);
  }, [orderedMesocycles, refTimestampMs]);

  const handleCreateMesocycle = (input: CreateMesocycleInput, activateImmediately: boolean) => {
    const created = createMesocycle(input);
    if (activateImmediately) {
      setActiveMesocycle(created.id);
    }
    setInspectedMesoId(created.id);
  };

  const handleToggleWeekDeload = (meso: MesocycleDefinition, weekNumber: number) => {
    const baseMicros = resolveMicrocycles(meso);
    const updatedMicros = baseMicros.map((w) =>
      w.weekNumber === weekNumber
        ? {
            ...w,
            isDeload: !w.isDeload,
            targetRpeCeiling: !w.isDeload ? 6.5 : 8.5,
            notes: !w.isDeload
              ? 'Semana de Deload marcada manualmente (-45% vol, RIR ≥ 3.5).'
              : null,
          }
        : w,
    );
    updateMesocycle(meso.id, { microcycles: updatedMicros });
  };

  const handleInsertDeload = () => {
    if (!activeMesocycle) return;
    insertDeloadWeek(activeMesocycle.id);
    setInspectedMesoId(activeMesocycle.id);
    setDeloadInsertedFeedback(true);
    window.setTimeout(() => setDeloadInsertedFeedback(false), 4500);
  };

  const handleSaveMacrocycle = (e: React.FormEvent) => {
    e.preventDefault();
    const goals = macroGoalsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    updateMacrocycle({
      title: macroTitle.trim() || macrocycle.title,
      description: macroDescription.trim() || null,
      primaryGoals: goals,
    });
    setEditMacroOpen(false);
  };

  const inspectedPreset = inspectedMesocycle
    ? MESOCYCLE_FOCUS_PRESETS[inspectedMesocycle.focus]
    : null;
  const inspectedSaCheck = inspectedMesocycle
    ? countStraightArmSkills(inspectedMesocycle.prioritySkillNodeIds, exercisesById)
    : { count: 0, names: [] };

  const totalPlannedWeeksSum = Math.max(
    1,
    orderedMesocycles.reduce((acc, m) => acc + m.plannedWeeks, 0),
  );

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 p-4 md:p-6">
      {/* 1. Active Macrocycle Header */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="brand">
                  <Layers className="h-3 w-3" />
                  Macrociclo Ativo
                </Badge>
                <Badge variant="outline" className="font-mono tabular-nums">
                  <Calendar className="h-3 w-3" />
                  {formatShortDatePt(macrocycle.startDate)} — {formatShortDatePt(macrocycle.endDate)}
                </Badge>
                <Badge variant="secondary" className="font-mono tabular-nums">
                  Sem {macroMetrics.elapsedWeeks} de {macroMetrics.totalWeeks} ({macroMetrics.progressPct}%)
                </Badge>
              </div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                {macrocycle.title}
              </h1>
              {macrocycle.description && (
                <p className="max-w-3xl text-sm text-[var(--text-secondary)]">
                  {macrocycle.description}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setMacroTitle(macrocycle.title);
                  setMacroDescription(macrocycle.description ?? '');
                  setMacroGoalsText(macrocycle.primaryGoals.join('\n'));
                  setEditMacroOpen(true);
                }}
              >
                <Pencil className="h-3.5 w-3.5" />
                Editar Macrociclo
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setCreateDialogOpen(true)}
              >
                <Plus className="h-4 w-4" />
                Novo Mesociclo
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Macrocycle Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="micro-label">Progresso do Macrociclo</span>
              <span className="font-mono font-semibold tabular-nums text-[var(--brand-primary)]">
                Semana {macroMetrics.elapsedWeeks}/{macroMetrics.totalWeeks}
              </span>
            </div>
            <Progress value={macroMetrics.progressPct} max={100} tone="brand" size="md" />
          </div>

          {/* Primary Goals */}
          <div className="space-y-1.5">
            <span className="micro-label flex items-center gap-1.5">
              <Target className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
              Metas Principais da Temporada
            </span>
            <div className="flex flex-wrap gap-2">
              {macrocycle.primaryGoals.map((goal, idx) => (
                <Badge key={idx} variant="default" className="py-1 text-xs font-medium">
                  {goal}
                </Badge>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. Live Deload Monitor (DeloadScore 0-100 via evaluateDeloadNeed) */}
      <DeloadMonitorCard
        recommendation={deloadRecommendation}
        activeMesocycleName={activeMesocycle?.name ?? null}
        onInsertDeloadWeek={handleInsertDeload}
        deloadInsertedFeedback={deloadInsertedFeedback}
      />

      {/* 3. Horizontal Mesocycles Timeline */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Timeline Horizontal dos Mesociclos</CardTitle>
              <CardDescription>
                Blocos coloridos pelos 5 focos canônicos. Ative qualquer mesociclo para atualizar instantaneamente as regras e alertas no <Link href="/builder" className="text-[var(--brand-primary)] underline underline-offset-2">/builder</Link>.
              </CardDescription>
            </div>
            {/* Color Legend */}
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-secondary)]">
              {MESOCYCLE_FOCUSES.map((f) => (
                <span key={f} className="inline-flex items-center gap-1">
                  <span
                    className="h-2.5 w-2.5 rounded-sm"
                    style={{ backgroundColor: MESOCYCLE_FOCUS_COLORS[f].hex }}
                  />
                  {MESOCYCLE_FOCUS_LABELS[f].short}
                </span>
              ))}
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Proportional visual timeline bar */}
          {orderedMesocycles.length > 0 && (
            <div className="flex h-9 w-full overflow-hidden rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-2)]">
              {orderedMesocycles.map((meso) => {
                const widthPct = (meso.plannedWeeks / totalPlannedWeeksSum) * 100;
                const colors = MESOCYCLE_FOCUS_COLORS[meso.focus];
                const isActive = meso.status === 'active';
                const isInspected = inspectedMesocycle?.id === meso.id;
                const micros = resolveMicrocycles(meso);
                const hasDeloadTail = micros.some((w) => w.isDeload);
                const deloadPct = hasDeloadTail ? (1 / Math.max(1, meso.plannedWeeks)) * 100 : 0;

                return (
                  <button
                    key={meso.id}
                    type="button"
                    onClick={() => setInspectedMesoId(meso.id)}
                    style={{ width: `${widthPct}%` }}
                    title={`${meso.name} (${meso.plannedWeeks} semanas)`}
                    className={cn(
                      'relative flex items-center justify-center overflow-hidden border-r border-[var(--bg-canvas)] px-2 text-xs font-semibold transition-all cursor-pointer last:border-r-0',
                      isInspected && 'ring-2 ring-inset ring-[var(--brand-primary)]',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 opacity-28"
                      style={{ backgroundColor: colors.hex }}
                    />
                    {hasDeloadTail && (
                      <span
                        aria-hidden="true"
                        className="bg-deload-hatch absolute top-0 right-0 bottom-0 border-l border-dashed border-slate-400/40"
                        style={{ width: `${deloadPct}%` }}
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-1.5 truncate text-[var(--text-primary)]">
                      {isActive && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--brand-primary)]" />
                      )}
                      <span className="truncate">{MESOCYCLE_FOCUS_LABELS[meso.focus].short}</span>
                      <span className="hidden font-mono text-[10px] opacity-80 sm:inline">
                        {meso.plannedWeeks}s
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Mesocycle Cards Row */}
          {orderedMesocycles.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-default)] p-8 text-center">
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Nenhum mesociclo planejado ainda.
              </p>
              <Button
                variant="primary"
                size="sm"
                className="mt-3"
                onClick={() => setCreateDialogOpen(true)}
              >
                <Plus className="h-4 w-4" /> Criar Primeiro Mesociclo
              </Button>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {orderedMesocycles.map((meso, idx) => {
                const colors = MESOCYCLE_FOCUS_COLORS[meso.focus];
                const isActive = meso.status === 'active';
                const isCompleted = meso.status === 'completed';
                const isInspected = inspectedMesocycle?.id === meso.id;
                const micros = resolveMicrocycles(meso);
                const deloadCount = micros.filter((w) => w.isDeload).length;
                const saCheck = countStraightArmSkills(meso.prioritySkillNodeIds, exercisesById);

                return (
                  <div
                    key={meso.id}
                    onClick={() => setInspectedMesoId(meso.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setInspectedMesoId(meso.id);
                      }
                    }}
                    className={cn(
                      'flex flex-col justify-between gap-3 rounded-xl border p-4 text-left transition-all cursor-pointer',
                      isInspected
                        ? 'border-[var(--brand-primary)] bg-[var(--bg-surface-2)] shadow-[0_0_0_1px_rgba(163,230,53,0.2)]'
                        : 'border-[var(--border-default)] bg-[var(--bg-surface-1)] hover:border-[var(--border-strong)]',
                    )}
                    style={{ borderTopWidth: '3px', borderTopColor: colors.hex }}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            'inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold',
                            colors.badgeClass,
                          )}
                        >
                          {MESOCYCLE_FOCUS_LABELS[meso.focus].label}
                        </span>
                        <Badge
                          variant={isActive ? 'brand' : isCompleted ? 'safe' : 'secondary'}
                        >
                          {isActive ? 'ATIVO' : isCompleted ? 'Concluído' : 'Planejado'}
                        </Badge>
                      </div>

                      <div>
                        <p className="font-display text-sm font-bold text-[var(--text-primary)]">
                          {meso.name}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
                          Bloco #{idx + 1} • {meso.plannedWeeks} sem ({meso.plannedWeeks - deloadCount}+
                          {deloadCount} Deload) • {formatShortDatePt(meso.startDate)}
                        </p>
                      </div>

                      {/* Priority skills */}
                      {meso.prioritySkillNodeIds.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {meso.prioritySkillNodeIds.map((skillId) => {
                            const node = SKILL_NODES_BY_ID[skillId];
                            if (!node) return null;
                            return (
                              <Badge key={skillId} variant="outline" className="text-[10px]">
                                {node.name}
                              </Badge>
                            );
                          })}
                        </div>
                      )}

                      {saCheck.count > 2 && (
                        <div className="flex items-center gap-1.5 rounded-md border border-[var(--status-overload)]/45 bg-[var(--status-overload-bg)] px-2 py-1 text-[11px] text-[var(--status-overload-ink)]">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          <span>Conflito: {saCheck.count} skills SA simultâneas</span>
                        </div>
                      )}
                    </div>

                    <div
                      className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {isActive ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-primary)]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Influenciando /builder
                        </span>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setActiveMesocycle(meso.id);
                            setInspectedMesoId(meso.id);
                          }}
                        >
                          <Play className="h-3.5 w-3.5" />
                          Ativar Mesociclo
                        </Button>
                      )}

                      {!isActive && orderedMesocycles.length > 1 && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Remover ${meso.name}`}
                          onClick={() => deleteMesocycle(meso.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-[var(--text-muted)] hover:text-[var(--status-overload-ink)]" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 4. Inspected Mesocycle Rules + Weekly Microcycles Grid */}
      {inspectedMesocycle && inspectedPreset && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="micro-label">Grade Semanal de Microciclos</span>
                  {inspectedMesocycle.status === 'active' && (
                    <Badge variant="brand">Bloco Ativo</Badge>
                  )}
                </div>
                <CardTitle className="text-lg">{inspectedMesocycle.name}</CardTitle>
                <CardDescription>
                  {inspectedMesocycle.notes ?? inspectedPreset.exitCriteria}
                </CardDescription>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/builder"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-2)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--brand-primary)]"
                >
                  Abrir Semana no Montador
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {/* Active Motor Rules Summary Strip */}
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/70 p-2.5 text-xs">
              <span className="micro-label flex items-center gap-1 pr-1">
                <Sparkles className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                Regras do Motor:
              </span>
              <Badge variant="outline" className="font-mono">
                RIR {inspectedPreset.targetRirRange[0]}–{inspectedPreset.targetRirRange[1]}
              </Badge>
              <Badge variant="outline" className="font-mono">
                Teto Musc {Math.round(inspectedPreset.capAdjustments.muscularCapMultiplier * 100)}%
              </Badge>
              <Badge variant="outline" className="font-mono">
                Teto SNC {Math.round(inspectedPreset.capAdjustments.neuralCapMultiplier * 100)}%
              </Badge>
              <Badge variant="sa" className="font-mono">
                SA {inspectedPreset.straightArmSharePct}% / BA {inspectedPreset.bentArmSharePct}%
              </Badge>
              <Badge variant="outline" className="font-mono">
                SFR mín {inspectedPreset.lowSfrThreshold.toFixed(2)}
              </Badge>
            </div>

            {inspectedSaCheck.count > 2 && (
              <div className="mt-2 flex items-start gap-2 rounded-lg border border-[var(--status-overload)]/45 bg-[var(--status-overload-bg)] p-2.5 text-xs text-[var(--status-overload-ink)]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Este bloco combina <strong>{inspectedSaCheck.count} skills Straight-Arm</strong> (
                  {inspectedSaCheck.names.join(', ')}). Recomendado manter no máximo 2 skills SA no mesmo mesociclo.
                </span>
              </div>
            )}
          </CardHeader>

          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              {inspectedMicrocycles.map((week, idx) => {
                const weekSessions = sessionsByMicrocycleId.get(week.id) ?? [];
                const totalWorkWeeks = inspectedMicrocycles.filter((w) => !w.isDeload).length;
                const workIndex = inspectedMicrocycles
                  .slice(0, idx)
                  .filter((w) => !w.isDeload).length;

                const startMs = Date.parse(`${week.startDate}T00:00:00.000Z`);
                const endMs = Date.parse(`${week.endDate}T23:59:59.000Z`);
                const isCurrentWeek =
                  inspectedMesocycle.status === 'active' &&
                  refTimestampMs >= startMs &&
                  refTimestampMs <= endMs;
                const isPastWeek = endMs < refTimestampMs;

                const avgSfr =
                  weekSessions.length > 0
                    ? weekSessions.reduce(
                        (acc, s) => acc + (s.fatigueSummarySnapshot?.sfr ?? 0.9),
                        0,
                      ) / weekSessions.length
                    : null;

                return (
                  <div
                    key={week.id}
                    className={cn(
                      'flex flex-col justify-between rounded-xl border p-3 transition-colors',
                      week.isDeload && 'bg-deload-hatch border-dashed border-slate-500/60',
                      !week.isDeload && isCurrentWeek &&
                        'border-2 border-[var(--brand-primary)] bg-[var(--bg-surface-2)]',
                      !week.isDeload && !isCurrentWeek &&
                        'border-[var(--border-default)] bg-[var(--bg-surface-1)]',
                    )}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display text-sm font-bold text-[var(--text-primary)]">
                          SEM {week.weekNumber}
                        </span>
                        {week.isDeload ? (
                          <Badge variant="secondary" className="text-[10px]">
                            DELOAD
                          </Badge>
                        ) : isCurrentWeek ? (
                          <Badge variant="brand" className="text-[10px]">
                            ATUAL
                          </Badge>
                        ) : isPastWeek || weekSessions.length > 0 ? (
                          <Badge variant="safe" className="text-[10px]">
                            ✓ {weekSessions.length}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px]">
                            Plan.
                          </Badge>
                        )}
                      </div>

                      <div className="space-y-0.5">
                        <p className="font-mono text-[10px] text-[var(--text-muted)]">
                          {formatShortDatePt(week.startDate)} – {formatShortDatePt(week.endDate)}
                        </p>
                        <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                          {getVolumeProgressionLabel(workIndex, totalWorkWeeks, week.isDeload)}
                        </p>
                        <p className="font-mono text-[10px] text-[var(--text-muted)]">
                          Teto RPE ≤ {(week.targetRpeCeiling ?? 8.5).toFixed(1)}
                        </p>
                      </div>

                      {/* Allocated template days */}
                      <div className="space-y-1 border-t border-[var(--border-subtle)] pt-2">
                        {sortedTemplates.slice(0, week.isDeload ? 3 : 5).map((tpl, tIdx) => {
                          const dayLabel =
                            tpl.dayOfWeek != null ? DAY_SHORT[tpl.dayOfWeek] : `D${tIdx + 1}`;
                          const done = weekSessions.some((s) => s.templateId === tpl.id);
                          return (
                            <div
                              key={tpl.id}
                              className="flex items-center justify-between gap-1 text-[11px]"
                            >
                              <span className="truncate text-[var(--text-secondary)]">
                                <strong className="font-mono text-[var(--text-primary)]">
                                  {dayLabel}:
                                </strong>{' '}
                                {tpl.splitTag ?? tpl.name}
                              </span>
                              {done && (
                                <CheckCircle2 className="h-3 w-3 shrink-0 text-[var(--status-safe-ink)]" />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="mt-3 space-y-2 border-t border-[var(--border-subtle)] pt-2">
                      {avgSfr !== null && (
                        <div className="flex items-center justify-between font-mono text-[10px] text-[var(--text-secondary)]">
                          <span>SFR médio</span>
                          <span className="font-semibold text-[var(--text-primary)]">
                            {avgSfr.toFixed(2)}
                          </span>
                        </div>
                      )}
                      <Button
                        variant={week.isDeload ? 'outline' : 'ghost'}
                        size="sm"
                        className="h-7 w-full text-[11px]"
                        onClick={() => handleToggleWeekDeload(inspectedMesocycle, week.weekNumber)}
                      >
                        {week.isDeload ? 'Remover Deload' : 'Marcar Deload'}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Modal: Create New Mesocycle */}
      <CreateMesocycleDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        defaultStartDate={defaultNewMesoStart}
        exercisesById={exercisesById}
        onCreate={handleCreateMesocycle}
      />

      {/* Modal: Edit Macrocycle */}
      <Dialog open={editMacroOpen} onOpenChange={setEditMacroOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Macrociclo Ativo</DialogTitle>
            <DialogDescription>
              Atualize o título, descrição estratégica e metas principais (uma por linha).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveMacrocycle} className="mt-4 space-y-3">
            <div className="space-y-1">
              <label htmlFor="macro-title" className="micro-label block">
                Título do Macrociclo
              </label>
              <Input
                id="macro-title"
                value={macroTitle}
                onChange={(e) => setMacroTitle(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="macro-desc" className="micro-label block">
                Descrição
              </label>
              <Input
                id="macro-desc"
                value={macroDescription}
                onChange={(e) => setMacroDescription(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="macro-goals" className="micro-label block">
                Metas Principais (1 por linha)
              </label>
              <textarea
                id="macro-goals"
                rows={4}
                value={macroGoalsText}
                onChange={(e) => setMacroGoalsText(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-2)] p-2.5 text-sm text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setEditMacroOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" variant="primary">
                Salvar Alterações
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
