'use client';

import React, { useMemo, useState } from 'react';
import { CalendarDays, Flame, ShieldAlert } from 'lucide-react';
import {
  JOINT_REGION_LABELS,
  type JointRegion,
} from '@/domain';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, Progress } from '@/components/ui';
import { cn } from '@/lib/utils';

export interface JointLoadRankItem {
  region: JointRegion;
  load14d: number;
  ceiling14d: number;
  utilizationPct: number;
  sensitivity: number;
  painIncidents: number;
  peakPain: number;
}

export interface HeatmapDayCell {
  isoDate: string;
  dayOfWeek: number;
  sessionCount: number;
  totalLoad: number;
  avgSrpe: number;
  maxPain: number;
  titles: string[];
}

interface JointLoadAndHeatmapProps {
  jointRanking: JointLoadRankItem[];
  heatmapDays: HeatmapDayCell[];
  adherencePct: number;
  completedLast21d: number;
  activeStreakWeeks: number;
}

type HeatmapLayer = 'load' | 'srpe' | 'pain';

function getHeatmapCellColor(cell: HeatmapDayCell, layer: HeatmapLayer): string {
  if (cell.sessionCount === 0) return 'bg-[var(--bg-surface-2)] border-[var(--border-subtle)]';

  if (layer === 'pain') {
    if (cell.maxPain >= 6) return 'bg-red-500 border-red-400';
    if (cell.maxPain >= 4) return 'bg-amber-500 border-amber-400';
    if (cell.maxPain >= 2) return 'bg-teal-500/70 border-teal-400/60';
    return 'bg-emerald-500/50 border-emerald-400/50';
  }

  if (layer === 'srpe') {
    if (cell.avgSrpe >= 9) return 'bg-purple-500 border-purple-400';
    if (cell.avgSrpe >= 8) return 'bg-[#a3e635] border-[#bef264]';
    if (cell.avgSrpe >= 7) return 'bg-[#a3e635]/65 border-[#a3e635]/70';
    return 'bg-[#a3e635]/35 border-[#a3e635]/40';
  }

  // layer === 'load'
  if (cell.totalLoad >= 55) return 'bg-[#a3e635] border-[#bef264]';
  if (cell.totalLoad >= 40) return 'bg-[#a3e635]/75 border-[#a3e635]/80';
  if (cell.totalLoad >= 25) return 'bg-teal-500/75 border-teal-400/75';
  return 'bg-teal-500/40 border-teal-500/45';
}

