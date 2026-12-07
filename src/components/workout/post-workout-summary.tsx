'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  Award,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Dumbbell,
  Flame,
  Home,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Progress, Slider } from '@/components/ui';
import {
  JOINT_REGIONS,
  JOINT_REGION_LABELS,
  SKILL_STATUS_LABELS,
  type DetailedSessionFatigueSummary,
  type JointDiscomfortMap,
  type JointRegion,
} from '@/domain';
import { cn } from '@/lib/utils';
import {
  SFR_TIER_META,
  formatClockMmSs,
  getTopJointUtilization,
  type SkillCelebrationItem,
} from './types';

export interface PostWorkoutSummaryProps {
  phase: 'post_feedback' | 'completed';
  sessionTitle: string;
  elapsedSeconds: number;
  completedSetsCount: number;
  plannedSummary: DetailedSessionFatigueSummary | null;
  actualSummary: DetailedSessionFatigueSummary;
  initialJointDiscomfort: JointDiscomfortMap;
  onSubmitFeedback: (payload: {
    sessionSrpe: number;
    technicalQualityScore: number;
    postJointDiscomfort: JointDiscomfortMap;
    notes: string;
  }) => void;
  onBackToWorkout: () => void;
  celebratedSkills: SkillCelebrationItem[];
  progressedFocusSkills: SkillCelebrationItem[];
  onStartNewWorkout: () => void;
}

const SRPE_VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

const TECH_QUALITY_OPTIONS = [
  { value: 1, label: 'Quebra', hint: 'Compensação alta' },
  { value: 2, label: 'Irregular', hint: 'Oscilação técnica' },
  { value: 3, label: 'Sólida', hint: 'Controle razoável' },
  { value: 4, label: 'Limpa', hint: 'Válida p/ Skills' },
  { value: 5, label: 'Impecável', hint: 'Domínio total' },
] as const;

