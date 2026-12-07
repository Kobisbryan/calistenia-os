'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  Check,
  CheckCircle2,
  Download,
  Dumbbell,
  Flame,
  Info,
  Minus,
  Plus,
  RotateCcw,
  Shield,
  Sliders,
  SlidersHorizontal,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui';
import { JointMapSvg, SENSITIVITY_META, getSensitivityLevelFromMultiplier } from '@/components/profile/joint-map-svg';
import {
  JOINT_REGIONS,
  JOINT_REGION_LABELS,
  LOAD_MOVEMENT_PATTERNS,
  MOVEMENT_PATTERN_LABELS,
  RESPONSIVENESS_PRESETS,
  RESPONSIVENESS_STYLES,
  RESPONSIVENESS_STYLE_LABELS,
  TRAINING_AGE_TIERS,
  TRAINING_AGE_TIER_MODIFIERS,
  enforceLoadLandmarkInvariants,
  type LoadMovementPattern,
  type ResponsivenessStyle,
  type TrainingAgeTier,
  type VolumeLandmarks,
} from '@/domain';
import { useAppStore } from '@/lib/store/app-store';
import { cn } from '@/lib/utils';

export interface EquipmentOption {
  id: string;
  label: string;
  category: string;
}

export const EQUIPMENT_CATALOG: EquipmentOption[] = [
  { id: 'pullup_bar', label: 'Barra Fixa', category: 'Tração' },
  { id: 'rings', label: 'Argolas Olímpicas', category: 'Instável / SA' },
  { id: 'parallettes', label: 'Parallettes', category: 'Solo / SA' },
  { id: 'parallel_bars', label: 'Barras Paralelas', category: 'Empurrar' },
  { id: 'dip_belt', label: 'Cinto de Carga (+kg)', category: 'Lastrado' },
  { id: 'bands', label: 'Elásticos de Assistência', category: 'Assistência' },
  { id: 'wall', label: 'Parede (Handstand)', category: 'Equilíbrio' },
  { id: 'floor', label: 'Solo Livre', category: 'Base' },
  { id: 'low_bar', label: 'Barra Baixa (Rows)', category: 'Tração' },
  { id: 'bench', label: 'Banco / Apoio', category: 'Acessório' },
  { id: 'box', label: 'Caixa / Degrau', category: 'Pernas' },
  { id: 'vertical_pole', label: 'Poste Vertical (Flag)', category: 'Skill' },
];

export interface ResponsivenessStyleDetail {
  style: ResponsivenessStyle;
  volumeScore: number; // 1-5
  intensityScore: number; // 1-5
  frequencyScore: number; // 1-5
  adaptationSummary: string;
  fatigueBehavior: string;
  idealFor: string;
}

export const RESPONSIVENESS_STYLE_DETAILS: Record<ResponsivenessStyle, ResponsivenessStyleDetail> = {
  low_vol_high_int: {
    style: 'low_vol_high_int',
    volumeScore: 2,
    intensityScore: 5,
    frequencyScore: 2,
    adaptationSummary:
      'Poucas séries muito pesadas próximas à falha técnica (RPE 8.5–9.5 / RIR 0.5–1.5) com descanso longo.',
    fatigueBehavior:
      'Teto neural elevado (+UD SNC/sessão), MEV/MRV compactos (4–11 sér/sem) e deload mais frequente (a cada 4 sem).',
    idealFor: 'Força máxima lastrada, Weighted Pull-Ups/Dips e atletas que estagnam com volume alto.',
  },
  moderate_hybrid: {
    style: 'moderate_hybrid',
    volumeScore: 3,
    intensityScore: 4,
    frequencyScore: 3,
    adaptationSummary:
      'Equilíbrio sustentável entre tensão mecânica e volume semanal (10–16 sér/padrão em RPE 7.5–8.5 / RIR 1.5–2.5).',
    fatigueBehavior:
      'Orçamentos balanceados nos 3 eixos, janela ampla de MAV e ótima relação estímulo/fadiga (SFR ≥ 0.90).',
    idealFor: 'Maioria dos praticantes buscando combinar hipertrofia, força lastrada e 1–2 skills.',
  },
  high_vol_controlled: {
    style: 'high_vol_controlled',
    volumeScore: 5,
    intensityScore: 3,
    frequencyScore: 4,
    adaptationSummary:
      'Volume estrutural alto (14–22 sér/padrão) mantendo reserva controlada (RIR 2–3) para acumular trabalho limpo.',
    fatigueBehavior:
      'Teto muscular semanal amplo (94 UD), controle rígido de picos neurais (evita RPE ≥ 9) para preservar recuperação.',
    idealFor: 'Hipertrofia calistênica, condicionamento estrutural e tolerância a alto número de séries.',
  },
  high_freq_skill: {
    style: 'high_freq_skill',
    volumeScore: 3,
    intensityScore: 3,
    frequencyScore: 5,
    adaptationSummary:
      'Sessões mais curtas e frequentes (4–6×/sem) priorizando técnica fresca, isometrias limpas e baixa fadiga aguda.',
    fatigueBehavior:
      'Orçamento neural/muscular compacto por sessão (18–19 UD) com teto semanal alto (80 UD SNC) e pré-hab ampliado.',
    idealFor: 'Handstand, Planche, Front Lever e aprendizado motor de alta precisão.',
  },
};

function MiniBarMeter({ label, score, colorVar }: { label: string; score: number; colorVar: string }) {
  return (
    <div className="flex items-center justify-between gap-2 text-[11px]">
      <span className="text-[var(--text-muted)]">{label}</span>
      <div className="flex items-center gap-1" aria-label={`${label}: ${score} de 5`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <span
            key={n}
            className="h-1.5 w-3.5 rounded-full transition-colors"
            style={{
              backgroundColor: n <= score ? colorVar : 'var(--border-subtle)',
            }}
          />
        ))}
      </div>
    </div>
  );
}

