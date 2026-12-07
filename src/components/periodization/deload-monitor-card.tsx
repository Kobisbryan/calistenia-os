'use client';

import React from 'react';
import {
  Activity,
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  OctagonAlert,
  ShieldAlert,
} from 'lucide-react';
import type { DeloadRecommendation, DeloadTriggerRule } from '@/domain';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Progress } from '@/components/ui';
import { cn } from '@/lib/utils';

interface DeloadMonitorCardProps {
  recommendation: DeloadRecommendation;
  activeMesocycleName: string | null;
  onInsertDeloadWeek: () => void;
  deloadInsertedFeedback: boolean;
}

interface CriterionMeta {
  rule: DeloadTriggerRule;
  label: string;
  weight: string;
  detail: string;
}

const SIX_OBJECTIVE_CRITERIA: CriterionMeta[] = [
  {
    rule: 'readiness_drop_streak',
    label: 'Queda de Prontidão (R_pre)',
    weight: '+30 pts',
    detail: '3 quedas consecutivas ou R_pre médio < 60',
  },
  {
    rule: 'performance_regression',
    label: 'Regressão de Performance',
    weight: '+30 pts',
    detail: 'Queda de força/hold ≥ 5% vs. semana anterior',
  },
  {
    rule: 'joint_pain_escalation',
    label: 'Escalada de Dor Articular',
    weight: '+35 pts',
    detail: 'Pico ≥ 4/10 ou subida ≥ +2.0 vs. Semana 1',
  },
  {
    rule: 'mrv_or_cap_overload',
    label: 'Sobrecarga MRV / Tetos',
    weight: '+25 pts',
    detail: '≥ 2 padrões acima do MRV ou teto > 105% por 2 sem',
  },
  {
    rule: 'tech_quality_or_srpe_divergence',
    label: 'Degradação Técnica / ΔsRPE',
    weight: '+20 pts',
    detail: 'Qualidade técnica ≤ 2/5 ou ΔsRPE ≥ +1.5',
  },
  {
    rule: 'accumulation_duration',
    label: 'Duração sem Deload',
    weight: '+15 pts',
    detail: '≥ 6 sem acumulando (ou ≥ 4 sem em LV-HI)',
  },
];

