'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Dumbbell,
  Flag,
  Info,
  Minus,
  Plus,
  Search,
  Smartphone,
  Sun,
  Timer,
  Trash2,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Progress,
  Select,
} from '@/components/ui';
import {
  ARM_TYPE_LABELS,
  JOINT_REGION_LABELS,
  MOVEMENT_PATTERN_LABELS,
  type BandAssistanceCode,
  type DetailedSessionFatigueSummary,
  type EffectiveExercise,
  type FormQuality,
  type PreferredEffortScale,
} from '@/domain';
import { useWakeLock } from '@/lib/offline/use-wake-lock';
import { cn } from '@/lib/utils';
import {
  BAND_ASSISTANCE_OPTIONS,
  FORM_QUALITY_META,
  SFR_TIER_META,
  formatClockMmSs,
  getArmBadgeVariant,
  getBandKg,
  getTopJointUtilization,
  type WorkingExerciseBlock,
  type WorkingSetDraft,
} from './types';

export interface ActiveSessionLoggerProps {
  sessionTitle: string;
  elapsedSeconds: number;
  blocks: WorkingExerciseBlock[];
  liveSummary: DetailedSessionFatigueSummary;
  preferredEffortScale: PreferredEffortScale;
  outdoorContrast: boolean;
  onToggleOutdoorContrast: () => void;
  muted: boolean;
  onToggleMute: () => void;
  allExercises: EffectiveExercise[];
  hasRestTimerActive: boolean;
  onUpdateSet: (blockId: string, setLocalId: string, patch: Partial<WorkingSetDraft>) => void;
  onToggleCompleteSet: (blockId: string, setLocalId: string) => void;
  onAddSet: (blockId: string) => void;
  onRemoveSet: (blockId: string, setLocalId: string) => void;
  onAddExerciseToSession: (exercise: EffectiveExercise) => void;
  onOpenIsoTimer: (block: WorkingExerciseBlock, set: WorkingSetDraft) => void;
  onStartManualRest: (exerciseName: string, durationSeconds: number) => void;
  onFinishSession: () => void;
  onAbandonSession: () => void;
}

const RIR_QUICK_STEPS = [4, 3, 2, 1, 0] as const;

