'use client';

import React, { useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronUp,
  Dumbbell,
  OctagonAlert,
  ShieldAlert,
  X,
  Zap,
} from 'lucide-react';
import {
  JOINT_REGIONS,
  JOINT_REGION_LABELS,
  LOAD_MOVEMENT_PATTERNS,
  MESOCYCLE_FOCUS_LABELS,
  MOVEMENT_PATTERN_LABELS,
  getSfrTier,
  type AthleteProfileContext,
  type DetailedSessionFatigueSummary,
  type JointRegion,
  type LandmarkStatus,
  type MesocycleFocus,
  type PlannerAlert,
  type WeeklyFatigueSummary,
} from '@/domain';
import { Badge, Button, Card, Progress, Tabs, TabsList, TabsTrigger } from '@/components/ui';
import { cn } from '@/lib/utils';
import { AlertQuickFixCard } from './alert-quickfix-card';
import { SFR_TIER_META, getSensitivityMeta } from './builder-helpers';

export type AnalyzerScope = 'session' | 'week';

export interface FatigueAnalyzerPanelProps {
  scope: AnalyzerScope;
  onScopeChange: (scope: AnalyzerScope) => void;
  sessionSummary: DetailedSessionFatigueSummary;
  weeklySummary: WeeklyFatigueSummary;
  athlete: AthleteProfileContext;
  mesocycleFocus: MesocycleFocus;
  sessionAlerts: PlannerAlert[];
  weeklyAlerts: PlannerAlert[];
  onApplyQuickFix: (alert: PlannerAlert) => void;
  onDismissAlert: (alertId: string) => void;
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
}

const LANDMARK_BADGE: Record<
  LandmarkStatus,
  { label: string; variant: 'outline' | 'safe' | 'warning' | 'overload' }
> = {
  below_mev: { label: '< MEV', variant: 'outline' },
  mev_to_mav: { label: 'Zona MAV', variant: 'safe' },
  mav_to_mrv: { label: 'MAV–MRV', variant: 'warning' },
  above_mrv: { label: '> MRV', variant: 'overload' },
};

function getAxisStatusMeta(pct: number): {
  label: string;
  textClass: string;
  badgeVariant: 'safe' | 'warning' | 'overload';
} {
  if (pct > 100) {
    return {
      label: 'Sobrecarga',
      textClass: 'text-[var(--status-overload-ink)]',
      badgeVariant: 'overload',
    };
  }
  if (pct >= 85) {
    return {
      label: 'Atenção',
      textClass: 'text-[var(--status-warning-ink)]',
      badgeVariant: 'warning',
    };
  }
  return {
    label: 'Seguro',
    textClass: 'text-[var(--status-safe-ink)]',
    badgeVariant: 'safe',
  };
}