export function DeloadMonitorCard({
  recommendation,
  activeMesocycleName,
  onInsertDeloadWeek,
  deloadInsertedFeedback,
}: DeloadMonitorCardProps) {
  const { deloadScore, shouldDeload, urgency, triggeredRules, recommendedProtocol, explanation } =
    recommendation;

  const triggeredSet = new Set(triggeredRules);
  const hasAcutePainOverride = triggeredSet.has('acute_joint_pain_override');

  const urgencyBadge =
    urgency === 'active_deload' ? (
      <Badge variant="overload">
        <OctagonAlert className="h-3.5 w-3.5" />
        Deload Recomendado
      </Badge>
    ) : urgency === 'preventive_amber' ? (
      <Badge variant="warning">
        <AlertTriangle className="h-3.5 w-3.5" />
        Atenção Preventiva
      </Badge>
    ) : (
      <Badge variant="safe">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Seguro • Prosseguir
      </Badge>
    );

  const tone =
    urgency === 'active_deload'
      ? 'overload'
      : urgency === 'preventive_amber'
        ? 'warning'
        : 'safe';

  return (
    <Card
      className={cn(
        'border-l-4',
        urgency === 'active_deload' && 'border-l-[var(--status-overload)]',
        urgency === 'preventive_amber' && 'border-l-[var(--status-warning)]',
        urgency === 'none' && 'border-l-[var(--status-safe)]',
      )}
    >
      <CardHeader className="pb-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="micro-label flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5 text-[var(--axis-articular-ink)]" />
                Monitor Reativo de Deload (evaluateDeloadNeed)
              </span>
              {urgencyBadge}
            </div>
            <CardTitle className="text-lg">
              DeloadScore:{' '}
              <span
                className={cn(
                  'font-mono text-2xl font-bold tabular-nums',
                  urgency === 'active_deload' && 'text-[var(--status-overload-ink)]',
                  urgency === 'preventive_amber' && 'text-[var(--status-warning-ink)]',
                  urgency === 'none' && 'text-[var(--status-safe-ink)]',
                )}
              >
                {deloadScore}
              </span>
              <span className="font-mono text-sm font-medium text-[var(--text-muted)]"> / 100</span>
            </CardTitle>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {deloadInsertedFeedback && (
              <Badge variant="safe">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Semana de Deload adicionada!
              </Badge>
            )}
            <Button
              variant={shouldDeload ? 'primary' : urgency === 'preventive_amber' ? 'warning' : 'secondary'}
              size="sm"
              disabled={!activeMesocycleName}
              onClick={onInsertDeloadWeek}
            >
              <CalendarPlus className="h-4 w-4" />
              Inserir Semana de Deload
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Progress bar with thresholds at 35 (amber) and 60 (deload) */}
        <div className="space-y-1.5">
          <Progress
            value={deloadScore}
            max={100}
            tone={tone}
            size="lg"
            markers={[
              { positionPct: 35, label: 'Alerta preventivo (35)', colorClassName: 'bg-amber-400' },
              { positionPct: 60, label: 'Limiar de Deload (60)', colorClassName: 'bg-red-400' },
            ]}
          />
          <div className="flex items-center justify-between font-mono text-[11px] text-[var(--text-muted)]">
            <span>0 • Estável</span>
            <span>35 • Preventivo</span>
            <span>60+ • Deload Ativo</span>
            <span>100</span>
          </div>
        </div>

        <p className="text-sm text-[var(--text-secondary)]">{explanation}</p>

        {hasAcutePainOverride && (
          <div className="flex items-start gap-2 rounded-lg border border-[var(--status-overload)]/50 bg-[var(--status-overload-bg)] p-3 text-xs text-[var(--status-overload-ink)]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <strong>Override de Segurança Ativado:</strong> Dor articular persistente ≥ 6/10 detectada.
              Recomenda-se inserção imediata de semana de Deload e pausa em cargas Straight-Arm pesadas.
            </div>
          </div>
        )}

        {/* 6 Objective Criteria Checklist */}
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {SIX_OBJECTIVE_CRITERIA.map((item) => {
            const active = triggeredSet.has(item.rule);
            return (
              <div
                key={item.rule}
                className={cn(
                  'rounded-lg border p-2.5 transition-colors',
                  active
                    ? 'border-[var(--status-warning)]/60 bg-[var(--status-warning-bg)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/50',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    {active ? (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--status-warning-ink)]" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--status-safe-ink)]" />
                    )}
                    {item.label}
                  </span>
                  <span
                    className={cn(
                      'shrink-0 font-mono text-[11px] font-semibold tabular-nums',
                      active
                        ? 'text-[var(--status-warning-ink)]'
                        : 'text-[var(--text-muted)]',
                    )}
                  >
                    {item.weight}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[var(--text-secondary)]">{item.detail}</p>
              </div>
            );
          })}
        </div>

        {/* Recommended Protocol Summary */}
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/60 px-3 py-2 text-xs">
          <span className="micro-label mr-1">Protocolo Sugerido:</span>
          <Badge variant="outline" className="font-mono">
            {recommendedProtocol.durationDays} dias
          </Badge>
          <Badge variant="outline" className="font-mono">
            -{recommendedProtocol.volumeReductionPct}% volume
          </Badge>
          <Badge variant="outline" className="font-mono">
            Teto RPE ≤ {recommendedProtocol.maxRpeCap.toFixed(1)}
          </Badge>
          {recommendedProtocol.pauseStraightArmHeavy && (
            <Badge variant="sa">Pausa em SA pesado</Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
