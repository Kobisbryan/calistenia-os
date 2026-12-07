'use client';

import React from 'react';
import {
  AlertTriangle,
  Info,
  OctagonAlert,
  Sparkles,
  X,
} from 'lucide-react';
import {
  JOINT_REGION_LABELS,
  type AlertSeverity,
  type PlannerAlert,
} from '@/domain';
import { Badge, Button } from '@/components/ui';
import { cn } from '@/lib/utils';

export interface AlertQuickFixCardProps {
  alert: PlannerAlert;
  onApplyQuickFix: (alert: PlannerAlert) => void;
  onDismiss?: (alertId: string) => void;
}

const SEVERITY_CONFIG: Record<
  AlertSeverity,
  {
    label: string;
    borderLeftClass: string;
    bgClass: string;
    iconClass: string;
    badgeVariant: 'overload' | 'warning' | 'bal';
    Icon: typeof OctagonAlert;
  }
> = {
  critical: {
    label: 'Crítico',
    borderLeftClass: 'border-l-[var(--status-overload)]',
    bgClass: 'bg-[var(--status-overload-bg)]/55 border-[var(--status-overload)]/30',
    iconClass: 'text-[var(--status-overload-ink)]',
    badgeVariant: 'overload',
    Icon: OctagonAlert,
  },
  warning: {
    label: 'Atenção',
    borderLeftClass: 'border-l-[var(--status-warning)]',
    bgClass: 'bg-[var(--status-warning-bg)]/50 border-[var(--status-warning)]/30',
    iconClass: 'text-[var(--status-warning-ink)]',
    badgeVariant: 'warning',
    Icon: AlertTriangle,
  },
  info: {
    label: 'Sugestão',
    borderLeftClass: 'border-l-[#38bdf8]',
    bgClass: 'bg-[#38bdf8]/10 border-[#38bdf8]/30',
    iconClass: 'text-[#38bdf8]',
    badgeVariant: 'bal',
    Icon: Info,
  },
};

const SCOPE_LABELS: Record<PlannerAlert['scope'], string> = {
  exercise: 'Exercício',
  session: 'Sessão',
  microcycle: 'Semana',
  mesocycle: 'Mesociclo',
};

export function AlertQuickFixCard({
  alert,
  onApplyQuickFix,
  onDismiss,
}: AlertQuickFixCardProps) {
  const cfg = SEVERITY_CONFIG[alert.severity];
  const Icon = cfg.Icon;

  return (
    <div
      className={cn(
        'relative rounded-lg border border-l-[3px] p-3 transition-colors',
        cfg.bgClass,
        cfg.borderLeftClass,
      )}
      role="alert"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Icon className={cn('h-4 w-4 shrink-0', cfg.iconClass)} aria-hidden="true" />
          <Badge variant={cfg.badgeVariant} className="uppercase tracking-wider text-[10px]">
            {cfg.label}
          </Badge>
          <Badge variant="outline" className="text-[10px] border-[var(--border-default)]/70">
            {SCOPE_LABELS[alert.scope]}
          </Badge>
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={() => onDismiss(alert.id)}
            aria-label={`Ignorar alerta ${alert.title}`}
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface-3)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <h4 className="mt-1.5 text-sm font-semibold leading-snug text-[var(--text-primary)]">
        {alert.title}
      </h4>
      <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
        {alert.message}
      </p>

      {alert.affectedJoints && alert.affectedJoints.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {alert.affectedJoints.map((joint) => (
            <span
              key={joint}
              className="inline-flex items-center rounded bg-[var(--bg-surface-2)]/90 px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--axis-articular-ink)] border border-[var(--border-subtle)]"
            >
              {JOINT_REGION_LABELS[joint].label}
            </span>
          ))}
        </div>
      )}

      {alert.quickFix && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-subtle)]/60">
          <Button
            size="sm"
            variant={alert.severity === 'critical' ? 'primary' : 'secondary'}
            onClick={() => onApplyQuickFix(alert)}
            className="h-8 text-xs"
            title={alert.quickFix.label}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Aplicar Correção</span>
          </Button>
          <span className="text-[11px] text-[var(--text-secondary)] leading-tight">
            {alert.quickFix.label}
          </span>
        </div>
      )}
    </div>
  );
}
