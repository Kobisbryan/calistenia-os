'use client';

import React, { useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, AlertTriangle, Dumbbell, Flame, Zap } from 'lucide-react';
import { JOINT_REGION_LABELS, type JointRegion } from '@/domain';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui';
import { cn } from '@/lib/utils';

export interface SessionTelemetrySeriesPoint {
  sessionId: string;
  dateLabel: string;
  title: string;
  stimulus: number;
  muscular: number;
  articular: number;
  neural: number;
  sfr: number;
  readinessIndex: number;
  maxPain: number;
  maxPainRegion: JointRegion | null;
}

interface StimulusFatigueChartProps {
  points: SessionTelemetrySeriesPoint[];
}

interface TooltipProps {
  active?: boolean;
  payload?: Array<{ payload: SessionTelemetrySeriesPoint }>;
}

function SeriesTooltip({ active, payload }: TooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0].payload;

  return (
    <div className="max-w-[260px] rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-2)] p-3 text-xs shadow-xl">
      <p className="font-display font-semibold text-[var(--text-primary)]">{pt.title}</p>
      <p className="font-mono text-[10px] text-[var(--text-muted)]">{pt.dateLabel}</p>

      <div className="mt-2 space-y-1 font-mono tabular-nums">
        <div className="flex justify-between gap-4">
          <span className="text-[#a3e635]">Estímulo (UE):</span>
          <span className="font-bold text-[var(--text-primary)]">{pt.stimulus.toFixed(1)}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-[var(--axis-muscular-ink)]">Muscular (UD):</span>
          <span>{pt.muscular.toFixed(1)}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-[var(--axis-articular-ink)]">Articular (UD):</span>
          <span>{pt.articular.toFixed(1)}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-[var(--axis-neural-ink)]">Neural (UD):</span>
          <span>{pt.neural.toFixed(1)}</span>
        </div>
        <div className="flex justify-between gap-4 border-t border-[var(--border-subtle)] pt-1">
          <span className="text-[var(--text-secondary)]">SFR / Prontidão:</span>
          <span>
            {pt.sfr.toFixed(2)} • R_pre {pt.readinessIndex.toFixed(0)}
          </span>
        </div>
      </div>

      {pt.maxPain >= 4 && (
        <div className="mt-2 flex items-center gap-1.5 rounded border border-[var(--status-overload)]/40 bg-[var(--status-overload-bg)] px-2 py-1 text-[11px] text-[var(--status-overload-ink)]">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>
            Dor {pt.maxPain}/10
            {pt.maxPainRegion ? ` (${JOINT_REGION_LABELS[pt.maxPainRegion].label})` : ''}
          </span>
        </div>
      )}
    </div>
  );
}