/** Mini silhueta anatômica SVG com as 7 regiões articulares coloridas ao vivo */
function JointBlueprintMiniSvg({
  utilizationByRegion,
}: {
  utilizationByRegion: Record<JointRegion, number>;
}) {
  const getColor = (region: JointRegion) => {
    const pct = utilizationByRegion[region] ?? 0;
    if (pct > 100) return '#ef4444';
    if (pct >= 85) return '#f59e0b';
    if (pct >= 50) return '#14b8a6';
    return '#475569';
  };

  return (
    <svg
      viewBox="0 0 110 156"
      className="h-36 w-24 shrink-0 select-none"
      aria-label="Mapa visual de carga das 7 regiões articulares"
    >
      {/* Silhueta esquemática blueprint */}
      <circle cx="55" cy="18" r="9" fill="none" stroke="#334155" strokeWidth="1.5" />
      <line x1="55" y1="27" x2="55" y2="86" stroke="#334155" strokeWidth="2" />
      <line x1="30" y1="40" x2="80" y2="40" stroke="#334155" strokeWidth="2" />
      <line x1="30" y1="40" x2="18" y2="86" stroke="#334155" strokeWidth="1.8" />
      <line x1="80" y1="40" x2="92" y2="86" stroke="#334155" strokeWidth="1.8" />
      <line x1="55" y1="86" x2="40" y2="146" stroke="#334155" strokeWidth="2" />
      <line x1="55" y1="86" x2="70" y2="146" stroke="#334155" strokeWidth="2" />

      {/* Ombros */}
      <circle cx="32" cy="40" r="5" fill={getColor('shoulder')} opacity="0.9">
        <title>Ombros: {Math.round(utilizationByRegion.shoulder)}%</title>
      </circle>
      <circle cx="78" cy="40" r="5" fill={getColor('shoulder')} opacity="0.9">
        <title>Ombros: {Math.round(utilizationByRegion.shoulder)}%</title>
      </circle>

      {/* Escápula */}
      <circle cx="55" cy="44" r="5" fill={getColor('scapula')} opacity="0.9">
        <title>Escápula: {Math.round(utilizationByRegion.scapula)}%</title>
      </circle>

      {/* Cotovelos */}
      <circle cx="24" cy="63" r="4.5" fill={getColor('elbow')} opacity="0.9">
        <title>Cotovelos: {Math.round(utilizationByRegion.elbow)}%</title>
      </circle>
      <circle cx="86" cy="63" r="4.5" fill={getColor('elbow')} opacity="0.9">
        <title>Cotovelos: {Math.round(utilizationByRegion.elbow)}%</title>
      </circle>

      {/* Bíceps Distal (fossa cubital, destaque SA) */}
      <circle
        cx="22"
        cy="71"
        r="4"
        fill={getColor('distal_biceps')}
        stroke="#090b0e"
        strokeWidth="1"
      >
        <title>Bíceps Distal: {Math.round(utilizationByRegion.distal_biceps)}%</title>
      </circle>
      <circle
        cx="88"
        cy="71"
        r="4"
        fill={getColor('distal_biceps')}
        stroke="#090b0e"
        strokeWidth="1"
      >
        <title>Bíceps Distal: {Math.round(utilizationByRegion.distal_biceps)}%</title>
      </circle>

      {/* Punhos */}
      <circle cx="18" cy="86" r="4.5" fill={getColor('wrist')} opacity="0.9">
        <title>Punhos: {Math.round(utilizationByRegion.wrist)}%</title>
      </circle>
      <circle cx="92" cy="86" r="4.5" fill={getColor('wrist')} opacity="0.9">
        <title>Punhos: {Math.round(utilizationByRegion.wrist)}%</title>
      </circle>

      {/* Lombar */}
      <circle cx="55" cy="76" r="5" fill={getColor('lower_back')} opacity="0.9">
        <title>Lombar: {Math.round(utilizationByRegion.lower_back)}%</title>
      </circle>

      {/* Joelhos */}
      <circle cx="46" cy="118" r="5" fill={getColor('knee')} opacity="0.9">
        <title>Joelhos: {Math.round(utilizationByRegion.knee)}%</title>
      </circle>
      <circle cx="64" cy="118" r="5" fill={getColor('knee')} opacity="0.9">
        <title>Joelhos: {Math.round(utilizationByRegion.knee)}%</title>
      </circle>
    </svg>
  );
}

