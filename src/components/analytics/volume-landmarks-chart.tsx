'use client';

import React, { useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, CheckCircle2, Info } from 'lucide-react';
import {
  LOAD_MOVEMENT_PATTERNS,
  MOVEMENT_PATTERN_LABELS,
  type LoadMovementPattern,
  type PatternLandmarks,
} from '@/domain';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, Progress } from '@/components/ui';
import { cn } from '@/lib/utils';

export interface PatternVolumeBreakdown {
  pattern: LoadMovementPattern;
  avgWeeklySets: number;
  straightArmSets: number;
  bentArmSets: number;
  topExercises: Array<{ name: string; sets: number }>;
}

interface VolumeLandmarksChartProps {
  breakdowns: Record<LoadMovementPattern, PatternVolumeBreakdown>;
  mobilityMinutesPerWeek: number;
  volumeLandmarks: PatternLandmarks;
}

interface ChartDatum {
  pattern: LoadMovementPattern;
  badge: string;
  label: string;
  sets: number;
  MEV: number;
  MAV_low: number;
  MAV_high: number;
  MRV: number;
  status: 'below_mev' | 'mev_to_mav' | 'mav_to_mrv' | 'above_mrv';
}

const STATUS_META = {
  below_mev: { label: 'Abaixo MEV', color: '#64748b', badgeVariant: 'secondary' as const },
  mev_to_mav: { label: 'Zona Ótima (MAV)', color: '#14b8a6', badgeVariant: 'safe' as const },
  mav_to_mrv: { label: 'Alto (MAV→MRV)', color: '#f59e0b', badgeVariant: 'warning' as const },
  above_mrv: { label: 'Acima MRV!', color: '#ef4444', badgeVariant: 'overload' as const },
};

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ChartDatum }>;
}

function VolumeTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0].payload;
  const statusInfo = STATUS_META[row.status];

  return (
    <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-2)] p-3 text-xs shadow-xl">
      <p className="font-display font-semibold text-[var(--text-primary)]">{row.label}</p>
      <div className="mt-1.5 space-y-1 font-mono tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="text-[var(--text-secondary)]">Volume semanal:</span>
          <span className="font-bold text-[var(--text-primary)]">{row.sets.toFixed(1)} séries</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[var(--text-secondary)]">MEV:</span>
          <span className="text-sky-400">{row.MEV} sér</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[var(--text-secondary)]">Faixa MAV:</span>
          <span className="text-emerald-400">
            {row.MAV_low}–{row.MAV_high} sér
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[var(--text-secondary)]">Teto MRV:</span>
          <span className="text-red-400">{row.MRV} sér</span>
        </div>
      </div>
      <div className="mt-2 border-t border-[var(--border-subtle)] pt-1.5">
        <Badge variant={statusInfo.badgeVariant}>{statusInfo.label}</Badge>
      </div>
    </div>
  );
}

