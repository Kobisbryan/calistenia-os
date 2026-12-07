/**
 * Check-in pré-treino, Índice de Prontidão R_pre (0–100) e Matriz Determinística
 * de Auto-Regulação em 4 zonas (green, yellow, orange, red).
 * Alinhado a 01-motor-desgaste-individualizacao.md (Seção 5.1) e 03 Seção 3.2.
 */

import {
  JOINT_REGIONS,
  JOINT_REGION_LABELS,
  type AutoRegulationProposal,
  type AutoRegulationZone,
  type JointRegion,
  type ReadinessInput,
  type SessionFatigueSummary,
} from '../types';
import { clamp } from './effort';

export interface ReadinessComputation {
  readinessIndex: number;
  baseScore: number;
  painPenalty: number;
  maxPain: number;
  flaggedJoints: JointRegion[];
  blockedJoints: JointRegion[];
}

/** Calcula R_pre (0–100) conforme equações da Seção 5.1 de 01. */
export function computeReadinessIndex(readiness: ReadinessInput): ReadinessComputation {
  const sleep = clamp(readiness.sleepScore, 1, 10);
  const energy = clamp(readiness.energyScore, 1, 10);
  const baseScore = 10 * (0.45 * sleep + 0.55 * energy);

  let maxPain = 0;
  const flaggedJoints: JointRegion[] = [];
  const blockedJoints: JointRegion[] = [];

  for (const region of JOINT_REGIONS) {
    const raw = readiness.jointDiscomfort[region];
    if (raw == null || !Number.isFinite(raw)) continue;
    const pain = clamp(raw, 0, 10);
    if (pain > maxPain) maxPain = pain;
    if (pain >= 3) flaggedJoints.push(region);
    if (pain >= 7) blockedJoints.push(region);
  }

  let painPenalty = 0;
  if (maxPain >= 7) {
    painPenalty = 45;
  } else if (maxPain >= 5) {
    painPenalty = 25;
  } else if (maxPain >= 3) {
    painPenalty = 10;
  }

  const readinessIndex = Math.round(clamp(baseScore - painPenalty, 0, 100) * 10) / 10;

  return {
    readinessIndex,
    baseScore,
    painPenalty,
    maxPain,
    flaggedJoints,
    blockedJoints,
  };
}

/** Determina a zona determinística de auto-regulação a partir de R_pre e p_max. */
export function classifyAutoRegulationZone(
  readinessIndex: number,
  maxPain: number
): AutoRegulationZone {
  if (readinessIndex < 35 || maxPain >= 7) return 'red';
  if (readinessIndex < 55 || maxPain >= 5) return 'orange';
  if (readinessIndex < 75 || maxPain >= 3) return 'yellow';
  return 'green';
}

/**
 * Gera a proposta completa de auto-regulação pré-treino para a sessão do dia.
 */
export function computeAutoRegulation(
  readiness: ReadinessInput,
  plannedSession?: SessionFatigueSummary
): AutoRegulationProposal {
  const { readinessIndex, maxPain, flaggedJoints, blockedJoints } =
    computeReadinessIndex(readiness);
  const status = classifyAutoRegulationZone(readinessIndex, maxPain);
  const suggestedModifications: string[] = [];

  const formatJoints = (regions: JointRegion[]) =>
    regions.map((r) => JOINT_REGION_LABELS[r].label).join(', ');

  if (status === 'green') {
    if (readinessIndex >= 90) {
      suggestedModifications.push(
        'Prontidão excelente (R_pre >= 90): permitido progredir +1 rep, +2s de hold ou +2.5 kg mantendo o RIR alvo.'
      );
    } else {
      suggestedModifications.push('Executar 100% do plano prescrito sem restrições.');
    }

    return {
      readinessIndex,
      status,
      recommendedVolumeDeltaPct: 0,
      recommendedRirDelta: 0,
      maxRpeCap: null,
      flaggedJoints,
      blockedJoints,
      suggestedModifications,
    };
  }

  if (status === 'yellow') {
    suggestedModifications.push(
      'Reduzir volume em 20% (ex.: 4 -> 3 séries nos exercícios principais).'
    );
    suggestedModifications.push('Adicionar +1.0 RIR de reserva (teto RPE <= 8.5; eliminar RIR 0).');
    if (flaggedJoints.length > 0) {
      suggestedModifications.push(
        `Reduzir teto articular em -25% para ${formatJoints(flaggedJoints)} e usar elástico/variação assistida em straight_arm.`
      );
    }
    if (plannedSession && plannedSession.highRpeSharePct > 0) {
      suggestedModifications.push(
        'Ajustar séries originalmente planejadas em RPE >= 9.0 para no máximo RPE 8.5.'
      );
    }

    return {
      readinessIndex,
      status,
      recommendedVolumeDeltaPct: -20,
      recommendedRirDelta: 1.0,
      maxRpeCap: 8.5,
      flaggedJoints,
      blockedJoints,
      suggestedModifications,
    };
  }

  if (status === 'orange') {
    suggestedModifications.push(
      'Micro-sessão técnica: reduzir volume em 45% (modo manutenção).'
    );
    suggestedModifications.push('Travar esforço em RPE <= 7.5 (RIR >= 2.5).');
    if (flaggedJoints.length > 0) {
      suggestedModifications.push(
        `Remover ou substituir exercícios com carga articular >= 1.0 em ${formatJoints(flaggedJoints)} por alternativas neutras ou mobility_prehab.`
      );
    }

    return {
      readinessIndex,
      status,
      recommendedVolumeDeltaPct: -45,
      recommendedRirDelta: 1.5,
      maxRpeCap: 7.5,
      flaggedJoints,
      blockedJoints,
      suggestedModifications,
    };
  }

  // status === 'red'
  suggestedModifications.push(
    'Sessão suspensa por segurança: substituir por descanso ativo, caminhada ou mobilidade leve (RPE <= 6.0).'
  );
  if (blockedJoints.length > 0) {
    suggestedModifications.push(
      `BLOQUEIO DE SEGURANÇA em ${formatJoints(blockedJoints)} (dor aguda >= 7/10): não carregar esta região.`
    );
  } else if (flaggedJoints.length > 0) {
    suggestedModifications.push(
      `Proteger ${formatJoints(flaggedJoints)} até normalização da prontidão e redução da dor.`
    );
  }

  return {
    readinessIndex,
    status,
    recommendedVolumeDeltaPct: -100,
    recommendedRirDelta: 2.0,
    maxRpeCap: 6.0,
    flaggedJoints,
    blockedJoints,
    suggestedModifications,
  };
}
