'use client';

import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ShieldAlert,
  Sliders,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  JOINT_REGION_LABELS,
  MESOCYCLE_FOCUS_LABELS,
  MOVEMENT_PATTERN_LABELS,
  RESPONSIVENESS_STYLE_LABELS,
  type CalibrationProposal,
  type MesocycleOutcomeSummary,
  type ResponsivenessStyle,
} from '@/domain';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui';
import { cn } from '@/lib/utils';

interface CalibrationCardProps {
  proposal: CalibrationProposal;
  blockSummaries: Array<MesocycleOutcomeSummary & { responsivenessStyle?: ResponsivenessStyle }>;
  comparison: {
    bestPerformingBlockId: string | null;
    lowestJointStressBlockId: string | null;
    recommendedResponsivenessStyle?: ResponsivenessStyle;
    insights: string[];
  };
  applied: boolean;
  onApplyCalibration: () => void;
}

export function CalibrationCard({
  proposal,
  blockSummaries,
  comparison,
  applied,
  onApplyCalibration,
}: CalibrationCardProps) {
  const [showAllPatterns, setShowAllPatterns] = useState(false);

  const changedLandmarks = proposal.landmarkProposals.filter(
    (p) =>
      p.proposed.MEV !== p.current.MEV ||
      p.proposed.MAV_low !== p.current.MAV_low ||
      p.proposed.MAV_high !== p.current.MAV_high ||
      p.proposed.MRV !== p.current.MRV,
  );

  const visibleLandmarks =
    showAllPatterns || changedLandmarks.length === 0
      ? proposal.landmarkProposals
      : changedLandmarks;

  const hasAnyDiff =
    changedLandmarks.length > 0 || proposal.jointSensitivityProposals.length > 0;

  return (
    <Card className="border-[var(--brand-primary)]/45 bg-gradient-to-br from-[var(--bg-surface-1)] via-[var(--bg-surface-1)] to-[#a3e635]/5">
      <CardHeader className="pb-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="brand">
                <Sparkles className="h-3 w-3" />
                Calibração Individual (proposeCalibration)
              </Badge>
              <Badge variant="outline" className="font-mono tabular-nums">
                EfficiencyIndex: {proposal.metricsSummary.efficiencyIndex.toFixed(3)}
              </Badge>
              {comparison.recommendedResponsivenessStyle && (
                <Badge variant="safe">
                  Estilo ideal:{' '}
                  {RESPONSIVENESS_STYLE_LABELS[comparison.recommendedResponsivenessStyle].badge}
                </Badge>
              )}
            </div>
            <CardTitle className="text-xl">O que funciona melhor para você</CardTitle>
            <CardDescription className="max-w-3xl">{proposal.rationale}</CardDescription>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {applied && (
              <Badge variant="safe">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Calibração aplicada ao perfil!
              </Badge>
            )}
            <Button
              variant={applied ? 'safe' : 'primary'}
              size="md"
              onClick={onApplyCalibration}
            >
              <Sliders className="h-4 w-4" />
              {applied ? 'Reaplicar Calibração no Perfil' : 'Aplicar Calibração no Perfil'}
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Metrics Summary Strip */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/70 p-3">
            <span className="micro-label block">EfficiencyIndex</span>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--brand-primary)]">
              {proposal.metricsSummary.efficiencyIndex.toFixed(3)}
            </p>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Progresso ajustado por fadiga & dor
            </p>
          </div>

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/70 p-3">
            <span className="micro-label block">Ganho Acumulado</span>
            <p className="mt-1 flex items-center gap-1 font-mono text-2xl font-bold tabular-nums text-[var(--status-safe-ink)]">
              <TrendingUp className="h-5 w-5" />
              {proposal.metricsSummary.strengthGainPct >= 0 ? '+' : ''}
              {proposal.metricsSummary.strengthGainPct.toFixed(1)}%
            </p>
            <p className="text-[11px] text-[var(--text-secondary)]">Força & holds isométricos</p>
          </div>

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/70 p-3">
            <span className="micro-label block">Prontidão Média</span>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--text-primary)]">
              {proposal.metricsSummary.avgReadiness.toFixed(0)}
              <span className="text-sm font-normal text-[var(--text-muted)]">/100</span>
            </p>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Pico dor: {proposal.metricsSummary.peakJointDiscomfort}/10
            </p>
          </div>

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/70 p-3">
            <span className="micro-label block">SFR Semanal Médio</span>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-cyan-300">
              {proposal.metricsSummary.avgWeeklySfr.toFixed(2)}
            </p>
            <p className="text-[11px] text-[var(--text-secondary)]">
              {hasAnyDiff
                ? `${changedLandmarks.length} marco(s) + ${proposal.jointSensitivityProposals.length} articulação(ões)`
                : 'Marcos atuais validados'}
            </p>
          </div>
        </div>

        {/* Two-column layout: Diff Antes -> Depois + Block Comparison */}
        <div className="grid gap-5 xl:grid-cols-2">
          {/* Diffs Antes -> Depois */}
          <div className="space-y-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-1)] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="micro-label">
                Ajustes Recomendados — Diff Antes → Depois
              </span>
              {changedLandmarks.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllPatterns((v) => !v)}
                  className="text-xs font-medium text-[var(--brand-primary)] hover:underline cursor-pointer"
                >
                  {showAllPatterns
                    ? 'Ver apenas alterados'
                    : `Ver todos (${proposal.landmarkProposals.length})`}
                </button>
              )}
            </div>

            {/* Volume Landmark Diffs */}
            <div className="space-y-2">
              {visibleLandmarks.map((lp) => {
                const isChanged =
                  lp.proposed.MEV !== lp.current.MEV ||
                  lp.proposed.MAV_low !== lp.current.MAV_low ||
                  lp.proposed.MAV_high !== lp.current.MAV_high ||
                  lp.proposed.MRV !== lp.current.MRV;

                return (
                  <div
                    key={lp.pattern}
                    className={cn(
                      'rounded-lg border p-2.5 text-xs',
                      isChanged
                        ? 'border-[var(--brand-primary)]/45 bg-[var(--brand-subtle)]/50'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/40',
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {MOVEMENT_PATTERN_LABELS[lp.pattern].label}
                      </span>
                      <div className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums">
                        <span className="text-[var(--text-secondary)]">
                          {lp.current.MEV}/{lp.current.MAV_low}-{lp.current.MAV_high}/{lp.current.MRV ?? '∞'}
                        </span>
                        <ArrowRight className="h-3 w-3 text-[var(--brand-primary)]" />
                        <span
                          className={cn(
                            'font-bold',
                            isChanged
                              ? 'text-[var(--brand-primary)]'
                              : 'text-[var(--status-safe-ink)]',
                          )}
                        >
                          {lp.proposed.MEV}/{lp.proposed.MAV_low}-{lp.proposed.MAV_high}/
                          {lp.proposed.MRV ?? '∞'}
                        </span>
                      </div>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--text-secondary)]">{lp.rationale}</p>
                  </div>
                );
              })}
            </div>

            {/* Joint Sensitivity Diffs */}
            <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
              <span className="micro-label flex items-center gap-1.5">
                <ShieldAlert className="h-3.5 w-3.5 text-[var(--axis-articular-ink)]" />
                Sensibilidade Articular (S_user)
              </span>
              {proposal.jointSensitivityProposals.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">
                  Nenhuma região com dor recorrente ≥ 4/10 em ≥ 2 semanas. Multiplicadores atuais preservados.
                </p>
              ) : (
                proposal.jointSensitivityProposals.map((jp) => (
                  <div
                    key={jp.region}
                    className="rounded-lg border border-[var(--status-warning)]/45 bg-[var(--status-warning-bg)] p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {JOINT_REGION_LABELS[jp.region].label}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono font-bold tabular-nums text-[var(--status-warning-ink)]">
                        {jp.currentFactor.toFixed(2)}× <ArrowRight className="h-3 w-3" />{' '}
                        {jp.proposedFactor.toFixed(2)}×
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--text-secondary)]">{jp.rationale}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Side-by-side Block Comparison */}
          <div className="space-y-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-1)] p-4">
            <span className="micro-label flex items-center gap-1.5">
              <Award className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
              Comparativo entre Blocos (compareMesocycles)
            </span>

            {blockSummaries.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)]">
                      <th className="pb-2 pr-2 font-medium">Bloco</th>
                      <th className="pb-2 px-2 font-medium">Ganho</th>
                      <th className="pb-2 px-2 font-medium">R_pre</th>
                      <th className="pb-2 px-2 font-medium">Dor ≥ 4</th>
                      <th className="pb-2 pl-2 text-right font-medium">Efficiency</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {blockSummaries.map((blk) => {
                      const isWinner = blk.mesocycleId === comparison.bestPerformingBlockId;
                      return (
                        <tr
                          key={blk.mesocycleId}
                          className={cn(isWinner && 'bg-[var(--brand-subtle)]/35')}
                        >
                          <td className="py-2.5 pr-2">
                            <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                              {isWinner && (
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--brand-primary)]" />
                              )}
                              <span className="truncate max-w-[165px]">{blk.name}</span>
                            </div>
                            <span className="text-[10px] text-[var(--text-muted)]">
                              {MESOCYCLE_FOCUS_LABELS[blk.focus].short} • RPE {blk.avgRpe.toFixed(1)}
                            </span>
                          </td>
                          <td className="px-2 py-2.5 font-mono tabular-nums text-[var(--status-safe-ink)]">
                            +{blk.strengthOrSkillGainPct.toFixed(1)}%
                          </td>
                          <td className="px-2 py-2.5 font-mono tabular-nums text-[var(--text-primary)]">
                            {blk.avgReadiness.toFixed(0)}
                          </td>
                          <td className="px-2 py-2.5 font-mono tabular-nums text-[var(--text-secondary)]">
                            {blk.jointIncidentWeeks} sem
                          </td>
                          <td className="py-2.5 pl-2 text-right font-mono font-bold tabular-nums text-[var(--brand-primary)]">
                            {blk.efficiencyIndex.toFixed(3)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <ul className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
              {comparison.insights.map((insight, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 text-xs text-[var(--text-secondary)]"
                >
                  <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--brand-primary)]" />
                  <span>{insight}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
