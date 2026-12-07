'use client';

import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Copy,
  Dumbbell,
  Flame,
  Minus,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Star,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  ARM_TYPE_LABELS,
  JOINT_REGIONS,
  JOINT_REGION_LABELS,
  MOVEMENT_PATTERN_LABELS,
  type BandAssistanceCode,
  type EffectiveExercise,
  type ExerciseFatigueBreakdown,
  type JointRegion,
  type TemplateExerciseDefinition,
} from '@/domain';
import { Badge, Button, Input, Select, Slider } from '@/components/ui';
import { cn } from '@/lib/utils';
import {
  ARM_TYPE_BADGE_VARIANT,
  BAND_ASSISTANCE_OPTIONS,
  SFR_TIER_META,
  formatLeverageLabel,
  formatRestSeconds,
} from './builder-helpers';

export interface ExerciseRowCardProps {
  item: TemplateExerciseDefinition;
  exercise: EffectiveExercise;
  index: number;
  totalCount: number;
  breakdown?: ExerciseFatigueBreakdown;
  isSkillFocus?: boolean;
  isHighlighted?: boolean;
  advancedMode?: boolean;
  onChange: (patch: Partial<TemplateExerciseDefinition>) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDuplicate: () => void;
  onSwap: () => void;
  onRemove: () => void;
  onUpsertOverride?: (
    exerciseId: string,
    override: {
      muscularStressFactor?: number;
      neuralStressFactor?: number;
      jointStressProfile?: Partial<Record<JointRegion, number>>;
    },
  ) => void;
  onResetOverride?: (exerciseId: string) => void;
}

