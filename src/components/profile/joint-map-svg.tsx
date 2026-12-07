'use client';

import React, { useState } from 'react';
import { Info, ShieldAlert, ShieldCheck, Shield } from 'lucide-react';
import {
  JOINT_REGIONS,
  JOINT_REGION_LABELS,
  JOINT_SENSITIVITY_LEVELS,
  JOINT_SENSITIVITY_MULTIPLIERS,
  type JointRegion,
  type JointSensitivityLevel,
  type JointSensitivityMap,
} from '@/domain/types';
import { cn } from '@/lib/utils';

export interface SensitivityDisplayMeta {
  level: JointSensitivityLevel;
  label: string;
  shortLabel: string;
  multiplier: number;
  costDeltaLabel: string;
  marginNote: string;
  tooltip: string;
  hex: string;
  badgeClass: string;
  dotClass: string;
}

export const SENSITIVITY_META: Record<JointSensitivityLevel, SensitivityDisplayMeta> = {
  resilient: {
    level: 'resilient',
    label: 'Resiliente',
    shortLabel: 'Resil.',
    multiplier: JOINT_SENSITIVITY_MULTIPLIERS.resilient,
    costDeltaLabel: '-15%',
    marginNote: 'Alta tolerância tendínea histórica',
    tooltip: 'Reduz o custo articular calculado em -15% (0.85×). Ideal para articulações muito condicionadas e sem histórico de dor.',
    hex: '#2DD4BF',
    badgeClass:
      'border-[#2DD4BF]/40 bg-[#14B8A6]/15 text-[#2DD4BF]',
    dotClass: 'bg-[#2DD4BF]',
  },
  normal: {
    level: 'normal',
    label: 'Normal',
    shortLabel: 'Normal',
    multiplier: JOINT_SENSITIVITY_MULTIPLIERS.normal,
    costDeltaLabel: '0%',
    marginNote: 'Referência fisiológica padrão',
    tooltip: 'Multiplicador neutro (1.00× / 0% de alteração). Usa o custo articular padrão do motor de desgaste.',
    hex: '#68768A',
    badgeClass:
      'border-[var(--border-default)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)]',
    dotClass: 'bg-[#68768A]',
  },
  sensitive: {
    level: 'sensitive',
    label: 'Sensível',
    shortLabel: 'Sensív.',
    multiplier: JOINT_SENSITIVITY_MULTIPLIERS.sensitive,
    costDeltaLabel: '+25%',
    marginNote: 'Equivale a -20% de margem antes do teto',
    tooltip: 'Eleva o custo articular em +25% (1.25×), antecipando alertas de sobrecarga no Montador para evitar tendinopatias.',
    hex: '#F59E0B',
    badgeClass:
      'border-[var(--status-warning)]/45 bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)]',
    dotClass: 'bg-[#F59E0B]',
  },
  protected: {
    level: 'protected',
    label: 'Protegida',
    shortLabel: 'Proteg.',
    multiplier: JOINT_SENSITIVITY_MULTIPLIERS.protected,
    costDeltaLabel: '+50%',
    marginNote: 'Equivale a -33% de margem — proteção prioritária',
    tooltip: 'Eleva o custo articular em +50% (1.50×). Prioriza alertas críticos e substituições seguras para proteger a região.',
    hex: '#EF4444',
    badgeClass:
      'border-[var(--status-overload)]/50 bg-[var(--status-overload-bg)] text-[var(--status-overload-ink)]',
    dotClass: 'bg-[#EF4444]',
  },
};

export function getSensitivityLevelFromMultiplier(mult: number): JointSensitivityLevel {
  if (mult <= 0.92) return 'resilient';
  if (mult <= 1.12) return 'normal';
  if (mult <= 1.37) return 'sensitive';
  return 'protected';
}

const CYCLE_ORDER: JointSensitivityLevel[] = ['normal', 'sensitive', 'protected', 'resilient'];

const JOINT_ANATOMY_NOTES: Record<JointRegion, string> = {
  shoulder: 'Glenoumeral anterior/superior — crítica em Handstand, Planche e Dips profundos.',
  scapula: 'Cintura escapular, serrátil e trapézio inferior — base de protração/depressão.',
  distal_biceps: 'Inserção distal do bíceps (fossa cubital) — ponto mais exigido em Braço Esticado (SA).',
  elbow: 'Articulação umeroulnar (epicôndilo medial/lateral) — alta carga em Muscle-Up, OAP e Argolas.',
  wrist: 'Extensão e carga axial dos punhos — Planche, Handstand e trabalho de solo.',
  lower_back: 'Coluna lombar e eretores — controle de linha em Front Lever, Back Lever e L-Sit.',
  knee: 'Tendão patelar e tibiofemoral — Pistol Squats, Shrimp Squats e pliometria.',
};

