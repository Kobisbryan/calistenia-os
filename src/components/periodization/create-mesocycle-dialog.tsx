'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, Plus } from 'lucide-react';
import {
  ARM_TYPE_LABELS,
  MESOCYCLE_FOCUSES,
  MESOCYCLE_FOCUS_LABELS,
  MESOCYCLE_FOCUS_PRESETS,
  type EffectiveExercise,
  type MesocycleFocus,
} from '@/domain';
import { SKILL_NODES_SEED } from '@/db/seeds';
import type { CreateMesocycleInput } from '@/lib/store/app-store';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Switch,
} from '@/components/ui';
import { cn } from '@/lib/utils';
import { countStraightArmSkills, MESOCYCLE_FOCUS_COLORS } from './telemetry-helpers';

interface CreateMesocycleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultStartDate: string;
  exercisesById: Map<string, EffectiveExercise>;
  onCreate: (input: CreateMesocycleInput, activateImmediately: boolean) => void;
}

const FEATURED_SKILL_SLUGS = new Set([
  'pl_lean',
  'pl_tuck',
  'pl_adv_tuck',
  'pl_straddle',
  'fl_tuck',
  'fl_adv_tuck',
  'fl_straddle',
  'bl_tuck',
  'bl_full',
  'hs_freestanding',
  'hspu_wall',
  'mu_bar_strict',
  'mu_rings_strict',
  'oap_wpu_50',
  'hf_tuck',
  'ls_v_sit',
  'leg_dragon_elevated',
]);

