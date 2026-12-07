'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Clock,
  Dumbbell,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Sliders,
  SlidersHorizontal,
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  Slider,
  Switch,
} from '@/components/ui';
import { EQUIPMENT_CATALOG } from '@/components/profile/profile-editor';
import {
  ARM_TYPES,
  ARM_TYPE_LABELS,
  JOINT_REGIONS,
  JOINT_REGION_LABELS,
  METRIC_TYPES,
  MOVEMENT_PATTERNS,
  MOVEMENT_PATTERN_LABELS,
  type ArmType,
  type EffectiveExercise,
  type ExerciseDefinition,
  type JointRegion,
  type JointStressProfile,
  type MetricType,
  type MovementPattern,
} from '@/domain';
import { useAppStore } from '@/lib/store/app-store';
import { cn } from '@/lib/utils';

const ARM_BADGE_VARIANT: Record<ArmType, 'sa' | 'ba' | 'exp' | 'bal'> = {
  straight_arm: 'sa',
  bent_arm: 'ba',
  explosive: 'exp',
  balance: 'bal',
};

const METRIC_LABELS: Record<MetricType, string> = {
  reps: 'Repetições',
  hold_seconds: 'Isométrico (s)',
  tempo: 'Tempo sob Tensão',
  hybrid: 'Híbrido',
};

function createEmptyJointProfile(): JointStressProfile {
  return {
    wrist: 0.2,
    elbow: 0.2,
    distal_biceps: 0.1,
    shoulder: 0.4,
    scapula: 0.3,
    lower_back: 0.1,
    knee: 0,
  };
}

function getStressPillStyle(val: number): string {
  if (val >= 1.3) {
    return 'border-[var(--status-overload)]/45 bg-[var(--status-overload-bg)] text-[var(--status-overload-ink)]';
  }
  if (val >= 0.8) {
    return 'border-[var(--status-warning)]/45 bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)]';
  }
  return 'border-[var(--axis-articular)]/35 bg-[var(--axis-articular-bg)] text-[var(--axis-articular-ink)]';
}

function formatRestRange(minSec: number, maxSec: number): string {
  const fmt = (s: number) => {
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return rem === 0 ? `${m}m` : `${m}:${String(rem).padStart(2, '0')}`;
  };
  return minSec === maxSec ? fmt(minSec) : `${fmt(minSec)}–${fmt(maxSec)}`;
}