export function StimulusFatigueChart({ points }: StimulusFatigueChartProps) {
  const [showMuscular, setShowMuscular] = useState(true);
  const [showArticular, setShowArticular] = useState(true);
  const [showNeural, setShowNeural] = useState(true);
  const [showReadiness, setShowReadiness] = useState(true);

  const painIncidents = points.filter((p) => p.maxPain >= 4);

  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <span className="micro-label flex items-center gap-1.5">
              <Flame className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
              Gráfico 2 — Estímulo vs. Fadiga & Biofeedback
            </span>
            <CardTitle className="mt-1">Estímulo (UE) vs. 3 Eixos de Desgaste (UD)</CardTitle>
            <CardDescription>
              Evolução sessão a sessão com sobreposição de prontidão R_pre e marcadores de dor articular ≥ 4/10.
            </CardDescription>
          </div>
          {painIncidents.length > 0 && (
            <Badge variant="overload" className="shrink-0">
              <AlertTriangle className="h-3 w-3" />
              {painIncidents.length} alerta(s) dor ≥ 4/10
            </Badge>
          )}
        </div>

        {/* Channel toggles */}
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setShowMuscular((v) => !v)}
            className={cn(
              'inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer',
              showMuscular
                ? 'border-[var(--axis-muscular)]/50 bg-[var(--axis-muscular-bg)] text-[var(--axis-muscular-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface-2)] text-[var(--text-muted)]',
            )}
          >
            <Dumbbell className="h-3 w-3" /> MUS
          </button>
          <button
            type="button"
            onClick={() => setShowArticular((v) => !v)}
            className={cn(
              'inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer',
              showArticular
                ? 'border-[var(--axis-articular)]/50 bg-[var(--axis-articular-bg)] text-[var(--axis-articular-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface-2)] text-[var(--text-muted)]',
            )}
          >
            <Activity className="h-3 w-3" /> ART
          </button>
          <button
            type="button"
            onClick={() => setShowNeural((v) => !v)}
            className={cn(
              'inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer',
              showNeural
                ? 'border-[var(--axis-neural)]/50 bg-[var(--axis-neural-bg)] text-[var(--axis-neural-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface-2)] text-[var(--text-muted)]',
            )}
          >
            <Zap className="h-3 w-3" /> SNC
          </button>
          <button
            type="button"
            onClick={() => setShowReadiness((v) => !v)}
            className={cn(
              'inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer',
              showReadiness
                ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface-2)] text-[var(--text-muted)]',
            )}
          >
            Prontidão (R_pre)
          </button>
        </div>
      </CardHeader>

      <CardContent className="flex-1 space-y-3">
        {points.length === 0 ? (
          <div className="flex h-[270px] items-center justify-center rounded-lg border border-dashed border-[var(--border-default)] text-xs text-[var(--text-secondary)]">
            Registre sessões de treino para visualizar a série histórica de estímulo vs. desgaste.
          </div>
        ) : (
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={points}
                margin={{ top: 10, right: 8, left: -14, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="stimulusGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#a3e635" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#a3e635" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#1e2633" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="dateLabel"
                  stroke="#68768a"
                  tick={{ fill: '#9aa7b8', fontSize: 11 }}
                  axisLine={{ stroke: '#2c3647' }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="load"
                  stroke="#68768a"
                  tick={{ fill: '#9aa7b8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                {showReadiness && (
                  <YAxis
                    yAxisId="readiness"
                    orientation="right"
                    domain={[0, 100]}
                    stroke="#68768a"
                    tick={{ fill: '#fbbf24', fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    width={32}
                  />
                )}
                <Tooltip content={<SeriesTooltip />} />

                <Area
                  yAxisId="load"
                  type="monotone"
                  dataKey="stimulus"
                  name="Estímulo (UE)"
                  stroke="#a3e635"
                  strokeWidth={2.2}
                  fill="url(#stimulusGrad)"
                />
                {showMuscular && (
                  <Line
                    yAxisId="load"
                    type="monotone"
                    dataKey="muscular"
                    name="Muscular (UD)"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    dot={{ r: 3, fill: '#3b82f6' }}
                  />
                )}
                {showArticular && (
                  <Line
                    yAxisId="load"
                    type="monotone"
                    dataKey="articular"
                    name="Articular (UD)"
                    stroke="#14b8a6"
                    strokeWidth={2}
                    dot={{ r: 3, fill: '#14b8a6' }}
                  />
                )}
                {showNeural && (
                  <Line
                    yAxisId="load"
                    type="monotone"
                    dataKey="neural"
                    name="Neural (UD)"
                    stroke="#a855f7"
                    strokeWidth={2}
                    dot={{ r: 3, fill: '#a855f7' }}
                  />
                )}
                {showReadiness && (
                  <Line
                    yAxisId="readiness"
                    type="monotone"
                    dataKey="readinessIndex"
                    name="Prontidão R_pre"
                    stroke="#fbbf24"
                    strokeWidth={1.6}
                    strokeDasharray="4 4"
                    dot={{ r: 2.5, fill: '#fbbf24' }}
                  />
                )}

                {painIncidents.map((inc) => (
                  <ReferenceDot
                    key={inc.sessionId}
                    yAxisId="load"
                    x={inc.dateLabel}
                    y={inc.articular}
                    r={6}
                    fill="#ef4444"
                    stroke="#090b0e"
                    strokeWidth={2}
                  />
                ))}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Pain incidents feed */}
        {painIncidents.length > 0 && (
          <div className="flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-2.5">
            {painIncidents.map((inc) => (
              <div
                key={inc.sessionId}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--status-overload)]/40 bg-[var(--status-overload-bg)] px-2.5 py-1 text-[11px] text-[var(--status-overload-ink)]"
              >
                <AlertTriangle className="h-3 w-3 shrink-0" />
                <span className="font-mono font-semibold">{inc.dateLabel}</span>
                <span>
                  Dor {inc.maxPain}/10 em{' '}
                  {inc.maxPainRegion ? JOINT_REGION_LABELS[inc.maxPainRegion].label : 'Articulação'}
                </span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
