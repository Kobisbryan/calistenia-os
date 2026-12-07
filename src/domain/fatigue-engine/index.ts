/**
 * Exports limpos do Motor de Desgaste v1.0.0 (src/domain/fatigue-engine).
 */

import type {
  AthleteProfileContext,
  AutoRegulationProposal,
  MicrocycleFatigueInput,
  PreWorkoutReadinessInput,
  SessionFatigueInput,
  SessionFatigueSummary,
  SetFatigueOutput,
  SetPerformanceInput,
  WeeklyFatigueSummary,
} from '../types';
import { computeAutoRegulation } from './auto-regulation';
import { normalizeEffort } from './effort';
import { computeMicrocycleFatigue } from './microcycle-fatigue';
import { computeSessionFatigue } from './session-fatigue';
import { computeSetFatigue } from './set-cost';

export * from './effort';
export * from './modifiers';
export * from './set-cost';
export * from './session-fatigue';
export * from './decay';
export * from './microcycle-fatigue';
export * from './auto-regulation';

/** Interface canônica do Motor de Desgaste Isomórfico (03 Seção 3.2). */
export interface FatigueEngine {
  normalizeEffort(input: { rpe?: number | null; rir?: number | null }): {
    rpe: number;
    rir: number;
  };
  computeSetFatigue(
    input: SetPerformanceInput,
    athlete: AthleteProfileContext
  ): SetFatigueOutput;
  computeSessionFatigue(input: SessionFatigueInput): SessionFatigueSummary;
  computeMicrocycleFatigue(input: MicrocycleFatigueInput): WeeklyFatigueSummary;
  computeAutoRegulation(
    readiness: PreWorkoutReadinessInput,
    plannedSession?: SessionFatigueSummary
  ): AutoRegulationProposal;
}

export const fatigueEngine: FatigueEngine = {
  normalizeEffort: (input) => {
    const res = normalizeEffort(input);
    return { rpe: res.rpe, rir: res.rir };
  },
  computeSetFatigue: (input, athlete) => computeSetFatigue(input, athlete),
  computeSessionFatigue: (input) => computeSessionFatigue(input),
  computeMicrocycleFatigue: (input) => computeMicrocycleFatigue(input),
  computeAutoRegulation: (readiness, plannedSession) =>
    computeAutoRegulation(readiness, plannedSession),
};
