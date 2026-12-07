/**
 * Avaliador Automático da Árvore de Habilidades (Skill Tree).
 * Valida pré-requisitos estritos, 2 sessões válidas em 14 dias, formQuality === 'clean',
 * postSessionMaxJointDiscomfort <= 3, leverageLevel, manualOverrideMastered
 * e transições locked -> available -> in_focus -> mastered.
 *
 * Alinhado a 02-biblioteca-skills-periodizacao.md (Seção 2.1)
 * e 03-arquitetura-dados-tecnica.md (Seção 3.4).
 */

import type {
  SetLogForSkillEval,
  SkillEvaluationResult,
  SkillEvidenceSnapshot,
  SkillNodeDefinition,
  SkillStatus,
  UnlockCriteria,
} from '../types';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface SkillNodeProgressInput {
  status: SkillStatus;
  isPriorityFocus: boolean;
  manualOverrideMastered?: boolean;
}

export interface SkillEvaluator {
  evaluateNode(
    node: SkillNodeDefinition,
    matchingLogs: SetLogForSkillEval[],
    masteredNodeIds: ReadonlySet<string>,
    currentStatus: SkillStatus,
    isPriorityFocus: boolean,
    manualOverrideMastered?: boolean
  ): SkillEvaluationResult;

  evaluateGraph(
    nodes: SkillNodeDefinition[],
    recentLogs: SetLogForSkillEval[],
    currentProgressByNodeId: Record<string, SkillNodeProgressInput>
  ): SkillEvaluationResult[];
}

interface SessionCriterionEval {
  passed: boolean;
  ratio: number; // 0..1
  evidence: SkillEvidenceSnapshot | null;
}

type AtomicUnlockCriteria = Exclude<UnlockCriteria, { kind: 'composite_all' }>;