interface HotspotDef {
  region: JointRegion;
  points: Array<{ cx: number; cy: number }>;
  labelSide: 'left' | 'right';
  labelY: number;
}

const SVG_HOTSPOTS: HotspotDef[] = [
  {
    region: 'shoulder',
    points: [
      { cx: 102, cy: 108 },
      { cx: 178, cy: 108 },
    ],
    labelSide: 'right',
    labelY: 102,
  },
  {
    region: 'scapula',
    points: [
      { cx: 122, cy: 128 },
      { cx: 158, cy: 128 },
    ],
    labelSide: 'left',
    labelY: 128,
  },
  {
    region: 'distal_biceps',
    points: [
      { cx: 83, cy: 154 },
      { cx: 197, cy: 154 },
    ],
    labelSide: 'right',
    labelY: 154,
  },
  {
    region: 'elbow',
    points: [
      { cx: 74, cy: 176 },
      { cx: 206, cy: 176 },
    ],
    labelSide: 'left',
    labelY: 178,
  },
  {
    region: 'lower_back',
    points: [{ cx: 140, cy: 194 }],
    labelSide: 'right',
    labelY: 196,
  },
  {
    region: 'wrist',
    points: [
      { cx: 56, cy: 224 },
      { cx: 224, cy: 224 },
    ],
    labelSide: 'left',
    labelY: 226,
  },
  {
    region: 'knee',
    points: [
      { cx: 118, cy: 312 },
      { cx: 162, cy: 312 },
    ],
    labelSide: 'right',
    labelY: 312,
  },
];

export interface JointMapSvgProps {
  jointSensitivityMap: JointSensitivityMap;
  onChangeSensitivity: (region: JointRegion, multiplier: number) => void;
  compact?: boolean;
  className?: string;
}

