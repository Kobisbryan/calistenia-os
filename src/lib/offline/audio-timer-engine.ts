/**
 * Motor de Timers Monotônicos + Síntese Web Audio API (100% Offline, Drift Zero).
 * Alinhado com 03-arquitetura-dados-tecnica.md (Seção 4.7) e
 * 05-revisao-integracao.md (Seção 2.2 #2 — perfil acústico outdoor de 04 Seção 5.3).
 */

export const AUDIO_TONE_FREQUENCIES = {
  /** Contagem regressiva de entrada isométrica (5s–1s) */
  PREP_HZ: 660,
  /** Início da isometria / sinal "Vai!" (0s) */
  START_HZ: 990,
  /** Tick periódico a cada 5s de hold */
  TICK_HZ: 520,
  /** Fim do descanso / meta batida (duplo bipe ascendente 880 -> 1175 Hz) */
  FINISH_START_HZ: 880,
  FINISH_END_HZ: 1175,
} as const;

export type AudioCueKind = 'prep' | 'start' | 'tick' | 'finish';

export type ClockFn = () => number;

export interface AudioContextLike {
  state: AudioContextState;
  currentTime: number;
  destination: AudioDestinationNode;
  resume(): Promise<void>;
  close?(): Promise<void>;
  createOscillator(): OscillatorNode;
  createGain(): GainNode;
}

export interface AudioTimerEngineOptions {
  clock?: ClockFn;
  createAudioContext?: () => AudioContextLike | null;
  muted?: boolean;
  vibrate?: (pattern: number[]) => void;
}

/**
 * Calcula tempo restante (ms) de uma contagem regressiva sem drift,
 * baseado apenas em timestamps absolutos (`targetEndMs - nowMs`).
 */
export function computeRemainingMs(targetEndMs: number, nowMs: number): number {
  if (!Number.isFinite(targetEndMs) || !Number.isFinite(nowMs)) {
    return 0;
  }
  return Math.max(0, targetEndMs - nowMs);
}

/**
 * Calcula tempo decorrido (ms) de um cronômetro crescente sem drift,
 * somando `accumulatedMs + (nowMs - startedAtMs)`.
 */
export function computeElapsedMs(
  startedAtMs: number | null,
  accumulatedMs: number,
  nowMs: number,
): number {
  const base = Number.isFinite(accumulatedMs) ? Math.max(0, accumulatedMs) : 0;
  if (startedAtMs === null || !Number.isFinite(startedAtMs) || !Number.isFinite(nowMs)) {
    return base;
  }
  return base + Math.max(0, nowMs - startedAtMs);
}

/**
 * Formata milissegundos em `MM:SS` (para descanso) ou `SS.d` (para isometrias).
 */
export function formatTimerDisplay(ms: number, mode: 'mmss' | 'tenths' = 'mmss'): string {
  const safeMs = Math.max(0, Number.isFinite(ms) ? ms : 0);
  if (mode === 'tenths') {
    return `${(safeMs / 1000).toFixed(1)}s`;
  }
  const totalSeconds = Math.ceil(safeMs / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Controlador de contagem regressiva monotônica (Descanso / Prep Isométrico).
 * Mantém precisão exata mesmo após suspensão/bloqueio de aba por minutos.
 */
export class MonotonicCountdownTimer {
  private readonly clock: ClockFn;
  private targetEndMs: number | null = null;
  private pausedRemainingMs: number = 0;
  private running = false;

  constructor(durationMs: number, clock: ClockFn = () => Date.now()) {
    this.clock = clock;
    this.pausedRemainingMs = Math.max(0, durationMs);
  }

  start(durationMs?: number): void {
    if (durationMs !== undefined) {
      this.pausedRemainingMs = Math.max(0, durationMs);
    }
    this.targetEndMs = this.clock() + this.pausedRemainingMs;
    this.running = true;
  }

  pause(): number {
    const remaining = this.getRemainingMs();
    this.pausedRemainingMs = remaining;
    this.targetEndMs = null;
    this.running = false;
    return remaining;
  }

  resume(): void {
    if (this.running || this.pausedRemainingMs <= 0) return;
    this.targetEndMs = this.clock() + this.pausedRemainingMs;
    this.running = true;
  }

  adjustSeconds(deltaSeconds: number): number {
    const deltaMs = deltaSeconds * 1000;
    if (this.running && this.targetEndMs !== null) {
      const now = this.clock();
      const nextRemaining = Math.max(0, this.targetEndMs - now + deltaMs);
      this.targetEndMs = now + nextRemaining;
      return nextRemaining;
    }
    this.pausedRemainingMs = Math.max(0, this.pausedRemainingMs + deltaMs);
    return this.pausedRemainingMs;
  }

  reset(durationMs: number): void {
    this.running = false;
    this.targetEndMs = null;
    this.pausedRemainingMs = Math.max(0, durationMs);
  }

  getRemainingMs(): number {
    if (!this.running || this.targetEndMs === null) {
      return this.pausedRemainingMs;
    }
    return computeRemainingMs(this.targetEndMs, this.clock());
  }

  isRunning(): boolean {
    return this.running && this.getRemainingMs() > 0;
  }

  isFinished(): boolean {
    return this.running && this.getRemainingMs() === 0;
  }
}

/**
 * Controlador de cronômetro crescente monotônico (Hold Isométrico).
 */
export class MonotonicStopwatchTimer {
  private readonly clock: ClockFn;
  private startedAtMs: number | null = null;
  private accumulatedMs = 0;
  private running = false;

  constructor(clock: ClockFn = () => Date.now()) {
    this.clock = clock;
  }

  start(): void {
    if (this.running) return;
    this.startedAtMs = this.clock();
    this.running = true;
  }

  pause(): number {
    if (!this.running) return this.accumulatedMs;
    this.accumulatedMs = this.getElapsedMs();
    this.startedAtMs = null;
    this.running = false;
    return this.accumulatedMs;
  }

  reset(): void {
    this.startedAtMs = null;
    this.accumulatedMs = 0;
    this.running = false;
  }

  getElapsedMs(): number {
    if (!this.running) return this.accumulatedMs;
    return computeElapsedMs(this.startedAtMs, this.accumulatedMs, this.clock());
  }

  isRunning(): boolean {
    return this.running;
  }
}

function defaultCreateAudioContext(): AudioContextLike | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    return new AudioCtx();
  } catch {
    return null;
  }
}