function evaluateAtomicCriteriaForSession(
  criteria: AtomicUnlockCriteria,
  sessionId: string,
  sessionLogs: SetLogForSkillEval[]
): SessionCriterionEval {
  if (sessionLogs.length === 0) {
    return { passed: false, ratio: 0, evidence: null };
  }

  const latestAt = sessionLogs
    .map((l) => l.completedAtIso)
    .sort()
    .at(-1) as string;

  if (criteria.kind === 'isometric_sets') {
    const leverageFiltered = criteria.requiredLeverageLevel
      ? sessionLogs.filter((l) => l.leverageLevel === criteria.requiredLeverageLevel)
      : sessionLogs;

    const qualityFiltered =
      criteria.minTechnicalQuality != null
        ? leverageFiltered.filter(
            (l) =>
              l.sessionTechnicalQuality != null &&
              l.sessionTechnicalQuality >= criteria.minTechnicalQuality!
          )
        : leverageFiltered;

    const rirFiltered =
      criteria.minRir != null
        ? qualityFiltered.filter((l) => l.rir != null && l.rir >= criteria.minRir!)
        : qualityFiltered;

    const qualifyingSets = rirFiltered.filter(
      (l) => (l.holdSeconds ?? 0) >= criteria.minHoldSeconds
    );

    const bestHold = Math.max(0, ...rirFiltered.map((l) => l.holdSeconds ?? 0));
    const passed = qualifyingSets.length >= criteria.minSetsInSingleSession;

    const setRatio = Math.min(1, qualifyingSets.length / Math.max(1, criteria.minSetsInSingleSession));
    const holdRatio = Math.min(1, bestHold / Math.max(1, criteria.minHoldSeconds));
    const ratio = passed ? 1 : Math.max(setRatio * 0.85, holdRatio * 0.7);

    const evidenceSets = qualifyingSets.length > 0 ? qualifyingSets : rirFiltered;
    const evidence: SkillEvidenceSnapshot | null =
      evidenceSets.length > 0
        ? {
            sessionId,
            setLogIds: evidenceSets.map((l) => l.id),
            achievedAtIso: latestAt,
            summaryText: `${qualifyingSets.length || evidenceSets.length}×${bestHold}s${
              criteria.requiredLeverageLevel ? ` (${criteria.requiredLeverageLevel})` : ''
            }`,
            metricValue: bestHold,
            targetValue: criteria.minHoldSeconds,
          }
        : null;

    return { passed, ratio, evidence };
  }

  if (criteria.kind === 'rep_sets') {
    const validSets = sessionLogs.filter((l) => {
      const repsOk = (l.reps ?? 0) >= criteria.minReps;
      const weightKgOk =
        criteria.minAddedWeightKg == null || l.addedWeightKg >= criteria.minAddedWeightKg;
      const weightPctOk =
        criteria.minAddedWeightPctBw == null ||
        (l.bodyweightAtSessionKg > 0 &&
          l.addedWeightKg / l.bodyweightAtSessionKg >= criteria.minAddedWeightPctBw);
      const rirOk =
        criteria.minRir == null || (l.rir != null && l.rir >= criteria.minRir);
      const bandOk =
        criteria.maxBandAssistanceKg == null ||
        l.bandAssistanceKg <= criteria.maxBandAssistanceKg;
      return repsOk && weightKgOk && weightPctOk && rirOk && bandOk;
    });

    const bestReps = Math.max(0, ...sessionLogs.map((l) => l.reps ?? 0));
    const passed = validSets.length >= criteria.minSetsInSingleSession;
    const setRatio = Math.min(1, validSets.length / Math.max(1, criteria.minSetsInSingleSession));
    const repRatio = Math.min(1, bestReps / Math.max(1, criteria.minReps));
    const ratio = passed ? 1 : Math.max(setRatio * 0.85, repRatio * 0.65);

    const evidenceSets = validSets.length > 0 ? validSets : sessionLogs;
    const evidence: SkillEvidenceSnapshot = {
      sessionId,
      setLogIds: evidenceSets.map((l) => l.id),
      achievedAtIso: latestAt,
      summaryText: `${validSets.length || evidenceSets.length}×${bestReps} reps`,
      metricValue: bestReps,
      targetValue: criteria.minReps,
    };

    return { passed, ratio, evidence };
  }

  // kind === 'single_max_hold'
  const qualityFiltered =
    criteria.minTechnicalQuality != null
      ? sessionLogs.filter(
          (l) =>
            l.sessionTechnicalQuality != null &&
            l.sessionTechnicalQuality >= criteria.minTechnicalQuality!
        )
      : sessionLogs;

  const qualifying = qualityFiltered.filter(
    (l) => (l.holdSeconds ?? 0) >= criteria.minHoldSeconds
  );
  const bestHold = Math.max(0, ...qualityFiltered.map((l) => l.holdSeconds ?? 0));
  const passed = qualifying.length >= 1;
  const ratio = Math.min(1, bestHold / Math.max(1, criteria.minHoldSeconds));

  const bestLog = [...qualityFiltered].sort(
    (a, b) => (b.holdSeconds ?? 0) - (a.holdSeconds ?? 0)
  )[0];

  const evidence: SkillEvidenceSnapshot | null = bestLog
    ? {
        sessionId,
        setLogIds: [bestLog.id],
        achievedAtIso: bestLog.completedAtIso,
        summaryText: `Max hold ${bestHold}s (alvo ${criteria.minHoldSeconds}s)`,
        metricValue: bestHold,
        targetValue: criteria.minHoldSeconds,
      }
    : null;

  return { passed, ratio, evidence };
}

