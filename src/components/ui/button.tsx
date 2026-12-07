'use client';

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)] disabled:pointer-events-none disabled:opacity-50 cursor-pointer select-none',
  {
    variants: {
      variant: {
        primary:
          'bg-[var(--brand-primary)] text-[var(--text-inverse)] font-semibold hover:bg-[var(--brand-hover)] active:bg-[var(--brand-active)]',
        default:
          'bg-[var(--brand-primary)] text-[var(--text-inverse)] font-semibold hover:bg-[var(--brand-hover)] active:bg-[var(--brand-active)]',
        secondary:
          'bg-[var(--bg-surface-2)] text-[var(--text-primary)] border border-[var(--border-default)] hover:bg-[var(--bg-surface-3)] hover:border-[var(--border-strong)]',
        outline:
          'bg-transparent text-[var(--text-primary)] border border-[var(--border-default)] hover:bg-[var(--bg-surface-2)] hover:border-[var(--border-strong)]',
        ghost:
          'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-surface-2)] hover:text-[var(--text-primary)]',
        destructive:
          'bg-[var(--status-overload-bg)] text-[var(--status-overload-ink)] border border-[var(--status-overload)]/40 hover:bg-[var(--status-overload)]/25',
        warning:
          'bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)] border border-[var(--status-warning)]/40 hover:bg-[var(--status-warning)]/25',
        safe:
          'bg-[var(--status-safe-bg)] text-[var(--status-safe-ink)] border border-[var(--status-safe)]/40 hover:bg-[var(--status-safe)]/25',
      },
      size: {
        sm: 'h-8 px-3 text-xs',
        md: 'h-9 px-4 text-sm',
        default: 'h-9 px-4 text-sm',
        lg: 'h-11 px-5 text-sm',
        touch: 'h-14 min-w-12 px-6 text-base rounded-xl',
        icon: 'h-9 w-9 p-0',
        'icon-sm': 'h-8 w-8 p-0',
        'icon-touch': 'h-12 w-12 p-0 rounded-xl',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