export function JointMapSvg({
  jointSensitivityMap,
  onChangeSensitivity,
  compact = false,
  className,
}: JointMapSvgProps) {
  const [selectedRegion, setSelectedRegion] = useState<JointRegion>('distal_biceps');
  const [hoveredRegion, setHoveredRegion] = useState<JointRegion | null>(null);

  const activeRegion = hoveredRegion ?? selectedRegion;
  const activeMult = jointSensitivityMap[activeRegion] ?? 1.0;
  const activeLevel = getSensitivityLevelFromMultiplier(activeMult);
  const activeMeta = SENSITIVITY_META[activeLevel];

  const handleCycleRegion = (region: JointRegion) => {
    setSelectedRegion(region);
    const currentLevel = getSensitivityLevelFromMultiplier(jointSensitivityMap[region] ?? 1.0);
    const idx = CYCLE_ORDER.indexOf(currentLevel);
    const nextLevel = CYCLE_ORDER[(idx + 1) % CYCLE_ORDER.length];
    onChangeSensitivity(region, JOINT_SENSITIVITY_MULTIPLIERS[nextLevel]);
  };

  return (
    <div className={cn('grid gap-4', compact ? 'lg:grid-cols-[260px_1fr]' : 'lg:grid-cols-[310px_1fr]', className)}>
      {/* === COLUNA ESQUERDA: SILHUETA ANATÔMICA SVG === */}
      <div className="flex flex-col items-center justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-1)] p-4">
        <div className="mb-2 flex w-full items-center justify-between">
          <div>
            <span className="micro-label">Blueprint Articular</span>
            <p className="text-xs text-[var(--text-muted)]">
              Toque em uma zona para alternar sensibilidade
            </p>
          </div>
          <span className="rounded bg-[var(--bg-surface-2)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
            7 REGIÕES
          </span>
        </div>

        <svg
          viewBox="0 0 280 400"
          role="img"
          aria-label="Mapa interativo de sensibilidade das 7 regiões articulares"
          className={cn(
            'w-full select-none',
            compact ? 'max-w-[220px]' : 'max-w-[268px]',
          )}
        >
          <defs>
            <pattern id="jointBlueprintGrid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path
                d="M 20 0 L 0 0 0 20"
                fill="none"
                stroke="#1E2633"
                strokeWidth="0.6"
              />
            </pattern>
            <radialGradient id="bodyGlow" cx="50%" cy="42%" r="52%">
              <stop offset="0%" stopColor="#14B8A6" stopOpacity="0.10" />
              <stop offset="100%" stopColor="#090B0E" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Technical blueprint background */}
          <rect x="4" y="4" width="272" height="392" rx="12" fill="#0C1016" stroke="#1E2633" strokeWidth="1" />
          <rect x="4" y="4" width="272" height="392" rx="12" fill="url(#jointBlueprintGrid)" opacity="0.65" />
          <rect x="4" y="4" width="272" height="392" rx="12" fill="url(#bodyGlow)" />

          {/* Center telemetry axis */}
          <line
            x1="140"
            y1="20"
            x2="140"
            y2="380"
            stroke="#2C3647"
            strokeWidth="0.8"
            strokeDasharray="3 4"
            opacity="0.7"
          />

          {/* === SILHUETA TÉCNICA ESTILIZADA === */}
          <g fill="#151C26" stroke="#334155" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            {/* Cabeça e pescoço */}
            <ellipse cx="140" cy="48" rx="18" ry="22" />
            <path d="M 131 69 L 131 84 L 149 84 L 149 69" />

            {/* Tronco atlético (ombros largos, cintura definida) */}
            <path d="M 102 92 C 114 84, 166 84, 178 92 L 185 112 L 170 166 L 165 212 L 115 212 L 110 166 L 95 112 Z" />

            {/* Braço esquerdo */}
            <path d="M 102 96 L 84 148 L 68 176 L 51 224 L 44 240 L 58 244 L 66 226 L 84 182 L 98 156 L 108 118 Z" />

            {/* Braço direito */}
            <path d="M 178 96 L 196 148 L 212 176 L 229 224 L 236 240 L 222 244 L 214 226 L 196 182 L 182 156 L 172 118 Z" />

            {/* Pelve + Pernas */}
            <path d="M 115 212 L 165 212 L 172 248 L 168 312 L 164 374 L 148 374 L 149 314 L 143 252 L 137 252 L 131 314 L 132 374 L 116 374 L 112 312 L 108 248 Z" />
          </g>

          {/* Detalhes estruturais internos (clavícula, escápula, linha lombar) */}
          <g fill="none" stroke="#2C3647" strokeWidth="1" opacity="0.9">
            <path d="M 108 104 Q 140 112 172 104" />
            <path d="M 118 118 L 128 142 L 115 138 Z" strokeDasharray="2 2" />
            <path d="M 162 118 L 152 142 L 165 138 Z" strokeDasharray="2 2" />
            <line x1="126" y1="184" x2="154" y2="184" strokeDasharray="2 2" />
            <line x1="124" y1="194" x2="156" y2="194" strokeDasharray="2 2" />
            <line x1="126" y1="204" x2="154" y2="204" strokeDasharray="2 2" />
          </g>

          {/* === 7 ZONAS ARTICULARES CLICÁVEIS === */}
          {SVG_HOTSPOTS.map((spot) => {
            const mult = jointSensitivityMap[spot.region] ?? 1.0;
            const level = getSensitivityLevelFromMultiplier(mult);
            const meta = SENSITIVITY_META[level];
            const isSelected = selectedRegion === spot.region;
            const isHovered = hoveredRegion === spot.region;
            const isHighlighted = isSelected || isHovered;
            const isProtected = level === 'protected';
            const isSensitive = level === 'sensitive';

            return (
              <g
                key={spot.region}
                role="button"
                tabIndex={0}
                aria-label={`${JOINT_REGION_LABELS[spot.region].label}: ${meta.label} (${mult.toFixed(2)}×, ${meta.costDeltaLabel}). Clique para alternar.`}
                onClick={() => handleCycleRegion(spot.region)}
                onMouseEnter={() => setHoveredRegion(spot.region)}
                onMouseLeave={() => setHoveredRegion(null)}
                onFocus={() => setSelectedRegion(spot.region)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleCycleRegion(spot.region);
                  }
                }}
                className="cursor-pointer outline-none"
              >
                {spot.points.map((pt, idx) => (
                  <g key={`${spot.region}-${idx}`}>
                    {/* Área de toque ampla invisível */}
                    <circle cx={pt.cx} cy={pt.cy} r={16} fill="transparent" />

                    {/* Halo de seleção / proteção */}
                    {(isHighlighted || isProtected || isSensitive) && (
                      <circle
                        cx={pt.cx}
                        cy={pt.cy}
                        r={isProtected ? 12.5 : 11}
                        fill={meta.hex}
                        fillOpacity={isHighlighted ? 0.25 : 0.14}
                        stroke={meta.hex}
                        strokeWidth={isHighlighted ? 1.5 : 1}
                        strokeDasharray={isProtected ? '3 2' : undefined}
                      />
                    )}

                    {/* Ponto central */}
                    <circle
                      cx={pt.cx}
                      cy={pt.cy}
                      r={isHighlighted ? 6.5 : 5.5}
                      fill={meta.hex}
                      stroke="#090B0E"
                      strokeWidth="1.8"
                    />

                    {/* Anel Volt Lime quando selecionado */}
                    {isSelected && (
                      <circle
                        cx={pt.cx}
                        cy={pt.cy}
                        r={15}
                        fill="none"
                        stroke="#A3E635"
                        strokeWidth="1.2"
                        opacity="0.85"
                      />
                    )}
                  </g>
                ))}
              </g>
            );
          })}
        </svg>

        {/* Legenda dos 4 níveis */}
        <div className="mt-3 grid w-full grid-cols-2 gap-1.5 border-t border-[var(--border-subtle)] pt-3">
          {JOINT_SENSITIVITY_LEVELS.map((lvl) => {
            const m = SENSITIVITY_META[lvl];
            return (
              <div
                key={lvl}
                className="flex items-center justify-between rounded-md bg-[var(--bg-surface-2)]/70 px-2 py-1 text-[11px]"
              >
                <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                  <span className={cn('h-2 w-2 rounded-full', m.dotClass)} />
                  {m.shortLabel}
                </span>
                <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                  {m.multiplier.toFixed(2)}×
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* === COLUNA DIREITA: CHIPS INTERATIVOS + TOOLTIP EXPLICATIVO === */}
      <div className="flex flex-col gap-3">
        {/* Tooltip / Painel Contextual da Região Selecionada */}
        <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-2)]/85 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {activeLevel === 'protected' || activeLevel === 'sensitive' ? (
                <ShieldAlert
                  className="h-4 w-4 shrink-0"
                  style={{ color: activeMeta.hex }}
                />
              ) : activeLevel === 'resilient' ? (
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#2DD4BF]" />
              ) : (
                <Shield className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
              )}
              <span className="font-display text-sm font-semibold text-[var(--text-primary)]">
                {JOINT_REGION_LABELS[activeRegion].label}
              </span>
              <span
                className={cn(
                  'inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums',
                  activeMeta.badgeClass,
                )}
              >
                {activeMeta.label} {activeMult.toFixed(2)}× ({activeMeta.costDeltaLabel})
              </span>
            </div>
            <span className="font-mono text-[11px] text-[var(--text-muted)]">
              S_user[{activeRegion}]
            </span>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            {JOINT_ANATOMY_NOTES[activeRegion]}
          </p>
          <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-[var(--bg-surface-1)] px-2.5 py-2 text-[11px] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--axis-articular-ink)]" />
            <span>
              <strong className="text-[var(--text-primary)]">Efeito no custo articular:</strong>{' '}
              {activeMeta.tooltip}
            </span>
          </div>
        </div>

        {/* Lista / Chips interativos para as 7 regiões */}
        <div className="space-y-2">
          {JOINT_REGIONS.map((region) => {
            const mult = jointSensitivityMap[region] ?? 1.0;
            const level = getSensitivityLevelFromMultiplier(mult);
            const meta = SENSITIVITY_META[level];
            const isSelected = selectedRegion === region;

            return (
              <div
                key={region}
                onMouseEnter={() => setHoveredRegion(region)}
                onMouseLeave={() => setHoveredRegion(null)}
                onClick={() => setSelectedRegion(region)}
                className={cn(
                  'group flex flex-col gap-2 rounded-xl border p-2.5 transition-colors sm:flex-row sm:items-center sm:justify-between cursor-pointer',
                  isSelected
                    ? 'border-[var(--brand-primary)]/70 bg-[var(--bg-surface-2)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface-1)] hover:border-[var(--border-default)]',
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={cn('h-2.5 w-2.5 shrink-0 rounded-full', meta.dotClass)}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        {JOINT_REGION_LABELS[region].label}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                        {meta.costDeltaLabel}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Chips clicáveis de 4 níveis com tooltip nativo */}
                <div
                  className="grid grid-cols-4 gap-1 sm:flex sm:items-center"
                  role="group"
                  aria-label={`Sensibilidade de ${JOINT_REGION_LABELS[region].label}`}
                >
                  {JOINT_SENSITIVITY_LEVELS.map((lvl) => {
                    const lvlMeta = SENSITIVITY_META[lvl];
                    const active = level === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        title={`${lvlMeta.label} (${lvlMeta.multiplier.toFixed(2)}×): ${lvlMeta.costDeltaLabel} no custo articular — ${lvlMeta.marginNote}`}
                        aria-pressed={active}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedRegion(region);
                          onChangeSensitivity(region, lvlMeta.multiplier);
                        }}
                        className={cn(
                          'flex flex-col items-center justify-center rounded-lg border px-2 py-1 text-[10px] font-semibold transition-colors cursor-pointer sm:min-w-[68px]',
                          active
                            ? lvlMeta.badgeClass
                            : 'border-transparent bg-[var(--bg-surface-2)]/70 text-[var(--text-muted)] hover:border-[var(--border-default)] hover:text-[var(--text-primary)]',
                        )}
                      >
                        <span>{lvlMeta.shortLabel}</span>
                        <span className="font-mono text-[10px] tabular-nums opacity-90">
                          {lvlMeta.costDeltaLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