export function CreateMesocycleDialog({
  open,
  onOpenChange,
  defaultStartDate,
  exercisesById,
  onCreate,
}: CreateMesocycleDialogProps) {
  const [focus, setFocus] = useState<MesocycleFocus>('strength_intensification');
  const [name, setName] = useState('Novo Bloco — Força / Intensificação');
  const [plannedWeeks, setPlannedWeeks] = useState<number>(
    MESOCYCLE_FOCUS_PRESETS.strength_intensification.defaultPlannedWeeks,
  );
  const [startDate, setStartDate] = useState(defaultStartDate);
  const [includeDeloadWeek, setIncludeDeloadWeek] = useState(true);
  const [activateImmediately, setActivateImmediately] = useState(false);
  const [selectedSkillIds, setSelectedSkillIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');

  const preset = MESOCYCLE_FOCUS_PRESETS[focus];

  const candidateSkills = useMemo(
    () => SKILL_NODES_SEED.filter((n) => FEATURED_SKILL_SLUGS.has(n.slug)),
    [],
  );

  const saConflict = useMemo(
    () => countStraightArmSkills(selectedSkillIds, exercisesById),
    [selectedSkillIds, exercisesById],
  );

  const handleSelectFocus = (nextFocus: MesocycleFocus) => {
    setFocus(nextFocus);
    const nextPreset = MESOCYCLE_FOCUS_PRESETS[nextFocus];
    setPlannedWeeks(nextPreset.defaultPlannedWeeks);
    setName(`Novo Bloco — ${nextPreset.name}`);
    setIncludeDeloadWeek(nextFocus !== 'deload_resensitization');
  };

  const toggleSkill = (nodeId: string) => {
    setSelectedSkillIds((prev) =>
      prev.includes(nodeId) ? prev.filter((id) => id !== nodeId) : [...prev, nodeId],
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate(
      {
        name: name.trim(),
        focus,
        plannedWeeks: Math.max(1, Math.min(12, plannedWeeks)),
        startDate,
        prioritySkillNodeIds: selectedSkillIds,
        includeDeloadWeek,
        notes: notes.trim() || null,
      },
      activateImmediately,
    );
    setSelectedSkillIds([]);
    setNotes('');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Novo Mesociclo a partir de Preset</DialogTitle>
          <DialogDescription>
            Escolha um dos 5 focos canônicos para configurar automaticamente parâmetros de esforço, proporção SA/BA e regras do Motor de Desgaste.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* 5 Focus Presets */}
          <div className="space-y-2">
            <span className="micro-label">Foco do Mesociclo (5 Presets)</span>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {MESOCYCLE_FOCUSES.map((f) => {
                const p = MESOCYCLE_FOCUS_PRESETS[f];
                const colors = MESOCYCLE_FOCUS_COLORS[f];
                const active = f === focus;
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => handleSelectFocus(f)}
                    className={cn(
                      'flex flex-col gap-1 rounded-lg border p-2.5 text-left transition-all cursor-pointer',
                      active
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)]'
                        : 'border-[var(--border-default)] bg-[var(--bg-surface-1)] hover:border-[var(--border-strong)]',
                    )}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: colors.hex }}
                        />
                        {MESOCYCLE_FOCUS_LABELS[f].short}
                      </span>
                      <span className="font-mono text-[10px] text-[var(--text-secondary)]">
                        {p.typicalWeeksRange[0]}–{p.typicalWeeksRange[1]} sem
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-[var(--text-secondary)]">
                      RIR {p.targetRirRange[0]}–{p.targetRirRange[1]} • SA {p.straightArmSharePct}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Preset motor preview */}
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-1)] p-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[var(--text-primary)]">{preset.name}:</span>
              <Badge variant="outline" className="font-mono text-[10px]">
                RPE {preset.targetRpeRange[0]}–{preset.targetRpeRange[1]}
              </Badge>
              <Badge variant="outline" className="font-mono text-[10px]">
                Reps {preset.typicalRepRange[0]}–{preset.typicalRepRange[1]} / Hold{' '}
                {preset.typicalHoldSecondsRange[0]}–{preset.typicalHoldSecondsRange[1]}s
              </Badge>
              <Badge variant="sa" className="font-mono text-[10px]">
                SA {preset.straightArmSharePct}% / BA {preset.bentArmSharePct}%
              </Badge>
            </div>
            <p className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
              <strong>Critério de saída:</strong> {preset.exitCriteria}
            </p>
          </div>

          {/* Name, Weeks & Start Date */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1 sm:col-span-3">
              <label htmlFor="meso-name" className="micro-label block">
                Nome do Mesociclo
              </label>
              <Input
                id="meso-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="meso-weeks" className="micro-label block">
                Duração (semanas)
              </label>
              <Input
                id="meso-weeks"
                type="number"
                min={1}
                max={12}
                value={plannedWeeks}
                onChange={(e) => setPlannedWeeks(Number(e.target.value) || 4)}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="meso-start" className="micro-label block">
                Data de Início
              </label>
              <Input
                id="meso-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div className="flex flex-col justify-end space-y-2 pb-1">
              <label className="flex items-center justify-between gap-2 text-xs text-[var(--text-primary)] cursor-pointer">
                <span>Deload na última semana</span>
                <Switch
                  checked={includeDeloadWeek}
                  onCheckedChange={setIncludeDeloadWeek}
                  aria-label="Incluir semana de deload"
                />
              </label>
            </div>
          </div>

          {/* Priority Skills Selector + Automatic >2 SA Conflict Warning */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="micro-label">Skills Prioritárias do Bloco ({selectedSkillIds.length})</span>
              <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                SA selecionadas: {saConflict.count}/2 recomendado
              </span>
            </div>

            {saConflict.count > 2 && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[var(--status-overload)]/55 bg-[var(--status-overload-bg)] p-3 text-xs text-[var(--status-overload-ink)]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <strong>Conflito Straight-Arm detectado ({saConflict.count} skills SA):</strong>{' '}
                  {saConflict.names.join(', ')}. Combinar mais de 2 skills de braço esticado no mesmo
                  mesociclo eleva drasticamente o risco de sobrecarga em bíceps distal, cotovelo e ombro.
                  Considere limitar a 2 skills SA antagonistas (ex.: Planche + Front Lever).
                </div>
              </div>
            )}

            <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-1)] p-2.5">
              {candidateSkills.map((node) => {
                const selected = selectedSkillIds.includes(node.id);
                const ex = node.primaryExerciseId ? exercisesById.get(node.primaryExerciseId) : undefined;
                const isSa = ex?.armType === 'straight_arm';
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => toggleSkill(node.id)}
                    aria-pressed={selected}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors cursor-pointer',
                      selected
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)] text-[var(--text-primary)]'
                        : 'border-[var(--border-default)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                    )}
                  >
                    {selected && <Check className="h-3 w-3 text-[var(--brand-primary)]" />}
                    <span>{node.name}</span>
                    {ex && (
                      <span
                        className={cn(
                          'font-mono text-[10px]',
                          isSa ? 'text-[var(--arm-sa-ink)]' : 'text-[var(--text-muted)]',
                        )}
                      >
                        {ARM_TYPE_LABELS[ex.armType].badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Notes + Activate Toggle */}
          <div className="space-y-3">
            <div className="space-y-1">
              <label htmlFor="meso-notes" className="micro-label block">
                Notas Estratégicas (opcional)
              </label>
              <Input
                id="meso-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex.: Progredir +2.5kg na barra fixa mantendo RIR 1.5..."
              />
            </div>

            <label className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-1)] px-3 py-2 text-xs text-[var(--text-primary)] cursor-pointer">
              <span>Ativar este mesociclo imediatamente (atualiza regras do /builder)</span>
              <Switch
                checked={activateImmediately}
                onCheckedChange={setActivateImmediately}
                aria-label="Ativar mesociclo imediatamente"
              />
            </label>
          </div>

          <DialogFooter>
            <Button variant="ghost" type="button" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button variant="primary" type="submit">
              <Plus className="h-4 w-4" />
              Criar Mesociclo
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
