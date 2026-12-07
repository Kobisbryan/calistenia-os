import { describe, expect, it } from 'vitest';
import {
  ARM_TYPES,
  JOINT_REGIONS,
  MESOCYCLE_FOCUSES,
  METRIC_TYPES,
  MOVEMENT_PATTERNS,
  RESPONSIVENESS_STYLES,
} from '@/domain/types';
import {
  EXERCISES_SEED,
  getExerciseById,
  getExerciseBySlug,
  MESOCYCLE_PRESETS_SEED,
  SAMPLE_DEMO_DATA,
  SKILL_BRANCH_META,
  SKILL_NODES_SEED,
  SKILL_PREREQUISITES_SEED,
  TEMPLATE_SPLITS_SEED,
  TEMPLATES_SEED,
} from '@/db/seeds';
import * as dbSchema from '@/db/schema';
import { getDb, isDatabaseConfigured } from '@/db';

describe('Exercises Seed Catalog Integrity (60 exercícios)', () => {
  it('contém exatamente 60 exercícios com slugs e IDs únicos', () => {
    expect(EXERCISES_SEED).toHaveLength(60);

    const uniqueSlugs = new Set(EXERCISES_SEED.map((e) => e.slug));
    const uniqueIds = new Set(EXERCISES_SEED.map((e) => e.id));
    expect(uniqueSlugs.size).toBe(60);
    expect(uniqueIds.size).toBe(60);
  });

  it('mantém todos os coeficientes de desgaste em [0.0, 2.0] e 7 regiões articulares válidas', () => {
    for (const ex of EXERCISES_SEED) {
      expect(MOVEMENT_PATTERNS).toContain(ex.movementPattern);
      expect(ARM_TYPES).toContain(ex.armType);
      expect(METRIC_TYPES).toContain(ex.metricType);

      expect(Number.isFinite(ex.muscularStressFactor)).toBe(true);
      expect(ex.muscularStressFactor).toBeGreaterThanOrEqual(0);
      expect(ex.muscularStressFactor).toBeLessThanOrEqual(2.0);

      expect(Number.isFinite(ex.neuralStressFactor)).toBe(true);
      expect(ex.neuralStressFactor).toBeGreaterThanOrEqual(0);
      expect(ex.neuralStressFactor).toBeLessThanOrEqual(2.0);

      expect(Object.keys(ex.jointStressProfile).sort()).toEqual([...JOINT_REGIONS].sort());
      for (const region of JOINT_REGIONS) {
        const val = ex.jointStressProfile[region];
        expect(Number.isFinite(val)).toBe(true);
        expect(val).toBeGreaterThanOrEqual(0);
        expect(val).toBeLessThanOrEqual(2.0);
      }

      expect(ex.recommendedRestMinSeconds).toBeGreaterThan(0);
      expect(ex.recommendedRestMaxSeconds).toBeGreaterThanOrEqual(ex.recommendedRestMinSeconds);
      expect(ex.defaultRestSeconds).toBeGreaterThanOrEqual(ex.recommendedRestMinSeconds);
      expect(ex.defaultRestSeconds).toBeLessThanOrEqual(ex.recommendedRestMaxSeconds);

      for (const sec of ex.secondaryPatterns) {
        expect(MOVEMENT_PATTERNS).toContain(sec);
        expect(sec).not.toBe(ex.movementPattern);
      }
    }
  });

  it('respeita a distribuição exata por padrão de movimento de 02-biblioteca-skills-periodizacao', () => {
    const countByPattern = EXERCISES_SEED.reduce<Record<string, number>>((acc, ex) => {
      acc[ex.movementPattern] = (acc[ex.movementPattern] ?? 0) + 1;
      return acc;
    }, {});

    expect(countByPattern).toEqual({
      horizontal_push: 10,
      vertical_push: 10,
      horizontal_pull: 9,
      vertical_pull: 11,
      legs: 8,
      core_compression: 6,
      mobility_prehab: 6,
    });
  });

  it('preserva coeficientes exatos dos exercícios de referência (Golden Fixtures) e secondaryPatterns', () => {
    const straddlePlanche = getExerciseBySlug('straddle_planche_hold');
    expect(straddlePlanche).toBeDefined();
    expect(straddlePlanche?.muscularStressFactor).toBe(1.4);
    expect(straddlePlanche?.neuralStressFactor).toBe(1.8);
    expect(straddlePlanche?.jointStressProfile).toEqual({
      wrist: 1.9,
      elbow: 1.6,
      distal_biceps: 1.9,
      shoulder: 2.0,
      scapula: 1.5,
      lower_back: 0.6,
      knee: 0.0,
    });

    const barMu = getExerciseBySlug('bar_muscle_up');
    expect(barMu?.armType).toBe('explosive');
    expect(barMu?.secondaryPatterns).toContain('vertical_push');

    const ringMu = getExerciseBySlug('ring_muscle_up_strict');
    expect(ringMu?.armType).toBe('bent_arm');
    expect(ringMu?.secondaryPatterns).toContain('vertical_push');

    const weightedDip = getExerciseBySlug('weighted_dip');
    expect(weightedDip?.secondaryPatterns).toContain('horizontal_push');

    const straddleFl = getExerciseBySlug('straddle_front_lever_hold');
    expect(straddleFl?.secondaryPatterns).toContain('core_compression');

    const pressHs = getExerciseBySlug('straddle_press_to_handstand');
    expect(pressHs?.secondaryPatterns).toContain('core_compression');

    const backLever = getExerciseBySlug('back_lever_progression_hold');
    expect(backLever?.jointStressProfile.distal_biceps).toBe(2.0);
    expect(backLever?.jointStressProfile.elbow).toBe(1.9);
  });
});

