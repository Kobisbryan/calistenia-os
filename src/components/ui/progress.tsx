import * as React from 'react';
import { cn } from '@/lib/utils';

export type ProgressTone =
  | 'brand'
  | 'muscular'
  | 'articular'
  | 'neural'
  | 'safe'
  | 'warning'
  | 'overload';

const FILL_CLASSES: Record<ProgressTone, string> = {
  brand: 'bg-[var(--brand-primary)]',
  muscular: 'bg-[var(--axis-muscular)]',
  articular: 'bg-[var(--axis-articular)]',
  neural: 'bg-[var(--axis-neural)]',
  safe: 'bg-[var(--status-safe)]',
  warning: 'bg-[var(--status-warning)]',
  overload: 'bg-[var(--status-overload)]',
};

export interface ProgressMarker {
  /** Posição percentual (0 a 100) ao longo do trilho */
  positionPct: number;
  label?: string;
  colorClassName?: string;
}

export interface ProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number;
  max?: number;
  tone?: ProgressTone;
  size?: 'sm' | 'md' | 'lg';
  /** Destaca automaticamente alerta (>=80%) e padrão listrado (>100%) conforme 04 Seção 2.4 */
  telemetryMode?: boolean;
  markers?: ProgressMarker[];
}

export const Progress = React.forwardRef<HTMLDivElement, ProgressProps>(
  (
    {
      className,
      value,
      max = 100,
      tone = 'brand',
      size = 'md',
      telemetryMode = false,
      markers,
      ...props
    },
    ref
  ) => {
    const safeMax = max > 0 ? max : 100;
    const ratioPct = (value / safeMax) * 100;
    const clampedPct = Math.max(0, Math.min(100, ratioPct));
    const isOverload = telemetryMode && ratioPct > 100;
    const isWarning = telemetryMode && ratioPct >= 80 && ratioPct <= 100;

    const heightClass =
      size === 'sm' ? 'h-1.5' : size === 'lg' ? 'h-2.5' : 'h-2';

    return (
      <div
        ref={ref}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={Math.round(value)}
        className={cn(
          'relative w-full overflow-hidden rounded-full bg-[var(--border-subtle)]',
          heightClass,
          className
        )}
        {...props}
      >
        <div
          className={cn(
            'h-full rounded-full transition-all duration-200',
            isOverload
              ? 'bg-overload-stripes'
              : FILL_CLASSES[tone],
            isWarning && 'ring-1 ring-inset ring-[var(--status-warning)]'
          )}
          style={{ width: `${clampedPct}%` }}
        />
        {markers?.map((marker, idx) => (
          <span
            key={idx}
            title={marker.label}
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute top-0 bottom-0 w-0.5',
              marker.colorClassName ?? 'bg-[var(--text-primary)]/70'
            )}
            style={{
              left: `${Math.max(0, Math.min(100, marker.positionPct))}%`,
            }}
          />
        ))}
      </div>
    );
  }
);
Progress.displayName = 'Progress';