function evaluateCriteriaForSession(
  criteria: UnlockCriteria,
  sessionId: string,
  sessionLogs: SetLogForSkillEval[]
): SessionCriterionEval {
  if (criteria.kind !== 'composite_all') {
    return evaluateAtomicCriteriaForSession(criteria, sessionId, sessionLogs);
  }

  if (criteria.subCriteria.length === 0) {
    return { passed: false, ratio: 0, evidence: null };
  }

  const subResults = criteria.subCriteria.map((sub) =>
    evaluateAtomicCriteriaForSession(sub, sessionId, sessionLogs)
  );
  const passed = subResults.every((r) => r.passed);
  const ratio =
    subResults.reduce((acc, r) => acc + r.ratio, 0) / subResults.length;
  const evidences = subResults
    .map((r) => r.evidence)
    .filter((e): e is SkillEvidenceSnapshot => e !== null);

  const combinedEvidence: SkillEvidenceSnapshot | null =
    evidences.length > 0
      ? {
          sessionId,
          setLogIds: Array.from(new Set(evidences.flatMap((e) => e.setLogIds))),
          achievedAtIso: evidences
            .map((e) => e.achievedAtIso)
            .sort()
            .at(-1) as string,
          summaryText: evidences.map((e) => e.summaryText).join(' + '),
          metricValue: Math.round(ratio * 100),
          targetValue: 100,
        }
      : null;

  return { passed, ratio, evidence: combinedEvidence };
}

/** Verifica se há >= requiredCount sessões válidas dentro de uma janela de windowDays dias. */
function hasValidSessionWindow(
  passingSessions: Array<{ achievedAtMs: number; evidence: SkillEvidenceSnapshot | null }>,
  requiredCount: number,
  windowDays: number
): boolean {
  if (requiredCount <= 0) return true;
  if (passingSessions.length < requiredCount) return false;
  if (requiredCount === 1) return true;

  const sorted = [...passingSessions].sort((a, b) => a.achievedAtMs - b.achievedAtMs);
  const maxSpanMs = windowDays * MS_PER_DAY;

  for (let i = 0; i <= sorted.length - requiredCount; i += 1) {
    const endIdx = i + requiredCount - 1;
    if (sorted[endIdx].achievedAtMs - sorted[i].achievedAtMs <= maxSpanMs) {
      return true;
    }
  }
  return false;
}

/**
 * Avalia um único nó da Skill Tree.
 */
