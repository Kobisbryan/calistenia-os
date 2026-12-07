'use client';

import React, { useMemo, useState } from 'react';
import { Activity, Dumbbell, Plus, Search, SlidersHorizontal, Zap } from 'lucide-react';
import {
  ARM_TYPES,
  ARM_TYPE_LABELS,
  JOINT_REGION_LABELS,
  MOVEMENT_PATTERNS,
  MOVEMENT_PATTERN_LABELS,
  type ArmType,
  type EffectiveExercise,
  type MovementPattern,
} from '@/domain';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
} from '@/components/ui';
import { cn } from '@/lib/utils';
import { ARM_TYPE_BADGE_VARIANT, getTopJointStressRegions } from './builder-helpers';

export interface ExercisePickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exercises: ReadonlyArray<EffectiveExercise>;
  onSelectExercise: (exercise: EffectiveExercise) => void;
  mode?: 'add' | 'swap';
  initialPatternFilter?: MovementPattern | 'all';
  swapTargetName?: string;
}

const METRIC_LABELS: Record<EffectiveExercise['metricType'], string> = {
  reps: 'Reps',
  hold_seconds: 'Isométrico (s)',
  tempo: 'Tempo',
  hybrid: 'Híbrido',
};

export function ExercisePickerDialog({
  open,
  onOpenChange,
  exercises,
  onSelectExercise,
  mode = 'add',
  initialPatternFilter = 'all',
  swapTargetName,
}: ExercisePickerDialogProps) {
  const [search, setSearch] = useState('');
  const [patternFilter, setPatternFilter] = useState<MovementPattern | 'all'>(
    initialPatternFilter,
  );
  const [armFilter, setArmFilter] = useState<ArmType | 'all'>('all');

  React.useEffect(() => {
    if (open) {
      setPatternFilter(initialPatternFilter);
    }
  }, [open, initialPatternFilter]);

  const filteredExercises = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (ex.isArchived) return false;
      if (patternFilter !== 'all' && ex.movementPattern !== patternFilter) return false;
      if (armFilter !== 'all' && ex.armType !== armFilter) return false;
      if (!q) return true;
      const inName = ex.name.toLowerCase().includes(q);
      const inSlug = ex.slug.toLowerCase().includes(q);
      const inAlias = ex.aliases?.some((a) => a.toLowerCase().includes(q)) ?? false;
      const inPattern = MOVEMENT_PATTERN_LABELS[ex.movementPattern].label
        .toLowerCase()
        .includes(q);
      return inName || inSlug || inAlias || inPattern;
    });
  }, [exercises, search, patternFilter, armFilter]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[88dvh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="p-5 pb-3 border-b border-[var(--border-subtle)]">
          <DialogTitle className="flex items-center gap-2">
            {mode === 'swap' ? 'Substituir Exercício' : 'Adicionar Exercício à Sessão'}
            <Badge variant="outline" className="font-mono tabular-nums text-[11px]">
              {filteredExercises.length} / {exercises.length}
            </Badge>
          </DialogTitle>
          <DialogDescription>
            {mode === 'swap' && swapTargetName
              ? `Escolha um substituto para ${swapTargetName} comparando os coeficientes de desgaste nos 3 eixos.`
              : 'Busque no catálogo de 60+ exercícios de calistenia e inspecione os coeficientes Muscular, Articular e Neural antes de adicionar.'}
          </DialogDescription>
        </DialogHeader>

        {/* Barra de busca e filtros */}
        <div className="space-y-3 px-5 py-3 bg-[var(--bg-surface-1)] border-b border-[var(--border-subtle)]">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome, skill ou padrão (ex.: Planche, Front Lever, Dip, Pull-Up)..."
              className="pl-9"
              autoFocus
            />
          </div>

          <div className="flex flex-col gap-2">
            {/* Filtro por Natureza (arm_type) */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="micro-label mr-1">Natureza:</span>
              <button
                type="button"
                onClick={() => setArmFilter('all')}
                className={cn(
                  'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                  armFilter === 'all'
                    ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)] text-[var(--brand-primary)]'
                    : 'border-[var(--border-default)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                )}
              >
                Todas
              </button>
              {ARM_TYPES.map((arm) => (
                <button
                  key={arm}
                  type="button"
                  onClick={() => setArmFilter(arm)}
                  className={cn(
                    'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                    armFilter === arm
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)] text-[var(--brand-primary)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                  )}
                >
                  {ARM_TYPE_LABELS[arm].badge} · {ARM_TYPE_LABELS[arm].label}
                </button>
              ))}
            </div>

            {/* Filtro por Padrão (movement_pattern) */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="micro-label mr-1">Padrão:</span>
              <button
                type="button"
                onClick={() => setPatternFilter('all')}
                className={cn(
                  'rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer',
                  patternFilter === 'all'
                    ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)] text-[var(--brand-primary)]'
                    : 'border-[var(--border-default)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                )}
              >
                Todos
              </button>
              {MOVEMENT_PATTERNS.map((pattern) => (
                <button
                  key={pattern}
                  type="button"
                  onClick={() => setPatternFilter(pattern)}
                  className={cn(
                    'rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer',
                    patternFilter === pattern
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)] text-[var(--brand-primary)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                  )}
                >
                  {MOVEMENT_PATTERN_LABELS[pattern].badge}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Lista de exercícios */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2 bg-[var(--bg-canvas)]/50">
          {filteredExercises.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--border-default)] p-8 text-center">
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Nenhum exercício encontrado
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Ajuste os filtros de padrão/natureza ou limpe a busca.
              </p>
            </div>
          ) : (
            filteredExercises.map((ex) => {
              const topJoints = getTopJointStressRegions(ex.jointStressProfile, 2);
              return (
                <div
                  key={ex.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-1)] p-3 transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-2)]/80"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-medium text-sm text-[var(--text-primary)]">
                        {ex.name}
                      </span>
                      <Badge variant={ARM_TYPE_BADGE_VARIANT[ex.armType]}>
                        {ARM_TYPE_LABELS[ex.armType].badge}
                      </Badge>
                      <Badge variant="secondary">
                        {MOVEMENT_PATTERN_LABELS[ex.movementPattern].badge}
                      </Badge>
                      <Badge variant="outline" className="text-[10px]">
                        {METRIC_LABELS[ex.metricType]}
                      </Badge>
                      {ex.hasUserOverride && (
                        <Badge variant="brand" className="text-[10px]">
                          <SlidersHorizontal className="h-2.5 w-2.5" />
                          Override
                        </Badge>
                      )}
                    </div>

                    {/* Coeficientes de desgaste antes de adicionar */}
                    <div className="flex items-center gap-3 flex-wrap text-xs font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1 text-[var(--axis-muscular-ink)]">
                        <Dumbbell className="h-3 w-3" />
                        MUS {ex.muscularStressFactor.toFixed(2)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[var(--axis-neural-ink)]">
                        <Zap className="h-3 w-3" />
                        SNC {ex.neuralStressFactor.toFixed(2)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[var(--axis-articular-ink)]">
                        <Activity className="h-3 w-3" />
                        {topJoints.length > 0
                          ? topJoints
                              .map(
                                (j) =>
                                  `${JOINT_REGION_LABELS[j.region].short} ${j.value.toFixed(1)}`,
                              )
                              .join(' · ')
                          : 'Baixo estresse articular'}
                      </span>
                    </div>
                  </div>

                  <Button
                    size="sm"
                    variant="primary"
                    className="shrink-0"
                    onClick={() => {
                      onSelectExercise(ex);
                      onOpenChange(false);
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {mode === 'swap' ? 'Substituir' : 'Adicionar'}
                  </Button>
                </div>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
