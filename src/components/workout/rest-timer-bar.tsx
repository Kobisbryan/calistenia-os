'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  FastForward,
  Minus,
  Pause,
  Play,
  Plus,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Button, Progress } from '@/components/ui';
import {
  audioTimerEngine,
  formatTimerDisplay,
  type MonotonicCountdownTimer,
} from '@/lib/offline/audio-timer-engine';
import { cn } from '@/lib/utils';
import type { ActiveRestTimerState } from './types';

export interface RestTimerBarProps {
  timerState: ActiveRestTimerState | null;
  muted: boolean;
  onToggleMute: () => void;
  onDismiss: () => void;
}

export function RestTimerBar({
  timerState,
  muted,
  onToggleMute,
  onDismiss,
}: RestTimerBarProps) {
  const timerRef = useRef<MonotonicCountdownTimer | null>(null);
  const totalMsRef = useRef<number>(0);
  const warningPlayedRef = useRef<boolean>(false);
  const finishPlayedRef = useRef<boolean>(false);

  const [remainingMs, setRemainingMs] = useState<number>(0);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isFinished, setIsFinished] = useState<boolean>(false);

  // Reinicia sempre que chega um novo timerState.id
  useEffect(() => {
    if (!timerState) {
      timerRef.current = null;
      setRemainingMs(0);
      setIsPaused(false);
      setIsFinished(false);
      return;
    }

    const durationMs = Math.max(5, timerState.durationSeconds) * 1000;
    const countdown = audioTimerEngine.createCountdown(durationMs);
    countdown.start(durationMs);
    timerRef.current = countdown;
    totalMsRef.current = durationMs;
    warningPlayedRef.current = false;
    finishPlayedRef.current = false;
    setRemainingMs(durationMs);
    setIsPaused(false);
    setIsFinished(false);
  }, [timerState]);

  // Loop monotônico de alta precisão (zero drift em background)
  useEffect(() => {
    if (!timerState) return;

    const tick = () => {
      const countdown = timerRef.current;
      if (!countdown) return;

      const rem = countdown.getRemainingMs();
      setRemainingMs(rem);

      if (!warningPlayedRef.current && rem > 0 && rem <= 10_000 && countdown.isRunning()) {
        warningPlayedRef.current = true;
        audioTimerEngine.playCue('prep');
      }

      if (rem === 0 && !finishPlayedRef.current) {
        finishPlayedRef.current = true;
        setIsFinished(true);
        audioTimerEngine.playCue('finish');
      }
    };

    const intervalId = window.setInterval(tick, 120);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        tick();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [timerState]);

  if (!timerState) return null;

  const totalMs = Math.max(1000, totalMsRef.current);
  const elapsedPct = Math.max(0, Math.min(100, ((totalMs - remainingMs) / totalMs) * 100));
  const isWarningWindow = !isFinished && remainingMs > 0 && remainingMs <= 10_000;

  const handleAdjust = (deltaSeconds: number) => {
    const countdown = timerRef.current;
    if (!countdown) return;
    void audioTimerEngine.unlockAudio();

    const nextRem = countdown.adjustSeconds(deltaSeconds);
    if (nextRem > totalMsRef.current) {
      totalMsRef.current = nextRem;
    }
    if (nextRem > 10_000) {
      warningPlayedRef.current = false;
    }
    if (nextRem > 0) {
      finishPlayedRef.current = false;
      setIsFinished(false);
      if (!countdown.isRunning() && !isPaused) {
        countdown.start(nextRem);
      }
    }
    setRemainingMs(nextRem);
  };

  const handleTogglePause = () => {
    const countdown = timerRef.current;
    if (!countdown) return;
    void audioTimerEngine.unlockAudio();

    if (isFinished) {
      const restartMs = Math.max(15, timerState.durationSeconds) * 1000;
      totalMsRef.current = restartMs;
      warningPlayedRef.current = false;
      finishPlayedRef.current = false;
      countdown.start(restartMs);
      setRemainingMs(restartMs);
      setIsFinished(false);
      setIsPaused(false);
      return;
    }

    if (isPaused) {
      countdown.resume();
      setIsPaused(false);
    } else {
      const rem = countdown.pause();
      setRemainingMs(rem);
      setIsPaused(true);
    }
  };

  return (
    <div
      role="region"
      aria-label="Cronômetro de descanso"
      className={cn(
        'fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 border-t px-3 py-3 shadow-2xl backdrop-blur-md transition-colors sm:px-6 lg:bottom-0 lg:pb-[max(0.75rem,env(safe-area-inset-bottom))]',
        isFinished
          ? 'border-[var(--status-safe)] bg-[#0b1f14]/95'
          : isWarningWindow
            ? 'border-[var(--status-warning)] bg-[#221908]/95'
            : 'border-[var(--border-strong)] bg-[var(--bg-surface-2)]/95',
      )}
    >
      <div className="mx-auto flex max-w-4xl flex-col gap-2">
        <Progress
          value={isFinished ? 100 : elapsedPct}
          max={100}
          size="sm"
          tone={isFinished ? 'safe' : isWarningWindow ? 'warning' : 'brand'}
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Esquerda: tempo e exercício */}
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={cn(
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border',
                isFinished
                  ? 'border-[var(--status-safe)]/50 bg-[var(--status-safe-bg)] text-[var(--status-safe-ink)]'
                  : isWarningWindow
                    ? 'border-[var(--status-warning)]/50 bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)]'
                    : 'border-[var(--brand-primary)]/40 bg-[var(--brand-subtle)] text-[var(--brand-primary)]',
              )}
            >
              <Timer className="h-5 w-5" />
            </div>

            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span
                  className={cn(
                    'telemetry-value text-2xl font-bold leading-none tracking-tight sm:text-3xl',
                    isFinished
                      ? 'text-[var(--status-safe-ink)]'
                      : isWarningWindow
                        ? 'text-[var(--status-warning-ink)]'
                        : 'text-[var(--text-primary)]',
                  )}
                >
                  {isFinished ? '00:00' : formatTimerDisplay(remainingMs, 'mmss')}
                </span>
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  {isFinished
                    ? 'Pronto para próxima série!'
                    : isPaused
                      ? 'Pausado'
                      : 'Descanso'}
                </span>
              </div>
              <p className="truncate text-xs text-[var(--text-secondary)]">
                {timerState.exerciseName}
              </p>
            </div>
          </div>

          {/* Direita: Controles grandes para polegar */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Button
              variant="secondary"
              size="sm"
              className="h-11 px-2.5 telemetry-value text-xs sm:px-3"
              onClick={() => handleAdjust(-30)}
              aria-label="Subtrair 30 segundos"
            >
              <Minus className="h-3.5 w-3.5" />
              30s
            </Button>

            <Button
              variant="secondary"
              size="sm"
              className="h-11 px-2.5 telemetry-value text-xs sm:px-3"
              onClick={() => handleAdjust(30)}
              aria-label="Adicionar 30 segundos"
            >
              <Plus className="h-3.5 w-3.5" />
              30s
            </Button>

            <Button
              variant={isFinished ? 'safe' : isPaused ? 'primary' : 'secondary'}
              size="sm"
              className="h-11 px-3"
              onClick={handleTogglePause}
              aria-label={isPaused ? 'Retomar descanso' : 'Pausar descanso'}
            >
              {isFinished ? (
                <>
                  <Play className="h-4 w-4" />
                  <span className="hidden sm:inline">Repetir</span>
                </>
              ) : isPaused ? (
                <>
                  <Play className="h-4 w-4" />
                  <span className="hidden sm:inline">Retomar</span>
                </>
              ) : (
                <>
                  <Pause className="h-4 w-4" />
                  <span className="hidden sm:inline">Pausar</span>
                </>
              )}
            </Button>

            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11"
              onClick={onToggleMute}
              aria-label={muted ? 'Ativar som do timer' : 'Silenciar som do timer'}
              title={muted ? 'Som mutado' : 'Som ativo'}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </Button>

            <Button
              variant={isFinished ? 'primary' : 'outline'}
              size="sm"
              className="h-11 px-3"
              onClick={onDismiss}
              aria-label="Pular descanso"
            >
              {isFinished ? (
                <X className="h-4 w-4" />
              ) : (
                <>
                  <FastForward className="h-4 w-4" />
                  <span>Pular</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
