'use client';

import React, { memo } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { CheckCircle2, CircleDot, Crosshair, Lock } from 'lucide-react';
import {
  ARM_TYPE_LABELS,
  SKILL_STATUS_LABELS,
  type ArmType,
  type SkillStatus,
} from '@/domain';
import { cn } from '@/lib/utils';

export interface SkillFlowNodeData extends Record<string, unknown> {
  skillId: string;
  slug: string;
  name: string;
  branch: string;
  branchShortLabel: string;
  branchColor: string;
  tier: number;
  status: SkillStatus;
  progressPct: number;
  armType: ArmType;
  criteriaSummary: string;
  bestEvidenceText: string | null;
  missingPrereqCount: number;
  totalPrereqCount: number;
  isSelected: boolean;
  isHighlighted: boolean;
  isDimmed: boolean;
  manualOverride: boolean;
}

export type SkillFlowNode = Node<SkillFlowNodeData, 'skillNode'>;

const ARM_BADGE_STYLE: Record<ArmType, string> = {
  straight_arm:
    'border-[var(--arm-sa-border)] bg-[var(--arm-sa-bg)] text-[var(--arm-sa-ink)]',
  bent_arm:
    'border-[var(--arm-ba-border)] bg-[var(--arm-ba-bg)] text-[var(--arm-ba-ink)]',
  explosive:
    'border-[var(--arm-exp-border)] bg-[var(--arm-exp-bg)] text-[var(--arm-exp-ink)]',
  balance:
    'border-[var(--arm-bal-border)] bg-[var(--arm-bal-bg)] text-[var(--arm-bal-ink)]',
};

function SkillTreeNodeComponent({ data }: NodeProps<SkillFlowNode>) {
  const {
    name,
    branchShortLabel,
    branchColor,
    tier,
    status,
    progressPct,
    armType,
    bestEvidenceText,
    missingPrereqCount,
    totalPrereqCount,
    isSelected,
    isHighlighted,
    isDimmed,
    manualOverride,
  } = data;

  const armInfo = ARM_TYPE_LABELS[armType];

  const containerClasses = cn(
    'group relative w-[228px] rounded-xl px-3 py-2.5 text-left transition-all duration-150 select-none',
    status === 'locked' &&
      'border border-dashed border-[#2d3748] bg-[var(--bg-surface-1)]/85 opacity-60 hover:opacity-85',
    status === 'available' &&
      'border border-cyan-400/55 bg-[var(--bg-surface-2)] shadow-[0_0_0_1px_rgba(34,211,238,0.12)] hover:border-cyan-300',
    status === 'in_focus' &&
      'border-2 border-[#a3e635] bg-[#181e27] shadow-[0_0_20px_rgba(163,230,53,0.22)]',
    status === 'mastered' &&
      'border-[1.5px] border-emerald-500 bg-emerald-500/12 shadow-[0_0_14px_rgba(16,185,129,0.16)]',
    isSelected && 'ring-2 ring-[var(--brand-primary)] ring-offset-2 ring-offset-[var(--bg-canvas)] opacity-100',
    isHighlighted && !isSelected && 'opacity-100',
    isDimmed && !isSelected && 'opacity-25',
  );

  return (
    <div className={containerClasses}>
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2.5 !w-2.5 !border-[var(--bg-canvas)] !bg-[var(--border-strong)]"
      />

      {/* Pulse ring for in_focus */}
      {status === 'in_focus' && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-[3px] rounded-xl border border-[#a3e635]/45 animate-pulse motion-reduce:animate-none"
        />
      )}

      {/* Top row: status icon + branch + arm_type badge */}
      <div className="mb-1.5 flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          {status === 'locked' && (
            <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
          )}
          {status === 'available' && (
            <CircleDot className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
          )}
          {status === 'in_focus' && (
            <Crosshair className="h-3.5 w-3.5 shrink-0 text-[#a3e635]" />
          )}
          {status === 'mastered' && (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          )}
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: branchColor }}
            aria-hidden="true"
          />
          <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            {branchShortLabel} • T{tier}
          </span>
        </div>

        <span
          className={cn(
            'shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none',
            ARM_BADGE_STYLE[armType],
          )}
        >
          {armInfo.badge}
        </span>
      </div>

      {/* Node title */}
      <p
        className={cn(
          'line-clamp-2 font-display text-[13px] font-semibold leading-tight',
          status === 'locked'
            ? 'text-[var(--text-secondary)]'
            : 'text-[var(--text-primary)]',
        )}
      >
        {name}
      </p>

      {/* Status footer & progress bar */}
      <div className="mt-2 space-y-1">
        <div className="flex items-center justify-between gap-1 text-[11px]">
          <span
            className={cn(
              'font-medium',
              status === 'locked' && 'text-[var(--text-muted)]',
              status === 'available' && 'text-cyan-300',
              status === 'in_focus' && 'text-[#a3e635]',
              status === 'mastered' && 'text-emerald-400',
            )}
          >
            {status === 'locked' && totalPrereqCount > 0
              ? `Requer ${totalPrereqCount - missingPrereqCount}/${totalPrereqCount}`
              : SKILL_STATUS_LABELS[status]}
            {status === 'mastered' && manualOverride ? ' (Manual)' : ''}
          </span>
          <span className="font-mono text-[11px] font-semibold tabular-nums text-[var(--text-secondary)]">
            {status === 'mastered' ? '100%' : `${Math.round(progressPct)}%`}
          </span>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
          <div
            className={cn(
              'h-full rounded-full transition-all duration-200',
              status === 'mastered' && 'bg-emerald-500',
              status === 'in_focus' && 'bg-[#a3e635]',
              status === 'available' && 'bg-cyan-400',
              status === 'locked' && 'bg-[var(--border-strong)]',
            )}
            style={{ width: `${status === 'mastered' ? 100 : Math.min(100, Math.max(0, progressPct))}%` }}
          />
        </div>

        {bestEvidenceText && status !== 'locked' && (
          <p className="truncate font-mono text-[10px] text-[var(--text-secondary)]">
            {bestEvidenceText}
          </p>
        )}
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !border-[var(--bg-canvas)] !bg-[var(--border-strong)]"
      />
    </div>
  );
}

export const SkillTreeNode = memo(SkillTreeNodeComponent);
SkillTreeNode.displayName = 'SkillTreeNode';
