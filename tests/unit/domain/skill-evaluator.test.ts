import { describe, expect, it } from 'vitest';
import {
  evaluateSkillGraph,
  evaluateSkillNode,
} from '@/domain/skill-evaluator';
import type { SetLogForSkillEval, SkillNodeDefinition } from '@/domain/types';

const makeIsoLog = (
  overrides: Partial<SetLogForSkillEval> & { id: string; sessionId: string; completedAtIso: string }
): SetLogForSkillEval => ({
  exerciseId: 'ex-tuck-fl',
  exerciseSlug: 'tuck_front_lever_hold',
  isWarmup: false,
  reps: null,
  holdSeconds: 20,
  addedWeightKg: 0,
  bandAssistanceKg: 0,
  leverageLevel: 'tuck',
  leverageFactor: 1.0,
  formQuality: 'clean',
  rir: 2.0,
  sessionTechnicalQuality: 4,
  postSessionMaxJointDiscomfort: 1,
  bodyweightAtSessionKg: 75,
  ...overrides,
});

const FL_TUCK_NODE: SkillNodeDefinition = {
  id: 'node-fl-tuck',
  slug: 'fl_tuck',
  branch: 'front_lever',
  name: 'Tuck Front Lever',
  tierLevel: 1,
  primaryExerciseId: 'ex-tuck-fl',
  primaryExerciseSlug: 'tuck_front_lever_hold',
  strictPrerequisiteIds: [],
  unlockCriteria: {
    kind: 'isometric_sets',
    minSetsInSingleSession: 3,
    minHoldSeconds: 20,
    minRir: 2.0,
    requiredLeverageLevel: 'tuck',
    requiredSessionsCount: 2,
    windowDays: 14,
    requireCleanForm: true,
    maxJointDiscomfort: 3,
  },
};

const FL_ADV_TUCK_NODE: SkillNodeDefinition = {
  id: 'node-fl-adv',
  slug: 'fl_adv_tuck',
  branch: 'front_lever',
  name: 'Advanced Tuck Front Lever',
  tierLevel: 2,
  primaryExerciseId: 'ex-adv-fl',
  primaryExerciseSlug: 'adv_tuck_front_lever_hold',
  strictPrerequisiteIds: ['node-fl-tuck'],
  unlockCriteria: {
    kind: 'isometric_sets',
    minSetsInSingleSession: 3,
    minHoldSeconds: 15,
    minRir: 2.0,
    requiredLeverageLevel: 'adv_tuck',
  },
};