export function PostWorkoutSummary({
  phase,
  sessionTitle,
  elapsedSeconds,
  completedSetsCount,
  plannedSummary,
  actualSummary,
  initialJointDiscomfort,
  onSubmitFeedback,
  onBackToWorkout,
  celebratedSkills,
  progressedFocusSkills,
  onStartNewWorkout,
}: PostWorkoutSummaryProps) {
  const [sessionSrpe, setSessionSrpe] = useState<number>(8);
  const [technicalQualityScore, setTechnicalQualityScore] = useState<number>(4);
  const [postJointDiscomfort, setPostJointDiscomfort] =
    useState<JointDiscomfortMap>(initialJointDiscomfort);
  const [expandedJoint, setExpandedJoint] = useState<JointRegion | null>(null);
  const [notes, setNotes] = useState<string>('');

  const topJoints = getTopJointUtilization(actualSummary).slice(0, 4);
  const sfrMeta = SFR_TIER_META[actualSummary.sfrZone];

  const handleSetJointPain = (region: JointRegion, value: number) => {
    const clamped = Math.max(0, Math.min(10, Math.round(value)));
    setPostJointDiscomfort((prev) => {
      const next = { ...prev };
      if (clamped === 0) {
        delete next[region];
      } else {
        next[region] = clamped;
      }
      return next;
    });
  };

  const hasNoPostPain = JOINT_REGIONS.every((r) => (postJointDiscomfort[r] ?? 0) === 0);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 pb-24 sm:gap-5">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="micro-label">
            {phase === 'completed' ? 'Sessão Salva no Histórico' : 'Feedback Pós-Treino • 15s'}
          </p>
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
            {phase === 'completed' ? 'Treino Concluído!' : 'Finalizar Sessão'}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {sessionTitle} •{' '}
            <span className="telemetry-value font-semibold text-[var(--text-primary)]">
              {formatClockMmSs(elapsedSeconds)}
            </span>{' '}
            •{' '}
            <span className="telemetry-value font-semibold text-[var(--text-primary)]">
              {completedSetsCount} séries
            </span>
          </p>
        </div>

        {phase === 'post_feedback' && (
          <Button variant="ghost" size="md" onClick={onBackToWorkout}>
            <RotateCcw className="h-4 w-4" />
            Voltar às Séries
          </Button>
        )}
      </div>

      {/* Celebração de Skill Unlock / Mastery (Fase concluída) */}
      {phase === 'completed' && celebratedSkills.length > 0 && (
        <Card className="border-2 border-[var(--brand-primary)] bg-gradient-to-br from-[var(--brand-subtle)] via-[var(--bg-surface-1)] to-[var(--status-safe-bg)]">
          <CardContent className="space-y-4 p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-primary)] text-[var(--text-inverse)] shadow-lg">
                <Trophy className="h-6 w-6" />
              </div>
              <div>
                <Badge variant="brand" className="mb-1">
                  <Sparkles className="h-3.5 w-3.5" />
                  EVOLUÇÃO NA SKILL TREE!
                </Badge>
                <h2 className="font-display text-xl font-bold text-white">
                  {celebratedSkills.some((s) => s.evaluation.newlyMastered)
                    ? 'Nova Habilidade Dominada!'
                    : 'Novas Habilidades Desbloqueadas!'}
                </h2>
              </div>
            </div>

            <div className="space-y-2">
              {celebratedSkills.map(({ node, evaluation }) => (
                <div
                  key={node.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--brand-primary)]/40 bg-black/30 px-4 py-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Award className="h-4 w-4 text-[var(--brand-primary)]" />
                      <span className="font-display text-base font-bold text-white">
                        {node.name}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      {evaluation.bestEvidence?.summaryText ?? node.criteriaSummary}
                    </p>
                  </div>
                  <Badge variant={evaluation.newlyMastered ? 'safe' : 'brand'}>
                    {SKILL_STATUS_LABELS[evaluation.previousStatus]} →{' '}
                    {SKILL_STATUS_LABELS[evaluation.computedStatus]}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Resumo dos 3 Eixos + SFR (Real vs Planejado) */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="h-4 w-4 text-[var(--brand-primary)]" />
              Telemetria Real da Sessão (3 Eixos)
            </CardTitle>
            <div className="flex items-center gap-2">
              <span className="telemetry-value text-sm font-bold text-[var(--text-primary)]">
                SFR {actualSummary.sfr.toFixed(2)}
              </span>
              <Badge variant={sfrMeta.badgeVariant}>{sfrMeta.label}</Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {/* Muscular */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-[var(--axis-muscular-ink)]">
                  <Dumbbell className="h-3.5 w-3.5" />
                  Muscular (MUS)
                </span>
                <span className="telemetry-value font-bold text-[var(--text-primary)]">
                  {Math.round(actualSummary.budgetUtilizationPct.muscular)}%
                </span>
              </div>
              <Progress
                value={actualSummary.budgetUtilizationPct.muscular}
                max={100}
                tone="muscular"
                telemetryMode
              />
              <p className="telemetry-value text-[11px] text-[var(--text-secondary)]">
                Real: {actualSummary.muscularCost.toFixed(1)}
                {plannedSummary ? ` • Plan: ${plannedSummary.muscularCost.toFixed(1)}` : ''}
              </p>
            </div>

            {/* Articular */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-[var(--axis-articular-ink)]">
                  <Activity className="h-3.5 w-3.5" />
                  Articular (ART)
                </span>
                <span className="telemetry-value font-bold text-[var(--text-primary)]">
                  {Math.round(actualSummary.budgetUtilizationPct.articularMax)}%
                </span>
              </div>
              <Progress
                value={actualSummary.budgetUtilizationPct.articularMax}
                max={100}
                tone="articular"
                telemetryMode
              />
              <p className="telemetry-value text-[11px] text-[var(--text-secondary)]">
                Pico:{' '}
                {actualSummary.articularPeakRegion
                  ? JOINT_REGION_LABELS[actualSummary.articularPeakRegion].short
                  : 'Nenhum'}{' '}
                ({actualSummary.articularPeakValue.toFixed(1)})
              </p>
            </div>

            {/* Neural */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-[var(--axis-neural-ink)]">
                  <Zap className="h-3.5 w-3.5" />
                  Neural (SNC)
                </span>
                <span className="telemetry-value font-bold text-[var(--text-primary)]">
                  {Math.round(actualSummary.budgetUtilizationPct.neural)}%
                </span>
              </div>
              <Progress
                value={actualSummary.budgetUtilizationPct.neural}
                max={100}
                tone="neural"
                telemetryMode
              />
              <p className="telemetry-value text-[11px] text-[var(--text-secondary)]">
                Real: {actualSummary.neuralCost.toFixed(1)}
                {plannedSummary ? ` • Plan: ${plannedSummary.neuralCost.toFixed(1)}` : ''}
              </p>
            </div>
          </div>

          {/* Top 4 articulações + Estímulo */}
          <div className="grid grid-cols-2 gap-2 border-t border-[var(--border-subtle)] pt-3 sm:grid-cols-4">
            {topJoints.map((item) => (
              <div
                key={item.region}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-1)] px-3 py-2"
              >
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {JOINT_REGION_LABELS[item.region].short}
                </p>
                <p className="telemetry-value text-sm font-bold text-[var(--text-primary)]">
                  {Math.round(item.pct)}%
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
            <span>
              Séries efetivas:{' '}
              <strong className="telemetry-value text-[var(--text-primary)]">
                {actualSummary.totalEffectiveSets.toFixed(1)}
              </strong>{' '}
              • Straight-Arm:{' '}
              <strong className="telemetry-value text-[var(--axis-articular-ink)]">
                {actualSummary.straightArmEffectiveSets.toFixed(1)}
              </strong>
            </span>
            <span>
              Estímulo total:{' '}
              <strong className="telemetry-value text-[var(--brand-primary)]">
                {actualSummary.totalStimulus.toFixed(1)} UE
              </strong>
            </span>
          </div>
        </CardContent>
      </Card>

      {/* FASE DE FORMULÁRIO PÓS-TREINO (15s) */}
      {phase === 'post_feedback' && (
        <Card>
          <CardContent className="space-y-5 p-4 sm:p-5">
            {/* sRPE da Sessão (1–10) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                  <Flame className="h-4 w-4 text-[var(--status-warning-ink)]" />
                  sRPE da Sessão (Esforço Global 1–10)
                </label>
                <span className="telemetry-value rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-2)] px-2.5 py-0.5 text-base font-bold text-[var(--brand-primary)]">
                  {sessionSrpe}/10
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
                {SRPE_VALUES.map((val) => (
                  <button
                    key={`srpe-${val}`}
                    type="button"
                    onClick={() => setSessionSrpe(val)}
                    className={cn(
                      'h-12 rounded-xl border text-sm font-bold telemetry-value transition-all cursor-pointer',
                      sessionSrpe === val
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-[var(--text-inverse)]'
                        : 'border-[var(--border-default)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]',
                    )}
                  >
                    {val}
                  </button>
                ))}
              </div>
            </div>

            {/* Qualidade Técnica (1–5 canônico) */}
            <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
              <div className="flex items-center justify-between">
                <label className="text-sm font-semibold text-[var(--text-primary)]">
                  Qualidade Técnica Global (1–5)
                </label>
                <Badge variant={technicalQualityScore >= 4 ? 'safe' : 'warning'}>
                  {technicalQualityScore}/5 —{' '}
                  {TECH_QUALITY_OPTIONS.find((o) => o.value === technicalQualityScore)?.label}
                </Badge>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {TECH_QUALITY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setTechnicalQualityScore(opt.value)}
                    className={cn(
                      'flex flex-col items-center justify-center rounded-xl border px-1 py-2.5 text-center transition-all cursor-pointer min-h-[60px]',
                      technicalQualityScore === opt.value
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)] text-[var(--brand-primary)]'
                        : 'border-[var(--border-default)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]',
                    )}
                  >
                    <span className="telemetry-value text-base font-bold">{opt.value}</span>
                    <span className="text-[10px] font-semibold">{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Dor Articular Pós-Treino */}
            <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                  <ShieldAlert className="h-4 w-4 text-[var(--axis-articular-ink)]" />
                  Dor Articular Pós-Treino (0–10)
                </span>
                <span className="text-xs text-[var(--text-secondary)]">
                  ≤ 3/10 libera validação na Skill Tree
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPostJointDiscomfort({});
                    setExpandedJoint(null);
                  }}
                  className={cn(
                    'inline-flex h-11 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold cursor-pointer',
                    hasNoPostPain
                      ? 'border-[var(--status-safe)] bg-[var(--status-safe-bg)] text-[var(--status-safe-ink)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)]',
                  )}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Sem dor (0/10)
                </button>

                {JOINT_REGIONS.map((region) => {
                  const val = postJointDiscomfort[region] ?? 0;
                  return (
                    <button
                      key={`post-joint-${region}`}
                      type="button"
                      onClick={() => {
                        setExpandedJoint((prev) => (prev === region ? null : region));
                        if (val === 0) handleSetJointPain(region, 2);
                      }}
                      className={cn(
                        'inline-flex h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold cursor-pointer',
                        val >= 4
                          ? 'border-[var(--status-overload)] bg-[var(--status-overload-bg)] text-[var(--status-overload-ink)]'
                          : val > 0
                            ? 'border-[var(--status-warning)] bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)]'
                            : 'border-[var(--border-default)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)]',
                      )}
                    >
                      <span>{JOINT_REGION_LABELS[region].short}</span>
                      {val > 0 && <span className="telemetry-value">{val}/10</span>}
                    </button>
                  );
                })}
              </div>

              {expandedJoint && (
                <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-2)] p-3">
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {JOINT_REGION_LABELS[expandedJoint].label}
                    </span>
                    <span className="telemetry-value font-bold text-[var(--text-primary)]">
                      {postJointDiscomfort[expandedJoint] ?? 0}/10
                    </span>
                  </div>
                  <Slider
                    min={0}
                    max={10}
                    step={1}
                    value={postJointDiscomfort[expandedJoint] ?? 0}
                    onValueChange={(v) => handleSetJointPain(expandedJoint, v)}
                    tone={(postJointDiscomfort[expandedJoint] ?? 0) >= 4 ? 'overload' : 'warning'}
                  />
                </div>
              )}
            </div>

            {/* Notas da Sessão */}
            <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-4">
              <label
                htmlFor="post-session-notes"
                className="text-sm font-semibold text-[var(--text-primary)]"
              >
                Notas Técnicas (opcional)
              </label>
              <textarea
                id="post-session-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex.: Protração escapular mais sólida no Planche; aumentar +2.5kg nas barras semana que vem."
                className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-2)] px-3 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
              />
            </div>

            <Button
              variant="primary"
              size="touch"
              className="w-full font-bold shadow-lg"
              onClick={() =>
                onSubmitFeedback({
                  sessionSrpe,
                  technicalQualityScore,
                  postJointDiscomfort,
                  notes,
                })
              }
            >
              <CheckCircle2 className="h-5 w-5" />
              Finalizar, Salvar e Avaliar Skills
            </Button>
          </CardContent>
        </Card>
      )}

      {/* TELA FINAL APÓS SALVAR */}
      {phase === 'completed' && (
        <>
          {/* Progresso em Skills em Foco */}
          {progressedFocusSkills.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Sparkles className="h-4 w-4 text-[var(--brand-primary)]" />
                  Progresso nas Skills em Foco
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {progressedFocusSkills.map(({ node, evaluation }) => (
                  <div
                    key={node.id}
                    className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-2)] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-semibold text-[var(--text-primary)]">
                        {node.name}
                      </span>
                      <span className="telemetry-value text-xs font-bold text-[var(--brand-primary)]">
                        {evaluation.progressPct}%
                      </span>
                    </div>
                    <Progress value={evaluation.progressPct} max={100} tone="brand" size="sm" />
                    <p className="text-xs text-[var(--text-secondary)]">
                      {evaluation.bestEvidence?.summaryText ?? node.criteriaSummary}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Próximos Passos */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <Link
              href="/skills"
              className="flex h-14 items-center justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-1)] px-4 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--brand-primary)]"
            >
              <span className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-[var(--brand-primary)]" />
                Ver Skill Tree
              </span>
              <ChevronRight className="h-4 w-4 text-[var(--text-secondary)]" />
            </Link>

            <Link
              href="/analytics"
              className="flex h-14 items-center justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-1)] px-4 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--brand-primary)]"
            >
              <span className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[var(--axis-muscular-ink)]" />
                Ver Analytics
              </span>
              <ChevronRight className="h-4 w-4 text-[var(--text-secondary)]" />
            </Link>

            <Link
              href="/"
              className="flex h-14 items-center justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-1)] px-4 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--brand-primary)]"
            >
              <span className="flex items-center gap-2">
                <Home className="h-4 w-4 text-[var(--text-secondary)]" />
                Dashboard Hoje
              </span>
              <ChevronRight className="h-4 w-4 text-[var(--text-secondary)]" />
            </Link>
          </div>

          <Button variant="secondary" size="lg" className="h-12 w-full" onClick={onStartNewWorkout}>
            Iniciar Nova Sessão
          </Button>
        </>
      )}
    </div>
  );
}