function AnalyzerCoreContent({
  scope,
  onScopeChange,
  sessionSummary,
  weeklySummary,
  athlete,
  mesocycleFocus,
  sessionAlerts,
  weeklyAlerts,
  onApplyQuickFix,
  onDismissAlert,
}: Omit<FatigueAnalyzerPanelProps, 'mobileOpen' | 'onMobileOpenChange'>) {
  const isWeek = scope === 'week';

  const activeSfr = isWeek ? weeklySummary.weeklySfr : sessionSummary.sfr;
  const activeSfrTier = getSfrTier(activeSfr);
  const sfrMeta = SFR_TIER_META[activeSfrTier];

  const activeStimulus = isWeek
    ? weeklySummary.weeklyStimulus
    : sessionSummary.totalStimulus;

  const activeWeightedFatigue = isWeek
    ? activeSfr > 0
      ? activeStimulus / activeSfr
      : 0
    : sessionSummary.totalWeightedFatigue;

  const activeEffectiveSets = isWeek
    ? LOAD_MOVEMENT_PATTERNS.reduce(
        (acc, p) => acc + (weeklySummary.weeklySetsByPattern[p] ?? 0),
        0,
      )
    : sessionSummary.totalEffectiveSets;

  const musVal = isWeek ? weeklySummary.weeklyMuscularCost : sessionSummary.muscularCost;
  const musCap = isWeek
    ? athlete.fatigueCeilings.weeklyMuscularMax
    : athlete.fatigueCeilings.sessionMuscularMax;
  const musPct = isWeek
    ? (weeklySummary.budgetUtilizationPct?.muscular ?? (musCap > 0 ? (musVal / musCap) * 100 : 0))
    : sessionSummary.budgetUtilizationPct.muscular;

  const neuVal = isWeek ? weeklySummary.weeklyNeuralCost : sessionSummary.neuralCost;
  const neuCap = isWeek
    ? athlete.fatigueCeilings.weeklyNeuralMax
    : athlete.fatigueCeilings.sessionNeuralMax;
  const neuPct = isWeek
    ? (weeklySummary.budgetUtilizationPct?.neural ?? (neuCap > 0 ? (neuVal / neuCap) * 100 : 0))
    : sessionSummary.budgetUtilizationPct.neural;

  const jointCosts = isWeek ? weeklySummary.weeklyArticularCosts : sessionSummary.articularCosts;
  const jointCaps = isWeek
    ? athlete.fatigueCeilings.weeklyJointMaxByRegion
    : athlete.fatigueCeilings.sessionJointMaxByRegion;
  const jointPctByRegion = isWeek
    ? (weeklySummary.budgetUtilizationPct?.articularByRegion ??
        ({
          wrist: 0,
          elbow: 0,
          distal_biceps: 0,
          shoulder: 0,
          scapula: 0,
          lower_back: 0,
          knee: 0,
        } as Record<JointRegion, number>))
    : sessionSummary.budgetUtilizationPct.articularByRegion;
  const artMaxPct = isWeek
    ? (weeklySummary.budgetUtilizationPct?.articularMax ?? 0)
    : sessionSummary.budgetUtilizationPct.articularMax;
  const artComposite = isWeek
    ? weeklySummary.weeklyArticularTotalCost
    : sessionSummary.articularTotalCost;

  const sortedJoints = useMemo(() => {
    return JOINT_REGIONS.map((region) => ({
      region,
      cost: jointCosts[region] ?? 0,
      cap: jointCaps[region] ?? 20,
      pct: jointPctByRegion[region] ?? 0,
      sensitivity: athlete.jointSensitivityMap[region] ?? 1.0,
    })).sort((a, b) => b.pct - a.pct);
  }, [jointCosts, jointCaps, jointPctByRegion, athlete.jointSensitivityMap]);

  const peakJoint = sortedJoints[0];
  const combinedAlerts = useMemo(() => {
    if (isWeek) {
      return [...weeklyAlerts, ...sessionAlerts];
    }
    // Na visão Sessão Atual, prioriza alertas de sessão + exibe SA_CONSECUTIVE_DAYS se houver conflito semanal
    const saConsecutive = weeklyAlerts.filter((a) => a.code === 'SA_CONSECUTIVE_DAYS');
    return [...sessionAlerts, ...saConsecutive];
  }, [isWeek, sessionAlerts, weeklyAlerts]);

  const hasSaConsecutiveAlert = weeklyAlerts.some((a) => a.code === 'SA_CONSECUTIVE_DAYS');
  const hasJointOverloadAlert = combinedAlerts.some(
    (a) => a.code === 'JOINT_SESSION_OVERLOAD' || a.code === 'JOINT_WEEKLY_OVERLOAD',
  );

  // Posição do marcador no medidor SFR (escala 0.40 -> 1.30)
  const sfrGaugePct = Math.max(0, Math.min(100, ((activeSfr - 0.4) / 0.9) * 100));

  return (
    <div className="space-y-3.5">
      {/* Cabeçalho + Alternador Sessão vs Semana */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="micro-label block">Analisador em Tempo Real</span>
          <span className="text-xs text-[var(--text-secondary)]">
            Foco: <strong className="text-[var(--text-primary)]">{MESOCYCLE_FOCUS_LABELS[mesocycleFocus].label}</strong>
          </span>
        </div>

        <Tabs
          value={scope}
          onValueChange={(v) => onScopeChange(v as AnalyzerScope)}
          className="w-auto"
        >
          <TabsList className="p-0.5">
            <TabsTrigger value="session" className="px-2.5 py-1 text-xs">
              Sessão
            </TabsTrigger>
            <TabsTrigger value="week" className="px-2.5 py-1 text-xs">
              Semana
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* 1. Medidor Principal de SFR */}
      <Card elevated className="p-3.5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="micro-label">Eficiência Estímulo / Fadiga (SFR)</span>
            <div className="mt-1 flex items-baseline gap-2.5">
              <span
                className={cn(
                  'font-mono text-3xl font-bold tabular-nums tracking-tight',
                  activeEffectiveSets > 0 ? sfrMeta.textClass : 'text-[var(--text-muted)]',
                )}
              >
                {activeEffectiveSets > 0 ? activeSfr.toFixed(2) : '—'}
              </span>
              {activeEffectiveSets > 0 && (
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold',
                    sfrMeta.bgClass,
                    sfrMeta.borderClass,
                    sfrMeta.textClass,
                  )}
                >
                  {activeSfrTier === 'excellent' || activeSfrTier === 'sustainable' ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : activeSfrTier === 'high_cost' ? (
                    <AlertTriangle className="h-3.5 w-3.5" />
                  ) : (
                    <OctagonAlert className="h-3.5 w-3.5" />
                  )}
                  {sfrMeta.label} ({sfrMeta.rangeLabel})
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Barra de 4 faixas canônicas de SFR */}
        <div className="space-y-1">
          <div className="relative h-2.5 w-full rounded-full overflow-hidden flex bg-[var(--bg-surface-1)] border border-[var(--border-subtle)]">
            <div className="h-full bg-[#ef4444]/75" style={{ width: '27.8%' }} title="< 0.65 Crítico" />
            <div className="h-full bg-[#f59e0b]/75" style={{ width: '16.7%' }} title="0.65–0.79 Custo Elevado" />
            <div className="h-full bg-[#38bdf8]/75" style={{ width: '22.2%' }} title="0.80–0.99 Sustentável" />
            <div className="h-full bg-[#22c55e]/75" style={{ width: '33.3%' }} title="≥ 1.00 Excelente" />
            {activeEffectiveSets > 0 && (
              <div
                className="absolute top-0 bottom-0 w-1 bg-white shadow-[0_0_8px_#fff] transition-all duration-200"
                style={{ left: `calc(${sfrGaugePct}% - 2px)` }}
              />
            )}
          </div>
          <div className="flex justify-between font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
            <span>0.40</span>
            <span>0.65</span>
            <span>0.80</span>
            <span>1.00</span>
            <span>1.30</span>
          </div>
        </div>

        {/* Valores exatos: Estímulo (UE), Desgaste Composto (UD), Séries Efetivas */}
        <div className="grid grid-cols-3 gap-2 pt-1 border-t border-[var(--border-subtle)]">
          <div>
            <span className="micro-label block text-[10px]">Estímulo</span>
            <span className="font-mono text-sm font-bold tabular-nums text-[var(--brand-primary)]">
              {activeStimulus.toFixed(1)} UE
            </span>
          </div>
          <div>
            <span className="micro-label block text-[10px]">Desgaste</span>
            <span className="font-mono text-sm font-bold tabular-nums text-[var(--text-primary)]">
              {activeWeightedFatigue.toFixed(1)} UD
            </span>
          </div>
          <div>
            <span className="micro-label block text-[10px]">Séries Efet.</span>
            <span className="font-mono text-sm font-bold tabular-nums text-[var(--text-primary)]">
              {activeEffectiveSets % 1 === 0
                ? activeEffectiveSets.toFixed(0)
                : activeEffectiveSets.toFixed(1)}
            </span>
          </div>
        </div>
      </Card>

      {/* 2. Barras dos 3 Eixos de Desgaste */}
      <Card className="p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="micro-label">3 Eixos de Desgaste ({isWeek ? 'Semana' : 'Sessão'})</span>
          <span className="font-mono text-[10px] text-[var(--text-muted)]">
            Alertas ≥ 85% / &gt; 100%
          </span>
        </div>

        {/* Eixo Muscular */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--axis-muscular-ink)]">
              <Dumbbell className="h-3.5 w-3.5" />
              Muscular
            </span>
            <span className="font-mono tabular-nums flex items-center gap-1.5">
              <span className="text-[var(--text-secondary)]">
                {musVal.toFixed(1)} / {musCap.toFixed(0)} UD
              </span>
              <span
                className={cn(
                  'font-bold',
                  musPct > 100
                    ? 'text-[var(--status-overload-ink)]'
                    : musPct >= 85
                      ? 'text-[var(--status-warning-ink)]'
                      : 'text-[var(--text-primary)]',
                )}
              >
                {Math.round(musPct)}%
              </span>
            </span>
          </div>
          <Progress
            value={musPct}
            max={100}
            tone="muscular"
            telemetryMode
            markers={[{ positionPct: 85, label: 'Alerta 85%', colorClassName: 'bg-[var(--status-warning)]/80' }]}
          />
        </div>

        {/* Eixo Articular (pico regional vs teto) */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--axis-articular-ink)]">
              <Activity className="h-3.5 w-3.5" />
              Articular
              {peakJoint && peakJoint.pct > 0 && (
                <span className="text-[10px] text-[var(--text-secondary)]">
                  (pico: {JOINT_REGION_LABELS[peakJoint.region].short})
                </span>
              )}
            </span>
            <span className="font-mono tabular-nums flex items-center gap-1.5">
              <span className="text-[var(--text-secondary)]">
                {artComposite.toFixed(1)} UD
              </span>
              <span
                className={cn(
                  'font-bold',
                  artMaxPct > 100
                    ? 'text-[var(--status-overload-ink)]'
                    : artMaxPct >= 85
                      ? 'text-[var(--status-warning-ink)]'
                      : 'text-[var(--text-primary)]',
                )}
              >
                {Math.round(artMaxPct)}%
              </span>
            </span>
          </div>
          <Progress
            value={artMaxPct}
            max={100}
            tone="articular"
            telemetryMode
            markers={[{ positionPct: 85, label: 'Alerta 85%', colorClassName: 'bg-[var(--status-warning)]/80' }]}
          />
        </div>

        {/* Eixo Neural (SNC) */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--axis-neural-ink)]">
              <Zap className="h-3.5 w-3.5" />
              Neural (SNC)
            </span>
            <span className="font-mono tabular-nums flex items-center gap-1.5">
              <span className="text-[var(--text-secondary)]">
                {neuVal.toFixed(1)} / {neuCap.toFixed(0)} UD
              </span>
              <span
                className={cn(
                  'font-bold',
                  neuPct > 100
                    ? 'text-[var(--status-overload-ink)]'
                    : neuPct >= 85
                      ? 'text-[var(--status-warning-ink)]'
                      : 'text-[var(--text-primary)]',
                )}
              >
                {Math.round(neuPct)}%
              </span>
            </span>
          </div>
          <Progress
            value={neuPct}
            max={100}
            tone="neural"
            telemetryMode
            markers={[{ positionPct: 85, label: 'Alerta 85%', colorClassName: 'bg-[var(--status-warning)]/80' }]}
          />
        </div>
      </Card>

      {/* 3. Alertas Inteligentes com QuickFix 1-Clique (topo para ação imediata quando há alertas) */}
      <Card className="p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="micro-label">Alertas &amp; QuickFix ({combinedAlerts.length})</span>
          {combinedAlerts.length === 0 ? (
            <Badge variant="safe">
              <CheckCircle2 className="h-3 w-3" />
              Sem conflitos
            </Badge>
          ) : (
            <Badge
              variant={
                combinedAlerts.some((a) => a.severity === 'critical')
                  ? 'overload'
                  : 'warning'
              }
            >
              {combinedAlerts.filter((a) => a.severity === 'critical').length > 0
                ? `${combinedAlerts.filter((a) => a.severity === 'critical').length} Crítico(s)`
                : `${combinedAlerts.length} Atenção`}
            </Badge>
          )}
        </div>

        {combinedAlerts.length === 0 ? (
          <div className="rounded-lg border border-[var(--status-safe)]/25 bg-[var(--status-safe-bg)]/40 p-3 text-xs text-[var(--status-safe-ink)] flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Distribuição de desgaste, ordem de skills e tetos articulares estão dentro da zona segura para seu perfil.
            </span>
          </div>
        ) : (
          <div className="space-y-2">
            {combinedAlerts.map((alert) => (
              <AlertQuickFixCard
                key={alert.id}
                alert={alert}
                onApplyQuickFix={onApplyQuickFix}
                onDismiss={onDismissAlert}
              />
            ))}
          </div>
        )}
      </Card>

      {/* 4. Mapa & Lista das 7 Regiões Articulares */}
      <Card className="p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="micro-label">7 Regiões Articulares (Maior Carga)</span>
          {(hasSaConsecutiveAlert || hasJointOverloadAlert) && (
            <Badge variant="overload" className="text-[10px]">
              <ShieldAlert className="h-3 w-3" />
              {hasSaConsecutiveAlert ? 'Conflito SA' : 'Sobrecarga'}
            </Badge>
          )}
        </div>

        {hasSaConsecutiveAlert && (
          <div className="rounded-md border border-[var(--status-overload)]/40 bg-[var(--status-overload-bg)]/60 px-2.5 py-1.5 text-[11px] text-[var(--status-overload-ink)] flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>
              <strong>SA_CONSECUTIVE_DAYS:</strong> sessões Straight-Arm com menos de{' '}
              {athlete.fatigueCeilings.minStraightArmRestHours}h de intervalo!
            </span>
          </div>
        )}

        <div className="flex items-center gap-3">
          <JointBlueprintMiniSvg utilizationByRegion={jointPctByRegion} />

          <div className="flex-1 min-w-0 space-y-2">
            {sortedJoints.map((j) => {
              const sens = getSensitivityMeta(j.sensitivity);
              const status = getAxisStatusMeta(j.pct);
              return (
                <div key={j.region} className="space-y-0.5">
                  <div className="flex items-center justify-between gap-1 text-xs">
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="truncate font-medium text-[var(--text-primary)]">
                        {JOINT_REGION_LABELS[j.region].short}
                      </span>
                      {sens.isElevated && (
                        <Badge
                          variant={sens.badgeVariant}
                          className="px-1 py-0 text-[9px] font-mono"
                          title={sens.tooltip}
                        >
                          <ShieldAlert className="h-2.5 w-2.5" />
                          {sens.multiplierText}
                        </Badge>
                      )}
                      {sens.level === 'resilient' && (
                        <span
                          className="font-mono text-[9px] text-[var(--axis-articular-ink)]"
                          title={sens.tooltip}
                        >
                          {sens.multiplierText}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[11px] tabular-nums shrink-0 flex items-center gap-1">
                      <span className="text-[var(--text-muted)]">
                        {j.cost.toFixed(1)}/{j.cap.toFixed(0)}
                      </span>
                      <span
                        className={cn(
                          'font-bold w-9 text-right',
                          j.pct > 100
                            ? 'text-[var(--status-overload-ink)]'
                            : j.pct >= 85
                              ? 'text-[var(--status-warning-ink)]'
                              : status.textClass === 'text-[var(--status-safe-ink)]'
                                ? 'text-[var(--text-secondary)]'
                                : status.textClass,
                        )}
                      >
                        {Math.round(j.pct)}%
                      </span>
                    </span>
                  </div>
                  <Progress
                    value={j.pct}
                    max={100}
                    size="sm"
                    tone="articular"
                    telemetryMode
                  />
                </div>
              );
            })}
          </div>
        </div>
      </Card>

      {/* 5. Preview Semanal: Volume Efetivo vs MEV / MAV / MRV */}
      <Card className="p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="micro-label flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
            Volume Semanal vs. MEV / MAV / MRV
          </span>
          {weeklySummary.minHoursBetweenStraightArmSessions != null && (
            <Badge
              variant={
                weeklySummary.minHoursBetweenStraightArmSessions <
                athlete.fatigueCeilings.minStraightArmRestHours
                  ? 'overload'
                  : 'sa'
              }
              className="font-mono text-[10px]"
            >
              SA gap: {Math.round(weeklySummary.minHoursBetweenStraightArmSessions)}h
            </Badge>
          )}
        </div>

        <div className="space-y-2.5">
          {LOAD_MOVEMENT_PATTERNS.map((pattern) => {
            const vol = weeklySummary.weeklySetsByPattern[pattern] ?? 0;
            const lm = athlete.volumeLandmarks[pattern];
            const status = weeklySummary.landmarkStatusByPattern[pattern];
            const mrv = lm.MRV ?? 20;
            const scaleMax = Math.max(mrv * 1.2, vol, 12);
            const barPct = Math.min(100, (vol / scaleMax) * 100);
            const mevPos = (lm.MEV / scaleMax) * 100;
            const mavPos = (lm.MAV_high / scaleMax) * 100;
            const mrvPos = (mrv / scaleMax) * 100;
            const badgeCfg = LANDMARK_BADGE[status];

            const tone =
              status === 'above_mrv'
                ? 'overload'
                : status === 'mav_to_mrv'
                  ? 'warning'
                  : status === 'mev_to_mav'
                    ? 'safe'
                    : 'muscular';

            return (
              <div key={pattern} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[var(--text-primary)] truncate">
                    {MOVEMENT_PATTERN_LABELS[pattern].label}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0 font-mono tabular-nums">
                    <span className="text-[var(--text-primary)] font-semibold">
                      {vol % 1 === 0 ? vol : vol.toFixed(1)}
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)]">
                      ({lm.MEV}·{lm.MAV_low}–{lm.MAV_high}·{mrv})
                    </span>
                    <Badge variant={badgeCfg.variant} className="text-[9px] px-1.5 py-0">
                      {badgeCfg.label}
                    </Badge>
                  </div>
                </div>
                <Progress
                  value={barPct}
                  max={100}
                  size="sm"
                  tone={tone}
                  markers={[
                    { positionPct: mevPos, label: `MEV ${lm.MEV}`, colorClassName: 'bg-[#60a5fa]/80' },
                    { positionPct: mavPos, label: `MAV ${lm.MAV_high}`, colorClassName: 'bg-[#22c55e]/80' },
                    { positionPct: mrvPos, label: `MRV ${mrv}`, colorClassName: 'bg-[#ef4444]/90' },
                  ]}
                />
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

export function FatigueAnalyzerPanel(props: FatigueAnalyzerPanelProps) {
  const {
    sessionSummary,
    sessionAlerts,
    weeklyAlerts,
    mobileOpen,
    onMobileOpenChange,
  } = props;

  const totalAlerts =
    sessionAlerts.length +
    weeklyAlerts.filter((a) => a.code === 'SA_CONSECUTIVE_DAYS').length;
  const hasCritical =
    sessionAlerts.some((a) => a.severity === 'critical') ||
    weeklyAlerts.some((a) => a.severity === 'critical');

  const musPct = Math.round(sessionSummary.budgetUtilizationPct.muscular);
  const artPct = Math.round(sessionSummary.budgetUtilizationPct.articularMax);
  const neuPct = Math.round(sessionSummary.budgetUtilizationPct.neural);
  const sfrTier = getSfrTier(sessionSummary.sfr);
  const sfrMeta = SFR_TIER_META[sfrTier];

  return (
    <>
      {/* Desktop: Painel Sticky à Direita */}
      <aside
        aria-label="Analisador de Desgaste em Tempo Real"
        className="hidden lg:block lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto pr-0.5"
      >
        <AnalyzerCoreContent
          scope={props.scope}
          onScopeChange={props.onScopeChange}
          sessionSummary={props.sessionSummary}
          weeklySummary={props.weeklySummary}
          athlete={props.athlete}
          mesocycleFocus={props.mesocycleFocus}
          sessionAlerts={props.sessionAlerts}
          weeklyAlerts={props.weeklyAlerts}
          onApplyQuickFix={props.onApplyQuickFix}
          onDismissAlert={props.onDismissAlert}
        />
      </aside>

      {/* Mobile: Barra Resumo Fixa (Abre Drawer Expansível) */}
      <div className="fixed bottom-16 sm:bottom-4 left-3 right-3 z-30 lg:hidden">
        <button
          type="button"
          onClick={() => onMobileOpenChange(true)}
          className={cn(
            'w-full rounded-xl border bg-[var(--bg-surface-2)]/95 backdrop-blur-md px-3.5 py-2.5 shadow-2xl transition-colors cursor-pointer text-left',
            hasCritical
              ? 'border-[var(--status-overload)]/70'
              : totalAlerts > 0
                ? 'border-[var(--status-warning)]/60'
                : 'border-[var(--border-default)]',
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 font-mono text-xs tabular-nums flex-wrap">
              <span className="text-[var(--axis-muscular-ink)] font-semibold">
                MUS {musPct}%
              </span>
              <span
                className={cn(
                  'font-semibold',
                  artPct > 100
                    ? 'text-[var(--status-overload-ink)]'
                    : artPct >= 85
                      ? 'text-[var(--status-warning-ink)]'
                      : 'text-[var(--axis-articular-ink)]',
                )}
              >
                ART {artPct}%{artPct >= 85 ? '!' : ''}
              </span>
              <span
                className={cn(
                  'font-semibold',
                  neuPct > 100
                    ? 'text-[var(--status-overload-ink)]'
                    : neuPct >= 85
                      ? 'text-[var(--status-warning-ink)]'
                      : 'text-[var(--axis-neural-ink)]',
                )}
              >
                SNC {neuPct}%
              </span>
            </div>
            <ChevronUp className="h-4 w-4 text-[var(--text-secondary)] shrink-0" />
          </div>

          <div className="mt-1 flex items-center justify-between gap-2 text-xs">
            <span className={cn('font-mono font-bold tabular-nums', sfrMeta.textClass)}>
              SFR {sessionSummary.totalEffectiveSets > 0 ? sessionSummary.sfr.toFixed(2) : '—'}{' '}
              <span className="font-sans font-medium">({sfrMeta.label})</span>
            </span>
            <Badge
              variant={hasCritical ? 'overload' : totalAlerts > 0 ? 'warning' : 'safe'}
              className="text-[10px]"
            >
              {totalAlerts > 0 ? `${totalAlerts} alerta(s)` : 'Seguro'}
            </Badge>
          </div>
        </button>
      </div>

      {/* Mobile: Drawer Expansível (Bottom Sheet) */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Analisador de Desgaste"
        >
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => onMobileOpenChange(false)}
          />
          <div className="relative z-10 flex max-h-[88dvh] flex-col rounded-t-2xl border-t border-[var(--border-default)] bg-[var(--bg-canvas)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-8 rounded-full bg-[var(--border-strong)]" />
                <span className="font-display text-sm font-semibold">
                  Telemetria &amp; Analisador
                </span>
              </div>
              <Button
                size="icon-sm"
                variant="ghost"
                onClick={() => onMobileOpenChange(false)}
                aria-label="Fechar analisador"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="overflow-y-auto p-4 pb-8">
              <AnalyzerCoreContent
                scope={props.scope}
                onScopeChange={props.onScopeChange}
                sessionSummary={props.sessionSummary}
                weeklySummary={props.weeklySummary}
                athlete={props.athlete}
                mesocycleFocus={props.mesocycleFocus}
                sessionAlerts={props.sessionAlerts}
                weeklyAlerts={props.weeklyAlerts}
                onApplyQuickFix={props.onApplyQuickFix}
                onDismissAlert={props.onDismissAlert}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