export function JointLoadAndHeatmap({
  jointRanking,
  heatmapDays,
  adherencePct,
  completedLast21d,
  activeStreakWeeks,
}: JointLoadAndHeatmapProps) {
  const [layer, setLayer] = useState<HeatmapLayer>('load');

  // Organize 84 days (12 weeks) into columns of 7 days (Sun..Sat)
  const weeksColumns = useMemo(() => {
    const cols: HeatmapDayCell[][] = [];
    for (let i = 0; i < heatmapDays.length; i += 7) {
      cols.push(heatmapDays.slice(i, i + 7));
    }
    return cols;
  }, [heatmapDays]);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Ranking de Carga Articular (7 Regiões — 14 dias) */}
      <Card>
        <CardHeader className="pb-3">
          <span className="micro-label flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5 text-[var(--axis-articular-ink)]" />
            Carga Articular Acumulada (Últimos 14 Dias)
          </span>
          <CardTitle>Ranking das 7 Regiões Articulares</CardTitle>
          <CardDescription>
            Ordenado da maior utilização percentual em relação ao teto quinzenal (com S_user[j] aplicado).
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-3">
          {jointRanking.map((item, idx) => {
            const tone =
              item.utilizationPct > 100
                ? 'overload'
                : item.utilizationPct >= 80
                  ? 'warning'
                  : 'articular';

            return (
              <div
                key={item.region}
                className="space-y-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/50 p-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[11px] font-bold text-[var(--text-muted)]">
                      #{idx + 1}
                    </span>
                    <span className="font-semibold text-[var(--text-primary)]">
                      {JOINT_REGION_LABELS[item.region].label}
                    </span>
                    {item.sensitivity !== 1 && (
                      <Badge
                        variant={
                          item.sensitivity >= 1.5
                            ? 'overload'
                            : item.sensitivity >= 1.25
                              ? 'warning'
                              : 'safe'
                        }
                        className="px-1.5 py-0 font-mono text-[10px]"
                      >
                        S_user {item.sensitivity.toFixed(2)}×
                      </Badge>
                    )}
                    {item.painIncidents > 0 && (
                      <Badge variant="overload" className="px-1.5 py-0 text-[10px]">
                        Dor pico {item.peakPain}/10
                      </Badge>
                    )}
                  </div>

                  <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                    {item.utilizationPct}%{' '}
                    <span className="font-normal text-[var(--text-muted)]">
                      ({item.load14d.toFixed(1)}/{item.ceiling14d.toFixed(0)} UD)
                    </span>
                  </span>
                </div>

                <Progress value={item.utilizationPct} max={100} tone={tone} telemetryMode size="sm" />
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Heatmap de Consistência (Últimas 12 Semanas) */}
      <Card className="flex flex-col">
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <span className="micro-label flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                Heatmap de Consistência (12 Semanas)
              </span>
              <CardTitle className="mt-1">Frequência, Intensidade & Sinais</CardTitle>
              <CardDescription>
                Alterne a camada para inspecionar carga total, sRPE ou picos de dor articular por dia.
              </CardDescription>
            </div>

            <div className="inline-flex shrink-0 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-2)] p-0.5 text-[11px]">
              {(
                [
                  ['load', 'Carga'],
                  ['srpe', 'sRPE'],
                  ['pain', 'Dor Art.'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setLayer(key)}
                  className={cn(
                    'rounded-md px-2.5 py-1 font-semibold transition-colors cursor-pointer',
                    layer === key
                      ? 'bg-[var(--brand-primary)] text-[var(--text-inverse)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>

        <CardContent className="flex flex-1 flex-col justify-between gap-4">
          {/* Quick stats row */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/60 p-2.5">
              <span className="micro-label block">Streak Ativo</span>
              <p className="mt-0.5 flex items-center gap-1 font-mono text-lg font-bold tabular-nums text-[var(--brand-primary)]">
                <Flame className="h-4 w-4" />
                {activeStreakWeeks} sem
              </p>
            </div>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/60 p-2.5">
              <span className="micro-label block">Adesão</span>
              <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[var(--text-primary)]">
                {adherencePct}%
              </p>
            </div>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/60 p-2.5">
              <span className="micro-label block">Sessões (21d)</span>
              <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[var(--text-primary)]">
                {completedLast21d}
              </p>
            </div>
          </div>

          {/* Heatmap Grid */}
          <div className="overflow-x-auto pb-1">
            <div className="inline-flex items-start gap-2">
              <div className="grid grid-rows-7 gap-1.5 pt-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                <span>D</span>
                <span>S</span>
                <span>T</span>
                <span>Q</span>
                <span>Q</span>
                <span>S</span>
                <span>S</span>
              </div>

              <div className="flex gap-1.5">
                {weeksColumns.map((col, colIdx) => (
                  <div key={colIdx} className="grid grid-rows-7 gap-1.5">
                    {col.map((cell) => {
                      const tooltip =
                        cell.sessionCount > 0
                          ? `${cell.isoDate}: ${cell.titles.join(', ')} • Carga ${cell.totalLoad.toFixed(1)} UD • sRPE ${cell.avgSrpe.toFixed(1)} • Dor máx ${cell.maxPain}/10`
                          : `${cell.isoDate}: Descanso`;
                      return (
                        <div
                          key={cell.isoDate}
                          title={tooltip}
                          aria-label={tooltip}
                          className={cn(
                            'h-5 w-5 rounded-[4px] border transition-transform hover:scale-110 sm:h-6 sm:w-6',
                            getHeatmapCellColor(cell, layer),
                          )}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Color scale legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-[11px] text-[var(--text-secondary)]">
            <span>Menos intenso</span>
            <div className="flex items-center gap-1.5">
              <span className="h-3.5 w-3.5 rounded-[3px] border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]" />
              <span className="h-3.5 w-3.5 rounded-[3px] border border-teal-500/45 bg-teal-500/40" />
              <span className="h-3.5 w-3.5 rounded-[3px] border border-teal-400/75 bg-teal-500/75" />
              <span className="h-3.5 w-3.5 rounded-[3px] border border-[#a3e635]/80 bg-[#a3e635]/75" />
              <span className="h-3.5 w-3.5 rounded-[3px] border border-[#bef264] bg-[#a3e635]" />
            </div>
            <span>Mais intenso</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
