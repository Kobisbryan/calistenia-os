/**
 * Exports limpos do Motor de Alertas (src/domain/alert-engine).
 */

import type {
  PlannerAlert,
  SessionFatigueInput,
  SessionFatigueSummary,
  WeeklyFatigueSummary,
} from '../types';
import {
  evaluateMicrocycleAlerts,
  evaluateSessionAlerts,
  type MicrocycleAlertOptions,
  type SessionAlertOptions,
} from './rules';

export * from './rules';
export * from './quick-fix';

/** Interface canônica do Motor de Alertas em Tempo Real (03 Seção 3.3). */
export interface AlertEngine {
  evaluateSession(
    input: SessionFatigueInput,
    summary?: SessionFatigueSummary,
    options?: SessionAlertOptions
  ): PlannerAlert[];

  evaluateMicrocycle(
    microcycle: WeeklyFatigueSummary,
    sessionInputs: SessionFatigueInput[],
    options?: MicrocycleAlertOptions
  ): PlannerAlert[];
}

export const alertEngine: AlertEngine = {
  evaluateSession: (input, summary, options) =>
    evaluateSessionAlerts(input, summary, options),
  evaluateMicrocycle: (microcycle, sessionInputs, options) =>
    evaluateMicrocycleAlerts(microcycle, sessionInputs, options),
};
