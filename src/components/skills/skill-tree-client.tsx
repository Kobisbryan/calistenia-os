'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type NodeTypes,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  CheckCircle2,
  CircleDot,
  Crosshair,
  GitBranch,
  ListTree,
  Lock,
  Network,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  evaluateSkillGraph,
  JOINT_REGIONS,
  type EffectiveExercise,
  type SetLogForSkillEval,
  type SkillStatus,
} from '@/domain';
import {
  SKILL_BRANCH_META,
  SKILL_NODES_BY_ID,
  SKILL_NODES_SEED,
  SKILL_PREREQUISITES_SEED,
  type SeedSkillNodeDefinition,
  type SkillBranchId,
} from '@/db/seeds';
import { useAppStore } from '@/lib/store/app-store';
import { Badge, Button, Input } from '@/components/ui';
import { cn } from '@/lib/utils';
import {
  SkillTreeNode,
  type SkillFlowNode,
  type SkillFlowNodeData,
} from './skill-tree-node';
import {
  SkillDetailPanel,
  type EvaluatedSkillEntry,
} from './skill-detail-panel';
import { SkillAccessibleList } from './skill-accessible-list';

const BRANCH_ORDER: SkillBranchId[] = [
  'planche',
  'front_lever',
  'back_lever',
  'handstand',
  'muscle_up',
  'oap',
  'human_flag',
  'compression',
  'legs',
];

const NODE_TYPES: NodeTypes = {
  skillNode: SkillTreeNode,
};

function collectConnectedLineage(
  selectedId: string,
  visibleIds: Set<string>,
): Set<string> {
  const connected = new Set<string>([selectedId]);

  // Ancestors (recursive strict prerequisites)
  const stack: string[] = [selectedId];
  while (stack.length > 0) {
    const currentId = stack.pop()!;
    const current = SKILL_NODES_BY_ID[currentId];
    if (!current) continue;
    for (const prereqId of current.strictPrerequisiteIds) {
      if (visibleIds.has(prereqId) && !connected.has(prereqId)) {
        connected.add(prereqId);
        stack.push(prereqId);
      }
    }
  }

  // Direct children (what unlocks next)
  for (const node of SKILL_NODES_SEED) {
    if (
      visibleIds.has(node.id) &&
      node.strictPrerequisiteIds.includes(selectedId)
    ) {
      connected.add(node.id);
    }
  }

  return connected;
}

interface SkillFlowCanvasProps {
  nodes: SkillFlowNode[];
  edges: Edge[];
  branchFilter: SkillBranchId | 'all';
  onSelectNode: (nodeId: string) => void;
}

function SkillFlowCanvas({
  nodes,
  edges,
  branchFilter,
  onSelectNode,
}: SkillFlowCanvasProps) {
  const { fitView } = useReactFlow();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fitView({ padding: 0.16, duration: 280 });
    }, 40);
    return () => window.clearTimeout(timer);
  }, [branchFilter, fitView]);

  return (
    <ReactFlow<SkillFlowNode, Edge>
      nodes={nodes}
      edges={edges}
      nodeTypes={NODE_TYPES}
      onNodeClick={(_, node) => onSelectNode(node.id)}
      nodesConnectable={false}
      nodesDraggable={false}
      elementsSelectable
      minZoom={0.3}
      maxZoom={1.6}
      fitView
      fitViewOptions={{ padding: 0.16 }}
      proOptions={{ hideAttribution: true }}
      className="bg-[var(--bg-canvas)]"
    >
      <Background
        variant={BackgroundVariant.Dots}
        gap={22}
        size={1.2}
        color="#243041"
      />
      <Controls
        showInteractive={false}
        className="!border !border-[var(--border-default)] !bg-[var(--bg-surface-2)] !shadow-lg [&>button]:!border-b-[var(--border-subtle)] [&>button]:!bg-[var(--bg-surface-2)] [&>button]:!text-[var(--text-primary)] [&>button:hover]:!bg-[var(--bg-surface-3)]"
      />
      <MiniMap
        pannable
        zoomable
        maskColor="rgba(9, 11, 14, 0.72)"
        className="!hidden sm:!block !rounded-lg !border !border-[var(--border-default)] !bg-[var(--bg-surface-1)]"
        nodeColor={(node) => {
          const status = (node.data as SkillFlowNodeData | undefined)?.status;
          if (status === 'mastered') return '#10b981';
          if (status === 'in_focus') return '#a3e635';
          if (status === 'available') return '#22d3ee';
          return '#334155';
        }}
      />
    </ReactFlow>
  );
}

