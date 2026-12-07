'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  CircleDot,
  Crosshair,
  Dumbbell,
  ExternalLink,
  Lock,
  Plus,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ARM_TYPE_LABELS,
  JOINT_REGIONS,
  JOINT_REGION_LABELS,
  MOVEMENT_PATTERN_LABELS,
  SKILL_STATUS_LABELS,
  type ArmType,
  type EffectiveExercise,
  type JointSensitivityMap,
  type SkillEvaluationResult,
  type SkillStatus,
  type UserSkillProgressRecord,
  type WorkoutTemplateDefinition,
} from '@/domain';
import {
  SKILL_BRANCH_META,
  SKILL_NODES_BY_SLUG,
  type SeedSkillNodeDefinition,
} from '@/db/seeds';
import { Badge, Button, Progress, Select } from '@/components/ui';
import { cn } from '@/lib/utils';

export interface EvaluatedSkillEntry {
  node: SeedSkillNodeDefinition;
  exercise: EffectiveExercise | undefined;
  evaluation: SkillEvaluationResult;
  stored: UserSkillProgressRecord | undefined;
  displayStatus: SkillStatus;
  displayProgressPct: number;
  bestEvidenceText: string | null;
}

interface SkillDetailPanelProps {
  entry: EvaluatedSkillEntry;
  allEntriesById: Record<string, EvaluatedSkillEntry>;
  jointSensitivityMap: JointSensitivityMap;
  focusCount: number;
  straightArmFocusCount: number;
  templates: WorkoutTemplateDefinition[];
  onSelectNode: (nodeId: string) => void;
  onSetFocus: (nodeId: string, isFocus: boolean) => void;
  onToggleMastered: (nodeId: string, mastered: boolean) => void;
  onLinkToTemplate: (templateId: string, node: SeedSkillNodeDefinition, exercise: EffectiveExercise) => void;
  onClose: () => void;
}

const ARM_BADGE_VARIANT: Record<ArmType, 'sa' | 'ba' | 'exp' | 'bal'> = {
  straight_arm: 'sa',
  bent_arm: 'ba',
  explosive: 'exp',
  balance: 'bal',
};

function formatJointStressTier(value: number): { label: string; tone: 'safe' | 'warning' | 'overload' | 'articular' } {
  if (value >= 1.5) return { label: 'Muito Alto', tone: 'overload' };
  if (value >= 1.0) return { label: 'Alto', tone: 'warning' };
  if (value >= 0.5) return { label: 'Moderado', tone: 'articular' };
  return { label: 'Leve', tone: 'safe' };
}

function getStatusIcon(status: SkillStatus) {
  switch (status) {
    case 'mastered':
      return <CheckCircle2 className="h-4 w-4 text-emerald-400" />;
    case 'in_focus':
      return <Crosshair className="h-4 w-4 text-[#a3e635]" />;
    case 'available':
      return <CircleDot className="h-4 w-4 text-cyan-400" />;
    default:
      return <Lock className="h-4 w-4 text-[var(--text-muted)]" />;
  }
}