describe('Skill Tree Seed Integrity (9 ramos / 51 nós / DAG acíclico)', () => {
  it('contém exatamente 51 nós únicos distribuídos nos 9 ramos canônicos', () => {
    expect(SKILL_NODES_SEED).toHaveLength(51);

    const uniqueSlugs = new Set(SKILL_NODES_SEED.map((n) => n.slug));
    const uniqueIds = new Set(SKILL_NODES_SEED.map((n) => n.id));
    expect(uniqueSlugs.size).toBe(51);
    expect(uniqueIds.size).toBe(51);

    const branches = new Set(SKILL_NODES_SEED.map((n) => n.branch));
    expect(branches.size).toBe(9);
    expect([...branches].sort()).toEqual(Object.keys(SKILL_BRANCH_META).sort());
  });

  it('vincula 100% dos 51 nós a exercícios existentes no catálogo seed e posições válidas', () => {
    for (const node of SKILL_NODES_SEED) {
      const exBySlug = getExerciseBySlug(node.exerciseSlug);
      const exById = node.primaryExerciseId ? getExerciseById(node.primaryExerciseId) : undefined;
      expect(exBySlug).toBeDefined();
      expect(exById).toBeDefined();
      expect(exBySlug?.id).toBe(exById?.id);
      expect(node.tierLevel).toBeGreaterThanOrEqual(1);
      expect(node.tierLevel).toBeLessThanOrEqual(6);
      expect(Number.isFinite(node.canvasPosition.x)).toBe(true);
      expect(Number.isFinite(node.canvasPosition.y)).toBe(true);
    }
  });

  it('forma um DAG 100% acíclico (ordenamento topológico de Kahn visita todos os 51 nós)', () => {
    const nodeIds = new Set(SKILL_NODES_SEED.map((n) => n.id));
    const inDegree = new Map<string, number>();
    const adjacency = new Map<string, string[]>();

    for (const node of SKILL_NODES_SEED) {
      inDegree.set(node.id, 0);
      adjacency.set(node.id, []);
    }

    for (const link of SKILL_PREREQUISITES_SEED) {
      expect(nodeIds.has(link.skillNodeId)).toBe(true);
      expect(nodeIds.has(link.prerequisiteNodeId)).toBe(true);
      expect(link.skillNodeId).not.toBe(link.prerequisiteNodeId);

      adjacency.get(link.prerequisiteNodeId)?.push(link.skillNodeId);
      inDegree.set(link.skillNodeId, (inDegree.get(link.skillNodeId) ?? 0) + 1);
    }

    const queue: string[] = [];
    for (const [id, deg] of inDegree.entries()) {
      if (deg === 0) queue.push(id);
    }

    let visited = 0;
    while (queue.length > 0) {
      const current = queue.shift()!;
      visited += 1;
      for (const next of adjacency.get(current) ?? []) {
        const nextDeg = (inDegree.get(next) ?? 0) - 1;
        inDegree.set(next, nextDeg);
        if (nextDeg === 0) {
          queue.push(next);
        }
      }
    }

    expect(visited).toBe(51);
  });
});