export function SkillTreeClient() {
  const {
    profile,
    effectiveExercises,
    sessions,
    setLogs,
    readinessLogs,
    skillProgress,
    templates,
    setSkillFocus,
    toggleSkillMastered,
    addTemplateExercise,
    reorderTemplateExercises,
  } = useAppStore();

  const [branchFilter, setBranchFilter] = useState<SkillBranchId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'graph' | 'list'>('graph');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const exercisesById = useMemo(() => {
    const map = new Map<string, EffectiveExercise>();
    for (const ex of effectiveExercises) {
      map.set(ex.id, ex);
    }
    return map;
  }, [effectiveExercises]);

  // Convert store setLogs + sessions + readinessLogs into SetLogForSkillEval[]
  const logsForSkillEval = useMemo<SetLogForSkillEval[]>(() => {
    const sessionById = new Map(sessions.map((s) => [s.id, s]));
    const postPainBySession = new Map<string, number>();

    for (const r of readinessLogs) {
      if (r.deletedAt || !r.sessionId || r.timing !== 'post_workout') continue;
      let maxPain = 0;
      for (const region of JOINT_REGIONS) {
        const val = r.jointDiscomfortScores[region];
        if (typeof val === 'number' && val > maxPain) maxPain = val;
      }
      const prev = postPainBySession.get(r.sessionId) ?? 0;
      if (maxPain > prev) postPainBySession.set(r.sessionId, maxPain);
    }

    return setLogs
      .filter((l) => !l.deletedAt)
      .map((l) => {
        const sess = sessionById.get(l.sessionId);
        return {
          id: l.id,
          sessionId: l.sessionId,
          exerciseId: l.exerciseId,
          exerciseSlug: l.exerciseSlug,
          completedAtIso: l.completedAt,
          isWarmup: l.isWarmup,
          reps: l.reps ?? null,
          holdSeconds: l.holdSeconds ?? null,
          addedWeightKg: l.addedWeightKg,
          bandAssistanceKg: l.bandAssistanceKg ?? 0,
          leverageLevel: l.leverageLevel ?? null,
          leverageFactor: l.leverageFactor,
          formQuality: l.formQuality,
          rir: l.rir ?? null,
          sessionTechnicalQuality: sess?.technicalQualityScore ?? null,
          postSessionMaxJointDiscomfort: postPainBySession.get(l.sessionId) ?? null,
          bodyweightAtSessionKg: sess?.bodyweightAtSessionKg ?? profile.bodyweightKg,
        };
      });
  }, [setLogs, sessions, readinessLogs, profile.bodyweightKg]);

  // Live evaluation via @/domain evaluateSkillGraph
  const evaluatedEntries = useMemo<EvaluatedSkillEntry[]>(() => {
    const progressInput = Object.fromEntries(
      SKILL_NODES_SEED.map((node) => {
        const rec = skillProgress[node.id];
        return [
          node.id,
          {
            status: rec?.status ?? ('locked' as SkillStatus),
            isPriorityFocus: Boolean(rec?.isPriorityFocus),
            manualOverrideMastered: Boolean(rec?.manualOverrideMastered),
          },
        ];
      }),
    );

    const evaluations = evaluateSkillGraph(
      SKILL_NODES_SEED,
      logsForSkillEval,
      progressInput,
    );
    const evalById = new Map(evaluations.map((e) => [e.skillNodeId, e]));

    return SKILL_NODES_SEED.map((node) => {
      const evaluation = evalById.get(node.id)!;
      const stored = skillProgress[node.id];
      const exercise = node.primaryExerciseId
        ? exercisesById.get(node.primaryExerciseId)
        : undefined;

      const displayStatus = evaluation.computedStatus;
      const displayProgressPct =
        displayStatus === 'mastered'
          ? 100
          : displayStatus === 'locked'
            ? 0
            : Math.max(evaluation.progressPct, stored?.progressPct ?? 0);

      const bestEvidenceText =
        evaluation.bestEvidence?.summaryText ??
        stored?.bestEvidenceSnapshot?.summaryText ??
        null;

      return {
        node,
        exercise,
        evaluation,
        stored,
        displayStatus,
        displayProgressPct,
        bestEvidenceText,
      };
    });
  }, [logsForSkillEval, skillProgress, exercisesById]);

  const entriesById = useMemo(
    () =>
      Object.fromEntries(evaluatedEntries.map((entry) => [entry.node.id, entry])),
    [evaluatedEntries],
  );

  // Summary metrics
  const stats = useMemo(() => {
    let mastered = 0;
    let inFocus = 0;
    let available = 0;
    let locked = 0;
    let straightArmFocus = 0;
    const focusEntries: EvaluatedSkillEntry[] = [];

    for (const entry of evaluatedEntries) {
      if (entry.displayStatus === 'mastered') mastered += 1;
      else if (entry.displayStatus === 'in_focus') {
        inFocus += 1;
        focusEntries.push(entry);
        if (entry.exercise?.armType === 'straight_arm') straightArmFocus += 1;
      } else if (entry.displayStatus === 'available') available += 1;
      else locked += 1;
    }

    return {
      total: evaluatedEntries.length,
      mastered,
      inFocus,
      available,
      locked,
      straightArmFocus,
      focusEntries,
    };
  }, [evaluatedEntries]);

  // Branch filter + search filter
  const visibleEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return evaluatedEntries.filter((entry) => {
      if (branchFilter !== 'all' && entry.node.branch !== branchFilter) {
        return false;
      }
      if (!q) return true;
      const branchLabel = SKILL_BRANCH_META[entry.node.branch].label.toLowerCase();
      return (
        entry.node.name.toLowerCase().includes(q) ||
        entry.node.slug.toLowerCase().includes(q) ||
        entry.node.criteriaSummary.toLowerCase().includes(q) ||
        branchLabel.includes(q) ||
        (entry.exercise?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [evaluatedEntries, branchFilter, searchQuery]);

  const visibleIdSet = useMemo(
    () => new Set(visibleEntries.map((e) => e.node.id)),
    [visibleEntries],
  );

  const selectedEntry = selectedNodeId ? entriesById[selectedNodeId] ?? null : null;

  const highlightedLineage = useMemo(() => {
    if (!selectedNodeId || !visibleIdSet.has(selectedNodeId)) return null;
    return collectConnectedLineage(selectedNodeId, visibleIdSet);
  }, [selectedNodeId, visibleIdSet]);

  // Build React Flow nodes & edges
  const flowNodes = useMemo<SkillFlowNode[]>(() => {
    if (visibleEntries.length === 0) return [];
    const minX = Math.min(...visibleEntries.map((e) => e.node.canvasPosition.x));
    const minY = Math.min(...visibleEntries.map((e) => e.node.canvasPosition.y));

    return visibleEntries.map((entry) => {
      const branchMeta = SKILL_BRANCH_META[entry.node.branch];
      const isSelected = selectedNodeId === entry.node.id;
      const isHighlighted = highlightedLineage
        ? highlightedLineage.has(entry.node.id)
        : false;
      const isDimmed = Boolean(highlightedLineage && !isHighlighted);

      return {
        id: entry.node.id,
        type: 'skillNode',
        position: {
          x: (entry.node.canvasPosition.x - minX) * 1.12,
          y: (entry.node.canvasPosition.y - minY) * 1.12,
        },
        data: {
          skillId: entry.node.id,
          slug: entry.node.slug,
          name: entry.node.name,
          branch: entry.node.branch,
          branchShortLabel: branchMeta.shortLabel,
          branchColor: branchMeta.accentColor,
          tier: entry.node.tier,
          status: entry.displayStatus,
          progressPct: entry.displayProgressPct,
          armType: entry.exercise?.armType ?? 'bent_arm',
          criteriaSummary: entry.node.criteriaSummary,
          bestEvidenceText: entry.bestEvidenceText,
          missingPrereqCount: entry.evaluation.missingStrictPrerequisiteIds.length,
          totalPrereqCount: entry.node.strictPrerequisiteIds.length,
          isSelected,
          isHighlighted,
          isDimmed,
          manualOverride: Boolean(entry.stored?.manualOverrideMastered),
        },
      };
    });
  }, [visibleEntries, selectedNodeId, highlightedLineage]);

  const flowEdges = useMemo<Edge[]>(() => {
    return SKILL_PREREQUISITES_SEED.filter(
      (link) =>
        visibleIdSet.has(link.prerequisiteNodeId) &&
        visibleIdSet.has(link.skillNodeId),
    ).map((link) => {
      const sourceEntry = entriesById[link.prerequisiteNodeId];
      const sourceMastered = sourceEntry?.displayStatus === 'mastered';
      const isCrossBranch =
        sourceEntry &&
        entriesById[link.skillNodeId] &&
        sourceEntry.node.branch !== entriesById[link.skillNodeId].node.branch;

      const isPathEdge = highlightedLineage
        ? highlightedLineage.has(link.prerequisiteNodeId) &&
          highlightedLineage.has(link.skillNodeId)
        : false;
      const isDimmed = Boolean(highlightedLineage && !isPathEdge);

      const strokeColor = !link.isStrict
        ? '#475569'
        : sourceMastered
          ? '#22c55e'
          : '#435269';

      return {
        id: `${link.prerequisiteNodeId}->${link.skillNodeId}:${link.isStrict ? 'strict' : 'rec'}`,
        source: link.prerequisiteNodeId,
        target: link.skillNodeId,
        type: 'smoothstep',
        animated: isPathEdge && sourceMastered && link.isStrict,
        label: isCrossBranch
          ? SKILL_BRANCH_META[sourceEntry.node.branch].shortLabel
          : undefined,
        labelStyle: { fill: '#9aa7b8', fontSize: 10, fontWeight: 600 },
        labelBgStyle: { fill: '#11151b', fillOpacity: 0.9 },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          width: 14,
          height: 14,
          color: strokeColor,
        },
        style: {
          stroke: strokeColor,
          strokeWidth: isPathEdge ? 2.4 : link.isStrict ? 1.8 : 1.2,
          strokeDasharray: !link.isStrict
            ? '3 5'
            : sourceMastered
              ? undefined
              : '6 4',
          opacity: isDimmed ? 0.16 : link.isStrict ? 0.85 : 0.45,
        },
      };
    });
  }, [visibleIdSet, entriesById, highlightedLineage]);

  const handleLinkToTemplate = useCallback(
    (
      templateId: string,
      node: SeedSkillNodeDefinition,
      exercise: EffectiveExercise,
    ) => {
      const tpl = templates.find((t) => t.id === templateId);
      if (!tpl) return;

      const criteria = node.unlockCriteria;
      const targetSets =
        criteria.kind === 'isometric_sets' || criteria.kind === 'rep_sets'
          ? criteria.minSetsInSingleSession
          : 3;
      const targetHoldSeconds =
        criteria.kind === 'isometric_sets' || criteria.kind === 'single_max_hold'
          ? criteria.minHoldSeconds
          : null;
      const targetReps =
        criteria.kind === 'rep_sets' ? criteria.minReps : null;
      const targetRir =
        (criteria.kind === 'isometric_sets' || criteria.kind === 'rep_sets') &&
        criteria.minRir != null
          ? criteria.minRir
          : 2.0;

      const created = addTemplateExercise(templateId, {
        exerciseId: exercise.id,
        exerciseSlug: exercise.slug,
        targetSets,
        targetRepsMin: targetReps,
        targetRepsMax: targetReps,
        targetHoldSeconds,
        targetLeverageLevel:
          criteria.kind === 'isometric_sets'
            ? criteria.requiredLeverageLevel ?? null
            : null,
        targetLeverageFactor: 1.0,
        targetAddedWeightKg:
          criteria.kind === 'rep_sets' ? criteria.minAddedWeightKg ?? null : null,
        targetBandAssistance: 'none',
        targetRir,
        targetRpe: Number((10 - targetRir).toFixed(1)),
        restSeconds: exercise.defaultRestSeconds,
        notes: `Skill Foco: ${node.name} (${node.criteriaSummary})`,
      });

      if (created) {
        const existingIds = tpl.exercises.map((e) => e.id);
        reorderTemplateExercises(templateId, [created.id, ...existingIds]);
      }
    },
    [templates, addTemplateExercise, reorderTemplateExercises],
  );

  // Branch counters for chips
  const branchCounts = useMemo(() => {
    const counts: Record<SkillBranchId, { mastered: number; total: number }> = {
      handstand: { mastered: 0, total: 0 },
      front_lever: { mastered: 0, total: 0 },
      back_lever: { mastered: 0, total: 0 },
      planche: { mastered: 0, total: 0 },
      muscle_up: { mastered: 0, total: 0 },
      oap: { mastered: 0, total: 0 },
      human_flag: { mastered: 0, total: 0 },
      compression: { mastered: 0, total: 0 },
      legs: { mastered: 0, total: 0 },
    };
    for (const entry of evaluatedEntries) {
      const b = counts[entry.node.branch];
      b.total += 1;
      if (entry.displayStatus === 'mastered') b.mastered += 1;
    }
    return counts;
  }, [evaluatedEntries]);

  return (
    <div className="mx-auto flex w-full max-w-[1520px] flex-col gap-4 p-4 md:p-6">
      {/* Header */}
      <header className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="brand">
              <GitBranch className="h-3 w-3" />
              9 Ramos • {stats.total} Habilidades
            </Badge>
            <Badge variant="safe" className="font-mono tabular-nums">
              <CheckCircle2 className="h-3 w-3" /> {stats.mastered} Dominadas
            </Badge>
            <Badge variant="brand" className="font-mono tabular-nums">
              <Crosshair className="h-3 w-3" /> {stats.inFocus} Em Foco
            </Badge>
            <Badge variant="bal" className="font-mono tabular-nums">
              <CircleDot className="h-3 w-3" /> {stats.available} Disponíveis
            </Badge>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Árvore de Habilidades Interativa
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Progresso avaliado ao vivo via <code className="font-mono text-xs text-[var(--text-primary)]">evaluateSkillGraph</code> (2 sessões limpas em 14 dias, dor ≤ 3/10). Clique em qualquer nó para destacar pré-requisitos e ajustar foco.
          </p>
        </div>

        {/* Search + Graph/List View Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-60">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar skill ou exercício..."
              aria-label="Buscar habilidade"
              className="pl-8"
            />
          </div>

          <div
            role="group"
            aria-label="Modo de visualização da Skill Tree"
            className="inline-flex rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-2)] p-1"
          >
            <button
              type="button"
              onClick={() => setViewMode('graph')}
              aria-pressed={viewMode === 'graph'}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                viewMode === 'graph'
                  ? 'bg-[var(--brand-primary)] text-[var(--text-inverse)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
              )}
            >
              <Network className="h-3.5 w-3.5" />
              Grafo
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-pressed={viewMode === 'list'}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                viewMode === 'list'
                  ? 'bg-[var(--brand-primary)] text-[var(--text-inverse)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
              )}
            >
              <ListTree className="h-3.5 w-3.5" />
              Lista Acessível
            </button>
          </div>
        </div>
      </header>

      {/* Active Focus Quick Strip */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-1)] px-3.5 py-2.5">
        <span className="micro-label flex items-center gap-1.5 pr-1">
          <Sparkles className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
          Em Foco ({stats.inFocus}/3):
        </span>
        {stats.focusEntries.length === 0 ? (
          <span className="text-xs text-[var(--text-muted)]">
            Nenhuma habilidade em foco. Clique em um nó disponível para definir seu foco atual.
          </span>
        ) : (
          stats.focusEntries.map((entry) => (
            <button
              key={entry.node.id}
              type="button"
              onClick={() => {
                setSelectedNodeId(entry.node.id);
              }}
              className={cn(
                'inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                selectedNodeId === entry.node.id
                  ? 'border-[#a3e635] bg-[#a3e635]/15 text-[var(--text-primary)]'
                  : 'border-[#a3e635]/40 bg-[var(--bg-surface-2)] text-[var(--text-primary)] hover:border-[#a3e635]',
              )}
            >
              <Crosshair className="h-3 w-3 text-[#a3e635]" />
              <span>{entry.node.name}</span>
              <span className="font-mono text-[11px] font-semibold tabular-nums text-[#a3e635]">
                {Math.round(entry.displayProgressPct)}%
              </span>
            </button>
          ))
        )}
        {stats.straightArmFocus > 2 && (
          <Badge variant="warning" className="ml-auto">
            {stats.straightArmFocus} skills SA simultâneas (atenção tendínea)
          </Badge>
        )}
      </div>

      {/* Branch Filter Pills */}
      <nav
        aria-label="Filtrar por ramo da Skill Tree"
        className="flex gap-2 overflow-x-auto pb-1"
      >
        <button
          type="button"
          onClick={() => setBranchFilter('all')}
          aria-pressed={branchFilter === 'all'}
          className={cn(
            'inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
            branchFilter === 'all'
              ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)] text-[var(--brand-primary)]'
              : 'border-[var(--border-default)] bg-[var(--bg-surface-1)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]',
          )}
        >
          Todos
          <span className="font-mono text-[11px] opacity-80">({stats.total})</span>
        </button>

        {BRANCH_ORDER.map((branchId) => {
          const meta = SKILL_BRANCH_META[branchId];
          const count = branchCounts[branchId];
          const active = branchFilter === branchId;
          return (
            <button
              key={branchId}
              type="button"
              onClick={() => setBranchFilter(branchId)}
              aria-pressed={active}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                active
                  ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)] text-[var(--text-primary)]'
                  : 'border-[var(--border-default)] bg-[var(--bg-surface-1)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]',
              )}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: meta.accentColor }}
                aria-hidden="true"
              />
              {meta.label}
              <span className="font-mono text-[10px] tabular-nums opacity-75">
                {count.mastered}/{count.total}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Main Split Area: Canvas or Accessible List + Details Panel */}
      <div className="flex flex-col gap-4 xl:flex-row">
        <div className="min-w-0 flex-1">
          {viewMode === 'graph' ? (
            <div className="relative h-[620px] w-full overflow-hidden rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] lg:h-[680px]">
              {flowNodes.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center p-8 text-center">
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    Nenhum nó corresponde à busca &ldquo;{searchQuery}&rdquo;.
                  </p>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-3"
                    onClick={() => {
                      setSearchQuery('');
                      setBranchFilter('all');
                    }}
                  >
                    Limpar filtros
                  </Button>
                </div>
              ) : (
                <ReactFlowProvider>
                  <SkillFlowCanvas
                    nodes={flowNodes}
                    edges={flowEdges}
                    branchFilter={branchFilter}
                    onSelectNode={(id) => setSelectedNodeId(id)}
                  />
                </ReactFlowProvider>
              )}

              {/* Floating Legend */}
              <div className="pointer-events-none absolute bottom-3 left-3 z-10 hidden flex-wrap items-center gap-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-1)]/92 px-3 py-1.5 text-[11px] backdrop-blur-xs md:flex">
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Dominada
                </span>
                <span className="inline-flex items-center gap-1 text-[#a3e635]">
                  <Crosshair className="h-3.5 w-3.5" /> Em Foco
                </span>
                <span className="inline-flex items-center gap-1 text-cyan-400">
                  <CircleDot className="h-3.5 w-3.5" /> Disponível
                </span>
                <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                  <Lock className="h-3.5 w-3.5" /> Bloqueada
                </span>
              </div>
            </div>
          ) : (
            <SkillAccessibleList
              entries={visibleEntries}
              selectedNodeId={selectedNodeId}
              onSelectNode={(id) => setSelectedNodeId(id)}
            />
          )}
        </div>

        {/* Desktop Side Drawer */}
        <div className="hidden xl:block xl:w-[390px] xl:shrink-0">
          {selectedEntry ? (
            <div className="sticky top-4 h-[680px]">
              <SkillDetailPanel
                entry={selectedEntry}
                allEntriesById={entriesById}
                jointSensitivityMap={profile.jointSensitivityMap}
                focusCount={stats.inFocus}
                straightArmFocusCount={stats.straightArmFocus}
                templates={templates}
                onSelectNode={(id) => setSelectedNodeId(id)}
                onSetFocus={setSkillFocus}
                onToggleMastered={toggleSkillMastered}
                onLinkToTemplate={handleLinkToTemplate}
                onClose={() => setSelectedNodeId(null)}
              />
            </div>
          ) : (
            <div className="flex h-[680px] flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-default)] bg-[var(--bg-surface-1)] p-6 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-2)]">
                <Crosshair className="h-6 w-6 text-[var(--brand-primary)]" />
              </div>
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Selecione uma Habilidade
              </h2>
              <p className="mt-1.5 max-w-[270px] text-xs leading-relaxed text-[var(--text-secondary)]">
                Clique em qualquer nó no grafo ou na lista para inspecionar exercício vinculado, demanda articular, pré-requisitos e critérios objetivos de domínio.
              </p>
              {stats.focusEntries[0] && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-4"
                  onClick={() => setSelectedNodeId(stats.focusEntries[0].node.id)}
                >
                  Inspecionar {stats.focusEntries[0].node.name}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile / Tablet Bottom Sheet Drawer when a node is selected */}
      {selectedEntry && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-xs xl:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={`Detalhes de ${selectedEntry.node.name}`}
          onClick={() => setSelectedNodeId(null)}
        >
          <div
            className="h-[82dvh] w-full max-w-xl overflow-hidden rounded-t-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <SkillDetailPanel
              entry={selectedEntry}
              allEntriesById={entriesById}
              jointSensitivityMap={profile.jointSensitivityMap}
              focusCount={stats.inFocus}
              straightArmFocusCount={stats.straightArmFocus}
              templates={templates}
              onSelectNode={(id) => setSelectedNodeId(id)}
              onSetFocus={setSkillFocus}
              onToggleMastered={toggleSkillMastered}
              onLinkToTemplate={handleLinkToTemplate}
              onClose={() => setSelectedNodeId(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