export default function ExercisesLibraryPage() {
  const {
    profile,
    exercises,
    effectiveExercises,
    exerciseOverrides,
    updateProfile,
    addCustomExercise,
    upsertExerciseOverride,
    resetExerciseOverride,
    resetAllExerciseOverrides,
  } = useAppStore();

  const [query, setQuery] = useState('');
  const [selectedPattern, setSelectedPattern] = useState<MovementPattern | 'all'>('all');
  const [selectedArmType, setSelectedArmType] = useState<ArmType | 'all'>('all');
  const [onlyOverrides, setOnlyOverrides] = useState(false);
  const [onlyCustom, setOnlyCustom] = useState(false);
  const [expandedOverrideId, setExpandedOverrideId] = useState<string | null>(null);

  // Estado do modal de novo exercício customizado
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPattern, setNewPattern] = useState<MovementPattern>('horizontal_push');
  const [newArmType, setNewArmType] = useState<ArmType>('bent_arm');
  const [newMetricType, setNewMetricType] = useState<MetricType>('reps');
  const [newMuscular, setNewMuscular] = useState(1.0);
  const [newNeural, setNewNeural] = useState(0.8);
  const [newJoints, setNewJoints] = useState<JointStressProfile>(createEmptyJointProfile);
  const [newRestMin, setNewRestMin] = useState(120);
  const [newRestMax, setNewRestMax] = useState(180);
  const [newEquipment, setNewEquipment] = useState<string[]>(['floor']);
  const [newNotes, setNewNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const baseById = useMemo(() => {
    const map = new Map<string, (typeof exercises)[number]>();
    for (const ex of exercises) {
      map.set(ex.id, ex);
    }
    return map;
  }, [exercises]);

  const overrideCount = Object.keys(exerciseOverrides).length;
  const customCount = useMemo(
    () => exercises.filter((ex) => ex.userId !== null && ex.userId !== undefined).length,
    [exercises],
  );

  const filteredExercises = useMemo(() => {
    const q = query.trim().toLowerCase();
    return effectiveExercises.filter((ex) => {
      if (selectedPattern !== 'all' && ex.movementPattern !== selectedPattern) return false;
      if (selectedArmType !== 'all' && ex.armType !== selectedArmType) return false;
      if (onlyOverrides && !ex.hasUserOverride) return false;
      if (onlyCustom && !ex.userId) return false;

      if (q) {
        const base = baseById.get(ex.id);
        const haystack = [
          ex.name,
          ex.slug,
          ...(ex.aliases ?? []),
          ex.cues ?? '',
          base?.notes ?? '',
          ...(base?.equipment ?? []),
          MOVEMENT_PATTERN_LABELS[ex.movementPattern].label,
          ARM_TYPE_LABELS[ex.armType].label,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [effectiveExercises, query, selectedPattern, selectedArmType, onlyOverrides, onlyCustom, baseById]);

  const resetCreateForm = () => {
    setNewName('');
    setNewPattern('horizontal_push');
    setNewArmType('bent_arm');
    setNewMetricType('reps');
    setNewMuscular(1.0);
    setNewNeural(0.8);
    setNewJoints(createEmptyJointProfile());
    setNewRestMin(120);
    setNewRestMax(180);
    setNewEquipment(['floor']);
    setNewNotes('');
    setFormError(null);
  };

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (trimmed.length < 3) {
      setFormError('Informe um nome com pelo menos 3 caracteres.');
      return;
    }

    addCustomExercise({
      name: trimmed,
      movementPattern: newPattern,
      armType: newArmType,
      metricType: newMetricType,
      muscularStressFactor: newMuscular,
      neuralStressFactor: newNeural,
      jointStressProfile: newJoints,
      recommendedRestMinSeconds: Math.min(newRestMin, newRestMax),
      recommendedRestMaxSeconds: Math.max(newRestMin, newRestMax),
      equipment: newEquipment.length > 0 ? newEquipment : ['floor'],
      notes: newNotes.trim(),
    });

    resetCreateForm();
    setCreateOpen(false);
  };

  const handleToggleNewEquipment = (eqId: string) => {
    setNewEquipment((prev) =>
      prev.includes(eqId) ? prev.filter((x) => x !== eqId) : [...prev, eqId],
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-6">
      {/* === HEADER === */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="font-mono">
              {effectiveExercises.length} exercícios
            </Badge>
            {overrideCount > 0 && (
              <Badge variant="neural" className="font-mono">
                {overrideCount} override{overrideCount === 1 ? '' : 's'}
              </Badge>
            )}
            {customCount > 0 && (
              <Badge variant="brand" className="font-mono">
                {customCount} customizado{customCount === 1 ? '' : 's'}
              </Badge>
            )}
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Biblioteca de Exercícios & Coeficientes
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Explore os coeficientes Muscular, Neural e Articular (7 regiões) ou personalize valores no Modo Avançado.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-1)] px-3 py-1.5">
            <Sliders className="h-3.5 w-3.5 text-[var(--axis-neural-ink)]" />
            <span className="text-xs font-medium text-[var(--text-secondary)]">Modo Avançado</span>
            <Switch
              checked={profile.advancedFatigueMode}
              aria-label="Alternar Modo Avançado de Coeficientes"
              onCheckedChange={(checked) => updateProfile({ advancedFatigueMode: checked })}
            />
          </div>

          <Button
            variant="primary"
            onClick={() => {
              resetCreateForm();
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Novo Exercício
          </Button>
        </div>
      </div>

      {/* === BANNER DO MODO AVANÇADO === */}
      {profile.advancedFatigueMode && (
        <div className="flex flex-col gap-2 rounded-xl border border-[var(--axis-neural)]/45 bg-[var(--axis-neural-bg)]/55 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-xs">
            <SlidersHorizontal className="mt-0.5 h-4 w-4 shrink-0 text-[var(--axis-neural-ink)]" />
            <div>
              <strong className="text-[var(--text-primary)]">
                Modo Avançado ativo — Editor inline de overrides (0.0–2.0) liberado.
              </strong>
              <p className="text-[var(--text-secondary)]">
                Clique em <strong>Ajustar Coeficientes</strong> em qualquer exercício para sobrescrever desgaste Muscular, Neural e das 7 regiões articulares com efeito imediato no motor.
              </p>
            </div>
          </div>
          {overrideCount > 0 && (
            <Button
              size="sm"
              variant="outline"
              onClick={resetAllExerciseOverrides}
              className="shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restaurar Todos ({overrideCount})
            </Button>
          )}
        </div>
      )}

      {/* === FILTROS & BUSCA === */}
      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="grid gap-3 md:grid-cols-[1fr_240px]">
            {/* Search input */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por nome, skill, equipamento ou nota (ex.: planche, argolas, weighted)..."
                className="pl-9 pr-9"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Limpar busca"
                  onClick={() => setQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Movement Pattern select */}
            <Select
              aria-label="Filtrar por padrão de movimento"
              value={selectedPattern}
              onChange={(e) => setSelectedPattern(e.target.value as MovementPattern | 'all')}
            >
              <option value="all">Todos os padrões ({effectiveExercises.length})</option>
              {MOVEMENT_PATTERNS.map((p) => (
                <option key={p} value={p}>
                  {MOVEMENT_PATTERN_LABELS[p].label}
                </option>
              ))}
            </Select>
          </div>

          {/* Arm Type chips + Quick toggles */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por natureza biomecânica">
              <button
                type="button"
                onClick={() => setSelectedArmType('all')}
                className={cn(
                  'rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                  selectedArmType === 'all'
                    ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)] text-[var(--brand-primary)]'
                    : 'border-[var(--border-default)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                )}
              >
                Todos os tipos
              </button>
              {ARM_TYPES.map((arm) => {
                const active = selectedArmType === arm;
                const info = ARM_TYPE_LABELS[arm];
                return (
                  <button
                    key={arm}
                    type="button"
                    onClick={() => setSelectedArmType(active ? 'all' : arm)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                      active
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)] text-[var(--brand-primary)]'
                        : 'border-[var(--border-default)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                    )}
                  >
                    <span className="font-mono font-bold">{info.badge}</span>
                    <span className="hidden sm:inline">{info.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {overrideCount > 0 && (
                <button
                  type="button"
                  onClick={() => setOnlyOverrides((v) => !v)}
                  className={cn(
                    'rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                    onlyOverrides
                      ? 'border-[var(--axis-neural)] bg-[var(--axis-neural-bg)] text-[var(--axis-neural-ink)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)]',
                  )}
                >
                  Com Override ({overrideCount})
                </button>
              )}
              {customCount > 0 && (
                <button
                  type="button"
                  onClick={() => setOnlyCustom((v) => !v)}
                  className={cn(
                    'rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                    onlyCustom
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)] text-[var(--brand-primary)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)]',
                  )}
                >
                  Customizados ({customCount})
                </button>
              )}
              <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                {filteredExercises.length} exibidos
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* === LISTA DE EXERCÍCIOS === */}
      {filteredExercises.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <Search className="h-8 w-8 text-[var(--text-muted)]" />
            <p className="font-display text-base font-semibold text-[var(--text-primary)]">
              Nenhum exercício encontrado
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              Ajuste os filtros ou crie um novo exercício customizado para sua rotina.
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setQuery('');
                setSelectedPattern('all');
                setSelectedArmType('all');
                setOnlyOverrides(false);
                setOnlyCustom(false);
              }}
            >
              Limpar filtros
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filteredExercises.map((ex) => {
            const base = baseById.get(ex.id);
            const isExpanded = expandedOverrideId === ex.id;
            return (
              <ExerciseLibraryCard
                key={ex.id}
                exercise={ex}
                baseExercise={base ?? ex}
                equipment={base?.equipment ?? []}
                jointSensitivityMap={profile.jointSensitivityMap}
                advancedMode={profile.advancedFatigueMode}
                isEditorOpen={isExpanded}
                onToggleEditor={() =>
                  setExpandedOverrideId((prev) => (prev === ex.id ? null : ex.id))
                }
                onUpdateOverride={(patch) => upsertExerciseOverride(ex.id, patch)}
                onResetOverride={() => resetExerciseOverride(ex.id)}
              />
            );
          })}
        </div>
      )}

      {/* === MODAL CRIAR EXERCÍCIO CUSTOMIZADO === */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Criar Exercício Customizado</DialogTitle>
            <DialogDescription>
              Adicione um movimento próprio à biblioteca com seus coeficientes de desgaste nos 3 eixos (0.0–2.0).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateCustom} className="mt-4 space-y-4">
            {formError && (
              <div className="rounded-lg border border-[var(--status-overload)]/45 bg-[var(--status-overload-bg)] px-3 py-2 text-xs text-[var(--status-overload-ink)]">
                {formError}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 sm:col-span-2">
                <span className="micro-label block">Nome do Exercício *</span>
                <Input
                  value={newName}
                  onChange={(e) => {
                    setNewName(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="Ex.: Ring Maltese Lean, Weighted Chin-Up Supinada..."
                  required
                />
              </label>

              <label className="space-y-1">
                <span className="micro-label block">Padrão de Movimento</span>
                <Select
                  value={newPattern}
                  onChange={(e) => setNewPattern(e.target.value as MovementPattern)}
                >
                  {MOVEMENT_PATTERNS.map((p) => (
                    <option key={p} value={p}>
                      {MOVEMENT_PATTERN_LABELS[p].label}
                    </option>
                  ))}
                </Select>
              </label>

              <label className="space-y-1">
                <span className="micro-label block">Natureza (arm_type)</span>
                <Select
                  value={newArmType}
                  onChange={(e) => setNewArmType(e.target.value as ArmType)}
                >
                  {ARM_TYPES.map((a) => (
                    <option key={a} value={a}>
                      {ARM_TYPE_LABELS[a].badge} — {ARM_TYPE_LABELS[a].label}
                    </option>
                  ))}
                </Select>
              </label>

              <label className="space-y-1">
                <span className="micro-label block">Métrica Principal</span>
                <Select
                  value={newMetricType}
                  onChange={(e) => setNewMetricType(e.target.value as MetricType)}
                >
                  {METRIC_TYPES.map((m) => (
                    <option key={m} value={m}>
                      {METRIC_LABELS[m]}
                    </option>
                  ))}
                </Select>
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="micro-label block">Descanso Mín (s)</span>
                  <Input
                    type="number"
                    min={30}
                    max={420}
                    step={15}
                    numeric
                    value={newRestMin}
                    onChange={(e) => setNewRestMin(Number(e.target.value) || 90)}
                  />
                </label>
                <label className="space-y-1">
                  <span className="micro-label block">Descanso Máx (s)</span>
                  <Input
                    type="number"
                    min={30}
                    max={480}
                    step={15}
                    numeric
                    value={newRestMax}
                    onChange={(e) => setNewRestMax(Number(e.target.value) || 180)}
                  />
                </label>
              </div>
            </div>

            {/* Coeficientes Muscular & Neural */}
            <div className="grid gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-1)] p-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--axis-muscular-ink)]">
                    Coeficiente Muscular
                  </span>
                  <span className="font-mono font-bold tabular-nums">{newMuscular.toFixed(2)}</span>
                </div>
                <Slider
                  min={0}
                  max={2}
                  step={0.05}
                  value={newMuscular}
                  tone="muscular"
                  onValueChange={setNewMuscular}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--axis-neural-ink)]">
                    Coeficiente Neural (SNC)
                  </span>
                  <span className="font-mono font-bold tabular-nums">{newNeural.toFixed(2)}</span>
                </div>
                <Slider
                  min={0}
                  max={2}
                  step={0.05}
                  value={newNeural}
                  tone="neural"
                  onValueChange={setNewNeural}
                />
              </div>
            </div>

            {/* 7 Regiões Articulares */}
            <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-1)] p-3.5">
              <span className="micro-label block text-[var(--axis-articular-ink)]">
                Estresse Articular por Região (0.0 – 2.0)
              </span>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {JOINT_REGIONS.map((region) => (
                  <div key={region} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[var(--text-secondary)]">
                        {JOINT_REGION_LABELS[region].label}
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                        {newJoints[region].toFixed(2)}
                      </span>
                    </div>
                    <Slider
                      min={0}
                      max={2}
                      step={0.05}
                      value={newJoints[region]}
                      tone="articular"
                      onValueChange={(v) =>
                        setNewJoints((prev) => ({ ...prev, [region]: v }))
                      }
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Equipamentos */}
            <div className="space-y-1.5">
              <span className="micro-label block">Equipamentos</span>
              <div className="flex flex-wrap gap-1.5">
                {EQUIPMENT_CATALOG.slice(0, 10).map((eq) => {
                  const active = newEquipment.includes(eq.id);
                  return (
                    <button
                      key={eq.id}
                      type="button"
                      onClick={() => handleToggleNewEquipment(eq.id)}
                      className={cn(
                        'rounded-md border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer',
                        active
                          ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)] text-[var(--brand-primary)]'
                          : 'border-[var(--border-default)] bg-[var(--bg-surface-1)] text-[var(--text-muted)]',
                      )}
                    >
                      {eq.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Notas técnicas */}
            <label className="space-y-1 block">
              <span className="micro-label block">Dicas Técnicas / Notas</span>
              <Input
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Ex.: Manter cotovelos travados e protração escapular constante."
              />
            </label>

            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" variant="primary">
                <Plus className="h-4 w-4" />
                Salvar Exercício
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface ExerciseLibraryCardProps {
  exercise: EffectiveExercise;
  baseExercise: ExerciseDefinition;
  equipment: string[];
  jointSensitivityMap: Record<JointRegion, number>;
  advancedMode: boolean;
  isEditorOpen: boolean;
  onToggleEditor: () => void;
  onUpdateOverride: (patch: {
    muscularStressFactor?: number;
    neuralStressFactor?: number;
    jointStressProfile?: Partial<JointStressProfile>;
  }) => void;
  onResetOverride: () => void;
}

function ExerciseLibraryCard({
  exercise,
  baseExercise,
  equipment,
  jointSensitivityMap,
  advancedMode,
  isEditorOpen,
  onToggleEditor,
  onUpdateOverride,
  onResetOverride,
}: ExerciseLibraryCardProps) {
  const activeJoints = useMemo(() => {
    return JOINT_REGIONS.map((region) => ({
      region,
      value: exercise.jointStressProfile[region],
      userSensitivity: jointSensitivityMap[region] ?? 1.0,
    }))
      .filter((item) => item.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [exercise.jointStressProfile, jointSensitivityMap]);

  const patternMeta = MOVEMENT_PATTERN_LABELS[exercise.movementPattern];
  const armMeta = ARM_TYPE_LABELS[exercise.armType];

  return (
    <Card
      className={cn(
        'flex flex-col justify-between transition-colors',
        exercise.hasUserOverride && 'border-[var(--axis-neural)]/55',
      )}
    >
      <CardContent className="space-y-3 p-4">
        {/* Top Row: Name + Badges */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant={ARM_BADGE_VARIANT[exercise.armType]} className="font-mono">
                {armMeta.badge}
              </Badge>
              <Badge variant="outline">{patternMeta.badge}</Badge>
              <Badge variant="secondary">{METRIC_LABELS[exercise.metricType]}</Badge>
              {exercise.userId && <Badge variant="brand">Custom</Badge>}
              {exercise.hasUserOverride && <Badge variant="neural">Override</Badge>}
            </div>
            <h3 className="mt-2 font-display text-base font-semibold leading-snug text-[var(--text-primary)]">
              {exercise.name}
            </h3>
            {exercise.cues && (
              <p className="mt-0.5 line-clamp-2 text-xs text-[var(--text-secondary)]">
                {exercise.cues}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] px-2 py-1 font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
            <Clock className="h-3 w-3 text-[var(--text-muted)]" />
            {formatRestRange(
              exercise.recommendedRestMinSeconds,
              exercise.recommendedRestMaxSeconds,
            )}
          </div>
        </div>

        {/* Coeficientes Muscular e Neural */}
        <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/55 p-2.5">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1 font-medium text-[var(--axis-muscular-ink)]">
                <Dumbbell className="h-3 w-3" />
                Muscular
              </span>
              <span className="font-mono font-bold tabular-nums text-[var(--text-primary)]">
                {exercise.muscularStressFactor.toFixed(2)}
                <span className="text-[10px] font-normal text-[var(--text-muted)]">/2.0</span>
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
              <div
                className="h-full rounded-full bg-[var(--axis-muscular)]"
                style={{ width: `${Math.min(100, (exercise.muscularStressFactor / 2) * 100)}%` }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1 font-medium text-[var(--axis-neural-ink)]">
                <Zap className="h-3 w-3" />
                Neural (SNC)
              </span>
              <span className="font-mono font-bold tabular-nums text-[var(--text-primary)]">
                {exercise.neuralStressFactor.toFixed(2)}
                <span className="text-[10px] font-normal text-[var(--text-muted)]">/2.0</span>
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
              <div
                className="h-full rounded-full bg-[var(--axis-neural)]"
                style={{ width: `${Math.min(100, (exercise.neuralStressFactor / 2) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Regiões Articulares Críticas */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="micro-label flex items-center gap-1 text-[10px]">
              <Activity className="h-3 w-3 text-[var(--axis-articular-ink)]" />
              Regiões Articulares Críticas
            </span>
            {equipment.length > 0 && (
              <span className="truncate text-[10px] text-[var(--text-muted)]">
                {equipment.join(' • ')}
              </span>
            )}
          </div>

          {activeJoints.length === 0 ? (
            <span className="text-xs text-[var(--text-muted)]">Estresse articular mínimo</span>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {activeJoints.slice(0, 5).map(({ region, value, userSensitivity }) => {
                const isUserSensitive = userSensitivity > 1.05;
                return (
                  <span
                    key={region}
                    title={
                      isUserSensitive
                        ? `${JOINT_REGION_LABELS[region].label}: ${value.toFixed(2)} × sua sensibilidade ${userSensitivity.toFixed(2)}×`
                        : `${JOINT_REGION_LABELS[region].label}: coeficiente ${value.toFixed(2)}`
                    }
                    className={cn(
                      'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums',
                      getStressPillStyle(value),
                    )}
                  >
                    <span>{JOINT_REGION_LABELS[region].short}</span>
                    <span>{value.toFixed(2)}</span>
                    {isUserSensitive && (
                      <ShieldAlert
                        className="h-3 w-3 text-[var(--status-warning-ink)]"
                        aria-label="Região sensível no seu perfil"
                      />
                    )}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* === CONTROLES DO MODO AVANÇADO === */}
        {advancedMode && (
          <div className="border-t border-[var(--border-subtle)] pt-2.5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onToggleEditor}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--axis-neural-ink)] hover:underline cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>{isEditorOpen ? 'Fechar editor de override' : 'Ajustar coeficientes (0.0–2.0)'}</span>
                {isEditorOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>

              {exercise.hasUserOverride && (
                <Button size="sm" variant="ghost" onClick={onResetOverride} className="h-7 px-2 text-xs">
                  <RotateCcw className="h-3 w-3" />
                  Restaurar padrão
                </Button>
              )}
            </div>

            {isEditorOpen && (
              <div className="mt-3 space-y-3 rounded-xl border border-[var(--axis-neural)]/35 bg-[var(--bg-surface-2)]/80 p-3">
                {/* Muscular & Neural sliders */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-[var(--axis-muscular-ink)]">Muscular</span>
                      <span className="font-mono font-bold tabular-nums">
                        {exercise.muscularStressFactor.toFixed(2)}
                        {exercise.muscularStressFactor !== baseExercise.muscularStressFactor && (
                          <span className="ml-1 font-normal text-[var(--text-muted)]">
                            (base {baseExercise.muscularStressFactor.toFixed(2)})
                          </span>
                        )}
                      </span>
                    </div>
                    <Slider
                      min={0}
                      max={2}
                      step={0.05}
                      tone="muscular"
                      value={exercise.muscularStressFactor}
                      onValueChange={(v) => onUpdateOverride({ muscularStressFactor: v })}
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-[var(--axis-neural-ink)]">Neural</span>
                      <span className="font-mono font-bold tabular-nums">
                        {exercise.neuralStressFactor.toFixed(2)}
                        {exercise.neuralStressFactor !== baseExercise.neuralStressFactor && (
                          <span className="ml-1 font-normal text-[var(--text-muted)]">
                            (base {baseExercise.neuralStressFactor.toFixed(2)})
                          </span>
                        )}
                      </span>
                    </div>
                    <Slider
                      min={0}
                      max={2}
                      step={0.05}
                      tone="neural"
                      value={exercise.neuralStressFactor}
                      onValueChange={(v) => onUpdateOverride({ neuralStressFactor: v })}
                    />
                  </div>
                </div>

                {/* 7 Joint regions sliders */}
                <div className="space-y-2 border-t border-[var(--border-subtle)] pt-2.5">
                  <span className="micro-label block text-[10px] text-[var(--axis-articular-ink)]">
                    Articulações (0.0–2.0)
                  </span>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {JOINT_REGIONS.map((region) => {
                      const val = exercise.jointStressProfile[region];
                      const baseVal = baseExercise.jointStressProfile[region];
                      const modified = Math.abs(val - baseVal) > 0.001;
                      return (
                        <div key={region} className="space-y-0.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span
                              className={cn(
                                modified
                                  ? 'font-semibold text-[var(--axis-neural-ink)]'
                                  : 'text-[var(--text-secondary)]',
                              )}
                            >
                              {JOINT_REGION_LABELS[region].short}
                            </span>
                            <span className="font-mono tabular-nums text-[var(--text-primary)]">
                              {val.toFixed(2)}
                              {modified && (
                                <span className="ml-1 text-[10px] text-[var(--text-muted)]">
                                  ({baseVal.toFixed(2)})
                                </span>
                              )}
                            </span>
                          </div>
                          <Slider
                            min={0}
                            max={2}
                            step={0.05}
                            tone="articular"
                            value={val}
                            onValueChange={(nextVal) =>
                              onUpdateOverride({
                                jointStressProfile: { [region]: nextVal },
                              })
                            }
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-2">
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Alterações salvas automaticamente no motor.
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!exercise.hasUserOverride}
                    onClick={onResetOverride}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restaurar padrão
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
