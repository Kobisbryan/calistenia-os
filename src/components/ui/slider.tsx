'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export type SliderTone =
  | 'brand'
  | 'muscular'
  | 'articular'
  | 'neural'
  | 'safe'
  | 'warning'
  | 'overload';

const TONE_ACCENT: Record<SliderTone, string> = {
  brand: 'accent-[var(--brand-primary)]',
  muscular: 'accent-[var(--axis-muscular)]',
  articular: 'accent-[var(--axis-articular)]',
  neural: 'accent-[var(--axis-neural)]',
  safe: 'accent-[var(--status-safe)]',
  warning: 'accent-[var(--status-warning)]',
  overload: 'accent-[var(--status-overload)]',
};

export interface SliderProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    'type' | 'value' | 'defaultValue' | 'onChange'
  > {
  value?: number;
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
  tone?: SliderTone;
  onValueChange?: (value: number) => void;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
}

export const Slider = React.forwardRef<HTMLInputElement, SliderProps>(
  (
    {
      className,
      value,
      defaultValue,
      min = 0,
      max = 100,
      step = 1,
      tone = 'brand',
      onValueChange,
      onChange,
      ...props
    },
    ref
  ) => {
    const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      onChange?.(event);
      onValueChange?.(Number(event.target.value));
    };

    return (
      <input
        ref={ref}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        defaultValue={defaultValue}
        onChange={handleChange}
        className={cn(
          'h-2 w-full cursor-pointer rounded-full bg-[var(--border-subtle)] transition-opacity disabled:cursor-not-allowed disabled:opacity-50',
          TONE_ACCENT[tone],
          className
        )}
        {...props}
      />
    );
  }
);
Slider.displayName = 'Slider';
