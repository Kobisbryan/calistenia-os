'use client';

import React, { useMemo } from 'react';
import { CheckCircle2, CircleDot, Crosshair, Lock } from 'lucide-react';
import { ARM_TYPE_LABELS, SKILL_STATUS_LABELS, type ArmType, type SkillStatus } from '@/domain';
import { SKILL_BRANCH_META, type SkillBranchId } from '@/db/seeds';
import { Badge, Progress } from '@/components/ui';
import { cn } from '@/lib/utils';
import type { EvaluatedSkillEntry } from './skill-detail-panel';

interface SkillAccessibleListProps {
  entries: EvaluatedSkillEntry[];
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
}

const ARM_BADGE_VARIANT: Record<ArmType, 'sa' | 'ba' | 'exp' | 'bal'> = {
  straight_arm: 'sa',
  bent_arm: 'ba',
  explosive: 'exp',
  balance: 'bal',
};

function StatusIcon({ status }: { status: SkillStatus }) {
  if (status === 'mastered') return <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />;
  if (status === 'in_focus') return <Crosshair className="h-4 w-4 text-[#a3e635] shrink-0" />;
  if (status === 'available') return <CircleDot className="h-4 w-4 text-cyan-400 shrink-0" />;
  return <Lock className="h-4 w-4 text-[var(--text-muted)] shrink-0" />;
}

export function SkillAccessibleList({
  entries,
  selectedNodeId,
  onSelectNode,
}: SkillAccessibleListProps) {
  const groupedByBranch = useMemo(() => {
    const map = new Map<SkillBranchId, EvaluatedSkillEntry[]>();
    for (const entry of entries) {
      const list = map.get(entry.node.branch) ?? [];
      list.push(entry);
      map.set(entry.node.branch, list);
    }
    return Array.from(map.entries()).map(([branchId, items]) => ({
      branchId,
      meta: SKILL_BRANCH_META[branchId],
      items: [...items].sort((a, b) => a.node.tier - b.node.tier || a.node.name.localeCompare(b.node.name)),
    }));
  }, [entries]);

  if (entries.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-default)] bg-[var(--bg-surface-1)] p-10 text-center">
        <p className="text-sm font-medium text-[var(--text-primary)]">
          Nenhuma habilidade encontrada com o filtro atual.
        </p>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Limpe a busca ou selecione outro ramo para visualizar todas as progressões.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5" role="region" aria-label="Lista acessível de habilidades por ramo">
      {groupedByBranch.map(({ branchId, meta, items }) => {
        const masteredCount = items.filter((i) => i.displayStatus === 'mastered').length;
        return (
          <section
            key={branchId}
            aria-labelledby={`branch-heading-${branchId}`}
            className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-1)] p-4"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
              <div className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: meta.accentColor }}
                  aria-hidden="true"
                />
                <h2
                  id={`branch-heading-${branchId}`}
                  className="font-display text-base font-semibold text-[var(--text-primary)]"
                >
                  {meta.label}
                </h2>
              </div>
              <Badge variant="outline" className="font-mono tabular-nums">
                {masteredCount}/{items.length} dominadas
              </Badge>
            </div>

            <ul className="grid gap-2.5 sm:grid-cols-2">
              {items.map((item) => {
                const isSelected = selectedNodeId === item.node.id;
                const armType = item.exercise?.armType ?? 'bent_arm';
                return (
                  <li key={item.node.id}>
                    <button
                      type="button"
                      onClick={() => onSelectNode(item.node.id)}
                      aria-pressed={isSelected}
                      className={cn(
                        'flex w-full flex-col gap-2 rounded-lg border p-3 text-left transition-colors cursor-pointer min-h-[88px]',
                        item.displayStatus === 'locked' &&
                          'border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface-1)] opacity-70 hover:opacity-100',
                        item.displayStatus === 'available' &&
                          'border-cyan-400/45 bg-[var(--bg-surface-2)]/80 hover:border-cyan-300',
                        item.displayStatus === 'in_focus' &&
                          'border-[#a3e635] bg-[#a3e635]/8',
                        item.displayStatus === 'mastered' &&
                          'border-emerald-500/60 bg-emerald-500/10',
                        isSelected && 'ring-2 ring-[var(--brand-primary)]',
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <StatusIcon status={item.displayStatus} />
                          <span className="truncate font-display text-sm font-semibold text-[var(--text-primary)]">
                            {item.node.name}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Badge variant={ARM_BADGE_VARIANT[armType]} className="px-1.5 py-0 text-[10px]">
                            {ARM_TYPE_LABELS[armType].badge}
                          </Badge>
                          <Badge variant="outline" className="px-1.5 py-0 font-mono text-[10px]">
                            T{item.node.tier}
                          </Badge>
                        </div>
                      </div>

                      <p className="line-clamp-1 text-xs text-[var(--text-secondary)]">
                        {item.node.criteriaSummary}
                      </p>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[var(--text-secondary)]">
                            {SKILL_STATUS_LABELS[item.displayStatus]}
                          </span>
                          <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                            {item.displayStatus === 'mastered'
                              ? '100%'
                              : `${Math.round(item.displayProgressPct)}%`}
                          </span>
                        </div>
                        <Progress
                          value={item.displayStatus === 'mastered' ? 100 : item.displayProgressPct}
                          tone={
                            item.displayStatus === 'mastered'
                              ? 'safe'
                              : item.displayStatus === 'in_focus'
                                ? 'brand'
                                : 'articular'
                          }
                          size="sm"
                        />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