export function SkillDetailPanel({
  entry,
  allEntriesById,
  jointSensitivityMap,
  focusCount,
  straightArmFocusCount,
  templates,
  onSelectNode,
  onSetFocus,
  onToggleMastered,
  onLinkToTemplate,
  onClose,
}: SkillDetailPanelProps) {
  const { node, exercise, evaluation, stored, displayStatus, displayProgressPct, bestEvidenceText } =
    entry;

  const [confirmOverride, setConfirmOverride] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(templates[0]?.id ?? '');
  const [linkedToast, setLinkedToast] = useState<string | null>(null);

  const branchMeta = SKILL_BRANCH_META[node.branch];

  const jointEntries = useMemo(() => {
    if (!exercise) return [];
    return JOINT_REGIONS.map((region) => {
      const baseStress = exercise.jointStressProfile[region] ?? 0;
      const sensitivity = jointSensitivityMap[region] ?? 1.0;
      const effectiveStress = baseStress * sensitivity;
      return { region, baseStress, sensitivity, effectiveStress };
    })
      .filter((item) => item.baseStress > 0)
      .sort((a, b) => b.effectiveStress - a.effectiveStress);
  }, [exercise, jointSensitivityMap]);

  const sensitiveWarnings = useMemo(
    () => jointEntries.filter((j) => j.sensitivity >= 1.25 && j.baseStress >= 0.8),
    [jointEntries],
  );

  const strictPrerequisites = useMemo(
    () =>
      node.strictPrerequisiteIds
        .map((id) => allEntriesById[id])
        .filter((item): item is EvaluatedSkillEntry => Boolean(item)),
    [node.strictPrerequisiteIds, allEntriesById],
  );

  const recommendedPrerequisites = useMemo(
    () =>
      node.recommendedPrerequisiteSlugs
        .map((slug) => {
          const ref = SKILL_NODES_BY_SLUG[slug];
          return ref ? allEntriesById[ref.id] : undefined;
        })
        .filter((item): item is EvaluatedSkillEntry => Boolean(item)),
    [node.recommendedPrerequisiteSlugs, allEntriesById],
  );

  const unlocksNext = useMemo(
    () =>
      Object.values(allEntriesById).filter((candidate) =>
        candidate.node.strictPrerequisiteIds.includes(node.id),
      ),
    [allEntriesById, node.id],
  );

  const isCurrentlyFocus = displayStatus === 'in_focus' || Boolean(stored?.isPriorityFocus);
  const isCurrentlyMastered = displayStatus === 'mastered';
  const isLocked = displayStatus === 'locked';
  const wouldExceedFocusLimit = !isCurrentlyFocus && focusCount >= 3;
  const wouldExceedSaLimit =
    !isCurrentlyFocus && exercise?.armType === 'straight_arm' && straightArmFocusCount >= 2;

  const criteria = node.unlockCriteria;
  const requiredSessions = criteria.requiredSessionsCount ?? 2;
  const windowDays = criteria.windowDays ?? 14;
  const maxPain = criteria.maxJointDiscomfort ?? 3;
  const requireCleanForm = criteria.requireCleanForm ?? true;

  const handleLinkToWorkout = () => {
    if (!exercise || !selectedTemplateId) return;
    onLinkToTemplate(selectedTemplateId, node, exercise);
    const tpl = templates.find((t) => t.id === selectedTemplateId);
    setLinkedToast(`Inserido no Slot #1 de "${tpl?.name ?? 'Rotina'}"`);
    window.setTimeout(() => setLinkedToast(null), 4000);
  };

  return (
    <aside
      aria-label={`Detalhes da habilidade ${node.name}`}
      className="flex h-full flex-col overflow-hidden rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-1)]"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/70 p-4">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface-1)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: branchMeta.accentColor }}
              />
              {branchMeta.shortLabel} • Tier {node.tier}
            </span>
            {exercise && (
              <Badge variant={ARM_BADGE_VARIANT[exercise.armType]}>
                {ARM_TYPE_LABELS[exercise.armType].badge} — {ARM_TYPE_LABELS[exercise.armType].label}
              </Badge>
            )}
          </div>

          <h2 className="font-display text-lg font-bold leading-snug text-[var(--text-primary)]">
            {node.name}
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={
                displayStatus === 'mastered'
                  ? 'safe'
                  : displayStatus === 'in_focus'
                    ? 'brand'
                    : displayStatus === 'available'
                      ? 'bal'
                      : 'secondary'
              }
            >
              {getStatusIcon(displayStatus)}
              {SKILL_STATUS_LABELS[displayStatus]}
              {stored?.manualOverrideMastered ? ' (Override)' : ''}
            </Badge>
            {evaluation.newlyMastered && (
              <Badge variant="safe">
                <Sparkles className="h-3 w-3" /> Recém-desbloqueada via SetLogs
              </Badge>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar painel de detalhes"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-3)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {/* Description */}
        {node.description && (
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            {node.description}
          </p>
        )}

        {/* Linked exercise */}
        <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/60 p-3">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="micro-label flex items-center gap-1.5">
              <Dumbbell className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
              Exercício Vinculado
            </span>
            {exercise && (
              <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                Descanso {Math.round(exercise.recommendedRestMinSeconds / 60)}–
                {Math.round(exercise.recommendedRestMaxSeconds / 60)} min
              </span>
            )}
          </div>
          {exercise ? (
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[var(--text-primary)]">{exercise.name}</p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                <span>{MOVEMENT_PATTERN_LABELS[exercise.movementPattern].label}</span>
                <span>•</span>
                <span className="font-mono tabular-nums">
                  MUS {exercise.muscularStressFactor.toFixed(1)} | SNC {exercise.neuralStressFactor.toFixed(1)}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[var(--text-muted)]">Exercício não mapeado ({node.exerciseSlug})</p>
          )}
        </section>

        {/* Mastery criteria + Progress */}
        <section className="space-y-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/60 p-3">
          <div className="flex items-center justify-between">
            <span className="micro-label">Critérios Objetivos de Domínio</span>
            <span className="font-mono text-xs font-bold tabular-nums text-[var(--brand-primary)]">
              {displayStatus === 'mastered' ? '100%' : `${Math.round(displayProgressPct)}%`}
            </span>
          </div>

          <p className="text-sm font-medium text-[var(--text-primary)]">{node.criteriaSummary}</p>

          <Progress
            value={displayStatus === 'mastered' ? 100 : displayProgressPct}
            tone={
              displayStatus === 'mastered'
                ? 'safe'
                : displayStatus === 'in_focus'
                  ? 'brand'
                  : 'articular'
            }
          />

          {bestEvidenceText && (
            <p className="font-mono text-xs text-[var(--text-secondary)]">
              Evidência recente: <span className="text-[var(--text-primary)]">{bestEvidenceText}</span>
            </p>
          )}

          {/* Guardrails chips */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            <Badge variant="outline" className="font-mono text-[10px]">
              {requiredSessions} sessões em {windowDays} dias
            </Badge>
            {requireCleanForm && (
              <Badge variant="outline" className="font-mono text-[10px]">
                Forma: clean
              </Badge>
            )}
            <Badge variant="outline" className="font-mono text-[10px]">
              Dor articular ≤ {maxPain}/10
            </Badge>
          </div>

          {node.mobilityPrereqNote && (
            <p className="border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--text-secondary)]">
              <strong className="text-[var(--text-primary)]">Mobilidade / Tendão:</strong>{' '}
              {node.mobilityPrereqNote}
            </p>
          )}
        </section>

        {/* Joint Regions Required */}
        <section className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/60 p-3">
          <div className="flex items-center justify-between">
            <span className="micro-label flex items-center gap-1.5">
              <ShieldAlert className="h-3.5 w-3.5 text-[var(--axis-articular-ink)]" />
              Regiões Articulares Exigidas
            </span>
            <span className="text-[11px] text-[var(--text-muted)]">Estresse × S_user</span>
          </div>

          {jointEntries.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">Baixo estresse articular direto.</p>
          ) : (
            <div className="space-y-2">
              {jointEntries.map(({ region, baseStress, sensitivity, effectiveStress }) => {
                const tier = formatJointStressTier(effectiveStress);
                const pct = Math.min(100, Math.round((effectiveStress / 2.2) * 100));
                return (
                  <div key={region} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 text-[var(--text-primary)]">
                        {JOINT_REGION_LABELS[region].label}
                        {sensitivity >= 1.25 && (
                          <Badge
                            variant={sensitivity >= 1.5 ? 'overload' : 'warning'}
                            className="px-1.5 py-0 text-[10px] font-mono"
                          >
                            {sensitivity.toFixed(2)}×
                          </Badge>
                        )}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
                        {baseStress.toFixed(1)} → {effectiveStress.toFixed(2)} ({tier.label})
                      </span>
                    </div>
                    <Progress value={pct} tone={tier.tone} size="sm" />
                  </div>
                );
              })}
            </div>
          )}

          {sensitiveWarnings.length > 0 && (
            <div className="mt-2 flex items-start gap-2 rounded-md border border-[var(--status-warning)]/40 bg-[var(--status-warning-bg)] p-2 text-[11px] text-[var(--status-warning-ink)]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Atenção: seu perfil marca{' '}
                <strong>
                  {sensitiveWarnings
                    .map((w) => `${JOINT_REGION_LABELS[w.region].label} (${w.sensitivity.toFixed(2)}×)`)
                    .join(', ')}
                </strong>{' '}
                como sensível/protegida. Respeite ≥ 48h entre sessões pesadas.
              </span>
            </div>
          )}
        </section>

        {/* Prerequisites */}
        <section className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/60 p-3">
          <span className="micro-label">Pré-Requisitos Estritos ({strictPrerequisites.length})</span>
          {strictPrerequisites.length === 0 ? (
            <p className="text-xs text-[var(--status-safe-ink)]">
              Nó inicial do ramo — sem pré-requisitos estritos.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {strictPrerequisites.map((prereq) => (
                <li key={prereq.node.id}>
                  <button
                    type="button"
                    onClick={() => onSelectNode(prereq.node.id)}
                    className="flex w-full items-center justify-between gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-1)] px-2.5 py-2 text-left text-xs transition-colors hover:border-[var(--border-strong)] cursor-pointer"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {getStatusIcon(prereq.displayStatus)}
                      <span className="truncate font-medium text-[var(--text-primary)]">
                        {prereq.node.name}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-[var(--text-secondary)]">
                      {SKILL_STATUS_LABELS[prereq.displayStatus]}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {recommendedPrerequisites.length > 0 && (
            <div className="pt-2">
              <span className="micro-label text-[10px]">Recomendados (Tendão / Transferência)</span>
              <ul className="mt-1.5 space-y-1">
                {recommendedPrerequisites.map((rec) => (
                  <li key={rec.node.id}>
                    <button
                      type="button"
                      onClick={() => onSelectNode(rec.node.id)}
                      className="flex w-full items-center justify-between gap-2 rounded-md border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface-1)]/60 px-2.5 py-1.5 text-left text-xs transition-colors hover:border-[var(--border-strong)] cursor-pointer"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        {getStatusIcon(rec.displayStatus)}
                        <span className="truncate text-[var(--text-secondary)]">{rec.node.name}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-[var(--text-muted)]">
                        {SKILL_STATUS_LABELS[rec.displayStatus]}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {unlocksNext.length > 0 && (
            <div className="border-t border-[var(--border-subtle)] pt-2">
              <span className="micro-label text-[10px]">Desbloqueia a Seguir</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {unlocksNext.map((child) => (
                  <button
                    key={child.node.id}
                    type="button"
                    onClick={() => onSelectNode(child.node.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface-1)] px-2 py-1 text-[11px] text-[var(--text-secondary)] transition-colors hover:border-[var(--brand-primary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <ArrowRight className="h-3 w-3" />
                    {child.node.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Link directly to workout template */}
        {exercise && templates.length > 0 && (
          <section className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/60 p-3">
            <span className="micro-label">Vincular ao Montador (Slot #1 — SNC Fresco)</span>
            <div className="flex items-center gap-2">
              <Select
                aria-label="Escolher rotina para vincular skill"
                value={selectedTemplateId}
                onChange={(e) => setSelectedTemplateId(e.target.value)}
                options={templates.map((tpl) => ({
                  value: tpl.id,
                  label: tpl.name,
                }))}
              />
              <Button
                variant="secondary"
                size="sm"
                onClick={handleLinkToWorkout}
                className="shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                Inserir
              </Button>
            </div>
            {linkedToast && (
              <div className="flex items-center justify-between gap-2 rounded-md border border-[var(--status-safe)]/40 bg-[var(--status-safe-bg)] px-2.5 py-1.5 text-xs text-[var(--status-safe-ink)]">
                <span>{linkedToast}</span>
                <Link
                  href="/builder"
                  className="inline-flex items-center gap-1 font-semibold underline underline-offset-2"
                >
                  Abrir <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
            )}
          </section>
        )}
      </div>

      {/* Footer Actions persisted to store */}
      <div className="space-y-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/80 p-4">
        {(wouldExceedFocusLimit || wouldExceedSaLimit) && !isLocked && !isCurrentlyMastered && (
          <div className="flex items-start gap-2 rounded-md border border-[var(--status-warning)]/40 bg-[var(--status-warning-bg)] p-2 text-[11px] text-[var(--status-warning-ink)]">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              {wouldExceedSaLimit
                ? `Você já possui ${straightArmFocusCount} skills Straight-Arm em foco. Adicionar outra pode sobrecarregar bíceps distal/ombro.`
                : `Você já possui ${focusCount} skills em foco simultâneo (recomendado ≤ 3 para foco neural).`}
            </span>
          </div>
        )}

        <Button
          variant={isCurrentlyFocus ? 'secondary' : 'primary'}
          className="w-full"
          disabled={isLocked || isCurrentlyMastered}
          onClick={() => onSetFocus(node.id, !isCurrentlyFocus)}
        >
          <Crosshair className="h-4 w-4" />
          {isLocked
            ? 'Bloqueada (conclua pré-requisitos)'
            : isCurrentlyMastered
              ? 'Skill já Dominada'
              : isCurrentlyFocus
                ? 'Remover de Foco Atual'
                : 'Definir como Foco Atual'}
        </Button>

        {!confirmOverride ? (
          <Button
            variant={isCurrentlyMastered ? 'outline' : 'secondary'}
            size="sm"
            className="w-full"
            onClick={() => setConfirmOverride(true)}
          >
            <Award className="h-3.5 w-3.5" />
            {isCurrentlyMastered
              ? 'Remover Domínio (Reverter Status)'
              : 'Override Manual: Marcar como Dominada'}
          </Button>
        ) : (
          <div className="space-y-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-1)] p-2.5">
            <p className="text-[11px] text-[var(--text-secondary)]">
              {isCurrentlyMastered
                ? 'Reverter esta skill para avaliação automática? Dependentes bloqueados podem ser trancados novamente.'
                : 'Confirmar override manual? Isso desbloqueia imediatamente as progressões dependentes no grafo.'}
            </p>
            <div className="flex gap-2">
              <Button
                variant={isCurrentlyMastered ? 'destructive' : 'safe'}
                size="sm"
                className="flex-1"
                onClick={() => {
                  onToggleMastered(node.id, !isCurrentlyMastered);
                  setConfirmOverride(false);
                }}
              >
                Confirmar
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setConfirmOverride(false)}
              >
                Cancelar
              </Button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