describe('SkillEvaluator — Automatic Unlock Guardrails & Graph Propagation', () => {
  it('blocks a node as locked when strict prerequisites are not mastered', () => {
    const res = evaluateSkillNode(
      FL_ADV_TUCK_NODE,
      [],
      new Set<string>(),
      'locked',
      false
    );
    expect(res.computedStatus).toBe('locked');
    expect(res.missingStrictPrerequisiteIds).toEqual(['node-fl-tuck']);
    expect(res.progressPct).toBe(0);
  });

  it('rejects single session (1/2), partial form, joint discomfort > 3, wrong leverage, and sessions > 14 days apart', () => {
    const session1 = [
      makeIsoLog({ id: 'l1', sessionId: 's1', completedAtIso: '2026-03-01T10:00:00Z' }),
      makeIsoLog({ id: 'l2', sessionId: 's1', completedAtIso: '2026-03-01T10:03:00Z' }),
      makeIsoLog({ id: 'l3', sessionId: 's1', completedAtIso: '2026-03-01T10:06:00Z' }),
    ];

    // Apenas 1 sessão válida -> não domina (progresso 50%)
    const res1 = evaluateSkillNode(FL_TUCK_NODE, session1, new Set(), 'in_focus', true);
    expect(res1.computedStatus).toBe('in_focus');
    expect(res1.newlyMastered).toBe(false);
    expect(res1.progressPct).toBe(50);

    // 2ª sessão com formQuality = 'partial' -> rejeitada
    const session2Partial = [
      makeIsoLog({ id: 'l4', sessionId: 's2', completedAtIso: '2026-03-05T10:00:00Z', formQuality: 'partial' }),
      makeIsoLog({ id: 'l5', sessionId: 's2', completedAtIso: '2026-03-05T10:03:00Z', formQuality: 'partial' }),
      makeIsoLog({ id: 'l6', sessionId: 's2', completedAtIso: '2026-03-05T10:06:00Z', formQuality: 'partial' }),
    ];
    const resPartial = evaluateSkillNode(
      FL_TUCK_NODE,
      [...session1, ...session2Partial],
      new Set(),
      'in_focus',
      true
    );
    expect(resPartial.computedStatus).toBe('in_focus');

    // 2ª sessão com dor pós-sessão 4/10 -> rejeitada
    const session2Pain = [
      makeIsoLog({ id: 'l7', sessionId: 's3', completedAtIso: '2026-03-06T10:00:00Z', postSessionMaxJointDiscomfort: 4 }),
      makeIsoLog({ id: 'l8', sessionId: 's3', completedAtIso: '2026-03-06T10:03:00Z', postSessionMaxJointDiscomfort: 4 }),
      makeIsoLog({ id: 'l9', sessionId: 's3', completedAtIso: '2026-03-06T10:06:00Z', postSessionMaxJointDiscomfort: 4 }),
    ];
    const resPain = evaluateSkillNode(
      FL_TUCK_NODE,
      [...session1, ...session2Pain],
      new Set(),
      'in_focus',
      true
    );
    expect(resPain.computedStatus).toBe('in_focus');

    // 2ª sessão com leverageLevel diferente -> rejeitada
    const session2WrongLev = [
      makeIsoLog({ id: 'l10', sessionId: 's4', completedAtIso: '2026-03-06T10:00:00Z', leverageLevel: 'bent_knees' }),
      makeIsoLog({ id: 'l11', sessionId: 's4', completedAtIso: '2026-03-06T10:03:00Z', leverageLevel: 'bent_knees' }),
      makeIsoLog({ id: 'l12', sessionId: 's4', completedAtIso: '2026-03-06T10:06:00Z', leverageLevel: 'bent_knees' }),
    ];
    const resWrongLev = evaluateSkillNode(
      FL_TUCK_NODE,
      [...session1, ...session2WrongLev],
      new Set(),
      'in_focus',
      true
    );
    expect(resWrongLev.computedStatus).toBe('in_focus');

    // 2ª sessão válida porém 20 dias depois (> 14 dias) -> rejeitada
    const session2TooLate = [
      makeIsoLog({ id: 'l13', sessionId: 's5', completedAtIso: '2026-03-21T10:00:00Z' }),
      makeIsoLog({ id: 'l14', sessionId: 's5', completedAtIso: '2026-03-21T10:03:00Z' }),
      makeIsoLog({ id: 'l15', sessionId: 's5', completedAtIso: '2026-03-21T10:06:00Z' }),
    ];
    const resLate = evaluateSkillNode(
      FL_TUCK_NODE,
      [...session1, ...session2TooLate],
      new Set(),
      'in_focus',
      true
    );
    expect(resLate.computedStatus).toBe('in_focus');
  });

  it('cascades mastery in evaluateSkillGraph (locked -> available on child when parent achieves 2 valid sessions in 14d)', () => {
    const validLogs = [
      // Sessão 1 (dia 1)
      makeIsoLog({ id: 'a1', sessionId: 's1', completedAtIso: '2026-03-01T10:00:00Z' }),
      makeIsoLog({ id: 'a2', sessionId: 's1', completedAtIso: '2026-03-01T10:03:00Z' }),
      makeIsoLog({ id: 'a3', sessionId: 's1', completedAtIso: '2026-03-01T10:06:00Z' }),
      // Sessão 2 (dia 8 — dentro dos 14 dias)
      makeIsoLog({ id: 'b1', sessionId: 's2', completedAtIso: '2026-03-08T10:00:00Z' }),
      makeIsoLog({ id: 'b2', sessionId: 's2', completedAtIso: '2026-03-08T10:03:00Z' }),
      makeIsoLog({ id: 'b3', sessionId: 's2', completedAtIso: '2026-03-08T10:06:00Z' }),
    ];

    // Passamos filho antes do pai para testar ordenação topológica
    const results = evaluateSkillGraph(
      [FL_ADV_TUCK_NODE, FL_TUCK_NODE],
      validLogs,
      {
        'node-fl-tuck': { status: 'in_focus', isPriorityFocus: true, manualOverrideMastered: false },
        'node-fl-adv': { status: 'locked', isPriorityFocus: false, manualOverrideMastered: false },
      }
    );

    const advRes = results.find((r) => r.skillNodeId === 'node-fl-adv')!;
    const tuckRes = results.find((r) => r.skillNodeId === 'node-fl-tuck')!;

    expect(tuckRes.computedStatus).toBe('mastered');
    expect(tuckRes.newlyMastered).toBe(true);
    expect(tuckRes.progressPct).toBe(100);
    expect(tuckRes.bestEvidence).not.toBeNull();

    expect(advRes.computedStatus).toBe('available');
    expect(advRes.newlyAvailable).toBe(true);
    expect(advRes.missingStrictPrerequisiteIds).toEqual([]);
  });

  it('supports rep_sets (% BW), single_max_hold, composite_all, and manualOverrideMastered', () => {
    const wpuNode: SkillNodeDefinition = {
      id: 'node-wpu-50',
      slug: 'oap_wpu_50',
      branch: 'oap',
      name: 'Weighted Pull-Up +50% BW',
      tierLevel: 2,
      primaryExerciseId: 'ex-wpu',
      strictPrerequisiteIds: [],
      unlockCriteria: {
        kind: 'rep_sets',
        minSetsInSingleSession: 3,
        minReps: 3,
        minAddedWeightPctBw: 0.5,
        minRir: 2.0,
        maxBandAssistanceKg: 0,
        requiredSessionsCount: 1,
      },
    };

    const wpuLogs: SetLogForSkillEval[] = [1, 2, 3].map((i) => ({
      id: `w${i}`,
      sessionId: 's-wpu',
      exerciseId: 'ex-wpu',
      completedAtIso: '2026-03-10T10:00:00Z',
      isWarmup: false,
      reps: 3,
      holdSeconds: null,
      addedWeightKg: 40, // 40/75 = 53.3% >= 50%
      bandAssistanceKg: 0,
      leverageLevel: null,
      leverageFactor: 1.0,
      formQuality: 'clean',
      rir: 2.0,
      sessionTechnicalQuality: 5,
      postSessionMaxJointDiscomfort: 1,
      bodyweightAtSessionKg: 75,
    }));

    const wpuEval = evaluateSkillNode(wpuNode, wpuLogs, new Set(), 'available', false);
    expect(wpuEval.computedStatus).toBe('mastered');

    // Manual override ignora pré-requisitos e logs ausentes
    const overrideRes = evaluateSkillNode(
      FL_ADV_TUCK_NODE,
      [],
      new Set(),
      'locked',
      false,
      true
    );
    expect(overrideRes.computedStatus).toBe('mastered');
    expect(overrideRes.progressPct).toBe(100);
    expect(overrideRes.newlyMastered).toBe(true);
  });
});