export function ActiveSessionLogger({
  sessionTitle,
  elapsedSeconds,
  blocks,
  liveSummary,
  preferredEffortScale,
  outdoorContrast,
  onToggleOutdoorContrast,
  muted,
  onToggleMute,
  allExercises,
  hasRestTimerActive,
  onUpdateSet,
  onToggleCompleteSet,
  onAddSet,
  onRemoveSet,
  onAddExerciseToSession,
  onOpenIsoTimer,
  onStartManualRest,
  onFinishSession,
  onAbandonSession,
}: ActiveSessionLoggerProps) {
  const wakeLock = useWakeLock(true);

  const [focusedBlockIndex, setFocusedBlockIndex] = useState<number>(0);
  const [showAllBlocks, setShowAllBlocks] = useState<boolean>(false);
  const [showJointDetails, setShowJointDetails] = useState<boolean>(false);
  const [expandedCueBlockIds, setExpandedCueBlockIds] = useState<Record<string, boolean>>({});
  const [addExerciseOpen, setAddExerciseOpen] = useState<boolean>(false);
  const [exerciseSearch, setExerciseSearch] = useState<string>('');
  const [confirmAbandonOpen, setConfirmAbandonOpen] = useState<boolean>(false);

  const safeFocusedIndex = Math.min(focusedBlockIndex, Math.max(0, blocks.length - 1));

  const { completedSetsCount, totalSetsCount, completionPct } = useMemo(() => {
    let total = 0;
    let completed = 0;
    for (const block of blocks) {
      for (const s of block.sets) {
        total += 1;
        if (s.completed) completed += 1;
      }
    }
    return {
      completedSetsCount: completed,
      totalSetsCount: total,
      completionPct: total > 0 ? Math.round((completed / total) * 100) : 0,
    };
  }, [blocks]);

  const filteredCatalog = useMemo(() => {
    const q = exerciseSearch.trim().toLowerCase();
    return allExercises
      .filter((ex) => !ex.isArchived)
      .filter((ex) => {
        if (!q) return true;
        return (
          ex.name.toLowerCase().includes(q) ||
          ex.slug.toLowerCase().includes(q) ||
          MOVEMENT_PATTERN_LABELS[ex.movementPattern].label.toLowerCase().includes(q)
        );
      })
      .slice(0, 24);
  }, [allExercises, exerciseSearch]);

  const sfrMeta = SFR_TIER_META[liveSummary.sfrZone];
  const topJoints = useMemo(() => getTopJointUtilization(liveSummary), [liveSummary]);

  const visibleBlocks = showAllBlocks
    ? blocks
    : blocks[safeFocusedIndex]
      ? [blocks[safeFocusedIndex]]
      : [];

  return (
    <div
      className={cn(
        'mx-auto flex w-full max-w-6xl flex-col gap-4',
        hasRestTimerActive ? 'pb-44 sm:pb-36' : 'pb-24',
      )}
    >
      {/* 1. Barra Superior Fixa de Telemetria da Sessão */}
      <Card className="sticky top-2 z-20 border-[var(--border-strong)] bg-[var(--bg-surface-2)]/95 shadow-lg backdrop-blur-md">
        <CardContent className="space-y-3 p-3 sm:p-4">
          {/* Linha superior: título, cronômetro, wake lock, som, sol, finalizar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-subtle)] text-[var(--brand-primary)]">
                <Clock className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate font-display text-base font-bold text-[var(--text-primary)] sm:text-lg">
                  {sessionTitle}
                </h1>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <span className="telemetry-value font-semibold text-[var(--brand-primary)]">
                    {formatClockMmSs(elapsedSeconds)}
                  </span>
                  <span>•</span>
                  <span className="telemetry-value">
                    {completedSetsCount}/{totalSetsCount} séries ({completionPct}%)
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {/* Indicador Wake Lock ("Tela Ativa") */}
              <button
                type="button"
                onClick={() => void wakeLock.request()}
                title={
                  wakeLock.isActive
                    ? 'Screen Wake Lock ativo — tela não bloqueará durante o treino'
                    : wakeLock.isSupported
                      ? 'Toque para manter a tela acesa'
                      : 'Wake Lock não suportado neste navegador'
                }
                className={cn(
                  'inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer',
                  wakeLock.isActive
                    ? 'border-[var(--status-safe)]/50 bg-[var(--status-safe-bg)] text-[var(--status-safe-ink)]'
                    : 'border-[var(--border-default)] bg-[var(--bg-surface-1)] text-[var(--text-secondary)]',
                )}
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span className="hidden xs:inline sm:inline">
                  {wakeLock.isActive ? 'Tela Ativa' : 'Tela Normal'}
                </span>
              </button>

              {/* Toggle Som */}
              <Button
                variant="secondary"
                size="icon"
                onClick={onToggleMute}
                aria-label={muted ? 'Ativar alertas sonoros' : 'Silenciar alertas sonoros'}
                title={muted ? 'Som mutado' : 'Alertas sonoros ativos'}
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </Button>

              {/* Toggle Modo Sol (Alto Contraste Outdoor) */}
              <Button
                variant={outdoorContrast ? 'warning' : 'secondary'}
                size="icon"
                onClick={onToggleOutdoorContrast}
                aria-label="Alternar Modo Sol (Alto Contraste)"
                title="Modo Sol (Alto Contraste Outdoor)"
              >
                <Sun className="h-4 w-4" />
              </Button>

              {/* Finalizar */}
              <Button
                variant="primary"
                size="sm"
                className="h-9 px-3 font-semibold"
                onClick={onFinishSession}
              >
                <Flag className="h-3.5 w-3.5" />
                Finalizar
              </Button>
            </div>
          </div>

          {/* Barra de Progresso de Séries */}
          <Progress value={completionPct} max={100} size="sm" tone="brand" />

          {/* Mini-Telemetria em Tempo Real dos 3 Eixos + SFR */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-1)] px-2.5 py-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[var(--axis-muscular-ink)]">MUS</span>
                <span className="telemetry-value font-bold text-[var(--text-primary)]">
                  {Math.round(liveSummary.budgetUtilizationPct.muscular)}%
                </span>
              </div>
              <Progress
                value={liveSummary.budgetUtilizationPct.muscular}
                max={100}
                size="sm"
                tone="muscular"
                telemetryMode
                className="mt-1"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowJointDetails((prev) => !prev)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-1)] px-2.5 py-1.5 text-left transition-colors hover:border-[var(--axis-articular)]/50 cursor-pointer"
              title="Ver detalhe das 7 regiões articulares"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="flex items-center gap-1 font-semibold text-[var(--axis-articular-ink)]">
                  ART
                  {showJointDetails ? (
                    <ChevronUp className="h-3 w-3" />
                  ) : (
                    <ChevronDown className="h-3 w-3" />
                  )}
                </span>
                <span className="telemetry-value font-bold text-[var(--text-primary)]">
                  {Math.round(liveSummary.budgetUtilizationPct.articularMax)}%
                </span>
              </div>
              <Progress
                value={liveSummary.budgetUtilizationPct.articularMax}
                max={100}
                size="sm"
                tone="articular"
                telemetryMode
                className="mt-1"
              />
            </button>

            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-1)] px-2.5 py-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[var(--axis-neural-ink)]">SNC</span>
                <span className="telemetry-value font-bold text-[var(--text-primary)]">
                  {Math.round(liveSummary.budgetUtilizationPct.neural)}%
                </span>
              </div>
              <Progress
                value={liveSummary.budgetUtilizationPct.neural}
                max={100}
                size="sm"
                tone="neural"
                telemetryMode
                className="mt-1"
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-1)] px-2.5 py-1.5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  SFR Ao Vivo
                </p>
                <p className="telemetry-value text-sm font-bold text-[var(--text-primary)]">
                  {completedSetsCount > 0 ? liveSummary.sfr.toFixed(2) : '—'}
                </p>
              </div>
              {completedSetsCount > 0 ? (
                <Badge variant={sfrMeta.badgeVariant}>{sfrMeta.label}</Badge>
              ) : (
                <Badge variant="secondary">Aguardando</Badge>
              )}
            </div>
          </div>

          {/* Breakdown expansível das 7 regiões articulares */}
          {showJointDetails && (
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-1)] p-2.5 sm:grid-cols-4 lg:grid-cols-7">
              {topJoints.map((j) => (
                <div key={j.region} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="truncate text-[var(--text-secondary)]">
                      {JOINT_REGION_LABELS[j.region].short}
                    </span>
                    <span className="telemetry-value font-semibold text-[var(--text-primary)]">
                      {Math.round(j.pct)}%
                    </span>
                  </div>
                  <Progress value={j.pct} max={100} size="sm" tone="articular" telemetryMode />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2. Layout Dual-Context: Sidebar de Exercícios (Desktop) + Pills Rápidas (Mobile) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Navegação de Exercícios */}
        <aside className="space-y-2 lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <span className="micro-label">
              Exercícios ({blocks.length})
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowAllBlocks((prev) => !prev)}
                className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-2)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {showAllBlocks ? 'Modo Foco (1 por vez)' : 'Ver Todos'}
              </button>
              <Button
                variant="secondary"
                size="sm"
                className="h-8 px-2.5"
                onClick={() => setAddExerciseOpen(true)}
              >
                <Plus className="h-3.5 w-3.5" />
                Exercício
              </Button>
            </div>
          </div>

          {/* Mobile: chips horizontais deslizáveis; Desktop: lista vertical */}
          <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
            {blocks.map((blk, idx) => {
              const doneInBlk = blk.sets.filter((s) => s.completed).length;
              const allDone = blk.sets.length > 0 && doneInBlk === blk.sets.length;
              const isFocused = !showAllBlocks && idx === safeFocusedIndex;

              return (
                <button
                  key={blk.blockId}
                  type="button"
                  onClick={() => {
                    setFocusedBlockIndex(idx);
                    setShowAllBlocks(false);
                  }}
                  className={cn(
                    'flex shrink-0 items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer lg:w-full',
                    isFocused
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)]'
                      : allDone
                        ? 'border-[var(--status-safe)]/40 bg-[var(--status-safe-bg)]/50'
                        : 'border-[var(--border-default)] bg-[var(--bg-surface-1)] hover:border-[var(--border-strong)]',
                  )}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={cn(
                        'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold telemetry-value',
                        allDone
                          ? 'bg-[var(--status-safe)] text-[var(--text-inverse)]'
                          : isFocused
                            ? 'bg-[var(--brand-primary)] text-[var(--text-inverse)]'
                            : 'bg-[var(--bg-surface-2)] text-[var(--text-secondary)]',
                      )}
                    >
                      {allDone ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="max-w-[165px] truncate font-display text-sm font-semibold text-[var(--text-primary)] lg:max-w-none">
                        {blk.exercise.name}
                      </p>
                      <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                        <Badge
                          variant={getArmBadgeVariant(blk.exercise.armType)}
                          className="px-1.5 py-0 text-[10px]"
                        >
                          {ARM_TYPE_LABELS[blk.exercise.armType].badge}
                        </Badge>
                        <span className="telemetry-value">
                          {doneInBlk}/{blk.sets.length}
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Ação secundária de encerramento no desktop */}
          <div className="hidden pt-2 lg:block">
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start text-xs text-[var(--status-overload-ink)] hover:bg-[var(--status-overload-bg)]"
              onClick={() => setConfirmAbandonOpen(true)}
            >
              <X className="h-3.5 w-3.5" />
              Abandonar sessão
            </Button>
          </div>
        </aside>

        {/* 3. Cards de Exercício Ativos com Logger de Séries */}
        <section className="space-y-4 lg:col-span-8">
          {visibleBlocks.map((block) => {
            const blockIndex = blocks.findIndex((b) => b.blockId === block.blockId);
            const isIso = block.exercise.metricType === 'hold_seconds';
            const isHybrid = block.exercise.metricType === 'hybrid';
            const recommendedRest =
              block.exercise.recommendedRestMinSeconds || block.restSeconds || 120;
            const cuesOpen = Boolean(expandedCueBlockIds[block.blockId]);

            return (
              <Card key={block.blockId} className="overflow-hidden border-[var(--border-default)]">
                {/* Cabeçalho do Exercício */}
                <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/70 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={getArmBadgeVariant(block.exercise.armType)}>
                          {ARM_TYPE_LABELS[block.exercise.armType].badge}
                        </Badge>
                        <Badge variant="secondary">
                          {MOVEMENT_PATTERN_LABELS[block.exercise.movementPattern].badge}
                        </Badge>
                        <button
                          type="button"
                          onClick={() => onStartManualRest(block.exercise.name, recommendedRest)}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface-1)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)] hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)] telemetry-value cursor-pointer"
                          title="Toque para disparar o timer de descanso manualmente"
                        >
                          <Timer className="h-3 w-3" />
                          Descanso {formatClockMmSs(recommendedRest)}
                        </button>
                      </div>

                      <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                        {blockIndex + 1}. {block.exercise.name}
                      </h2>

                      <p className="text-xs text-[var(--text-secondary)]">
                        Meta: <span className="telemetry-value text-[var(--text-primary)]">{block.targetDescription}</span>
                      </p>

                      {block.lastSessionSummary && (
                        <p className="text-xs text-[var(--axis-articular-ink)]">
                          Última sessão:{' '}
                          <span className="telemetry-value font-semibold">
                            {block.lastSessionSummary}
                          </span>
                        </p>
                      )}

                      {block.autoRegNote && (
                        <Badge variant="warning" className="mt-1">
                          {block.autoRegNote}
                        </Badge>
                      )}
                    </div>

                    {block.exercise.cues && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          setExpandedCueBlockIds((prev) => ({
                            ...prev,
                            [block.blockId]: !prev[block.blockId],
                          }))
                        }
                        aria-label="Ver dicas técnicas do exercício"
                      >
                        <Info className="h-4 w-4" />
                      </Button>
                    )}
                  </div>

                  {cuesOpen && block.exercise.cues && (
                    <div className="mt-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-1)] p-2.5 text-xs text-[var(--text-secondary)]">
                      {block.exercise.cues}
                    </div>
                  )}
                </div>

                {/* Lista de Séries (Ergonomia de Uma Mão) */}
                <CardContent className="space-y-3 p-3 sm:p-4">
                  {block.sets.map((set, setIdx) => {
                    const eqRpe = Number((10 - set.rir).toFixed(1));
                    const isFirstIncomplete =
                      !set.completed &&
                      block.sets.findIndex((s) => !s.completed) === setIdx;

                    return (
                      <div
                        key={set.localId}
                        className={cn(
                          'rounded-xl border p-3 transition-all space-y-3',
                          set.completed
                            ? 'border-[var(--status-safe)]/50 bg-[var(--status-safe-bg)]/35'
                            : isFirstIncomplete
                              ? 'border-[var(--brand-primary)]/70 bg-[var(--bg-surface-2)]/85 ring-1 ring-[var(--brand-primary)]/25'
                              : 'border-[var(--border-default)] bg-[var(--bg-surface-2)]/40',
                        )}
                      >
                        {/* Linha 1: Número da série + Warmup toggle + Referência + Remover */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSet(block.blockId, set.localId, {
                                  isWarmup: !set.isWarmup,
                                })
                              }
                              title="Alternar entre Série de Trabalho e Aquecimento (W)"
                              className={cn(
                                'flex h-9 w-9 items-center justify-center rounded-lg border text-sm font-bold telemetry-value cursor-pointer',
                                set.isWarmup
                                  ? 'border-[var(--status-warning)]/60 bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)]'
                                  : set.completed
                                    ? 'border-[var(--status-safe)] bg-[var(--status-safe)] text-[var(--text-inverse)]'
                                    : 'border-[var(--border-strong)] bg-[var(--bg-surface-1)] text-[var(--text-primary)]',
                              )}
                            >
                              {set.isWarmup ? 'W' : set.setNumber}
                            </button>

                            <div>
                              <span className="text-xs font-semibold text-[var(--text-primary)]">
                                {set.isWarmup ? 'Aquecimento' : `Série ${set.setNumber}`}
                              </span>
                              {set.previousReferenceLabel && (
                                <p className="telemetry-value text-[11px] text-[var(--text-secondary)]">
                                  Ant: {set.previousReferenceLabel}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {set.completed && (
                              <Badge variant="safe">
                                <CheckCircle2 className="h-3 w-3" />
                                Salva
                              </Badge>
                            )}
                            {block.sets.length > 1 && (
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="text-[var(--text-muted)] hover:text-[var(--status-overload-ink)]"
                                onClick={() => onRemoveSet(block.blockId, set.localId)}
                                aria-label={`Remover série ${set.setNumber}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </div>

                        {/* Linha 2: Métrica Principal (Reps e/ou Hold Seconds + Botão ISO) */}
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          {/* REPS (para dinâmicos e híbridos) */}
                          {(!isIso || isHybrid) && (
                            <div className="space-y-1">
                              <span className="micro-label">Repetições</span>
                              <div className="flex items-center gap-1.5">
                                <Button
                                  variant="secondary"
                                  size="icon-touch"
                                  className="h-12 w-12 shrink-0"
                                  onClick={() =>
                                    onUpdateSet(block.blockId, set.localId, {
                                      reps: Math.max(0, (set.reps ?? 0) - 1),
                                    })
                                  }
                                  aria-label="Diminuir repetições"
                                >
                                  <Minus className="h-4 w-4" />
                                </Button>
                                <Input
                                  type="number"
                                  inputMode="numeric"
                                  min={0}
                                  max={200}
                                  value={set.reps ?? ''}
                                  onChange={(e) =>
                                    onUpdateSet(block.blockId, set.localId, {
                                      reps:
                                        e.target.value === ''
                                          ? null
                                          : Math.max(0, Number(e.target.value)),
                                    })
                                  }
                                  className="h-12 text-center telemetry-value text-lg font-bold"
                                  aria-label="Repetições"
                                />
                                <Button
                                  variant="secondary"
                                  size="icon-touch"
                                  className="h-12 w-12 shrink-0"
                                  onClick={() =>
                                    onUpdateSet(block.blockId, set.localId, {
                                      reps: (set.reps ?? 0) + 1,
                                    })
                                  }
                                  aria-label="Aumentar repetições"
                                >
                                  <Plus className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          )}

                          {/* HOLD SECONDS + TIMER ISOMÉTRICO */}
                          {(isIso || isHybrid) && (
                            <div className="space-y-1">
                              <span className="micro-label">Tempo de Hold (segundos)</span>
                              <div className="flex items-center gap-1.5">
                                <Button
                                  variant="secondary"
                                  size="icon-touch"
                                  className="h-12 w-12 shrink-0"
                                  onClick={() =>
                                    onUpdateSet(block.blockId, set.localId, {
                                      holdSeconds: Math.max(0, (set.holdSeconds ?? 0) - 1),
                                    })
                                  }
                                  aria-label="Diminuir segundos de hold"
                                >
                                  <Minus className="h-4 w-4" />
                                </Button>
                                <Input
                                  type="number"
                                  inputMode="numeric"
                                  min={0}
                                  max={600}
                                  value={set.holdSeconds ?? ''}
                                  onChange={(e) =>
                                    onUpdateSet(block.blockId, set.localId, {
                                      holdSeconds:
                                        e.target.value === ''
                                          ? null
                                          : Math.max(0, Number(e.target.value)),
                                    })
                                  }
                                  className="h-12 text-center telemetry-value text-lg font-bold"
                                  aria-label="Segundos de hold"
                                />
                                <Button
                                  variant="secondary"
                                  size="icon-touch"
                                  className="h-12 w-12 shrink-0"
                                  onClick={() =>
                                    onUpdateSet(block.blockId, set.localId, {
                                      holdSeconds: (set.holdSeconds ?? 0) + 1,
                                    })
                                  }
                                  aria-label="Aumentar segundos de hold"
                                >
                                  <Plus className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="outline"
                                  className="h-12 shrink-0 border-[var(--axis-articular)]/60 bg-[var(--axis-articular-bg)] px-3 font-bold text-[var(--axis-articular-ink)] hover:bg-[var(--axis-articular)]/25"
                                  onClick={() => onOpenIsoTimer(block, set)}
                                >
                                  <Timer className="h-4 w-4" />
                                  ISO
                                </Button>
                              </div>
                            </div>
                          )}

                          {/* CARGA EXTRA (+kg) */}
                          <div className="space-y-1">
                            <span className="micro-label">Carga Extra (+kg)</span>
                            <div className="flex items-center gap-1.5">
                              <Button
                                variant="secondary"
                                size="sm"
                                className="h-12 px-2.5 telemetry-value text-xs shrink-0"
                                onClick={() =>
                                  onUpdateSet(block.blockId, set.localId, {
                                    addedWeightKg: Math.max(
                                      0,
                                      Number((set.addedWeightKg - 2.5).toFixed(1)),
                                    ),
                                  })
                                }
                              >
                                -2.5
                              </Button>
                              <Input
                                type="number"
                                inputMode="decimal"
                                step={0.5}
                                min={0}
                                max={150}
                                value={set.addedWeightKg}
                                onChange={(e) =>
                                  onUpdateSet(block.blockId, set.localId, {
                                    addedWeightKg: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                className="h-12 text-center telemetry-value text-base font-bold"
                                aria-label="Carga adicionada em kg"
                              />
                              <Button
                                variant="secondary"
                                size="sm"
                                className="h-12 px-2.5 telemetry-value text-xs shrink-0"
                                onClick={() =>
                                  onUpdateSet(block.blockId, set.localId, {
                                    addedWeightKg: Number((set.addedWeightKg + 2.5).toFixed(1)),
                                  })
                                }
                              >
                                +2.5
                              </Button>
                            </div>
                          </div>
                        </div>

                        {/* Linha 3: Elástico (bandAssistance) + Alavanca (se aplicável) */}
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          <div className="space-y-1">
                            <span className="micro-label">Elástico (Assistência)</span>
                            <Select
                              value={set.bandAssistance}
                              onChange={(e) => {
                                const code = e.target.value as BandAssistanceCode;
                                onUpdateSet(block.blockId, set.localId, {
                                  bandAssistance: code,
                                  bandAssistanceKg: getBandKg(code),
                                });
                              }}
                              className="h-11"
                              options={BAND_ASSISTANCE_OPTIONS.map((b) => ({
                                value: b.code,
                                label: b.label,
                              }))}
                              aria-label="Assistência de elástico"
                            />
                          </div>

                          {block.exercise.leverageOptions &&
                            block.exercise.leverageOptions.length > 0 && (
                              <div className="space-y-1">
                                <span className="micro-label">Progressão / Alavanca</span>
                                <Select
                                  value={set.leverageLevel ?? block.exercise.leverageOptions[0]}
                                  onChange={(e) =>
                                    onUpdateSet(block.blockId, set.localId, {
                                      leverageLevel: e.target.value,
                                    })
                                  }
                                  className="h-11"
                                  options={block.exercise.leverageOptions.map((lvl) => ({
                                    value: lvl,
                                    label: lvl,
                                  }))}
                                  aria-label="Nível de alavanca"
                                />
                              </div>
                            )}
                        </div>

                        {/* Linha 4: RIR (0.0–4.0 passos 0.5) & Forma Técnica (clean / partial / breakdown) */}
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          {/* RIR / RPE */}
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="micro-label">
                                {preferredEffortScale === 'rpe'
                                  ? `Esforço RPE ${eqRpe.toFixed(1)} (RIR ${set.rir.toFixed(1)})`
                                  : `Reserva RIR ${set.rir.toFixed(1)} (RPE ${eqRpe.toFixed(1)})`}
                              </span>
                              {set.rir === 0 && !set.isWarmup && (
                                <Badge variant="neural" className="text-[10px]">
                                  <Zap className="h-2.5 w-2.5" />
                                  +SNC
                                </Badge>
                              )}
                            </div>

                            <div className="flex items-center gap-1">
                              <Button
                                variant="secondary"
                                size="sm"
                                className="h-11 px-2 telemetry-value text-xs shrink-0"
                                onClick={() =>
                                  onUpdateSet(block.blockId, set.localId, {
                                    rir: Math.min(4.0, Number((set.rir + 0.5).toFixed(1))),
                                  })
                                }
                                title="Aumentar RIR (+0.5)"
                              >
                                +0.5
                              </Button>

                              <div className="grid flex-1 grid-cols-5 gap-1">
                                {RIR_QUICK_STEPS.map((val) => {
                                  const selected = Math.abs(set.rir - val) < 0.01;
                                  return (
                                    <button
                                      key={`rir-${val}`}
                                      type="button"
                                      onClick={() =>
                                        onUpdateSet(block.blockId, set.localId, { rir: val })
                                      }
                                      className={cn(
                                        'h-11 rounded-lg border text-xs font-bold telemetry-value transition-colors cursor-pointer',
                                        selected
                                          ? val === 0
                                            ? 'border-[var(--axis-neural)] bg-[var(--axis-neural-bg)] text-[var(--axis-neural-ink)]'
                                            : 'border-[var(--brand-primary)] bg-[var(--brand-subtle)] text-[var(--brand-primary)]'
                                          : 'border-[var(--border-default)] bg-[var(--bg-surface-1)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]',
                                      )}
                                    >
                                      {preferredEffortScale === 'rpe' ? 10 - val : val}
                                    </button>
                                  );
                                })}
                              </div>

                              <Button
                                variant="secondary"
                                size="sm"
                                className="h-11 px-2 telemetry-value text-xs shrink-0"
                                onClick={() =>
                                  onUpdateSet(block.blockId, set.localId, {
                                    rir: Math.max(0.0, Number((set.rir - 0.5).toFixed(1))),
                                  })
                                }
                                title="Reduzir RIR (-0.5)"
                              >
                                -0.5
                              </Button>
                            </div>
                          </div>

                          {/* Qualidade de Forma (clean / partial / breakdown) */}
                          <div className="space-y-1.5">
                            <span className="micro-label">Qualidade da Forma</span>
                            <div className="grid grid-cols-3 gap-1.5">
                              {(['clean', 'partial', 'breakdown'] as FormQuality[]).map((fq) => {
                                const selected = set.formQuality === fq;
                                return (
                                  <button
                                    key={fq}
                                    type="button"
                                    onClick={() =>
                                      onUpdateSet(block.blockId, set.localId, { formQuality: fq })
                                    }
                                    title={FORM_QUALITY_META[fq].description}
                                    className={cn(
                                      'h-11 rounded-lg border px-2 text-xs font-semibold transition-colors cursor-pointer',
                                      selected
                                        ? fq === 'clean'
                                          ? 'border-[var(--status-safe)] bg-[var(--status-safe-bg)] text-[var(--status-safe-ink)]'
                                          : fq === 'partial'
                                            ? 'border-[var(--status-warning)] bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)]'
                                            : 'border-[var(--status-overload)] bg-[var(--status-overload-bg)] text-[var(--status-overload-ink)]'
                                        : 'border-[var(--border-default)] bg-[var(--bg-surface-1)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]',
                                    )}
                                  >
                                    {FORM_QUALITY_META[fq].short}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        {/* Linha 5: Botão Grande "Concluir Série" (Zona do Polegar) */}
                        <Button
                          variant={set.completed ? 'safe' : 'primary'}
                          size="touch"
                          className="h-13 w-full text-base font-bold"
                          onClick={() => onToggleCompleteSet(block.blockId, set.localId)}
                        >
                          <CheckCircle2 className="h-5 w-5" />
                          {set.completed
                            ? `Série ${set.isWarmup ? 'Aquecimento' : set.setNumber} Concluída (Toque para reabrir)`
                            : `Concluir Série ${set.isWarmup ? 'Aquecimento' : set.setNumber}`}
                        </Button>
                      </div>
                    );
                  })}

                  {/* Rodapé do Card: + Série + Navegação Anterior/Próximo */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <Button
                      variant="secondary"
                      size="lg"
                      className="h-12 flex-1 sm:flex-none"
                      onClick={() => onAddSet(block.blockId)}
                    >
                      <Plus className="h-4 w-4" />
                      Adicionar Série
                    </Button>

                    {!showAllBlocks && blocks.length > 1 && (
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="lg"
                          className="h-12 px-3"
                          disabled={safeFocusedIndex === 0}
                          onClick={() => setFocusedBlockIndex((i) => Math.max(0, i - 1))}
                        >
                          <ChevronLeft className="h-4 w-4" />
                          Anterior
                        </Button>

                        {safeFocusedIndex < blocks.length - 1 ? (
                          <Button
                            variant="secondary"
                            size="lg"
                            className="h-12 px-3"
                            onClick={() =>
                              setFocusedBlockIndex((i) => Math.min(blocks.length - 1, i + 1))
                            }
                          >
                            Próximo
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        ) : (
                          <Button
                            variant="primary"
                            size="lg"
                            className="h-12 px-4 font-bold"
                            onClick={onFinishSession}
                          >
                            <Flag className="h-4 w-4" />
                            Concluir Treino
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}

          {/* Botão mobile para abandonar sessão */}
          <div className="flex justify-center pt-2 lg:hidden">
            <Button
              variant="ghost"
              size="sm"
              className="text-xs text-[var(--status-overload-ink)]"
              onClick={() => setConfirmAbandonOpen(true)}
            >
              Abandonar sessão em andamento
            </Button>
          </div>
        </section>
      </div>

      {/* Modal: Adicionar Exercício Avulso à Sessão */}
      <Dialog open={addExerciseOpen} onOpenChange={setAddExerciseOpen}>
        <DialogContent className="max-h-[85dvh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Dumbbell className="h-4 w-4 text-[var(--brand-primary)]" />
              Adicionar Exercício à Sessão
            </DialogTitle>
            <DialogDescription>
              Escolha qualquer exercício da biblioteca para incluir neste treino ao vivo.
            </DialogDescription>
          </DialogHeader>

          <div className="relative my-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <Input
              value={exerciseSearch}
              onChange={(e) => setExerciseSearch(e.target.value)}
              placeholder="Buscar por nome ou padrão (ex.: Planche, Dip, Pull-Up)..."
              className="h-11 pl-9"
            />
          </div>

          <div className="flex-1 space-y-1.5 overflow-y-auto pr-1">
            {filteredCatalog.map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => {
                  onAddExerciseToSession(ex);
                  setAddExerciseOpen(false);
                  setExerciseSearch('');
                  setFocusedBlockIndex(blocks.length);
                  setShowAllBlocks(false);
                }}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-1)] p-3 text-left transition-colors hover:border-[var(--brand-primary)] cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {ex.name}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {MOVEMENT_PATTERN_LABELS[ex.movementPattern].label} •{' '}
                    {ex.metricType === 'hold_seconds' ? 'Isométrico' : 'Dinâmico'}
                  </p>
                </div>
                <Badge variant={getArmBadgeVariant(ex.armType)}>
                  {ARM_TYPE_LABELS[ex.armType].badge}
                </Badge>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal: Confirmação de Abandono */}
      <Dialog open={confirmAbandonOpen} onOpenChange={setConfirmAbandonOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Abandonar treino atual?</DialogTitle>
            <DialogDescription>
              A sessão será marcada como abandonada. Se quiser salvar o que já registrou (
              {completedSetsCount} séries), escolha &ldquo;Finalizar e Salvar&rdquo;.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setConfirmAbandonOpen(false)}>
              Continuar Treinando
            </Button>
            {completedSetsCount > 0 && (
              <Button
                variant="primary"
                onClick={() => {
                  setConfirmAbandonOpen(false);
                  onFinishSession();
                }}
              >
                Finalizar e Salvar
              </Button>
            )}
            <Button
              variant="destructive"
              onClick={() => {
                setConfirmAbandonOpen(false);
                onAbandonSession();
              }}
            >
              Abandonar Sessão
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
