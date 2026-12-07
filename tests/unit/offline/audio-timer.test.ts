import { describe, expect, it, vi } from 'vitest';
import {
  AUDIO_TONE_FREQUENCIES,
  AudioTimerEngine,
  computeElapsedMs,
  computeRemainingMs,
  formatTimerDisplay,
  MonotonicCountdownTimer,
  MonotonicStopwatchTimer,
  type AudioContextLike,
} from '@/lib/offline/audio-timer-engine';

function createMockAudioContext() {
  const scheduledFrequencies: number[] = [];
  const resumeSpy = vi.fn().mockResolvedValue(undefined);

  const ctx: AudioContextLike = {
    state: 'suspended',
    currentTime: 10,
    destination: {} as AudioDestinationNode,
    resume: resumeSpy,
    createOscillator: () =>
      ({
        type: 'sine',
        frequency: {
          setValueAtTime: (freq: number) => {
            scheduledFrequencies.push(freq);
          },
        },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      }) as unknown as OscillatorNode,
    createGain: () =>
      ({
        gain: {
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
      }) as unknown as GainNode,
  };

  return { ctx, scheduledFrequencies, resumeSpy };
}

describe('Monotonic Timers (Zero Drift após suspensão de aba)', () => {
  it('calcula tempo restante exato após salto temporal de 40 segundos (aba suspensa)', () => {
    let fakeNow = 1_700_000_000_000;
    const timer = new MonotonicCountdownTimer(180_000, () => fakeNow);

    timer.start();
    expect(timer.getRemainingMs()).toBe(180_000);
    expect(timer.isRunning()).toBe(true);

    // Simula celular bloqueado / aba suspensa por 40s sem nenhum tick de setInterval
    fakeNow += 40_000;
    expect(timer.getRemainingMs()).toBe(140_000);

    // Simula pausa por 15s e retomada
    const pausedAt = timer.pause();
    expect(pausedAt).toBe(140_000);
    fakeNow += 15_000;
    expect(timer.getRemainingMs()).toBe(140_000); // Pausado não consome tempo

    timer.resume();
    fakeNow += 139_500;
    expect(timer.getRemainingMs()).toBe(500);
    expect(timer.isFinished()).toBe(false);

    // Passa além do fim -> clamp exato em 0
    fakeNow += 5_000;
    expect(timer.getRemainingMs()).toBe(0);
    expect(timer.isFinished()).toBe(true);
    expect(timer.isRunning()).toBe(false);
  });

  it('permite ajustar descanso em +15s / -15s sem perder precisão monotônica', () => {
    let fakeNow = 50_000;
    const timer = new MonotonicCountdownTimer(90_000, () => fakeNow);
    timer.start();

    fakeNow += 30_000; // restam 60s
    expect(timer.getRemainingMs()).toBe(60_000);

    timer.adjustSeconds(15); // +15s -> 75s
    expect(timer.getRemainingMs()).toBe(75_000);

    timer.adjustSeconds(-30); // -30s -> 45s
    expect(timer.getRemainingMs()).toBe(45_000);

    timer.adjustSeconds(-100); // clamp em 0
    expect(timer.getRemainingMs()).toBe(0);
  });

  it('mantém precisão no cronômetro crescente (Hold Isométrico) com salto temporal e pausa', () => {
    let fakeNow = 10_000;
    const sw = new MonotonicStopwatchTimer(() => fakeNow);

    sw.start();
    fakeNow += 12_350;
    expect(sw.getElapsedMs()).toBe(12_350);

    sw.pause();
    fakeNow += 5_000;
    expect(sw.getElapsedMs()).toBe(12_350);

    sw.start();
    fakeNow += 2_650;
    expect(sw.getElapsedMs()).toBe(15_000);

    sw.reset();
    expect(sw.getElapsedMs()).toBe(0);
  });

  it('trata inputs extremos com segurança nas funções puras e formatação', () => {
    expect(computeRemainingMs(1000, 1500)).toBe(0);
    expect(computeRemainingMs(Number.NaN, 1000)).toBe(0);
    expect(computeElapsedMs(1000, 500, 800)).toBe(500); // relógio nunca retrocede
    expect(formatTimerDisplay(125_000, 'mmss')).toBe('02:05');
    expect(formatTimerDisplay(14_750, 'tenths')).toBe('14.8s');
  });
});

describe('AudioTimerEngine (Web Audio API 660/990/520/880→1175 Hz + Mute + Fallback)', () => {
  it('sintetiza exatamente as frequências canônicas de 05 Seção 2.2 #2 e aciona vibração', async () => {
    const { ctx, scheduledFrequencies, resumeSpy } = createMockAudioContext();
    const vibrateSpy = vi.fn();

    const engine = new AudioTimerEngine({
      createAudioContext: () => ctx,
      vibrate: vibrateSpy,
    });

    await engine.unlockAudio();
    expect(resumeSpy).toHaveBeenCalledTimes(1);

    expect(engine.playCue('prep')).toBe(true);
    expect(engine.playCue('start')).toBe(true);
    expect(engine.playCue('tick')).toBe(true);
    expect(engine.playCue('finish')).toBe(true);

    expect(scheduledFrequencies).toEqual([
      AUDIO_TONE_FREQUENCIES.PREP_HZ, // 660
      AUDIO_TONE_FREQUENCIES.START_HZ, // 990
      AUDIO_TONE_FREQUENCIES.TICK_HZ, // 520
      AUDIO_TONE_FREQUENCIES.FINISH_START_HZ, // 880
      AUDIO_TONE_FREQUENCIES.FINISH_END_HZ, // 1175
    ]);
    expect(scheduledFrequencies).toEqual([660, 990, 520, 880, 1175]);
    expect(vibrateSpy).toHaveBeenCalledWith([80]);
    expect(vibrateSpy).toHaveBeenCalledWith([120, 60, 120]);
  });

  it('respeita o estado muted e degrada com segurança sem window.AudioContext', async () => {
    const { ctx, scheduledFrequencies } = createMockAudioContext();
    const mutedEngine = new AudioTimerEngine({
      createAudioContext: () => ctx,
      muted: true,
    });

    expect(mutedEngine.playCue('finish')).toBe(false);
    expect(scheduledFrequencies).toHaveLength(0);

    mutedEngine.setMuted(false);
    expect(mutedEngine.playCue('prep')).toBe(true);
    expect(scheduledFrequencies).toEqual([660]);

    // Fallback seguro em ambiente Node / SSR sem AudioContext
    const noAudioEngine = new AudioTimerEngine({
      createAudioContext: () => null,
    });
    expect(await noAudioEngine.unlockAudio()).toBe(false);
    expect(noAudioEngine.playCue('start')).toBe(false);
  });
});
