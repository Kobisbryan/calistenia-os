'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Dumbbell,
  Minus,
  Plus,
  Shield,
  SlidersHorizontal,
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
  Input,
  Progress,
} from '@/components/ui';
import {
  JointMapSvg,
  SENSITIVITY_META,
  getSensitivityLevelFromMultiplier,
} from '@/components/profile/joint-map-svg';
import {
  EQUIPMENT_CATALOG,
  ResponsivenessStyleCards,
} from '@/components/profile/profile-editor';
import {
  JOINT_REGIONS,
  JOINT_REGION_LABELS,
  LOAD_MOVEMENT_PATTERNS,
  MOVEMENT_PATTERN_LABELS,
  RESPONSIVENESS_STYLE_LABELS,
  TRAINING_AGE_TIERS,
  TRAINING_AGE_TIER_MODIFIERS,
  type ResponsivenessStyle,
  type TrainingAgeTier,
} from '@/domain';
import { useAppStore } from '@/lib/store/app-store';
import { cn } from '@/lib/utils';

const STEPS = [
  { number: 1, title: 'Perfil & Experiência', subtitle: 'Responsividade, nível e equipamentos' },
  { number: 2, title: 'Sensibilidade Articular', subtitle: '7 regiões canônicas no mapa SVG' },
  { number: 3, title: 'Resumo de Limites', subtitle: 'MEV/MAV/MRV e tetos UD calibrados' },
] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const {
    profile,
    updateProfile,
    applyResponsivenessPreset,
    setJointSensitivity,
    loadTemplateSplit,
  } = useAppStore();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [syncSplitWithStyle, setSyncSplitWithStyle] = useState(true);

  const handleStylePick = (style: ResponsivenessStyle) => {
    applyResponsivenessPreset(style, profile.trainingAgeTier);
  };

  const handleTierPick = (tier: TrainingAgeTier) => {
    applyResponsivenessPreset(profile.responsivenessStyle, tier);
  };

  const handleToggleEquipment = (eqId: string) => {
    const exists = profile.availableEquipment.includes(eqId);
    updateProfile({
      availableEquipment: exists
        ? profile.availableEquipment.filter((id) => id !== eqId)
        : [...profile.availableEquipment, eqId],
    });
  };

  const handleFinish = (destination: '/builder' | '/') => {
    if (syncSplitWithStyle) {
      loadTemplateSplit(profile.responsivenessStyle);
    }
    updateProfile({ onboardingCompleted: true });
    router.push(destination);
  };

  const progressPct = (step / STEPS.length) * 100;
  const styleMeta = RESPONSIVENESS_STYLE_LABELS[profile.responsivenessStyle];
  const tierMeta = TRAINING_AGE_TIER_MODIFIERS[profile.trainingAgeTier];

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* === STEPPER & PROGRESSO === */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="micro-label text-[var(--brand-primary)]">
              Etapa {step} de {STEPS.length}
            </span>
            <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              {STEPS[step - 1].title}
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">{STEPS[step - 1].subtitle}</p>
          </div>

          <div className="flex items-center gap-2">
            {STEPS.map((s) => {
              const active = step === s.number;
              const done = step > s.number;
              return (
                <button
                  key={s.number}
                  type="button"
                  onClick={() => setStep(s.number)}
                  className={cn(
                    'flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                    active
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)] text-[var(--brand-primary)]'
                      : done
                        ? 'border-[var(--status-safe)]/40 bg-[var(--status-safe-bg)] text-[var(--status-safe-ink)]'
                        : 'border-[var(--border-default)] bg-[var(--bg-surface-1)] text-[var(--text-muted)]',
                  )}
                >
                  <span className="font-mono font-bold">
                    {done ? <Check className="h-3.5 w-3.5" /> : s.number}
                  </span>
                  <span className="hidden sm:inline">{s.title.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>
        </div>

        <Progress value={progressPct} max={100} tone="brand" size="sm" />
      </div>

      {/* === PASSO 1: PERFIL DE RESPONSIVIDADE + BASE === */}
      {step === 1 && (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <span className="micro-label">Passo 1A • Estilo de Responsividade</span>
              <CardTitle>Escolha o perfil que melhor reflete como você progride</CardTitle>
              <CardDescription>
                Ao selecionar um perfil, os marcos MEV/MAV/MRV e tetos de UD são pré-calibrados automaticamente.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsivenessStyleCards
                selectedStyle={profile.responsivenessStyle}
                onSelectStyle={handleStylePick}
              />
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <span className="micro-label">Passo 1B • Experiência & Peso</span>
                <CardTitle>Condicionamento Tendíneo e Massa Corporal</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2 sm:grid-cols-3">
                  {TRAINING_AGE_TIERS.map((tier) => {
                    const mod = TRAINING_AGE_TIER_MODIFIERS[tier];
                    const active = profile.trainingAgeTier === tier;
                    return (
                      <button
                        key={tier}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleTierPick(tier)}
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
                        <div className="mt-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                          Vol {mod.volumeMultiplier.toFixed(2)}× • Art {mod.jointCapMultiplier.toFixed(2)}×
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1">
                    <span className="micro-label block">Seu Nome</span>
                    <Input
                      value={profile.displayName}
                      onChange={(e) => updateProfile({ displayName: e.target.value })}
                      placeholder="Nome do atleta"
                    />
                  </label>
                  <div className="space-y-1">
                    <span className="micro-label block">Peso Corporal (kg)</span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="icon"
                        variant="secondary"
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
                        numeric
                        value={profile.bodyweightKg}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (Number.isFinite(v) && v >= 30 && v <= 200) {
                            updateProfile({ bodyweightKg: v });
                          }
                        }}
                        className="text-center font-semibold"
                      />
                      <Button
                        size="icon"
                        variant="secondary"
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
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <span className="micro-label">Passo 1C • Equipamentos</span>
                <CardTitle>Onde e com o que você treina?</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {EQUIPMENT_CATALOG.slice(0, 9).map((eq) => {
                    const active = profile.availableEquipment.includes(eq.id);
                    return (
                      <button
                        key={eq.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleToggleEquipment(eq.id)}
                        className={cn(
                          'flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                          active
                            ? 'border-[var(--brand-primary)]/70 bg-[var(--brand-subtle)]/55 text-[var(--text-primary)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/40 text-[var(--text-muted)]',
                        )}
                      >
                        <Check
                          className={cn(
                            'h-3.5 w-3.5 shrink-0',
                            active ? 'text-[var(--brand-primary)]' : 'opacity-25',
                          )}
                        />
                        <span className="truncate">{eq.label}</span>
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* === PASSO 2: SENSIBILIDADE ARTICULAR === */}
      {step === 2 && (
        <Card>
          <CardHeader>
            <span className="micro-label">Passo 2 • Proteção Tendínea e Articular</span>
            <CardTitle>Mapeie regiões sensíveis ou protegidas</CardTitle>
            <CardDescription>
              Toque nas zonas do corpo ou nos chips abaixo. Regiões marcadas como Sensível (+25%) ou Protegida (+50%) recebem alertas antecipados no Montador.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <JointMapSvg
              jointSensitivityMap={profile.jointSensitivityMap}
              onChangeSensitivity={setJointSensitivity}
            />
          </CardContent>
        </Card>
      )}

      {/* === PASSO 3: RESUMO DE LIMITES === */}
      {step === 3 && (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <Card className="border-[var(--axis-muscular)]/35">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <span className="micro-label text-[var(--axis-muscular-ink)]">Teto Muscular</span>
                  <Dumbbell className="h-4 w-4 text-[var(--axis-muscular-ink)]" />
                </div>
                <CardTitle className="font-mono text-2xl tabular-nums">
                  {profile.fatigueCeilings.sessionMuscularMax} / {profile.fatigueCeilings.weeklyMuscularMax}{' '}
                  <span className="text-xs font-normal text-[var(--text-muted)]">UD</span>
                </CardTitle>
                <CardDescription>Sessão / Semana • Perfil {styleMeta.badge}</CardDescription>
              </CardHeader>
            </Card>

            <Card className="border-[var(--axis-neural)]/35">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <span className="micro-label text-[var(--axis-neural-ink)]">Teto Neural (SNC)</span>
                  <Zap className="h-4 w-4 text-[var(--axis-neural-ink)]" />
                </div>
                <CardTitle className="font-mono text-2xl tabular-nums">
                  {profile.fatigueCeilings.sessionNeuralMax} / {profile.fatigueCeilings.weeklyNeuralMax}{' '}
                  <span className="text-xs font-normal text-[var(--text-muted)]">UD</span>
                </CardTitle>
                <CardDescription>{tierMeta.label}</CardDescription>
              </CardHeader>
            </Card>

            <Card className="border-[var(--axis-articular)]/35">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <span className="micro-label text-[var(--axis-articular-ink)]">Espaçamento SA</span>
                  <Activity className="h-4 w-4 text-[var(--axis-articular-ink)]" />
                </div>
                <CardTitle className="font-mono text-2xl tabular-nums">
                  ≥ {profile.fatigueCeilings.minStraightArmRestHours}h
                </CardTitle>
                <CardDescription>Intervalo mínimo entre sessões SA pesadas</CardDescription>
              </CardHeader>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Resumo MEV/MAV/MRV */}
            <Card>
              <CardHeader>
                <span className="micro-label">Marcos Semanais Calibrados</span>
                <CardTitle>MEV / MAV / MRV por Padrão</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {LOAD_MOVEMENT_PATTERNS.map((pattern) => {
                  const lm = profile.volumeLandmarks[pattern];
                  return (
                    <div
                      key={pattern}
                      className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/50 px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-[var(--text-primary)]">
                        {MOVEMENT_PATTERN_LABELS[pattern].label}
                      </span>
                      <div className="flex items-center gap-3 font-mono tabular-nums">
                        <span className="text-[var(--axis-muscular-ink)]">MEV {lm.MEV}</span>
                        <span className="text-[var(--axis-articular-ink)]">
                          MAV {lm.MAV_low}–{lm.MAV_high}
                        </span>
                        <span className="text-[var(--status-warning-ink)]">MRV {lm.MRV}</span>
                      </div>
                    </div>
                  );
                })}
                <div className="flex items-center justify-between rounded-lg border border-[var(--axis-articular)]/35 bg-[var(--axis-articular-bg)]/35 px-3 py-2 text-xs">
                  <span className="font-medium text-[var(--text-primary)]">
                    Mobilidade & Pré-hab
                  </span>
                  <span className="font-mono tabular-nums text-[var(--axis-articular-ink)]">
                    {profile.volumeLandmarks.mobility_prehab.MAV_low}–
                    {profile.volumeLandmarks.mobility_prehab.MAV_high} min/sem (sem MRV)
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Resumo Articular + Opção de Split */}
            <Card>
              <CardHeader>
                <span className="micro-label">Sensibilidade Articular Ativa</span>
                <CardTitle>Mapa das 7 Regiões</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {JOINT_REGIONS.map((region) => {
                    const mult = profile.jointSensitivityMap[region] ?? 1.0;
                    const lvl = getSensitivityLevelFromMultiplier(mult);
                    const meta = SENSITIVITY_META[lvl];
                    return (
                      <div
                        key={region}
                        className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/45 px-2.5 py-2 text-xs"
                      >
                        <span className="flex items-center gap-1.5 text-[var(--text-primary)]">
                          <span className={cn('h-2 w-2 rounded-full', meta.dotClass)} />
                          {JOINT_REGION_LABELS[region].short}
                        </span>
                        <span className="font-mono text-[11px] font-semibold tabular-nums text-[var(--text-secondary)]">
                          {mult.toFixed(2)}×
                        </span>
                      </div>
                    );
                  })}
                </div>

                <label className="flex items-start gap-2.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-2)]/60 p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncSplitWithStyle}
                    onChange={(e) => setSyncSplitWithStyle(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[var(--brand-primary)]"
                  />
                  <div className="text-xs leading-relaxed">
                    <span className="font-semibold text-[var(--text-primary)]">
                      Carregar divisão semanal sugerida para {styleMeta.badge}
                    </span>
                    <p className="text-[var(--text-secondary)]">
                      Preenche o Montador de Rotinas com templates compatíveis com seu perfil (editável depois).
                    </p>
                  </div>
                </label>

                <div className="flex items-center gap-2 rounded-lg bg-[var(--status-safe-bg)] px-3 py-2 text-xs text-[var(--status-safe-ink)] border border-[var(--status-safe)]/30">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    Tudo pronto! Você pode recalibrar qualquer parâmetro depois em <strong>Perfil & Motor</strong>.
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* === RODAPÉ DE NAVEGAÇÃO DO WIZARD === */}
      <div className="flex flex-col-reverse gap-2 border-t border-[var(--border-subtle)] pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          {step > 1 && (
            <Button
              variant="secondary"
              onClick={() => setStep((prev) => (prev === 3 ? 2 : 1))}
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {step < 3 ? (
            <Button
              variant="primary"
              size="lg"
              onClick={() => setStep((prev) => (prev === 1 ? 2 : 3))}
            >
              Próximo: {step === 1 ? STEPS[1].title : STEPS[2].title}
              <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <>
              <Button variant="secondary" size="lg" onClick={() => handleFinish('/')}>
                Abrir Dashboard Hoje
              </Button>
              <Button variant="primary" size="lg" onClick={() => handleFinish('/builder')}>
                <SlidersHorizontal className="h-4 w-4" />
                Concluir e ir ao Montador
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