export function evaluateSkillNode(
  node: SkillNodeDefinition,
  matchingLogs: SetLogForSkillEval[],
  masteredNodeIds: ReadonlySet<string>,
  currentStatus: SkillStatus,
  isPriorityFocus: boolean,
  manualOverrideMastered = false
): SkillEvaluationResult {
  const missingStrictPrerequisiteIds = node.strictPrerequisiteIds.filter(
    (prereqId) => !masteredNodeIds.has(prereqId)
  );

  // Override manual sempre garante mastered
  if (manualOverrideMastered) {
    return {
      skillNodeId: node.id,
      previousStatus: currentStatus,
      computedStatus: 'mastered',
      progressPct: 100,
      newlyMastered: currentStatus !== 'mastered',
      newlyAvailable: false,
      missingStrictPrerequisiteIds,
      bestEvidence: null,
    };
  }

  // Pré-requisitos estritos pendentes -> bloqueado
  if (missingStrictPrerequisiteIds.length > 0 && currentStatus !== 'mastered') {
    return {
      skillNodeId: node.id,
      previousStatus: currentStatus,
      computedStatus: 'locked',
      progressPct: 0,
      newlyMastered: false,
      newlyAvailable: false,
      missingStrictPrerequisiteIds,
      bestEvidence: null,
    };
  }

  const criteria = node.unlockCriteria;
  const requiredSessionsCount = criteria.requiredSessionsCount ?? 2;
  const windowDays = criteria.windowDays ?? 14;
  const requireCleanForm = criteria.requireCleanForm ?? true;
  const maxJointDiscomfort = criteria.maxJointDiscomfort ?? 3;

  // Filtragem de guardrails de segurança e qualidade técnica
  const eligibleLogs = matchingLogs.filter((log) => {
    if (log.isWarmup) return false;
    if (
      node.primaryExerciseId != null &&
      log.exerciseId !== node.primaryExerciseId &&
      (!node.primaryExerciseSlug || log.exerciseSlug !== node.primaryExerciseSlug)
    ) {
      return false;
    }
    if (requireCleanForm && log.formQuality !== 'clean') return false;
    if (
      log.postSessionMaxJointDiscomfort != null &&
      log.postSessionMaxJointDiscomfort > maxJointDiscomfort
    ) {
      return false;
    }
    return true;
  });

  // Agrupar logs por sessão distinta
  const logsBySession = new Map<string, SetLogForSkillEval[]>();
  for (const log of eligibleLogs) {
    const list = logsBySession.get(log.sessionId);
    if (list) {
      list.push(log);
    } else {
      logsBySession.set(log.sessionId, [log]);
    }
  }

  const passingSessions: Array<{
    sessionId: string;
    achievedAtMs: number;
    evidence: SkillEvidenceSnapshot | null;
  }> = [];

  let bestPartialRatio = 0;
  let bestEvidence: SkillEvidenceSnapshot | null = null;
  let bestEvidenceScore = -1;

  for (const [sessionId, sessionLogs] of logsBySession.entries()) {
    const evalRes = evaluateCriteriaForSession(criteria, sessionId, sessionLogs);
    const latestMs = Math.max(
      ...sessionLogs.map((l) => {
        const parsed = Date.parse(l.completedAtIso);
        return Number.isFinite(parsed) ? parsed : 0;
      })
    );

    if (evalRes.passed) {
      passingSessions.push({
        sessionId,
        achievedAtMs: latestMs,
        evidence: evalRes.evidence,
      });
    }

    if (evalRes.ratio > bestPartialRatio) {
      bestPartialRatio = evalRes.ratio;
    }

    const score = (evalRes.passed ? 10 : 0) + evalRes.ratio;
    if (evalRes.evidence && score >= bestEvidenceScore) {
      bestEvidenceScore = score;
      bestEvidence = evalRes.evidence;
    }
  }

  const criteriaSatisfied = hasValidSessionWindow(
    passingSessions,
    requiredSessionsCount,
    windowDays
  );

  // Já dominada anteriormente ou dominada agora
  if (currentStatus === 'mastered' || criteriaSatisfied) {
    return {
      skillNodeId: node.id,
      previousStatus: currentStatus,
      computedStatus: 'mastered',
      progressPct: 100,
      newlyMastered: currentStatus !== 'mastered',
      newlyAvailable: false,
      missingStrictPrerequisiteIds: [],
      bestEvidence,
    };
  }

  // Progresso parcial (ainda não atingiu 2 sessões válidas em 14 dias)
  let progressPct = 0;
  if (passingSessions.length > 0 && requiredSessionsCount > 1) {
    // Ex.: 1 de 2 sessões válidas = 50% (limitado a 95% enquanto não completa as sessões exigidas)
    const maxPassingInWindow = Math.min(passingSessions.length, requiredSessionsCount - 1);
    progressPct = Math.min(95, Math.round((maxPassingInWindow / requiredSessionsCount) * 100));
  } else {
    progressPct = Math.min(80, Math.round(bestPartialRatio * 80));
  }

  const computedStatus: SkillStatus = isPriorityFocus ? 'in_focus' : 'available';
  const newlyAvailable = currentStatus === 'locked';

  return {
    skillNodeId: node.id,
    previousStatus: currentStatus,
    computedStatus,
    progressPct,
    newlyMastered: false,
    newlyAvailable,
    missingStrictPrerequisiteIds: [],
    bestEvidence,
  };
}