export function ResponsivenessStyleCards({
  selectedStyle,
  onSelectStyle,
}: {
  selectedStyle: ResponsivenessStyle;
  onSelectStyle: (style: ResponsivenessStyle) => void;
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      {RESPONSIVENESS_STYLES.map((style) => {
        const labelMeta = RESPONSIVENESS_STYLE_LABELS[style];
        const detail = RESPONSIVENESS_STYLE_DETAILS[style];
        const preset = RESPONSIVENESS_PRESETS[style];
        const active = selectedStyle === style;

        return (
          <button
            key={style}
            type="button"
            onClick={() => onSelectStyle(style)}
            aria-pressed={active}
            className={cn(
              'group flex flex-col justify-between rounded-xl border p-4 text-left transition-all cursor-pointer',
              active
                ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)]/55 ring-1 ring-[var(--brand-primary)]/40'
                : 'border-[var(--border-default)] bg-[var(--bg-surface-1)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-2)]/70',
            )}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <Badge variant={active ? 'brand' : 'secondary'} className="font-mono">
                  {labelMeta.badge}
                </Badge>
                {active && (
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--brand-primary)] text-[var(--text-inverse)]">
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  </span>
                )}
              </div>

              <h3 className="mt-2.5 font-display text-sm font-semibold leading-snug text-[var(--text-primary)]">
                {labelMeta.label}
              </h3>

              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                {detail.adaptationSummary}
              </p>

              <div className="mt-3 space-y-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/65 p-2.5">
                <MiniBarMeter label="Volume" score={detail.volumeScore} colorVar="var(--axis-muscular)" />
                <MiniBarMeter label="Intensidade" score={detail.intensityScore} colorVar="var(--axis-neural)" />
                <MiniBarMeter label="Frequência" score={detail.frequencyScore} colorVar="var(--axis-articular)" />
              </div>
            </div>

            <div className="mt-3 border-t border-[var(--border-subtle)] pt-2.5">
              <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[10px] tabular-nums text-[var(--text-secondary)]">
                <span>
                  RIR {preset.targetRirRange[0]}–{preset.targetRirRange[1]}
                </span>
                <span>
                  RPE {preset.targetRpeRange[0]}–{preset.targetRpeRange[1]}
                </span>
                <span>
                  {preset.weeklyFrequencyRange[0]}–{preset.weeklyFrequencyRange[1]}×/sem
                </span>
              </div>
              <p className="mt-1.5 text-[11px] leading-snug text-[var(--text-muted)]">
                {detail.fatigueBehavior}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}

function LandmarkStepper({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  toneClass,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  toneClass?: string;
  onChange: (next: number) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className={cn('micro-label text-[10px]', toneClass)}>{label}</span>
      <div className="flex items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-2)] p-1">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - step))}
          disabled={value <= min}
          aria-label={`Diminuir ${label}`}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-surface-3)] hover:text-[var(--text-primary)] disabled:opacity-35 cursor-pointer"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="min-w-[38px] flex-1 text-center font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)]">
          {value}
          {unit ? <span className="ml-0.5 text-[10px] text-[var(--text-muted)]">{unit}</span> : null}
        </span>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + step))}
          disabled={value >= max}
          aria-label={`Aumentar ${label}`}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-surface-3)] hover:text-[var(--text-primary)] disabled:opacity-35 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function LandmarkRangeBar({ landmarks, maxScale = 30 }: { landmarks: VolumeLandmarks; maxScale?: number }) {
  const mrv = landmarks.MRV ?? maxScale;
  const pct = (v: number) => `${Math.max(0, Math.min(100, (v / maxScale) * 100))}%`;

  const wMaint = (landmarks.MEV / maxScale) * 100;
  const wMevMav = ((landmarks.MAV_low - landmarks.MEV) / maxScale) * 100;
  const wMav = ((landmarks.MAV_high - landmarks.MAV_low) / maxScale) * 100;
  const wOver = ((mrv - landmarks.MAV_high) / maxScale) * 100;
  const wAbove = Math.max(0, 100 - (mrv / maxScale) * 100);

  return (
    <div className="space-y-1.5">
      <div className="relative flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-2)]">
        <div
          style={{ width: `${Math.max(0, wMaint)}%` }}
          className="bg-[#475569]/60"
          title={`Manutenção: 0–${landmarks.MEV}`}
        />
        <div
          style={{ width: `${Math.max(0, wMevMav)}%` }}
          className="bg-[var(--axis-muscular)]/75"
          title={`MEV→MAV: ${landmarks.MEV}–${landmarks.MAV_low}`}
        />
        <div
          style={{ width: `${Math.max(0, wMav)}%` }}
          className="bg-[var(--axis-articular)]"
          title={`Faixa ótima MAV: ${landmarks.MAV_low}–${landmarks.MAV_high}`}
        />
        {landmarks.MRV !== null && (
          <>
            <div
              style={{ width: `${Math.max(0, wOver)}%` }}
              className="bg-[var(--status-warning)]/80"
              title={`Overreaching funcional: ${landmarks.MAV_high}–${landmarks.MRV}`}
            />
            <div
              style={{ width: `${Math.max(0, wAbove)}%` }}
              className="bg-[var(--status-overload)]/35"
              title={`Acima do MRV (> ${landmarks.MRV})`}
            />
          </>
        )}
      </div>
      <div className="flex items-center justify-between font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
        <span>0</span>
        <span className="text-[var(--axis-muscular-ink)]">MEV {landmarks.MEV}</span>
        <span className="text-[var(--axis-articular-ink)]">
          MAV {landmarks.MAV_low}–{landmarks.MAV_high}
        </span>
        {landmarks.MRV !== null ? (
          <span className="text-[var(--status-warning-ink)]">MRV {landmarks.MRV}</span>
        ) : (
          <span className="text-[var(--text-secondary)]">Sem teto MRV</span>
        )}
        <span style={{ left: pct(maxScale) }}>{maxScale}</span>
      </div>
    </div>
  );
}

