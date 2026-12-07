'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Play,
  RotateCcw,
  Square,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Badge, Button, Progress } from '@/components/ui';
import {
  audioTimerEngine,
  formatTimerDisplay,
  type MonotonicCountdownTimer,
  type MonotonicStopwatchTimer,
} from '@/lib/offline/audio-timer-engine';
import { cn } from '@/lib/utils';
import type { IsoTimerTarget } from './types';

type IsoStage = 'config' | 'prep' | 'holding';

export interface IsometricTimerOverlayProps {
  target: IsoTimerTarget | null;
  muted: boolean;
  onToggleMute: () => void;
  onClose: () => void;
  onCompleteHold: (secondsHeld: number) => void;
}

const PREP_PRESETS = [3, 5, 8, 10] as const;

export function IsometricTimerOverlay({
  target,
  muted,
  onToggleMute,
  onClose,
  onCompleteHold,
}: IsometricTimerOverlayProps) {
  const [prepSeconds, setPrepSeconds] = useState<number>(5);
  const [stage, setStage] = useState<IsoStage>('config');
  const [prepRemainingMs, setPrepRemainingMs] = useState<number>(5000);
  const [holdElapsedMs, setHoldElapsedMs] = useState<number>(0);

  const prepTimerRef = useRef<MonotonicCountdownTimer | null>(null);
  const holdTimerRef = useRef<MonotonicStopwatchTimer | null>(null);
  const lastPrepBeepSecondRef = useRef<number>(-1);
  const lastTickStepRef = useRef<number>(0);
  const targetHitCuePlayedRef = useRef<boolean>(false);

  // Reseta sempre que um novo alvo isométrico é aberto
  useEffect(() => {
    if (!target) return;
    setStage('config');
    setPrepRemainingMs(prepSeconds * 1000);
    setHoldElapsedMs(0);
    prepTimerRef.current = null;
    holdTimerRef.current = null;
    lastPrepBeepSecondRef.current = -1;
    lastTickStepRef.current = 0;
    targetHitCuePlayedRef.current = false;
  }, [target, prepSeconds]);

  const startHolding = useCallback(() => {
    const stopwatch = audioTimerEngine.createStopwatch();
    stopwatch.start();
    holdTimerRef.current = stopwatch;
    lastTickStepRef.current = 0;
    targetHitCuePlayedRef.current = false;
    setHoldElapsedMs(0);
    setStage('holding');
    audioTimerEngine.playCue('start');
  }, []);

  const handleStartPrep = useCallback(() => {
    void audioTimerEngine.unlockAudio();

    if (prepSeconds <= 0) {
      startHolding();
      return;
    }

    const durationMs = prepSeconds * 1000;
    const countdown = audioTimerEngine.createCountdown(durationMs);
    countdown.start(durationMs);
    prepTimerRef.current = countdown;
    lastPrepBeepSecondRef.current = prepSeconds;
    setPrepRemainingMs(durationMs);
    setStage('prep');
    audioTimerEngine.playCue('prep');
  }, [prepSeconds, startHolding]);

  const handleStopAndRegister = useCallback(() => {
    const stopwatch = holdTimerRef.current;
    const finalMs = stopwatch ? stopwatch.pause() : holdElapsedMs;
    const roundedSeconds = Math.max(1, Math.round(finalMs / 1000));
    audioTimerEngine.playCue('finish');
    onCompleteHold(roundedSeconds);
  }, [holdElapsedMs, onCompleteHold]);

  // Loop de contagem de preparação (660Hz por segundo → 990Hz no "Vai!")
  useEffect(() => {
    if (!target || stage !== 'prep') return;

    const tick = () => {
      const countdown = prepTimerRef.current;
      if (!countdown) return;
      const rem = countdown.getRemainingMs();
      setPrepRemainingMs(rem);

      const secCeiling = Math.ceil(rem / 1000);
      if (secCeiling > 0 && secCeiling < lastPrepBeepSecondRef.current) {
        lastPrepBeepSecondRef.current = secCeiling;
        audioTimerEngine.playCue('prep');
      }

      if (rem === 0) {
        prepTimerRef.current = null;
        startHolding();
      }
    };

    const intervalId = window.setInterval(tick, 60);
    return () => window.clearInterval(intervalId);
  }, [target, stage, startHolding]);

  // Loop de hold ativo (ticks a cada 5s + bipe ao bater a meta)
  useEffect(() => {
    if (!target || stage !== 'holding') return;

    const targetMs = Math.max(1, target.targetHoldSeconds) * 1000;

    const tick = () => {
      const stopwatch = holdTimerRef.current;
      if (!stopwatch) return;
      const elapsed = stopwatch.getElapsedMs();
      setHoldElapsedMs(elapsed);

      if (!targetHitCuePlayedRef.current && elapsed >= targetMs) {
        targetHitCuePlayedRef.current = true;
        audioTimerEngine.playCue('finish');
      }

      const fiveSecStep = Math.floor(elapsed / 5000);
      if (fiveSecStep > lastTickStepRef.current && fiveSecStep > 0) {
        lastTickStepRef.current = fiveSecStep;
        // Evita sobrepor exatamente no segundo da meta
        if (Math.abs(elapsed - targetMs) > 600) {
          audioTimerEngine.playCue('tick');
        }
      }
    };

    const intervalId = window.setInterval(tick, 50);
    return () => window.clearInterval(intervalId);
  }, [target, stage]);

  // Atalho de teclado (Espaço para iniciar/parar, Escape para fechar)
  useEffect(() => {
    if (!target) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      } else if (event.code === 'Space') {
        event.preventDefault();
        if (stage === 'config') handleStartPrep();
        else if (stage === 'holding') handleStopAndRegister();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [target, stage, handleStartPrep, handleStopAndRegister, onClose]);

  if (!target) return null;

  const targetMs = Math.max(1, target.targetHoldSeconds) * 1000;
  const holdProgressPct = Math.min(100, (holdElapsedMs / targetMs) * 100);
  const hitTarget = holdElapsedMs >= targetMs;
  const prepDisplaySec = Math.max(1, Math.ceil(prepRemainingMs / 1000));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Timer isométrico — ${target.exerciseName}`}
      className={cn(
        'fixed inset-0 z-[60] flex flex-col justify-between p-4 transition-colors duration-300 sm:p-6',
        'pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]',
        stage === 'prep'
          ? 'bg-[#2a1f04]'
          : stage === 'holding'
            ? hitTarget
              ? 'bg-[#082418]'
              : 'bg-[#071f24]'
            : 'bg-[#090b0e]',
      )}
    >
      {/* Cabeçalho */}
      <div className="mx-auto flex w-full max-w-xl items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant={stage === 'prep' ? 'warning' : hitTarget ? 'safe' : 'sa'}>
              <Timer className="h-3.5 w-3.5" />
              TIMER ISOMÉTRICO HANDS-FREE
            </Badge>
          </div>
          <h2 className="mt-2 font-display text-xl font-bold text-white sm:text-2xl">
            {target.exerciseName}
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Série {target.setNumber} de {target.totalSets} • Meta:{' '}
            <span className="telemetry-value font-semibold text-white">
              {target.targetHoldSeconds}s
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="icon-touch"
            onClick={onToggleMute}
            aria-label={muted ? 'Ativar áudio' : 'Silenciar áudio'}
          >
            {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </Button>
          <Button
            variant="secondary"
            size="icon-touch"
            onClick={onClose}
            aria-label="Fechar timer isométrico"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {/* Área Central Gigante (leitura a 1–2 metros) */}
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center py-6 text-center">
        {stage === 'config' && (
          <div className="w-full space-y-6">
            <div>
              <p className="micro-label">Contagem de preparação (660 Hz → Vai 990 Hz)</p>
              <div className="mt-3 grid grid-cols-4 gap-2">
                {PREP_PRESETS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setPrepSeconds(sec)}
                    className={cn(
                      'h-14 rounded-xl border text-lg font-bold telemetry-value transition-colors cursor-pointer',
                      prepSeconds === sec
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)] text-[var(--brand-primary)]'
                        : 'border-[var(--border-default)] bg-[var(--bg-surface-2)] text-[var(--text-primary)] hover:border-[var(--border-strong)]',
                    )}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface-1)] p-5">
              <p className="micro-label">Meta da Série</p>
              <p className="mt-1 telemetry-value text-5xl font-bold text-white">
                {target.targetHoldSeconds}s
              </p>
              <p className="mt-2 text-xs text-[var(--text-secondary)]">
                Apoie o celular no chão ou banco. Você ouvirá bipes de entrada (660 Hz), sinal
                &ldquo;VAI&rdquo; (990 Hz), ticks a cada 5s (520 Hz) e bipe duplo ao atingir a meta.
              </p>
            </div>
          </div>
        )}

        {stage === 'prep' && (
          <div className="w-full space-y-4">
            <span className="inline-flex items-center rounded-full border border-[var(--status-warning)]/60 bg-[var(--status-warning-bg)] px-4 py-1 text-sm font-bold uppercase tracking-widest text-[var(--status-warning-ink)]">
              POSICIONE-SE NA BARRA / ARGOLAS
            </span>
            <div className="telemetry-value text-[7rem] font-bold leading-none text-[#fbbf24] sm:text-[9rem]">
              {prepDisplaySec}
            </div>
            <p className="text-base font-medium text-amber-200/80">
              Iniciando hold em {prepDisplaySec}s...
            </p>
          </div>
        )}

        {stage === 'holding' && (
          <div className="w-full space-y-5">
            <span
              className={cn(
                'inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-bold uppercase tracking-widest',
                hitTarget
                  ? 'border-[var(--status-safe)] bg-[var(--status-safe-bg)] text-[var(--status-safe-ink)]'
                  : 'border-[var(--axis-articular)] bg-[var(--axis-articular-bg)] text-[var(--axis-articular-ink)]',
              )}
            >
              {hitTarget ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  META ATINGIDA ({target.targetHoldSeconds}s+)
                </>
              ) : (
                'HOLD ATIVO — MANTENHA A FORMA'
              )}
            </span>

            <div
              className={cn(
                'telemetry-value text-[5rem] font-bold leading-none tracking-tight sm:text-[7rem]',
                hitTarget ? 'text-[var(--status-safe-ink)]' : 'text-white',
              )}
            >
              {formatTimerDisplay(holdElapsedMs, 'tenths')}
            </div>

            <div className="mx-auto w-full max-w-md space-y-2">
              <Progress
                value={holdProgressPct}
                max={100}
                size="lg"
                tone={hitTarget ? 'safe' : 'articular'}
              />
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] telemetry-value">
                <span>0.0s</span>
                <span>Alvo: {target.targetHoldSeconds}.0s</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Zona Inferior Gigante de Toque (Polegar / Mão aberta) */}
      <div className="mx-auto w-full max-w-xl">
        {stage === 'config' && (
          <Button
            variant="primary"
            className="h-20 w-full rounded-2xl text-xl font-bold shadow-lg"
            onClick={handleStartPrep}
          >
            <Play className="h-6 w-6 fill-current" />
            Iniciar Contagem ({prepSeconds}s)
          </Button>
        )}

        {stage === 'prep' && (
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="secondary"
              className="h-16 rounded-2xl text-base font-semibold"
              onClick={() => {
                prepTimerRef.current = null;
                setStage('config');
              }}
            >
              <RotateCcw className="h-5 w-5" />
              Cancelar
            </Button>
            <Button
              variant="primary"
              className="h-16 rounded-2xl text-base font-bold"
              onClick={() => {
                prepTimerRef.current = null;
                startHolding();
              }}
            >
              <Play className="h-5 w-5 fill-current" />
              Começar Agora
            </Button>
          </div>
        )}

        {stage === 'holding' && (
          <button
            type="button"
            onClick={handleStopAndRegister}
            className={cn(
              'flex min-h-[164px] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 text-center font-display transition-transform active:scale-[0.98] cursor-pointer',
              hitTarget
                ? 'border-[var(--status-safe)] bg-[var(--brand-primary)] text-[var(--text-inverse)]'
                : 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-[var(--text-inverse)]',
            )}
          >
            <Square className="h-8 w-8 fill-current" />
            <span className="text-2xl font-bold tracking-tight sm:text-3xl">
              PARAR E REGISTRAR
            </span>
            <span className="telemetry-value text-sm font-semibold opacity-80">
              Salvar {Math.max(1, Math.round(holdElapsedMs / 1000))}s na Série {target.setNumber}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