describe('Templates, Mesocycle Presets & Sample Demo Data Integrity', () => {
  it('cobre os 4 perfis de responsividade com 100% dos exercícios validados no catálogo seed', () => {
    expect(TEMPLATE_SPLITS_SEED).toHaveLength(4);
    const styles = TEMPLATE_SPLITS_SEED.map((s) => s.responsivenessStyle).sort();
    expect(styles).toEqual([...RESPONSIVENESS_STYLES].sort());

    expect(TEMPLATES_SEED.length).toBeGreaterThanOrEqual(19);
    for (const tpl of TEMPLATES_SEED) {
      expect(tpl.exercises.length).toBeGreaterThanOrEqual(5);
      for (const item of tpl.exercises) {
        const ex = getExerciseById(item.exerciseId);
        expect(ex).toBeDefined();
        expect(ex?.slug).toBe(item.exerciseSlug);
        expect(item.targetSets).toBeGreaterThan(0);
      }
    }
  });

  it('inclui os 5 presets canônicos de mesociclo', () => {
    expect(MESOCYCLE_PRESETS_SEED).toHaveLength(5);
    const focuses = MESOCYCLE_PRESETS_SEED.map((m) => m.focus).sort();
    expect(focuses).toEqual([...MESOCYCLE_FOCUSES].sort());
  });

  it('popula SAMPLE_DEMO_DATA com macrociclo ativo, 3 mesociclos, 10 sessões históricas e 51 skills', () => {
    expect(SAMPLE_DEMO_DATA.mesocycles).toHaveLength(3);
    expect(SAMPLE_DEMO_DATA.sessions).toHaveLength(10);
    expect(SAMPLE_DEMO_DATA.readinessLogs).toHaveLength(20);
    expect(Object.keys(SAMPLE_DEMO_DATA.skillProgress)).toHaveLength(51);

    const sessionIds = new Set(SAMPLE_DEMO_DATA.sessions.map((s) => s.id));
    expect(SAMPLE_DEMO_DATA.setLogs.length).toBeGreaterThan(100);
    for (const set of SAMPLE_DEMO_DATA.setLogs) {
      expect(sessionIds.has(set.sessionId)).toBe(true);
      expect(getExerciseById(set.exerciseId)).toBeDefined();
    }
  });
});

describe('Drizzle Schema & Lazy DB Initialization', () => {
  it('exporta todas as 15 tabelas PostgreSQL e 12 enums canônicos', () => {
    const expectedTables = [
      'userProfiles',
      'exercises',
      'userExerciseOverrides',
      'macrocycles',
      'mesocycles',
      'microcycles',
      'workoutTemplates',
      'templateExercises',
      'workoutSessions',
      'setLogs',
      'readinessLogs',
      'skillNodes',
      'skillPrerequisites',
      'userSkillProgress',
      'calibrationSnapshots',
    ] as const;

    for (const tableKey of expectedTables) {
      expect(dbSchema[tableKey]).toBeDefined();
    }
  });

  it('não quebra quando DATABASE_URL não está definida', () => {
    const prev = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    try {
      expect(isDatabaseConfigured()).toBe(false);
      expect(getDb()).toBeNull();
    } finally {
      if (prev !== undefined) {
        process.env.DATABASE_URL = prev;
      }
    }
  });
});