function defaultVibrate(pattern: number[]): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignora falhas de permissão de vibração
    }
  }
}

export class AudioTimerEngine {
  private readonly clock: ClockFn;
  private readonly createAudioContextFn: () => AudioContextLike | null;
  private readonly vibrateFn: (pattern: number[]) => void;
  private audioCtx: AudioContextLike | null = null;
  private muted: boolean;

  constructor(options: AudioTimerEngineOptions = {}) {
    this.clock = options.clock ?? (() => Date.now());
    this.createAudioContextFn = options.createAudioContext ?? defaultCreateAudioContext;
    this.vibrateFn = options.vibrate ?? defaultVibrate;
    this.muted = options.muted ?? false;
  }

  now(): number {
    return this.clock();
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  toggleMuted(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  /**
   * Deve ser chamado no primeiro gesto do usuário (ex.: botão "Iniciar Treino" ou "Iniciar Timer")
   * para desbloquear o AudioContext no iOS Safari.
   */
  async unlockAudio(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }
    return true;
  }

  playCue(kind: AudioCueKind): boolean {
    if (this.muted) return false;
    const ctx = this.ensureContext();
    if (!ctx) return false;

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }

    switch (kind) {
      case 'prep':
        this.scheduleTone(ctx, AUDIO_TONE_FREQUENCIES.PREP_HZ, 0, 0.08, 0.22);
        return true;
      case 'start':
        this.scheduleTone(ctx, AUDIO_TONE_FREQUENCIES.START_HZ, 0, 0.22, 0.28);
        this.vibrateFn([80]);
        return true;
      case 'tick':
        this.scheduleTone(ctx, AUDIO_TONE_FREQUENCIES.TICK_HZ, 0, 0.045, 0.16);
        return true;
      case 'finish':
        this.scheduleTone(ctx, AUDIO_TONE_FREQUENCIES.FINISH_START_HZ, 0, 0.12, 0.28);
        this.scheduleTone(ctx, AUDIO_TONE_FREQUENCIES.FINISH_END_HZ, 0.14, 0.2, 0.3);
        this.vibrateFn([120, 60, 120]);
        return true;
    }
  }

  createCountdown(durationMs: number): MonotonicCountdownTimer {
    return new MonotonicCountdownTimer(durationMs, this.clock);
  }

  createStopwatch(): MonotonicStopwatchTimer {
    return new MonotonicStopwatchTimer(this.clock);
  }

  private ensureContext(): AudioContextLike | null {
    if (!this.audioCtx) {
      this.audioCtx = this.createAudioContextFn();
    }
    return this.audioCtx;
  }

  private scheduleTone(
    ctx: AudioContextLike,
    frequencyHz: number,
    delaySeconds: number,
    durationSeconds: number,
    peakGain: number,
  ): void {
    try {
      const startTime = ctx.currentTime + delaySeconds;
      const endTime = startTime + durationSeconds;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequencyHz, startTime);

      // Envelope exponencial curto evita cliques acústicos no alto-falante
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, endTime);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(endTime + 0.01);
    } catch {
      // Fallback silencioso em ambientes com Web Audio restrito
    }
  }
}

export const audioTimerEngine = new AudioTimerEngine();
