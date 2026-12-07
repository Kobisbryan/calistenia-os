import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide transition-colors select-none whitespace-nowrap',
  {
    variants: {
      variant: {
        default:
          'border-[var(--border-default)] bg-[var(--bg-surface-2)] text-[var(--text-primary)]',
        secondary:
          'border-[var(--border-subtle)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)]',
        outline:
          'border-[var(--border-default)] bg-transparent text-[var(--text-secondary)]',
        brand:
          'border-[var(--brand-primary)]/40 bg-[var(--brand-subtle)] text-[var(--brand-primary)]',
        // Semáforo
        safe:
          'border-[var(--status-safe)]/40 bg-[var(--status-safe-bg)] text-[var(--status-safe-ink)]',
        warning:
          'border-[var(--status-warning)]/40 bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)]',
        overload:
          'border-[var(--status-overload)]/40 bg-[var(--status-overload-bg)] text-[var(--status-overload-ink)]',
        // 3 Eixos
        muscular:
          'border-[var(--axis-muscular)]/40 bg-[var(--axis-muscular-bg)] text-[var(--axis-muscular-ink)]',
        articular:
          'border-[var(--axis-articular)]/40 bg-[var(--axis-articular-bg)] text-[var(--axis-articular-ink)]',
        neural:
          'border-[var(--axis-neural)]/40 bg-[var(--axis-neural-bg)] text-[var(--axis-neural-ink)]',
        // Natureza (arm_type)
        sa: 'border-[var(--arm-sa-border)] bg-[var(--arm-sa-bg)] text-[var(--arm-sa-ink)]',
        ba: 'border-[var(--arm-ba-border)] bg-[var(--arm-ba-bg)] text-[var(--arm-ba-ink)]',
        exp: 'border-[var(--arm-exp-border)] bg-[var(--arm-exp-bg)] text-[var(--arm-exp-ink)]',
        bal: 'border-[var(--arm-bal-border)] bg-[var(--arm-bal-bg)] text-[var(--arm-bal-ink)]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
