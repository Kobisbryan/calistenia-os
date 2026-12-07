'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Moon,
  OctagonAlert,
  Play,
  RotateCcw,
  ShieldAlert,
  SkipForward,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Progress, Slider } from '@/components/ui';
import {
  ARM_TYPE_LABELS,
  JOINT_REGIONS,
  JOINT_REGION_LABELS,
  computeAutoRegulation,
  computeSessionFatigue,
  type AthleteProfileContext,
  type AutoRegulationProposal,
  type EffectiveExercise,
  type JointDiscomfortMap,
  type JointRegion,
  type MesocycleFocus,
  type SetLogRecord,
  type WorkoutSessionRecord,
  type WorkoutTemplateDefinition,
} from '@/domain';
import { cn } from '@/lib/utils';
import {
  SFR_TIER_META,
  ZONE_UI_META,
  blocksToFatigueSetInputs,
  buildWorkingBlocksFromTemplate,
  getArmBadgeVariant,
  getMaxJointPain,
  type PreCheckinState,
} from './types';

export interface PreWorkoutCheckinProps {
  templates: WorkoutTemplateDefinition[];
  selectedTemplateId: string;
  onSelectTemplate: (templateId: string) => void;
  inProgressSession: WorkoutSessionRecord | null;
  inProgressSetCount: number;
  onResumeInProgress: () => void;
  onAbandonInProgress: () => void;
  exercisesById: Map<string, EffectiveExercise>;
  allExercises: EffectiveExercise[];
  sessions: WorkoutSessionRecord[];
  setLogs: SetLogRecord[];
  athlete: AthleteProfileContext;
  mesocycleFocus?: MesocycleFocus;
  onStartWorkout: (params: {
    template: WorkoutTemplateDefinition;
    checkin: PreCheckinState;
    proposal: AutoRegulationProposal;
    applyAutoReg: boolean;
  }) => void;
}

const SCORE_STEPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