export function VolumeLandmarksChart({
  breakdowns,
  mobilityMinutesPerWeek,
  volumeLandmarks,
}: VolumeLandmarksChartProps) {
  const [selectedPattern, setSelectedPattern] = useState<LoadMovementPattern>('horizontal_push');

  const chartData = useMemo<ChartDatum[]>(() => {
    return LOAD_MOVEMENT_PATTERNS.map((pattern) => {
      const lm = volumeLandmarks[pattern];
      const sets = Math.round((breakdowns[pattern]?.avgWeeklySets ?? 0) * 10) / 10;
      const mrv = lm.MRV ?? lm.MAV_high + 4;
      let status: ChartDatum['status'] = 'mev_to_mav';
      if (sets < lm.MEV) status = 'below_mev';
      else if (sets > mrv) status = 'above_mrv';
      else if (sets > lm.MAV_high) status = 'mav_to_mrv';

      return {
        pattern,
        badge: MOVEMENT_PATTERN_LABELS[pattern].badge,
        label: MOVEMENT_PATTERN_LABELS[pattern].label,
        sets,
        MEV: lm.MEV,
        MAV_low: lm.MAV_low,
        MAV_high: lm.MAV_high,
        MRV: mrv,
        status,
      };
    });
  }, [breakdowns, volumeLandmarks]);

  const activeBreakdown = breakdowns[selectedPattern];
  const mobilityLandmarks = volumeLandmarks.mobility_prehab;
  const mobilityPct = Math.min(
    100,
    Math.round((mobilityMinutesPerWeek / Math.max(1, mobilityLandmarks.MAV_high)) * 100),
  );

  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="micro-label flex items-center gap-1.5">
              <BarChart3 className="h-3.5 w-3.5 text-[var(--axis-articular-ink)]" />
              Gráfico 1 — Marcos Individuais
            </span>
            <CardTitle className="mt-1">Volume Efetivo Semanal vs. MEV / MAV / MRV</CardTitle>
            <CardDescription>
              Média semanal de séries efetivas (RPE ≥ 7 = 1.0, RPE 6–6.9 = 0.5) comparada aos marcos do perfil.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-3 rounded-xs bg-sky-400" /> MEV
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-3 rounded-xs bg-emerald-400" /> MAV_high
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-3 rounded-xs bg-red-400" /> MRV
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 space-y-4">
        <div className="h-[270px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={chartData}
              margin={{ top: 10, right: 12, left: -14, bottom: 4 }}
              onClick={(state) => {
                const activeLabel = state?.activeLabel;
                if (typeof activeLabel === 'string') {
                  const found = chartData.find((d) => d.badge === activeLabel);
                  if (found) setSelectedPattern(found.pattern);
                }
              }}
            >
              <CartesianGrid stroke="#1e2633" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="badge"
                stroke="#68768a"
                tick={{ fill: '#9aa7b8', fontSize: 11 }}
                axisLine={{ stroke: '#2c3647' }}
                tickLine={false}
              />
              <YAxis
                stroke="#68768a"
                tick={{ fill: '#9aa7b8', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                domain={[0, (dataMax: number) => Math.max(20, Math.ceil(dataMax + 3))]}
              />
              <Tooltip content={<VolumeTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
              <Bar dataKey="sets" name="Séries/sem" radius={[6, 6, 0, 0]} maxBarSize={42}>
                {chartData.map((entry) => (
                  <Cell
                    key={entry.pattern}
                    fill={STATUS_META[entry.status].color}
                    fillOpacity={selectedPattern === entry.pattern ? 0.95 : 0.72}
                    stroke={selectedPattern === entry.pattern ? '#a3e635' : 'none'}
                    strokeWidth={selectedPattern === entry.pattern ? 1.5 : 0}
                  />
                ))}
              </Bar>
              <Line
                type="monotone"
                dataKey="MEV"
                name="MEV"
                stroke="#38bdf8"
                strokeWidth={1.8}
                strokeDasharray="4 4"
                dot={{ r: 3, fill: '#38bdf8' }}
              />
              <Line
                type="monotone"
                dataKey="MAV_high"
                name="MAV_high"
                stroke="#4ade80"
                strokeWidth={2}
                dot={{ r: 3.5, fill: '#4ade80' }}
              />
              <Line
                type="monotone"
                dataKey="MRV"
                name="MRV"
                stroke="#f87171"
                strokeWidth={2}
                strokeDasharray="6 3"
                dot={{ r: 3.5, fill: '#f87171' }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* Clickable pattern pills + breakdown */}
        <div className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/60 p-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {chartData.map((d) => (
              <button
                key={d.pattern}
                type="button"
                onClick={() => setSelectedPattern(d.pattern)}
                className={cn(
                  'rounded-md border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer',
                  selectedPattern === d.pattern
                    ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)] text-[var(--text-primary)]'
                    : 'border-[var(--border-default)] bg-[var(--bg-surface-1)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                )}
              >
                {d.badge}{' '}
                <span className="font-mono tabular-nums">{d.sets.toFixed(1)}</span>
              </button>
            ))}
          </div>

          {activeBreakdown && (
            <div className="flex flex-col gap-1.5 pt-1 text-xs sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-[var(--text-primary)]">
                  {MOVEMENT_PATTERN_LABELS[selectedPattern].label}:
                </span>
                <Badge variant="sa" className="font-mono text-[10px]">
                  SA {activeBreakdown.straightArmSets.toFixed(1)} sér
                </Badge>
                <Badge variant="ba" className="font-mono text-[10px]">
                  BA/Outros {activeBreakdown.bentArmSets.toFixed(1)} sér
                </Badge>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px] text-[var(--text-secondary)]">
                {activeBreakdown.topExercises.length === 0 ? (
                  <span>Sem séries registradas neste padrão</span>
                ) : (
                  activeBreakdown.topExercises.slice(0, 3).map((ex) => (
                    <span
                      key={ex.name}
                      className="rounded bg-[var(--bg-surface-1)] px-1.5 py-0.5 font-mono text-[10px]"
                    >
                      {ex.name} ({ex.sets})
                    </span>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Dedicated Mobility / Prehab row (min/sem, no MRV) */}
        <div className="space-y-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-1)] px-3 py-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
              {mobilityMinutesPerWeek >= mobilityLandmarks.MEV ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-[var(--status-safe-ink)]" />
              ) : (
                <Info className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
              )}
              Mobilidade & Pré-hab (sem teto MRV)
            </span>
            <span className="font-mono text-xs tabular-nums text-[var(--text-secondary)]">
              <strong className="text-[var(--text-primary)]">
                {Math.round(mobilityMinutesPerWeek)} min/sem
              </strong>{' '}
              (meta {mobilityLandmarks.MEV}–{mobilityLandmarks.MAV_high} min)
            </span>
          </div>
          <Progress value={mobilityPct} tone="articular" size="sm" />
        </div>
      </CardContent>
    </Card>
  );
}