export function ExerciseRowCard({
  item,
  exercise,
  index,
  totalCount,
  breakdown,
  isSkillFocus = false,
  isHighlighted = false,
  advancedMode = false,
  onChange,
  onMoveUp,
  onMoveDown,
  onDuplicate,
  onSwap,
  onRemove,
  onUpsertOverride,
  onResetOverride,
}: ExerciseRowCardProps) {
  const [showAdvancedParams, setShowAdvancedParams] = useState(false);
  const [showOverrideEditor, setShowOverrideEditor] = useState(false);

  const isIso = exercise.metricType === 'hold_seconds';
  const isHybrid = exercise.metricType === 'hybrid';
  const isPrehab = exercise.movementPattern === 'mobility_prehab';

  const currentRir =
    item.targetRir != null
      ? item.targetRir
      : item.targetRpe != null
        ? Number((10 - item.targetRpe).toFixed(1))
        : isPrehab
          ? 3.5
          : 2.0;
  const currentRpe = Number((10 - currentRir).toFixed(1));
  const currentReps = item.targetRepsMin ?? item.targetRepsMax ?? 8;
  const currentHold = item.targetHoldSeconds ?? 10;
  const currentWeight = item.targetAddedWeightKg ?? 0;
  const currentBand: Exclude<BandAssistanceCode, 'custom'> =
    item.targetBandAssistance && item.targetBandAssistance !== 'custom'
      ? item.targetBandAssistance
      : 'none';
  const currentLeverageFactor = item.targetLeverageFactor ?? 1.0;

  const hasLeverageOptions = (exercise.leverageOptions?.length ?? 0) > 0;
  const sfrMeta = breakdown ? SFR_TIER_META[breakdown.sfrZone] : null;
  const peakJointLabel =
    breakdown?.articularPeakRegion
      ? JOINT_REGION_LABELS[breakdown.articularPeakRegion].short
      : null;

  const handleRirChange = (nextRirRaw: number) => {
    const clamped = Math.max(0, Math.min(4, Math.round(nextRirRaw * 2) / 2));
    const rpe = Number((10 - clamped).toFixed(1));
    onChange({ targetRir: clamped, targetRpe: rpe });
  };

  const handleSetsChange = (nextSets: number) => {
    const clamped = Math.max(1, Math.min(10, Math.round(nextSets)));
    onChange({ targetSets: clamped });
  };

  const handleRepsChange = (nextReps: number) => {
    const clamped = Math.max(1, Math.min(50, Math.round(nextReps)));
    onChange({ targetRepsMin: clamped, targetRepsMax: clamped });
  };

  const handleHoldChange = (nextHold: number) => {
    const clamped = Math.max(1, Math.min(180, Math.round(nextHold)));
    onChange({ targetHoldSeconds: clamped });
  };

  const handleWeightChange = (nextKg: number) => {
    const clamped = Math.max(0, Math.min(120, Math.round(nextKg * 2) / 2));
    onChange({ targetAddedWeightKg: clamped });
  };

  const handleLeverageFactorChange = (nextFactor: number) => {
    const clamped = Math.max(0.75, Math.min(1.35, Math.round(nextFactor * 20) / 20));
    onChange({ targetLeverageFactor: clamped });
  };

  return (
    <div
      className={cn(
        'rounded-xl border bg-[var(--bg-surface-1)] transition-all duration-300',
        isHighlighted
          ? 'border-[var(--brand-primary)] ring-2 ring-[var(--brand-primary)]/40 shadow-[0_0_24px_rgba(163,230,53,0.12)]'
          : breakdown?.orderPenaltyApplied
            ? 'border-[var(--status-warning)]/60'
            : 'border-[var(--border-default)] hover:border-[var(--border-strong)]',
      )}
    >
      {/* Cabeçalho do Card */}
      <div className="flex flex-wrap items-start justify-between gap-2 p-3.5 pb-2.5">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-[var(--bg-surface-2)] border border-[var(--border-default)] px-1.5 font-mono text-xs font-bold tabular-nums text-[var(--text-secondary)]">
              {index + 1}
            </span>
            <h3 className="font-display text-sm sm:text-base font-semibold leading-snug text-[var(--text-primary)]">
              {exercise.name}
            </h3>
            <Badge variant={ARM_TYPE_BADGE_VARIANT[exercise.armType]}>
              {ARM_TYPE_LABELS[exercise.armType].badge}
            </Badge>
            <Badge variant="secondary">
              {MOVEMENT_PATTERN_LABELS[exercise.movementPattern].badge}
            </Badge>
            {isSkillFocus && (
              <Badge variant="brand">
                <Star className="h-3 w-3 fill-current" />
                FOCO
              </Badge>
            )}
            {exercise.hasUserOverride && (
              <Badge variant="outline" className="border-[var(--brand-primary)]/40 text-[var(--brand-primary)]">
                Override
              </Badge>
            )}
            {breakdown?.orderPenaltyApplied && (
              <Badge variant="warning" title="Skill posicionada após fadiga neural acumulada (-20% estímulo técnico)">
                <AlertTriangle className="h-3 w-3" />
                Ordem Subótima
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)] flex-wrap">
            <span>{MOVEMENT_PATTERN_LABELS[exercise.movementPattern].label}</span>
            <span className="text-[var(--border-strong)]">•</span>
            <span className="font-mono tabular-nums">
              Descanso: {formatRestSeconds(item.restSeconds)}
            </span>
            {item.targetLeverageLevel && (
              <>
                <span className="text-[var(--border-strong)]">•</span>
                <span className="text-[var(--axis-articular-ink)] font-medium">
                  {formatLeverageLabel(item.targetLeverageLevel)} ({currentLeverageFactor.toFixed(2)}×)
                </span>
              </>
            )}
          </div>
        </div>

        {/* Botões de Reordenação e Ações */}
        <div className="flex items-center gap-1 shrink-0">
          <Button
            size="icon-sm"
            variant="ghost"
            onClick={onMoveUp}
            disabled={index === 0}
            title="Mover para cima"
            aria-label={`Mover ${exercise.name} para cima`}
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            onClick={onMoveDown}
            disabled={index === totalCount - 1}
            title="Mover para baixo"
            aria-label={`Mover ${exercise.name} para baixo`}
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            onClick={onDuplicate}
            title="Duplicar exercício"
            aria-label={`Duplicar ${exercise.name}`}
          >
            <Copy className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            onClick={onSwap}
            title="Trocar exercício"
            aria-label={`Trocar ${exercise.name}`}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
          </Button>
          {onUpsertOverride && (
            <Button
              size="icon-sm"
              variant={showOverrideEditor || exercise.hasUserOverride ? 'secondary' : 'ghost'}
              onClick={() => setShowOverrideEditor((prev) => !prev)}
              title="Ajustar coeficientes de desgaste (Modo Avançado)"
              aria-label={`Ajustar coeficientes de ${exercise.name}`}
              className={cn(
                exercise.hasUserOverride && 'text-[var(--brand-primary)] border-[var(--brand-primary)]/40',
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </Button>
          )}
          <Button
            size="icon-sm"
            variant="ghost"
            onClick={onRemove}
            title="Remover exercício"
            aria-label={`Remover ${exercise.name}`}
            className="text-[var(--text-muted)] hover:text-[var(--status-overload-ink)] hover:bg-[var(--status-overload-bg)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Controles Instantâneos de Prescrição */}
      <div className="px-3.5 pb-3 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {/* 1. Séries (1–10) */}
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/70 p-2">
            <label className="micro-label block mb-1.5">Séries</label>
            <div className="flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={() => handleSetsChange(item.targetSets - 1)}
                disabled={item.targetSets <= 1}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-default)] bg-[var(--bg-surface-1)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-3)] disabled:opacity-40 cursor-pointer"
                aria-label="Diminuir séries"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="font-mono text-base font-bold tabular-nums text-[var(--text-primary)]">
                {item.targetSets}
              </span>
              <button
                type="button"
                onClick={() => handleSetsChange(item.targetSets + 1)}
                disabled={item.targetSets >= 10}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-default)] bg-[var(--bg-surface-1)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-3)] disabled:opacity-40 cursor-pointer"
                aria-label="Aumentar séries"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* 2. Métrica Adaptativa (Reps ou Hold Seconds) */}
          {isIso ? (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/70 p-2">
              <label className="micro-label block mb-1.5">Hold (seg)</label>
              <div className="flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() => handleHoldChange(currentHold - 2)}
                  disabled={currentHold <= 2}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-default)] bg-[var(--bg-surface-1)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-3)] disabled:opacity-40 cursor-pointer"
                  aria-label="Diminuir segundos"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="font-mono text-base font-bold tabular-nums text-[var(--text-primary)]">
                  {currentHold}s
                </span>
                <button
                  type="button"
                  onClick={() => handleHoldChange(currentHold + 2)}
                  disabled={currentHold >= 180}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-default)] bg-[var(--bg-surface-1)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-3)] disabled:opacity-40 cursor-pointer"
                  aria-label="Aumentar segundos"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/70 p-2">
              <label className="micro-label block mb-1.5">
                {isHybrid ? 'Reps / Hold' : 'Reps'}
              </label>
              <div className="flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() => handleRepsChange(currentReps - 1)}
                  disabled={currentReps <= 1}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-default)] bg-[var(--bg-surface-1)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-3)] disabled:opacity-40 cursor-pointer"
                  aria-label="Diminuir reps"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="font-mono text-base font-bold tabular-nums text-[var(--text-primary)]">
                  {currentReps}
                  {isHybrid ? `r/${currentHold}s` : 'r'}
                </span>
                <button
                  type="button"
                  onClick={() => handleRepsChange(currentReps + 1)}
                  disabled={currentReps >= 50}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-default)] bg-[var(--bg-surface-1)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-3)] disabled:opacity-40 cursor-pointer"
                  aria-label="Aumentar reps"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* 3. Carga Adicional (+kg) */}
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/70 p-2">
            <label className="micro-label block mb-1.5">Lastro (+kg)</label>
            <div className="flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={() => handleWeightChange(currentWeight - 2.5)}
                disabled={currentWeight <= 0}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-default)] bg-[var(--bg-surface-1)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-3)] disabled:opacity-40 cursor-pointer"
                aria-label="Diminuir carga"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span
                className={cn(
                  'font-mono text-sm font-bold tabular-nums',
                  currentWeight > 0
                    ? 'text-[var(--brand-primary)]'
                    : 'text-[var(--text-secondary)]',
                )}
              >
                +{currentWeight.toFixed(currentWeight % 1 === 0 ? 0 : 1)}kg
              </span>
              <button
                type="button"
                onClick={() => handleWeightChange(currentWeight + 2.5)}
                disabled={currentWeight >= 120}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-default)] bg-[var(--bg-surface-1)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-3)] disabled:opacity-40 cursor-pointer"
                aria-label="Aumentar carga"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* 4. Assistência Elástico */}
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/70 p-2">
            <label className="micro-label block mb-1">Elástico</label>
            <Select
              aria-label="Assistência de elástico"
              value={currentBand}
              onChange={(e) =>
                onChange({
                  targetBandAssistance: e.target.value as BandAssistanceCode,
                })
              }
              className="h-7 text-xs pl-2 pr-7 bg-[var(--bg-surface-1)]"
              options={BAND_ASSISTANCE_OPTIONS.map((b) => ({
                value: b.value,
                label: b.shortLabel === 'Livre' ? 'Livre (0kg)' : b.label,
              }))}
            />
          </div>
        </div>

        {/* Controle de Esforço: targetRir (0.0–4.0 passo 0.5) com RPE equivalente (10.0–6.0) */}
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/55 px-3 py-2">
          <div className="flex items-center justify-between gap-2 flex-wrap mb-1.5">
            <div className="flex items-center gap-2">
              <span className="micro-label">Esforço Alvo</span>
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-xs font-bold tabular-nums border',
                  currentRir <= 0.5
                    ? 'border-[var(--status-overload)]/50 bg-[var(--status-overload-bg)] text-[var(--status-overload-ink)]'
                    : currentRir <= 1.0
                      ? 'border-[var(--status-warning)]/50 bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-surface-1)] text-[var(--text-primary)]',
                )}
              >
                RIR {currentRir.toFixed(1)}
                <span className="text-[var(--text-muted)]">/</span>
                RPE {currentRpe.toFixed(1)}
              </span>
              {currentRir <= 0.5 && (
                <Badge variant="overload" className="text-[10px]">
                  <Flame className="h-3 w-3" />
                  +SNC Exponencial
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleRirChange(currentRir - 0.5)}
                disabled={currentRir <= 0}
                className="rounded border border-[var(--border-default)] bg-[var(--bg-surface-1)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
                title="Aumentar esforço (-0.5 RIR)"
              >
                -0.5
              </button>
              <button
                type="button"
                onClick={() => handleRirChange(currentRir + 0.5)}
                disabled={currentRir >= 4}
                className="rounded border border-[var(--border-default)] bg-[var(--bg-surface-1)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
                title="Reduzir esforço (+0.5 RIR)"
              >
                +0.5
              </button>
              <button
                type="button"
                onClick={() => setShowAdvancedParams((prev) => !prev)}
                className="ml-1 inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface-1)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <span>Alavanca &amp; Rest</span>
                {showAdvancedParams ? (
                  <ChevronUp className="h-3 w-3" />
                ) : (
                  <ChevronDown className="h-3 w-3" />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono text-[10px] text-[var(--status-overload-ink)] shrink-0">
              RIR 0 (Falha)
            </span>
            <Slider
              min={0}
              max={4}
              step={0.5}
              value={currentRir}
              tone={currentRir <= 0.5 ? 'overload' : currentRir <= 1 ? 'warning' : 'brand'}
              onValueChange={handleRirChange}
              aria-label={`RIR alvo de ${exercise.name}`}
            />
            <span className="font-mono text-[10px] text-[var(--text-secondary)] shrink-0">
              RIR 4 (Leve)
            </span>
          </div>
        </div>

        {/* Painel Expansível: Alavanca (leverageLevel + leverageFactor 0.75–1.35), Descanso, Tempo e Hold Híbrido */}
        {(showAdvancedParams || advancedMode) && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-2.5">
            {/* Progressão / Alavanca Nominal */}
            <div>
              <label className="micro-label block mb-1">Nível de Alavanca</label>
              {hasLeverageOptions ? (
                <Select
                  value={item.targetLeverageLevel ?? ''}
                  onChange={(e) =>
                    onChange({ targetLeverageLevel: e.target.value || null })
                  }
                  className="h-8 text-xs"
                  options={[
                    { value: '', label: 'Padrão' },
                    ...(exercise.leverageOptions ?? []).map((opt) => ({
                      value: opt,
                      label: formatLeverageLabel(opt),
                    })),
                  ]}
                />
              ) : (
                <Input
                  value={item.targetLeverageLevel ?? ''}
                  onChange={(e) =>
                    onChange({ targetLeverageLevel: e.target.value || null })
                  }
                  placeholder="Ex.: Tuck, Adv. Tuck, Straddle"
                  className="h-8 text-xs"
                />
              )}
            </div>

            {/* Fator Numérico de Alavanca (0.75–1.35) */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="micro-label">Fator Alavanca</label>
                <span className="font-mono text-xs font-semibold tabular-nums text-[var(--axis-articular-ink)]">
                  {currentLeverageFactor.toFixed(2)}×
                </span>
              </div>
              <Slider
                min={0.75}
                max={1.35}
                step={0.05}
                value={currentLeverageFactor}
                tone="articular"
                onValueChange={handleLeverageFactorChange}
                aria-label="Multiplicador de alavanca"
              />
              <div className="mt-0.5 flex justify-between font-mono text-[10px] text-[var(--text-muted)]">
                <span>0.75×</span>
                <span>1.00×</span>
                <span>1.35×</span>
              </div>
            </div>

            {/* Descanso e Tempo */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="micro-label block mb-1">Descanso (s)</label>
                <Input
                  type="number"
                  numeric
                  min={15}
                  max={420}
                  step={15}
                  value={item.restSeconds}
                  onChange={(e) =>
                    onChange({
                      restSeconds: Math.max(15, Math.min(420, Number(e.target.value) || 120)),
                    })
                  }
                  className="h-8 text-xs"
                />
              </div>
              {isHybrid ? (
                <div>
                  <label className="micro-label block mb-1">Hold (s)</label>
                  <Input
                    type="number"
                    numeric
                    min={1}
                    max={120}
                    value={currentHold}
                    onChange={(e) => handleHoldChange(Number(e.target.value) || 5)}
                    className="h-8 text-xs"
                  />
                </div>
              ) : (
                <div>
                  <label className="micro-label block mb-1">Cadência</label>
                  <Input
                    value={item.targetTempo ?? ''}
                    onChange={(e) => onChange({ targetTempo: e.target.value || null })}
                    placeholder="2-0-1-0"
                    className="h-8 text-xs font-mono"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Editor Rápido de Override dos Coeficientes (Modo Avançado) */}
        {showOverrideEditor && onUpsertOverride && (
          <div className="rounded-lg border border-[var(--brand-primary)]/35 bg-[var(--bg-surface-2)] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--brand-primary)] flex items-center gap-1.5">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Override Individual de Coeficientes (0.0 – 2.0)
              </span>
              {exercise.hasUserOverride && onResetOverride && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onResetOverride(exercise.id)}
                  className="h-7 text-[11px]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Restaurar Padrão
                </Button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[var(--axis-muscular-ink)]">Fator Muscular</span>
                  <span className="font-mono tabular-nums font-semibold">
                    {exercise.muscularStressFactor.toFixed(2)}
                  </span>
                </div>
                <Slider
                  min={0}
                  max={2}
                  step={0.05}
                  tone="muscular"
                  value={exercise.muscularStressFactor}
                  onValueChange={(v) =>
                    onUpsertOverride(exercise.id, { muscularStressFactor: v })
                  }
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[var(--axis-neural-ink)]">Fator Neural (SNC)</span>
                  <span className="font-mono tabular-nums font-semibold">
                    {exercise.neuralStressFactor.toFixed(2)}
                  </span>
                </div>
                <Slider
                  min={0}
                  max={2}
                  step={0.05}
                  tone="neural"
                  value={exercise.neuralStressFactor}
                  onValueChange={(v) =>
                    onUpsertOverride(exercise.id, { neuralStressFactor: v })
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              {JOINT_REGIONS.map((region) => (
                <div key={region} className="space-y-0.5">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-[var(--text-secondary)]">
                      {JOINT_REGION_LABELS[region].short}
                    </span>
                    <span className="font-mono tabular-nums text-[var(--axis-articular-ink)]">
                      {(exercise.jointStressProfile[region] ?? 0).toFixed(1)}
                    </span>
                  </div>
                  <Slider
                    min={0}
                    max={2}
                    step={0.1}
                    tone="articular"
                    value={exercise.jointStressProfile[region] ?? 0}
                    onValueChange={(v) =>
                      onUpsertOverride(exercise.id, {
                        jointStressProfile: { [region]: v },
                      })
                    }
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Rodapé Telemetria Individual do Exercício */}
      {breakdown && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/40 px-3.5 py-2 rounded-b-xl text-xs font-mono tabular-nums">
          <div className="flex items-center gap-3 flex-wrap">
            <span
              className="inline-flex items-center gap-1 text-[var(--text-primary)]"
              title="Estímulo efetivo gerado por este exercício na sessão"
            >
              <span className="text-[10px] uppercase font-sans font-semibold text-[var(--text-muted)]">
                Estím
              </span>
              <span className="font-semibold text-[var(--brand-primary)]">
                {breakdown.stimulusScore.toFixed(1)} UE
              </span>
            </span>

            <span className="inline-flex items-center gap-1 text-[var(--axis-muscular-ink)]">
              <Dumbbell className="h-3 w-3" />
              MUS {breakdown.muscularCost.toFixed(1)}
            </span>

            <span
              className="inline-flex items-center gap-1 text-[var(--axis-articular-ink)]"
              title={
                peakJointLabel
                  ? `Maior carga articular em ${peakJointLabel}: ${breakdown.articularPeakValue.toFixed(1)} UD`
                  : 'Custo articular composto'
              }
            >
              <Activity className="h-3 w-3" />
              ART {breakdown.articularTotalCost.toFixed(1)}
              {peakJointLabel && (
                <span className="text-[10px] text-[var(--text-secondary)]">
                  ({peakJointLabel} {breakdown.articularPeakValue.toFixed(1)})
                </span>
              )}
            </span>

            <span className="inline-flex items-center gap-1 text-[var(--axis-neural-ink)]">
              <Zap className="h-3 w-3" />
              SNC {breakdown.neuralCost.toFixed(1)}
            </span>
          </div>

          {sfrMeta && (
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold',
                sfrMeta.bgClass,
                sfrMeta.borderClass,
                sfrMeta.textClass,
              )}
              title={sfrMeta.description}
            >
              SFR {breakdown.sfr.toFixed(2)} · {sfrMeta.label}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