const DAY_NAMES_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function PreWorkoutCheckin({
  templates,
  selectedTemplateId,
  onSelectTemplate,
  inProgressSession,
  inProgressSetCount,
  onResumeInProgress,
  onAbandonInProgress,
  exercisesById,
  allExercises,
  sessions,
  setLogs,
  athlete,
  mesocycleFocus,
  onStartWorkout,
}: PreWorkoutCheckinProps) {
  const [sleepScore, setSleepScore] = useState<number>(7);
  const [energyScore, setEnergyScore] = useState<number>(8);
  const [jointDiscomfort, setJointDiscomfort] = useState<JointDiscomfortMap>({});
  const [jointsExpanded, setJointsExpanded] = useState<boolean>(false);
  const [activePainRegion, setActivePainRegion] = useState<JointRegion | null>(null);

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) ?? templates[0] ?? null,
    [templates, selectedTemplateId],
  );

  // Calcula desgaste planejado da sessão selecionada para alimentar computeAutoRegulation
  const plannedSummary = useMemo(() => {
    if (!selectedTemplate) return null;
    const blocks = buildWorkingBlocksFromTemplate({
      template: selectedTemplate,
      exercisesById,
      allExercises,
      sessions,
      setLogs,
    });
    const setInputs = blocksToFatigueSetInputs(blocks, false);
    return computeSessionFatigue({
      templateId: selectedTemplate.id,
      scheduledDayOfWeek: selectedTemplate.dayOfWeek ?? undefined,
      mesocycleFocus,
      sets: setInputs,
      athlete,
    });
  }, [selectedTemplate, exercisesById, allExercises, sessions, setLogs, mesocycleFocus, athlete]);

  // Cálculo ao vivo de R_pre (0–100) e zona canônica (green/yellow/orange/red)
  const proposal = useMemo(
    () =>
      computeAutoRegulation(
        {
          sleepScore,
          energyScore,
          motivationScore: energyScore,
          jointDiscomfort,
        },
        plannedSummary ?? undefined,
      ),
    [sleepScore, energyScore, jointDiscomfort, plannedSummary],
  );

  const zoneMeta = ZONE_UI_META[proposal.status];
  const maxPain = getMaxJointPain(jointDiscomfort);
  const soreRegionsCount = JOINT_REGIONS.filter((r) => (jointDiscomfort[r] ?? 0) > 0).length;

  const handleResetAllPain = () => {
    setJointDiscomfort({});
    setActivePainRegion(null);
    setJointsExpanded(false);
  };

  const handleSetJointPain = (region: JointRegion, value: number) => {
    const clamped = Math.max(0, Math.min(10, Math.round(value)));
    setJointDiscomfort((prev) => {
      const next = { ...prev };
      if (clamped === 0) {
        delete next[region];
      } else {
        next[region] = clamped;
      }
      return next;
    });
  };

  const handleToggleRegionChip = (region: JointRegion) => {
    setJointsExpanded(true);
    const current = jointDiscomfort[region] ?? 0;
    if (activePainRegion === region) {
      setActivePainRegion(null);
    } else {
      setActivePainRegion(region);
      if (current === 0) {
        handleSetJointPain(region, 3);
      }
    }
  };

  const handleSkipCheckin = () => {
    if (!selectedTemplate) return;
    const neutralProposal = computeAutoRegulation(
      { sleepScore: 8, energyScore: 8, jointDiscomfort: {} },
      plannedSummary ?? undefined,
    );
    onStartWorkout({
      template: selectedTemplate,
      checkin: {
        sleepScore: 8,
        energyScore: 8,
        jointDiscomfort: {},
        skipped: true,
      },
      proposal: neutralProposal,
      applyAutoReg: false,
    });
  };

  const handleLaunch = (applyAutoReg: boolean) => {
    if (!selectedTemplate) return;
    onStartWorkout({
      template: selectedTemplate,
      checkin: {
        sleepScore,
        energyScore,
        jointDiscomfort,
        skipped: false,
      },
      proposal,
      applyAutoReg,
    });
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 pb-24 sm:gap-5">
      {/* Cabeçalho compacto */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="micro-label">Modo Treino ao Vivo • Fase 1 de 3</p>
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
            Check-in Pré-Treino
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            10 segundos para calibrar prontidão (<span className="telemetry-value">R_pre</span>) e
            auto-regular a sessão de hoje.
          </p>
        </div>

        <Button
          variant="ghost"
          size="md"
          className="h-11 px-4 text-sm"
          onClick={handleSkipCheckin}
          disabled={!selectedTemplate}
        >
          <SkipForward className="h-4 w-4" />
          Pular Check-in
        </Button>
      </div>

      {/* Banner de sessão em andamento (se existir) */}
      {inProgressSession && (
        <Card className="border-[var(--status-warning)]/60 bg-[var(--status-warning-bg)]">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--status-warning)]/20 text-[var(--status-warning-ink)]">
                <RotateCcw className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="warning">SESSÃO EM ANDAMENTO</Badge>
                  <span className="telemetry-value text-xs text-[var(--text-secondary)]">
                    {inProgressSetCount} série(s) salva(s)
                  </span>
                </div>
                <p className="mt-1 font-display text-base font-semibold text-[var(--text-primary)]">
                  {inProgressSession.title}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Iniciada às{' '}
                  {new Date(inProgressSession.startedAt).toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" size="lg" className="h-12 flex-1 sm:flex-none" onClick={onResumeInProgress}>
                <Play className="h-4 w-4 fill-current" />
                Continuar Treino
              </Button>
              <Button
                variant="destructive"
                size="lg"
                className="h-12"
                onClick={onAbandonInProgress}
                title="Descartar sessão em andamento"
              >
                <Trash2 className="h-4 w-4" />
                <span className="sr-only sm:not-sr-only">Descartar</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 1. Seleção da Sessão / Template */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Dumbbell className="h-4 w-4 text-[var(--brand-primary)]" />
              Sessão de Hoje
            </CardTitle>
            {selectedTemplate && (
              <Badge variant="brand">
                {selectedTemplate.exercises.length} exercícios •{' '}
                {selectedTemplate.exercises.reduce((acc, e) => acc + e.targetSets, 0)} séries
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {templates.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)]">
              Nenhum template cadastrado ainda. Crie uma rotina no Montador para iniciar.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {templates.map((tpl) => {
                const isSelected = tpl.id === selectedTemplate?.id;
                const totalSets = tpl.exercises.reduce((acc, e) => acc + e.targetSets, 0);
                const dayLabel =
                  tpl.dayOfWeek != null && DAY_NAMES_SHORT[tpl.dayOfWeek]
                    ? DAY_NAMES_SHORT[tpl.dayOfWeek]
                    : null;

                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => onSelectTemplate(tpl.id)}
                    className={cn(
                      'flex flex-col items-start gap-1.5 rounded-xl border p-3.5 text-left transition-all cursor-pointer min-h-[76px]',
                      isSelected
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)] ring-1 ring-[var(--brand-primary)]/40'
                        : 'border-[var(--border-default)] bg-[var(--bg-surface-2)] hover:border-[var(--border-strong)]',
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="truncate font-display text-sm font-semibold text-[var(--text-primary)]">
                        {tpl.name}
                      </span>
                      {tpl.splitTag && (
                        <Badge variant={isSelected ? 'brand' : 'secondary'}>
                          {tpl.splitTag}
                        </Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)] telemetry-value">
                      {dayLabel && <span>{dayLabel}</span>}
                      <span>{tpl.exercises.length} ex</span>
                      <span>•</span>
                      <span>{totalSets} séries</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Prévia rápida da sessão selecionada + projeção 3 eixos */}
          {selectedTemplate && plannedSummary && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/70 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {selectedTemplate.exercises.slice(0, 5).map((tplEx) => {
                    const ex = exercisesById.get(tplEx.exerciseId);
                    if (!ex) return null;
                    return (
                      <span
                        key={tplEx.id}
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-1)] px-2 py-0.5 text-xs text-[var(--text-secondary)]"
                      >
                        <Badge variant={getArmBadgeVariant(ex.armType)} className="px-1 py-0 text-[10px]">
                          {ARM_TYPE_LABELS[ex.armType].badge}
                        </Badge>
                        <span className="max-w-[140px] truncate text-[var(--text-primary)]">
                          {ex.name}
                        </span>
                      </span>
                    );
                  })}
                  {selectedTemplate.exercises.length > 5 && (
                    <span className="text-xs text-[var(--text-muted)]">
                      +{selectedTemplate.exercises.length - 5} mais
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 text-xs telemetry-value">
                  <span className="text-[var(--axis-muscular-ink)]">
                    MUS {Math.round(plannedSummary.budgetUtilizationPct.muscular)}%
                  </span>
                  <span className="text-[var(--axis-articular-ink)]">
                    ART {Math.round(plannedSummary.budgetUtilizationPct.articularMax)}%
                  </span>
                  <span className="text-[var(--axis-neural-ink)]">
                    SNC {Math.round(plannedSummary.budgetUtilizationPct.neural)}%
                  </span>
                  <Badge variant={SFR_TIER_META[plannedSummary.sfrZone].badgeVariant}>
                    SFR {plannedSummary.sfr.toFixed(2)}
                  </Badge>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2. Check-in de 10 segundos: Sono, Energia, Dor Articular */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          {/* Sono & Energia */}
          <Card>
            <CardContent className="space-y-5 p-4">
              {/* SONO (1–10) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="checkin-sleep-slider"
                    className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]"
                  >
                    <Moon className="h-4 w-4 text-[var(--axis-neural-ink)]" />
                    Sono (qualidade e duração)
                  </label>
                  <span className="telemetry-value rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-2)] px-2.5 py-0.5 text-base font-bold text-[var(--text-primary)]">
                    {sleepScore}/10
                  </span>
                </div>

                <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
                  {SCORE_STEPS.map((val) => (
                    <button
                      key={`sleep-${val}`}
                      type="button"
                      onClick={() => setSleepScore(val)}
                      className={cn(
                        'h-12 rounded-xl border text-sm font-bold telemetry-value transition-all cursor-pointer',
                        sleepScore === val
                          ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-[var(--text-inverse)] shadow-sm'
                          : 'border-[var(--border-default)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]',
                      )}
                      aria-pressed={sleepScore === val}
                    >
                      {val}
                    </button>
                  ))}
                </div>
                <Slider
                  id="checkin-sleep-slider"
                  min={1}
                  max={10}
                  step={1}
                  value={sleepScore}
                  onValueChange={setSleepScore}
                  tone="neural"
                  aria-label="Nota de sono de 1 a 10"
                />
              </div>

              {/* ENERGIA / DISPOSIÇÃO (1–10) */}
              <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="checkin-energy-slider"
                    className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]"
                  >
                    <BatteryCharging className="h-4 w-4 text-[var(--brand-primary)]" />
                    Energia / Disposição
                  </label>
                  <span className="telemetry-value rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-2)] px-2.5 py-0.5 text-base font-bold text-[var(--text-primary)]">
                    {energyScore}/10
                  </span>
                </div>

                <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
                  {SCORE_STEPS.map((val) => (
                    <button
                      key={`energy-${val}`}
                      type="button"
                      onClick={() => setEnergyScore(val)}
                      className={cn(
                        'h-12 rounded-xl border text-sm font-bold telemetry-value transition-all cursor-pointer',
                        energyScore === val
                          ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-[var(--text-inverse)] shadow-sm'
                          : 'border-[var(--border-default)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]',
                      )}
                      aria-pressed={energyScore === val}
                    >
                      {val}
                    </button>
                  ))}
                </div>
                <Slider
                  id="checkin-energy-slider"
                  min={1}
                  max={10}
                  step={1}
                  value={energyScore}
                  onValueChange={setEnergyScore}
                  tone="brand"
                  aria-label="Nota de energia de 1 a 10"
                />
              </div>
            </CardContent>
          </Card>

          {/* INCÔMODO ARTICULAR NAS 7 REGIÕES */}
          <Card>
            <CardContent className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-[var(--axis-articular-ink)]" />
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    Incômodo Articular Hoje (0–10)
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setJointsExpanded((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-2)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {jointsExpanded ? (
                    <>
                      Recolher regiões <ChevronUp className="h-3.5 w-3.5" />
                    </>
                  ) : (
                    <>
                      Reportar incômodo ({soreRegionsCount}) <ChevronDown className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              </div>

              {/* Atalho rápido: Tudo 0/10 — Sem dor */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleResetAllPain}
                  className={cn(
                    'inline-flex h-12 items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-all cursor-pointer',
                    maxPain === 0
                      ? 'border-[var(--status-safe)] bg-[var(--status-safe-bg)] text-[var(--status-safe-ink)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]',
                  )}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Tudo 0/10 — Sem dor
                </button>

                {JOINT_REGIONS.map((region) => {
                  const pain = jointDiscomfort[region] ?? 0;
                  const isActive = activePainRegion === region;
                  return (
                    <button
                      key={region}
                      type="button"
                      onClick={() => handleToggleRegionChip(region)}
                      className={cn(
                        'inline-flex h-12 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-all cursor-pointer',
                        pain >= 7
                          ? 'border-[var(--status-overload)] bg-[var(--status-overload-bg)] text-[var(--status-overload-ink)]'
                          : pain >= 5
                            ? 'border-orange-500 bg-orange-500/20 text-orange-300'
                            : pain >= 3
                              ? 'border-[var(--status-warning)] bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)]'
                              : pain > 0 || isActive
                                ? 'border-[var(--axis-articular)] bg-[var(--axis-articular-bg)] text-[var(--axis-articular-ink)]'
                                : 'border-[var(--border-default)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]',
                      )}
                    >
                      <span>{JOINT_REGION_LABELS[region].short}</span>
                      {pain > 0 && (
                        <span className="telemetry-value rounded bg-black/30 px-1.5 py-0.5 text-[11px]">
                          {pain}/10
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Expansão de sliders das 7 regiões (ou região selecionada) */}
              {jointsExpanded && (
                <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/70 p-3">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Ajuste a intensidade da dor (0 = nenhuma, 3–4 = atenção, 5–6 = moderada, 7+ = bloqueio):
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {JOINT_REGIONS.map((region) => {
                      const val = jointDiscomfort[region] ?? 0;
                      return (
                        <div
                          key={`slider-${region}`}
                          className={cn(
                            'rounded-lg border p-2.5 transition-colors',
                            activePainRegion === region
                              ? 'border-[var(--brand-primary)]/60 bg-[var(--bg-surface-1)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-surface-1)]/70',
                          )}
                        >
                          <div className="mb-1.5 flex items-center justify-between text-xs">
                            <span className="font-semibold text-[var(--text-primary)]">
                              {JOINT_REGION_LABELS[region].label}
                            </span>
                            <span
                              className={cn(
                                'telemetry-value font-bold',
                                val >= 7
                                  ? 'text-[var(--status-overload-ink)]'
                                  : val >= 5
                                    ? 'text-orange-300'
                                    : val >= 3
                                      ? 'text-[var(--status-warning-ink)]'
                                      : 'text-[var(--text-secondary)]',
                              )}
                            >
                              {val}/10
                            </span>
                          </div>
                          <Slider
                            min={0}
                            max={10}
                            step={1}
                            value={val}
                            onValueChange={(v) => handleSetJointPain(region, v)}
                            tone={val >= 7 ? 'overload' : val >= 3 ? 'warning' : 'articular'}
                            aria-label={`Dor em ${JOINT_REGION_LABELS[region].label}`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Coluna Direita: Painel R_pre ao vivo + Auto-Regulação Sugerida */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          <Card className={cn('border-2 transition-colors', zoneMeta.borderClass)}>
            <CardContent className="space-y-4 p-4">
              {/* Índice R_pre */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="micro-label">Índice de Prontidão (R_pre)</p>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className={cn('telemetry-value text-5xl font-bold leading-none', zoneMeta.textClass)}>
                      {Math.round(proposal.readinessIndex)}
                    </span>
                    <span className="telemetry-value text-sm text-[var(--text-secondary)]">/ 100</span>
                  </div>
                </div>

                <Badge variant={zoneMeta.badgeVariant} className="px-2.5 py-1 text-xs">
                  {proposal.status === 'green' && <CheckCircle2 className="h-3.5 w-3.5" />}
                  {proposal.status === 'yellow' && <AlertTriangle className="h-3.5 w-3.5" />}
                  {proposal.status === 'orange' && <AlertTriangle className="h-3.5 w-3.5" />}
                  {proposal.status === 'red' && <OctagonAlert className="h-3.5 w-3.5" />}
                  Zona {zoneMeta.shortLabel}
                </Badge>
              </div>

              <Progress
                value={proposal.readinessIndex}
                max={100}
                size="lg"
                tone={
                  proposal.status === 'green'
                    ? 'safe'
                    : proposal.status === 'red'
                      ? 'overload'
                      : 'warning'
                }
              />

              {/* Resumo da Zona */}
              <div className={cn('rounded-xl border p-3', zoneMeta.borderClass, zoneMeta.bgClass)}>
                <p className={cn('font-display text-sm font-bold', zoneMeta.textClass)}>
                  {zoneMeta.label}
                </p>
                <p className="mt-1 text-xs text-[var(--text-primary)]/90">{zoneMeta.summary}</p>

                {/* Parâmetros numéricos de auto-regulação */}
                {proposal.status !== 'green' && (
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <div className="rounded-lg bg-black/25 p-2 text-center">
                      <p className="text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
                        Volume
                      </p>
                      <p className="telemetry-value text-sm font-bold text-white">
                        {proposal.recommendedVolumeDeltaPct === -100
                          ? 'Pré-hab'
                          : `${proposal.recommendedVolumeDeltaPct}%`}
                      </p>
                    </div>
                    <div className="rounded-lg bg-black/25 p-2 text-center">
                      <p className="text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
                        RIR Alvo
                      </p>
                      <p className="telemetry-value text-sm font-bold text-white">
                        +{proposal.recommendedRirDelta.toFixed(1)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-black/25 p-2 text-center">
                      <p className="text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
                        Teto RPE
                      </p>
                      <p className="telemetry-value text-sm font-bold text-white">
                        {proposal.maxRpeCap != null ? `≤ ${proposal.maxRpeCap.toFixed(1)}` : 'Livre'}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Lista de modificações determinísticas do domínio */}
              <div className="space-y-1.5">
                <p className="micro-label">Recomendações do Motor</p>
                <ul className="space-y-1.5">
                  {proposal.suggestedModifications.map((mod, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/70 px-3 py-2 text-xs text-[var(--text-primary)]"
                    >
                      {proposal.status === 'green' ? (
                        <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--brand-primary)]" />
                      ) : (
                        <Activity className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--status-warning-ink)]" />
                      )}
                      <span>{mod}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* CTAs de Início (Ergonomia de uma mão) */}
              <div className="space-y-2.5 pt-2">
                {proposal.status === 'green' ? (
                  <Button
                    variant="primary"
                    size="touch"
                    className="w-full font-bold shadow-lg"
                    onClick={() => handleLaunch(false)}
                    disabled={!selectedTemplate}
                  >
                    <Play className="h-5 w-5 fill-current" />
                    Iniciar Treino
                  </Button>
                ) : (
                  <>
                    <Button
                      variant="primary"
                      size="touch"
                      className="w-full font-bold shadow-lg"
                      onClick={() => handleLaunch(true)}
                      disabled={!selectedTemplate}
                    >
                      <Zap className="h-5 w-5" />
                      {proposal.status === 'red'
                        ? 'Iniciar Recuperação / Pré-hab'
                        : 'Aplicar Auto-regulação e Iniciar'}
                    </Button>
                    <Button
                      variant="outline"
                      size="lg"
                      className="h-12 w-full"
                      onClick={() => handleLaunch(false)}
                      disabled={!selectedTemplate}
                    >
                      {proposal.status === 'red'
                        ? 'Assumir risco e Iniciar Plano Original'
                        : 'Iniciar Plano Original'}
                    </Button>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