export function ProfileEditor() {
  const {
    profile,
    exerciseOverrides,
    updateProfile,
    applyResponsivenessPreset,
    setJointSensitivity,
    resetAllExerciseOverrides,
    exportAllDataJson,
    resetToDemoData,
  } = useAppStore();

  const [pendingPresetBanner, setPendingPresetBanner] = useState<{
    style: ResponsivenessStyle;
    tier: TrainingAgeTier;
  } | null>(null);
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const overrideCount = Object.keys(exerciseOverrides).length;

  const sensitiveJointSummary = useMemo(() => {
    return JOINT_REGIONS.filter((r) => (profile.jointSensitivityMap[r] ?? 1.0) !== 1.0).map((r) => {
      const mult = profile.jointSensitivityMap[r] ?? 1.0;
      const lvl = getSensitivityLevelFromMultiplier(mult);
      return { region: r, mult, meta: SENSITIVITY_META[lvl] };
    });
  }, [profile.jointSensitivityMap]);

  const showToast = (msg: string) => {
    setFeedbackToast(msg);
    window.setTimeout(() => {
      setFeedbackToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const handleSelectStyle = (style: ResponsivenessStyle) => {
    if (style === profile.responsivenessStyle) return;
    updateProfile({ responsivenessStyle: style });
    setPendingPresetBanner({ style, tier: profile.trainingAgeTier });
  };

  const handleSelectTier = (tier: TrainingAgeTier) => {
    if (tier === profile.trainingAgeTier) return;
    updateProfile({ trainingAgeTier: tier });
    setPendingPresetBanner({ style: profile.responsivenessStyle, tier });
  };

  const handleApplyPendingPresets = () => {
    if (!pendingPresetBanner) return;
    applyResponsivenessPreset(pendingPresetBanner.style, pendingPresetBanner.tier);
    setPendingPresetBanner(null);
    showToast(
      `Presets de MEV/MAV/MRV e tetos UD aplicados para ${RESPONSIVENESS_STYLE_LABELS[pendingPresetBanner.style].badge}.`,
    );
  };

  const handleToggleEquipment = (eqId: string) => {
    const exists = profile.availableEquipment.includes(eqId);
    const next = exists
      ? profile.availableEquipment.filter((id) => id !== eqId)
      : [...profile.availableEquipment, eqId];
    updateProfile({ availableEquipment: next });
  };

  const handleUpdateLoadLandmark = (
    pattern: LoadMovementPattern,
    field: 'MEV' | 'MAV_low' | 'MAV_high' | 'MRV',
    rawValue: number,
  ) => {
    const current = profile.volumeLandmarks[pattern];
    const nextCandidate = {
      MEV: current.MEV,
      MAV_low: current.MAV_low,
      MAV_high: current.MAV_high,
      MRV: current.MRV ?? 16,
      [field]: rawValue,
    };

    // Mantém consistência intuitiva ao empurrar alças vizinhas
    if (field === 'MEV') {
      nextCandidate.MAV_low = Math.max(nextCandidate.MAV_low, rawValue);
      nextCandidate.MAV_high = Math.max(nextCandidate.MAV_high, nextCandidate.MAV_low);
      nextCandidate.MRV = Math.max(nextCandidate.MRV, nextCandidate.MAV_high);
    } else if (field === 'MAV_low') {
      nextCandidate.MEV = Math.min(nextCandidate.MEV, rawValue);
      nextCandidate.MAV_high = Math.max(nextCandidate.MAV_high, rawValue);
      nextCandidate.MRV = Math.max(nextCandidate.MRV, nextCandidate.MAV_high);
    } else if (field === 'MAV_high') {
      nextCandidate.MAV_low = Math.min(nextCandidate.MAV_low, rawValue);
      nextCandidate.MEV = Math.min(nextCandidate.MEV, nextCandidate.MAV_low);
      nextCandidate.MRV = Math.max(nextCandidate.MRV, rawValue);
    } else if (field === 'MRV') {
      nextCandidate.MAV_high = Math.min(nextCandidate.MAV_high, rawValue);
      nextCandidate.MAV_low = Math.min(nextCandidate.MAV_low, nextCandidate.MAV_high);
      nextCandidate.MEV = Math.min(nextCandidate.MEV, nextCandidate.MAV_low);
    }

    const sanitized = enforceLoadLandmarkInvariants(nextCandidate);
    updateProfile({
      volumeLandmarks: {
        ...profile.volumeLandmarks,
        [pattern]: sanitized,
      },
    });
  };

  const handleUpdateMobilityLandmark = (field: 'MEV' | 'MAV_low' | 'MAV_high', rawValue: number) => {
    const cur = profile.volumeLandmarks.mobility_prehab;
    const clamped = Math.max(0, Math.min(240, rawValue));
    let MEV = cur.MEV;
    let MAV_low = cur.MAV_low;
    let MAV_high = cur.MAV_high;
    if (field === 'MEV') {
      MEV = clamped;
      MAV_low = Math.max(MAV_low, MEV);
      MAV_high = Math.max(MAV_high, MAV_low);
    } else if (field === 'MAV_low') {
      MAV_low = clamped;
      MEV = Math.min(MEV, MAV_low);
      MAV_high = Math.max(MAV_high, MAV_low);
    } else {
      MAV_high = clamped;
      MAV_low = Math.min(MAV_low, MAV_high);
      MEV = Math.min(MEV, MAV_low);
    }
    updateProfile({
      volumeLandmarks: {
        ...profile.volumeLandmarks,
        mobility_prehab: { MEV, MAV_low, MAV_high, MRV: null },
      },
    });
  };

  const handleUpdateCeilingField = (
    field:
      | 'sessionMuscularMax'
      | 'weeklyMuscularMax'
      | 'sessionNeuralMax'
      | 'weeklyNeuralMax'
      | 'minStraightArmRestHours',
    value: number,
  ) => {
    if (!Number.isFinite(value) || value <= 0) return;
    updateProfile({
      fatigueCeilings: {
        ...profile.fatigueCeilings,
        [field]: value,
      },
    });
  };

  const handleUpdateJointCeiling = (
    scope: 'sessionJointMaxByRegion' | 'weeklyJointMaxByRegion',
    region: (typeof JOINT_REGIONS)[number],
    value: number,
  ) => {
    if (!Number.isFinite(value) || value <= 0) return;
    updateProfile({
      fatigueCeilings: {
        ...profile.fatigueCeilings,
        [scope]: {
          ...profile.fatigueCeilings[scope],
          [region]: value,
        },
      },
    });
  };

  const handleExportJson = () => {
    const json = exportAllDataJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStr = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `calistenia-os-backup-${dateStr}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Backup JSON exportado com sucesso.');
  };

  const handleConfirmResetDemo = () => {
    resetToDemoData();
    setConfirmResetOpen(false);
    setPendingPresetBanner(null);
    showToast('Dados demo restaurados para o estado inicial.');
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-6">
      {/* === HEADER DE PERFIL === */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="brand" className="font-mono">
              {RESPONSIVENESS_STYLE_LABELS[profile.responsivenessStyle].badge}
            </Badge>
            <Badge variant="secondary">
              {TRAINING_AGE_TIER_MODIFIERS[profile.trainingAgeTier].label}
            </Badge>
            {profile.advancedFatigueMode && <Badge variant="neural">Modo Avançado ON</Badge>}
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Perfil de Responsividade & Motor de Desgaste
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Configure seu Training Fingerprint: marcos MEV/MAV/MRV, sensibilidade das 7 articulações e tetos de UD.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/onboarding">
            <Button variant="outline" size="sm">
              <Sparkles className="h-3.5 w-3.5" />
              Assistente 3 Passos
            </Button>
          </Link>
          <Button variant="secondary" size="sm" onClick={handleExportJson}>
            <Download className="h-3.5 w-3.5" />
            Exportar JSON
          </Button>
          <Button variant="destructive" size="sm" onClick={() => setConfirmResetOpen(true)}>
            <RotateCcw className="h-3.5 w-3.5" />
            Resetar Demo
          </Button>
        </div>
      </div>

      {/* Toast inline discreto */}
      {feedbackToast && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-[var(--status-safe)]/40 bg-[var(--status-safe-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--status-safe-ink)]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedbackToast}</span>
        </div>
      )}

      {/* Banner de confirmação ao alterar estilo/tier */}
      {pendingPresetBanner && (
        <div className="flex flex-col gap-3 rounded-xl border border-[var(--brand-primary)]/45 bg-[var(--brand-subtle)]/75 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-primary)]" />
            <div className="text-xs leading-relaxed text-[var(--text-primary)]">
              <strong>
                Aplicar presets de MEV/MAV/MRV e tetos UD para{' '}
                {RESPONSIVENESS_STYLE_LABELS[pendingPresetBanner.style].label} (
                {TRAINING_AGE_TIER_MODIFIERS[pendingPresetBanner.tier].label})?
              </strong>
              <p className="text-[var(--text-secondary)]">
                Isso recalcula os marcos semanais e limites de desgaste sem alterar sua sensibilidade articular.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button size="sm" variant="primary" onClick={handleApplyPendingPresets}>
              Aplicar Presets
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setPendingPresetBanner(null)}>
              Manter Meus Marcos
            </Button>
          </div>
        </div>
      )}

      {/* === ABAS DA TELA 1 === */}
      <Tabs defaultValue="style">
        <TabsList className="flex w-full flex-wrap justify-start gap-1">
          <TabsTrigger value="style" className="gap-1.5">
            <Flame className="h-3.5 w-3.5" />
            1. Estilo & Base
          </TabsTrigger>
          <TabsTrigger value="landmarks" className="gap-1.5">
            <Dumbbell className="h-3.5 w-3.5" />
            2. Marcos MEV/MAV/MRV
          </TabsTrigger>
          <TabsTrigger value="joints" className="gap-1.5">
            <Shield className="h-3.5 w-3.5" />
            3. Mapa Articular
            {sensitiveJointSummary.length > 0 && (
              <span className="ml-1 rounded-full bg-[var(--status-warning-bg)] px-1.5 py-0.2 font-mono text-[10px] text-[var(--status-warning-ink)]">
                {sensitiveJointSummary.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="advanced" className="gap-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            4. Modo Avançado & Dados
          </TabsTrigger>
        </TabsList>

        {/* === ABA 1: ESTILO DE RESPONSIVIDADE & DADOS BASE === */}
        <TabsContent value="style" className="space-y-5">
          <Card>
            <CardHeader>
              <span className="micro-label">Perfil de Responsividade (responsiveness_style)</span>
              <CardTitle>Como seu corpo responde melhor a volume, esforço e frequência?</CardTitle>
              <CardDescription>
                Cada perfil calibra seus marcos MEV/MAV/MRV, orçamento neural/muscular e limiar de deload.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsivenessStyleCards
                selectedStyle={profile.responsivenessStyle}
                onSelectStyle={handleSelectStyle}
              />
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Dados Base & Experiência Tendínea */}
            <Card>
              <CardHeader>
                <span className="micro-label">Dados Biométricos & Experiência</span>
                <CardTitle>Base do Atleta & Condicionamento Tendíneo</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1.5">
                    <span className="micro-label block">Nome do Atleta</span>
                    <Input
                      value={profile.displayName}
                      onChange={(e) => updateProfile({ displayName: e.target.value })}
                      placeholder="Seu nome"
                    />
                  </label>

                  <div className="space-y-1.5">
                    <span className="micro-label block">Peso Corporal (kg)</span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="icon"
                        variant="secondary"
                        aria-label="Reduzir 0.5 kg"
                        onClick={() =>
                          updateProfile({
                            bodyweightKg: Math.max(35, Number((profile.bodyweightKg - 0.5).toFixed(1))),
                          })
                        }
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </Button>
                      <Input
                        type="number"
                        step="0.5"
                        min="35"
                        max="180"
                        numeric
                        value={profile.bodyweightKg}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          if (Number.isFinite(val) && val >= 30 && val <= 200) {
                            updateProfile({ bodyweightKg: val });
                          }
                        }}
                        className="text-center font-semibold"
                      />
                      <Button
                        size="icon"
                        variant="secondary"
                        aria-label="Aumentar 0.5 kg"
                        onClick={() =>
                          updateProfile({
                            bodyweightKg: Math.min(180, Number((profile.bodyweightKg + 0.5).toFixed(1))),
                          })
                        }
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Training Age Tier */}
                <div className="space-y-2">
                  <span className="micro-label block">Experiência Tendínea (trainingAgeTier)</span>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {TRAINING_AGE_TIERS.map((tier) => {
                      const mod = TRAINING_AGE_TIER_MODIFIERS[tier];
                      const active = profile.trainingAgeTier === tier;
                      return (
                        <button
                          key={tier}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleSelectTier(tier)}
                          className={cn(
                            'rounded-lg border p-2.5 text-left transition-colors cursor-pointer',
                            active
                              ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)]/60'
                              : 'border-[var(--border-default)] bg-[var(--bg-surface-2)]/50 hover:border-[var(--border-strong)]',
                          )}
                        >
                          <div className="text-xs font-semibold text-[var(--text-primary)]">
                            {mod.label.split(' ')[0]}
                          </div>
                          <div className="mt-0.5 font-mono text-[10px] tabular-nums text-[var(--text-secondary)]">
                            Vol {mod.volumeMultiplier.toFixed(2)}× • Art {mod.jointCapMultiplier.toFixed(2)}×
                          </div>
                          <div className="mt-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                            SA rest ≥ {mod.minStraightArmRestHours}h
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Escala preferida de esforço */}
                <div className="space-y-2">
                  <span className="micro-label block">Escala Primária de Esforço</span>
                  <div className="grid grid-cols-2 gap-2">
                    {(['rir', 'rpe'] as const).map((scale) => {
                      const active = profile.preferredRpeScale === scale;
                      return (
                        <button
                          key={scale}
                          type="button"
                          aria-pressed={active}
                          onClick={() => updateProfile({ preferredRpeScale: scale })}
                          className={cn(
                            'rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer',
                            active
                              ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)]/60'
                              : 'border-[var(--border-default)] bg-[var(--bg-surface-2)]/50 hover:border-[var(--border-strong)]',
                          )}
                        >
                          <div className="font-mono text-xs font-bold uppercase text-[var(--text-primary)]">
                            {scale === 'rir' ? 'RIR (0–4)' : 'RPE (6.0–10.0)'}
                          </div>
                          <div className="text-[11px] text-[var(--text-secondary)]">
                            {scale === 'rir'
                              ? 'Repetições em reserva (ex.: RIR 2)'
                              : 'Esforço percebido (ex.: RPE 8.0)'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Equipamentos disponíveis */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <span className="micro-label">Inventário de Treino</span>
                  <span className="font-mono text-xs tabular-nums text-[var(--brand-primary)]">
                    {profile.availableEquipment.length}/{EQUIPMENT_CATALOG.length} ativos
                  </span>
                </div>
                <CardTitle>Equipamentos Disponíveis</CardTitle>
                <CardDescription>
                  Usado para filtrar substituições inteligentes (Quick Fix) e recomendações de rotina.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {EQUIPMENT_CATALOG.map((eq) => {
                    const checked = profile.availableEquipment.includes(eq.id);
                    return (
                      <button
                        key={eq.id}
                        type="button"
                        aria-pressed={checked}
                        onClick={() => handleToggleEquipment(eq.id)}
                        className={cn(
                          'flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer',
                          checked
                            ? 'border-[var(--brand-primary)]/70 bg-[var(--brand-subtle)]/50 text-[var(--text-primary)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/40 text-[var(--text-muted)] hover:border-[var(--border-default)] hover:text-[var(--text-secondary)]',
                        )}
                      >
                        <span
                          className={cn(
                            'flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px]',
                            checked
                              ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-[var(--text-inverse)]'
                              : 'border-[var(--border-default)] bg-transparent',
                          )}
                        >
                          {checked && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium">{eq.label}</div>
                          <div className="truncate text-[10px] text-[var(--text-muted)]">
                            {eq.category}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* === ABA 2: MARCOS SEMANAIS MEV / MAV / MRV === */}
        <TabsContent value="landmarks" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <span className="micro-label">Marcos Individuais de Volume</span>
                <CardTitle>MEV / MAV_low–MAV_high / MRV por Padrão de Movimento</CardTitle>
                <CardDescription>
                  Séries efetivas semanais (RPE ≥ 7.0 = 1.0 série; RPE 6.0–6.9 = 0.5 série). Restrição automática: 0 ≤ MEV ≤ MAV_low ≤ MAV_high ≤ MRV ≤ 30.
                </CardDescription>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  applyResponsivenessPreset(profile.responsivenessStyle, profile.trainingAgeTier);
                  showToast('Marcos MEV/MAV/MRV restaurados para o preset do perfil atual.');
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restaurar Presets
              </Button>
            </CardHeader>

            <CardContent className="space-y-3">
              {/* Legenda das zonas */}
              <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/60 px-3 py-2 text-[11px] text-[var(--text-secondary)]">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#475569]/70" />
                  0–MEV Manutenção
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[var(--axis-muscular)]" />
                  MEV–MAV Estímulo Efetivo
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[var(--axis-articular)]" />
                  MAV Faixa Ótima
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[var(--status-warning)]" />
                  MAV–MRV Overreaching
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[var(--status-overload)]/60" />
                  &gt;MRV Sobrecarga
                </span>
              </div>

              {/* 6 Padrões de carga */}
              <div className="grid gap-3 md:grid-cols-2">
                {LOAD_MOVEMENT_PATTERNS.map((pattern) => {
                  const lm = profile.volumeLandmarks[pattern];
                  const meta = MOVEMENT_PATTERN_LABELS[pattern];

                  return (
                    <div
                      key={pattern}
                      className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-2)]/35 p-3.5 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-display text-sm font-semibold text-[var(--text-primary)]">
                              {meta.label}
                            </span>
                            <Badge variant="outline" className="font-mono text-[10px]">
                              {meta.badge}
                            </Badge>
                          </div>
                          <span className="font-mono text-[10px] text-[var(--text-muted)]">
                            {pattern} • séries/sem
                          </span>
                        </div>
                        <span className="font-mono text-xs font-semibold tabular-nums text-[var(--axis-articular-ink)]">
                          MAV {lm.MAV_low}–{lm.MAV_high}
                        </span>
                      </div>

                      <LandmarkRangeBar landmarks={lm} maxScale={30} />

                      <div className="grid grid-cols-4 gap-2">
                        <LandmarkStepper
                          label="MEV"
                          value={lm.MEV}
                          min={0}
                          max={30}
                          toneClass="text-[var(--axis-muscular-ink)]"
                          onChange={(v) => handleUpdateLoadLandmark(pattern, 'MEV', v)}
                        />
                        <LandmarkStepper
                          label="MAV mín"
                          value={lm.MAV_low}
                          min={0}
                          max={30}
                          toneClass="text-[var(--axis-articular-ink)]"
                          onChange={(v) => handleUpdateLoadLandmark(pattern, 'MAV_low', v)}
                        />
                        <LandmarkStepper
                          label="MAV máx"
                          value={lm.MAV_high}
                          min={0}
                          max={30}
                          toneClass="text-[var(--axis-articular-ink)]"
                          onChange={(v) => handleUpdateLoadLandmark(pattern, 'MAV_high', v)}
                        />
                        <LandmarkStepper
                          label="MRV"
                          value={lm.MRV ?? 16}
                          min={0}
                          max={30}
                          toneClass="text-[var(--status-warning-ink)]"
                          onChange={(v) => handleUpdateLoadLandmark(pattern, 'MRV', v)}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Linha dedicada: mobility_prehab em min/sem (sem MRV) */}
              <div className="rounded-xl border border-[var(--axis-articular)]/35 bg-[var(--axis-articular-bg)]/35 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-semibold text-[var(--text-primary)]">
                        {MOVEMENT_PATTERN_LABELS.mobility_prehab.label}
                      </span>
                      <Badge variant="articular">min/sem • Sem MRV</Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      Acompanhado em minutos semanais de pré-hab, mobilidade e condicionamento tendíneo leve (não possui teto MRV).
                    </p>
                  </div>
                  <span className="font-mono text-sm font-bold tabular-nums text-[var(--axis-articular-ink)]">
                    Meta: {profile.volumeLandmarks.mobility_prehab.MAV_low}–
                    {profile.volumeLandmarks.mobility_prehab.MAV_high} min/sem
                  </span>
                </div>

                <LandmarkRangeBar landmarks={profile.volumeLandmarks.mobility_prehab} maxScale={120} />

                <div className="grid grid-cols-3 gap-3 sm:max-w-md">
                  <LandmarkStepper
                    label="Mínimo (MEV)"
                    value={profile.volumeLandmarks.mobility_prehab.MEV}
                    min={0}
                    max={180}
                    step={5}
                    unit="m"
                    onChange={(v) => handleUpdateMobilityLandmark('MEV', v)}
                  />
                  <LandmarkStepper
                    label="Alvo mín"
                    value={profile.volumeLandmarks.mobility_prehab.MAV_low}
                    min={0}
                    max={180}
                    step={5}
                    unit="m"
                    onChange={(v) => handleUpdateMobilityLandmark('MAV_low', v)}
                  />
                  <LandmarkStepper
                    label="Alvo máx"
                    value={profile.volumeLandmarks.mobility_prehab.MAV_high}
                    min={0}
                    max={240}
                    step={5}
                    unit="m"
                    onChange={(v) => handleUpdateMobilityLandmark('MAV_high', v)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* === ABA 3: MAPA DE SENSIBILIDADE ARTICULAR === */}
        <TabsContent value="joints" className="space-y-4">
          <Card>
            <CardHeader>
              <span className="micro-label">Sensibilidade Articular Individual (S_user[j])</span>
              <CardTitle>Mapa Interativo das 7 Regiões Articulares</CardTitle>
              <CardDescription>
                O multiplicador incide uma única vez sobre o custo articular de cada série, antecipando alertas no Montador e protegendo tendões sensíveis.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <JointMapSvg
                jointSensitivityMap={profile.jointSensitivityMap}
                onChangeSensitivity={setJointSensitivity}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* === ABA 4: MODO AVANÇADO, TETOS UD E DADOS === */}
        <TabsContent value="advanced" className="space-y-4">
          {/* Toggle Modo Avançado */}
          <Card className={cn(profile.advancedFatigueMode && 'border-[var(--axis-neural)]/50')}>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-[var(--axis-neural-ink)]" />
                  <span className="micro-label text-[var(--axis-neural-ink)]">
                    Calibração Fina do Motor
                  </span>
                </div>
                <CardTitle>Modo Avançado de Coeficientes e Tetos UD</CardTitle>
                <CardDescription>
                  Ative para editar tetos diários/semanais de Unidades de Desgaste (UD) e sobrescrever coeficientes muscular, neural e articular (0.0–2.0) por exercício na Biblioteca.
                </CardDescription>
              </div>
              <div className="flex items-center gap-3 self-start sm:self-center">
                <span className="font-mono text-xs font-semibold text-[var(--text-secondary)]">
                  {profile.advancedFatigueMode ? 'ATIVADO' : 'DESATIVADO'}
                </span>
                <Switch
                  checked={profile.advancedFatigueMode}
                  aria-label="Ativar Modo Avançado"
                  onCheckedChange={(checked) => {
                    updateProfile({ advancedFatigueMode: checked });
                    showToast(
                      checked
                        ? 'Modo Avançado ativado: edição de tetos UD e overrides por exercício liberados.'
                        : 'Modo Avançado desativado: tetos em visualização protegida.',
                    );
                  }}
                />
              </div>
            </CardHeader>

            <CardContent className="space-y-5">
              {/* Link para Biblioteca de Exercícios (Overrides) */}
              <div className="flex flex-col gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-2)]/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--text-primary)]">
                      Overrides de Coeficientes por Exercício
                    </span>
                    <Badge variant={overrideCount > 0 ? 'neural' : 'secondary'} className="font-mono">
                      {overrideCount} customizado{overrideCount === 1 ? '' : 's'}
                    </Badge>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Personalize coeficientes Muscular, Neural e das 7 articulações (0.0–2.0) em qualquer um dos 60+ exercícios da biblioteca.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {overrideCount > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        resetAllExerciseOverrides();
                        showToast('Todos os overrides de exercícios foram restaurados ao padrão.');
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Restaurar Todos
                    </Button>
                  )}
                  <Link href="/exercises">
                    <Button size="sm" variant={profile.advancedFatigueMode ? 'primary' : 'secondary'}>
                      Customizar na Biblioteca
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              </div>

              {/* Tetos Sistêmicos UD (Diário/Sessão e Semanal) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                    Tetos Sistêmicos de Desgaste (UD — Sessão / Semana)
                  </h3>
                  {profile.advancedFatigueMode && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        applyResponsivenessPreset(profile.responsivenessStyle, profile.trainingAgeTier);
                        showToast('Tetos UD restaurados para o preset do perfil.');
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Restaurar Tetos
                    </Button>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <div className="rounded-xl border border-[var(--axis-muscular)]/35 bg-[var(--axis-muscular-bg)]/30 p-3">
                    <div className="flex items-center justify-between">
                      <span className="micro-label text-[var(--axis-muscular-ink)]">MUS Sessão</span>
                      <Dumbbell className="h-3.5 w-3.5 text-[var(--axis-muscular-ink)]" />
                    </div>
                    {profile.advancedFatigueMode ? (
                      <Input
                        type="number"
                        step="1"
                        min="8"
                        max="60"
                        numeric
                        value={profile.fatigueCeilings.sessionMuscularMax}
                        onChange={(e) =>
                          handleUpdateCeilingField('sessionMuscularMax', parseFloat(e.target.value))
                        }
                        className="mt-2 h-8 text-sm font-bold"
                      />
                    ) : (
                      <div className="mt-1.5 font-mono text-xl font-bold tabular-nums text-[var(--text-primary)]">
                        {profile.fatigueCeilings.sessionMuscularMax} <span className="text-xs font-normal text-[var(--text-muted)]">UD</span>
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-[var(--axis-muscular)]/35 bg-[var(--axis-muscular-bg)]/30 p-3">
                    <div className="flex items-center justify-between">
                      <span className="micro-label text-[var(--axis-muscular-ink)]">MUS Semanal</span>
                      <Dumbbell className="h-3.5 w-3.5 text-[var(--axis-muscular-ink)]" />
                    </div>
                    {profile.advancedFatigueMode ? (
                      <Input
                        type="number"
                        step="2"
                        min="20"
                        max="180"
                        numeric
                        value={profile.fatigueCeilings.weeklyMuscularMax}
                        onChange={(e) =>
                          handleUpdateCeilingField('weeklyMuscularMax', parseFloat(e.target.value))
                        }
                        className="mt-2 h-8 text-sm font-bold"
                      />
                    ) : (
                      <div className="mt-1.5 font-mono text-xl font-bold tabular-nums text-[var(--text-primary)]">
                        {profile.fatigueCeilings.weeklyMuscularMax} <span className="text-xs font-normal text-[var(--text-muted)]">UD</span>
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-[var(--axis-neural)]/35 bg-[var(--axis-neural-bg)]/30 p-3">
                    <div className="flex items-center justify-between">
                      <span className="micro-label text-[var(--axis-neural-ink)]">SNC Sessão</span>
                      <Zap className="h-3.5 w-3.5 text-[var(--axis-neural-ink)]" />
                    </div>
                    {profile.advancedFatigueMode ? (
                      <Input
                        type="number"
                        step="1"
                        min="8"
                        max="60"
                        numeric
                        value={profile.fatigueCeilings.sessionNeuralMax}
                        onChange={(e) =>
                          handleUpdateCeilingField('sessionNeuralMax', parseFloat(e.target.value))
                        }
                        className="mt-2 h-8 text-sm font-bold"
                      />
                    ) : (
                      <div className="mt-1.5 font-mono text-xl font-bold tabular-nums text-[var(--text-primary)]">
                        {profile.fatigueCeilings.sessionNeuralMax} <span className="text-xs font-normal text-[var(--text-muted)]">UD</span>
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-[var(--axis-neural)]/35 bg-[var(--axis-neural-bg)]/30 p-3">
                    <div className="flex items-center justify-between">
                      <span className="micro-label text-[var(--axis-neural-ink)]">SNC Semanal</span>
                      <Zap className="h-3.5 w-3.5 text-[var(--axis-neural-ink)]" />
                    </div>
                    {profile.advancedFatigueMode ? (
                      <Input
                        type="number"
                        step="2"
                        min="20"
                        max="180"
                        numeric
                        value={profile.fatigueCeilings.weeklyNeuralMax}
                        onChange={(e) =>
                          handleUpdateCeilingField('weeklyNeuralMax', parseFloat(e.target.value))
                        }
                        className="mt-2 h-8 text-sm font-bold"
                      />
                    ) : (
                      <div className="mt-1.5 font-mono text-xl font-bold tabular-nums text-[var(--text-primary)]">
                        {profile.fatigueCeilings.weeklyNeuralMax} <span className="text-xs font-normal text-[var(--text-muted)]">UD</span>
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-[var(--axis-articular)]/35 bg-[var(--axis-articular-bg)]/30 p-3">
                    <div className="flex items-center justify-between">
                      <span className="micro-label text-[var(--axis-articular-ink)]">Espaç. SA</span>
                      <Activity className="h-3.5 w-3.5 text-[var(--axis-articular-ink)]" />
                    </div>
                    {profile.advancedFatigueMode ? (
                      <Input
                        type="number"
                        step="12"
                        min="24"
                        max="96"
                        numeric
                        value={profile.fatigueCeilings.minStraightArmRestHours}
                        onChange={(e) =>
                          handleUpdateCeilingField('minStraightArmRestHours', parseFloat(e.target.value))
                        }
                        className="mt-2 h-8 text-sm font-bold"
                      />
                    ) : (
                      <div className="mt-1.5 font-mono text-xl font-bold tabular-nums text-[var(--text-primary)]">
                        {profile.fatigueCeilings.minStraightArmRestHours}
                        <span className="text-xs font-normal text-[var(--text-muted)]">h</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Tetos Articulares UD por Região */}
              <div className="space-y-2.5">
                <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                  Tetos Articulares (UD) por Região — Sessão vs. Semana
                </h3>
                <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-2)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                      <tr>
                        <th className="px-3 py-2.5">Região</th>
                        <th className="px-3 py-2.5">Sensibilidade</th>
                        <th className="px-3 py-2.5">Teto Sessão (UD)</th>
                        <th className="px-3 py-2.5">Teto Semanal (UD)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--bg-surface-1)]">
                      {JOINT_REGIONS.map((region) => {
                        const mult = profile.jointSensitivityMap[region] ?? 1.0;
                        const lvl = getSensitivityLevelFromMultiplier(mult);
                        const meta = SENSITIVITY_META[lvl];
                        const sessCap = profile.fatigueCeilings.sessionJointMaxByRegion[region];
                        const weekCap = profile.fatigueCeilings.weeklyJointMaxByRegion[region];

                        return (
                          <tr key={region} className="hover:bg-[var(--bg-surface-2)]/40">
                            <td className="px-3 py-2 font-medium text-[var(--text-primary)]">
                              {JOINT_REGION_LABELS[region].label}
                            </td>
                            <td className="px-3 py-2">
                              <span
                                className={cn(
                                  'inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums',
                                  meta.badgeClass,
                                )}
                              >
                                {meta.shortLabel} {mult.toFixed(2)}×
                              </span>
                            </td>
                            <td className="px-3 py-2 font-mono tabular-nums">
                              {profile.advancedFatigueMode ? (
                                <Input
                                  type="number"
                                  step="1"
                                  min="6"
                                  max="60"
                                  numeric
                                  value={sessCap}
                                  onChange={(e) =>
                                    handleUpdateJointCeiling(
                                      'sessionJointMaxByRegion',
                                      region,
                                      parseFloat(e.target.value),
                                    )
                                  }
                                  className="h-7 w-24 text-xs"
                                />
                              ) : (
                                <span>{sessCap} UD</span>
                              )}
                            </td>
                            <td className="px-3 py-2 font-mono tabular-nums">
                              {profile.advancedFatigueMode ? (
                                <Input
                                  type="number"
                                  step="2"
                                  min="15"
                                  max="140"
                                  numeric
                                  value={weekCap}
                                  onChange={(e) =>
                                    handleUpdateJointCeiling(
                                      'weeklyJointMaxByRegion',
                                      region,
                                      parseFloat(e.target.value),
                                    )
                                  }
                                  className="h-7 w-24 text-xs"
                                />
                              ) : (
                                <span>{weekCap} UD</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Portabilidade e Dados Demo */}
          <Card>
            <CardHeader>
              <span className="micro-label">Portabilidade & Armazenamento Local</span>
              <CardTitle>Exportação e Reset de Dados</CardTitle>
              <CardDescription>
                Seus dados ficam salvos localmente no navegador. Exporte um snapshot JSON completo ou restaure o conjunto demo realista.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-3">
              <Button variant="secondary" onClick={handleExportJson}>
                <Download className="h-4 w-4" />
                Exportar Todos os Dados (.json)
              </Button>
              <Button variant="destructive" onClick={() => setConfirmResetOpen(true)}>
                <RotateCcw className="h-4 w-4" />
                Resetar Dados Demo
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dialog de Confirmação de Reset */}
      <Dialog open={confirmResetOpen} onOpenChange={setConfirmResetOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Resetar todos os dados para o estado Demo?</DialogTitle>
            <DialogDescription>
              Isso substituirá seu perfil atual, templates personalizados, sessões registradas e overrides de exercícios pelos dados demonstrativos padrão do Calistenia // OS.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setConfirmResetOpen(false)}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={handleConfirmResetDemo}>
              Confirmar Reset Demo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