/** Ordenação topológica segura (Kahn) para avaliar pré-requisitos antes dos dependentes. */
function topologicalOrderNodes(nodes: SkillNodeDefinition[]): SkillNodeDefinition[] {
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const inDegree = new Map<string, number>();
  const children = new Map<string, string[]>();

  for (const node of nodes) {
    inDegree.set(node.id, 0);
    children.set(node.id, []);
  }

  for (const node of nodes) {
    for (const prereqId of node.strictPrerequisiteIds) {
      if (!nodeById.has(prereqId)) continue;
      inDegree.set(node.id, (inDegree.get(node.id) ?? 0) + 1);
      children.get(prereqId)!.push(node.id);
    }
  }

  const queue: string[] = [];
  for (const node of nodes) {
    if ((inDegree.get(node.id) ?? 0) === 0) {
      queue.push(node.id);
    }
  }

  const ordered: SkillNodeDefinition[] = [];
  while (queue.length > 0) {
    const id = queue.shift()!;
    const node = nodeById.get(id);
    if (node) ordered.push(node);

    for (const childId of children.get(id) ?? []) {
      const nextDeg = (inDegree.get(childId) ?? 1) - 1;
      inDegree.set(childId, nextDeg);
      if (nextDeg === 0) {
        queue.push(childId);
      }
    }
  }

  // Fallback para qualquer nó restante caso haja ciclo acidental
  if (ordered.length < nodes.length) {
    const seen = new Set(ordered.map((n) => n.id));
    for (const node of nodes) {
      if (!seen.has(node.id)) ordered.push(node);
    }
  }

  return ordered;
}

/**
 * Avalia todo o grafo da Skill Tree em ordem topológica, propagando
 * desbloqueios em cascata (ex.: pai vira mastered -> filho vira available na mesma passada).
 */
export function evaluateSkillGraph(
  nodes: SkillNodeDefinition[],
  recentLogs: SetLogForSkillEval[],
  currentProgressByNodeId: Record<string, SkillNodeProgressInput>
): SkillEvaluationResult[] {
  const ordered = topologicalOrderNodes(nodes);
  const masteredNodeIds = new Set<string>();

  // Semeia nós já dominados ou com override manual
  for (const node of nodes) {
    const progress = currentProgressByNodeId[node.id];
    if (progress?.status === 'mastered' || progress?.manualOverrideMastered) {
      masteredNodeIds.add(node.id);
    }
  }

  const resultByNodeId = new Map<string, SkillEvaluationResult>();

  for (const node of ordered) {
    const progress = currentProgressByNodeId[node.id] ?? {
      status: 'locked' as SkillStatus,
      isPriorityFocus: false,
      manualOverrideMastered: false,
    };

    const matchingLogs =
      node.primaryExerciseId == null && !node.primaryExerciseSlug
        ? recentLogs
        : recentLogs.filter(
            (log) =>
              (node.primaryExerciseId != null && log.exerciseId === node.primaryExerciseId) ||
              (node.primaryExerciseSlug != null &&
                log.exerciseSlug === node.primaryExerciseSlug)
          );

    const evaluation = evaluateSkillNode(
      node,
      matchingLogs,
      masteredNodeIds,
      progress.status,
      progress.isPriorityFocus,
      Boolean(progress.manualOverrideMastered)
    );

    if (evaluation.computedStatus === 'mastered') {
      masteredNodeIds.add(node.id);
    }

    resultByNodeId.set(node.id, evaluation);
  }

  return nodes.map((n) => resultByNodeId.get(n.id)!);
}

export const skillEvaluator: SkillEvaluator = {
  evaluateNode: (
    node,
    matchingLogs,
    masteredNodeIds,
    currentStatus,
    isPriorityFocus,
    manualOverrideMastered
  ) =>
    evaluateSkillNode(
      node,
      matchingLogs,
      masteredNodeIds,
      currentStatus,
      isPriorityFocus,
      manualOverrideMastered
    ),
  evaluateGraph: (nodes, recentLogs, currentProgressByNodeId) =>
    evaluateSkillGraph(nodes, recentLogs, currentProgressByNodeId),
};
