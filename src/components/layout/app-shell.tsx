'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  BarChart3,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Compass,
  GitBranch,
  LayoutDashboard,
  Library,
  Menu,
  Play,
  SlidersHorizontal,
  Sun,
  UserCog,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui';
import {
  MESOCYCLE_FOCUS_LABELS,
  RESPONSIVENESS_STYLE_LABELS,
  type MesocycleFocus,
} from '@/domain/types';
import { useAppStore } from '@/lib/store/app-store';
import { cn } from '@/lib/utils';

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPrefixes?: string[];
}

const DESKTOP_NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Hoje', shortLabel: 'Hoje', icon: LayoutDashboard },
  { href: '/builder', label: 'Montador', shortLabel: 'Montar', icon: SlidersHorizontal, matchPrefixes: ['/builder'] },
  { href: '/workout', label: 'Treinar', shortLabel: 'Treinar', icon: Play, matchPrefixes: ['/workout'] },
  { href: '/periodization', label: 'Periodização', shortLabel: 'Ciclos', icon: CalendarRange, matchPrefixes: ['/periodization'] },
  { href: '/skills', label: 'Skill Tree', shortLabel: 'Skills', icon: GitBranch, matchPrefixes: ['/skills'] },
  { href: '/analytics', label: 'Analytics', shortLabel: 'Analytics', icon: BarChart3, matchPrefixes: ['/analytics'] },
  { href: '/exercises', label: 'Biblioteca', shortLabel: 'Exercícios', icon: Library, matchPrefixes: ['/exercises'] },
  { href: '/profile', label: 'Perfil & Motor', shortLabel: 'Perfil', icon: UserCog, matchPrefixes: ['/profile'] },
];

const ROUTE_TITLES: Array<{ match: (path: string) => boolean; title: string; subtitle: string }> = [
  { match: (p) => p === '/', title: 'Dashboard — Hoje', subtitle: 'Prontidão, desgaste 3 eixos e foco atual' },
  { match: (p) => p.startsWith('/builder'), title: 'Montador de Rotinas', subtitle: 'Analisador de desgaste em tempo real' },
  { match: (p) => p.startsWith('/workout'), title: 'Modo Treino ao Vivo', subtitle: 'Check-in, séries e timers de execução' },
  { match: (p) => p.startsWith('/periodization'), title: 'Periodização', subtitle: 'Macrociclo, mesociclos e microciclos' },
  { match: (p) => p.startsWith('/skills'), title: 'Skill Tree', subtitle: 'Progressão biomecânica e pré-requisitos' },
  { match: (p) => p.startsWith('/analytics'), title: 'Analytics & Calibração', subtitle: 'Volume vs. MEV/MAV/MRV e DeloadScore' },
  { match: (p) => p.startsWith('/exercises'), title: 'Biblioteca de Exercícios', subtitle: 'Catálogo 60+ e overrides avançados' },
  { match: (p) => p.startsWith('/profile'), title: 'Perfil & Motor de Desgaste', subtitle: 'Responsividade, marcos e mapa articular' },
  { match: (p) => p.startsWith('/onboarding'), title: 'Configuração Inicial', subtitle: 'Training Fingerprint em 3 passos' },
];

const MESO_FOCUS_DOT: Record<MesocycleFocus, string> = {
  accumulation_hypertrophy: 'bg-[var(--meso-accumulation)]',
  strength_intensification: 'bg-[var(--meso-strength)]',
  skill_acquisition: 'bg-[var(--meso-skill)]',
  consolidation_peaking: 'bg-[var(--meso-peaking)]',
  deload_resensitization: 'bg-[var(--meso-deload)]',
};

function isNavItemActive(pathname: string, item: NavItem): boolean {
  if (item.href === '/') {
    return pathname === '/';
  }
  if (item.matchPrefixes) {
    return item.matchPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const { profile, activeMesocycle, sessions, toggleOutdoorContrast } = useAppStore();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const isOnboarding = pathname.startsWith('/onboarding');

  const activeSession = useMemo(
    () => sessions.find((s) => s.status === 'in_progress') ?? null,
    [sessions],
  );

  const currentRouteMeta = useMemo(() => {
    return (
      ROUTE_TITLES.find((entry) => entry.match(pathname)) ?? {
        title: 'CALISTENIA // OS',
        subtitle: 'Telemetria de Performance',
      }
    );
  }, [pathname]);

  const styleMeta = RESPONSIVENESS_STYLE_LABELS[profile.responsivenessStyle];
  const mesoFocusMeta = activeMesocycle ? MESOCYCLE_FOCUS_LABELS[activeMesocycle.focus] : null;
  const currentMesoWeek = useMemo(() => {
    if (!activeMesocycle) return null;
    const total = activeMesocycle.plannedWeeks;
    const microCount = activeMesocycle.microcycles?.length ?? 0;
    const activeWeek = Math.min(total, Math.max(1, Math.ceil(microCount / 2) || 1));
    return { current: activeWeek, total };
  }, [activeMesocycle]);

  // Atalho de teclado `[` para recolher/expandir sidebar no desktop
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '[' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      setSidebarCollapsed((prev) => !prev);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Fecha menu mobile ao navegar
  useEffect(() => {
    setMobileMoreOpen(false);
  }, [pathname]);

  const handleToggleOutdoor = () => {
    const next = !profile.outdoorContrast;
    toggleOutdoorContrast(next);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('outdoor-contrast', next);
    }
  };

  if (isOnboarding) {
    return (
      <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/95 px-4 backdrop-blur-sm sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--brand-primary)] text-[var(--text-inverse)]">
              <Activity className="h-4 w-4 stroke-[2.5]" />
            </span>
            <span className="font-display text-sm font-bold tracking-tight">
              CALISTENIA <span className="text-[var(--brand-primary)]">// OS</span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleOutdoor}
              aria-pressed={profile.outdoorContrast}
              title="Alternar Modo Sol (alto contraste outdoor)"
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors cursor-pointer',
                profile.outdoorContrast
                  ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)] text-[var(--brand-primary)]'
                  : 'border-[var(--border-default)] bg-[var(--bg-surface-1)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
              )}
            >
              <Sun className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Modo Sol</span>
            </button>
            <Link
              href="/"
              className="inline-flex h-9 items-center rounded-lg border border-[var(--border-default)] px-3 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-3)] hover:text-[var(--text-primary)]"
            >
              Pular para o App
            </Link>
          </div>
        </header>
        <main className="flex-1">{children}</main>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* === DESKTOP SIDEBAR === */}
      <aside
        aria-label="Navegação principal"
        className={cn(
          'hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface-1)] transition-[width] duration-200',
          sidebarCollapsed ? 'lg:w-16' : 'lg:w-60',
        )}
      >
        {/* Logo + Collapse Toggle */}
        <div className="flex h-13 items-center justify-between border-b border-[var(--border-subtle)] px-3">
          <Link
            href="/"
            className={cn(
              'flex items-center gap-2.5 overflow-hidden',
              sidebarCollapsed && 'justify-center w-full',
            )}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-primary)] text-[var(--text-inverse)] shadow-xs">
              <Activity className="h-4 w-4 stroke-[2.5]" />
            </span>
            {!sidebarCollapsed && (
              <div className="flex flex-col leading-none">
                <span className="font-display text-sm font-bold tracking-tight text-[var(--text-primary)]">
                  CALISTENIA <span className="text-[var(--brand-primary)]">// OS</span>
                </span>
                <span className="mt-0.5 font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
                  TELEMETRY v1
                </span>
              </div>
            )}
          </Link>

          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              title="Recolher barra lateral ([)"
              aria-label="Recolher barra lateral"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface-2)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-3">
          {DESKTOP_NAV_ITEMS.map((item) => {
            const active = isNavItemActive(pathname, item);
            const Icon = item.icon;
            const isWorkoutLive = item.href === '/workout' && Boolean(activeSession);

            return (
              <Link
                key={item.href}
                href={item.href}
                title={sidebarCollapsed ? item.label : undefined}
                className={cn(
                  'group relative flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
                  sidebarCollapsed && 'justify-center px-0',
                  active
                    ? 'bg-[var(--brand-subtle)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-2)] hover:text-[var(--text-primary)]',
                )}
              >
                {/* Indicador vertical esquerdo Volt Lime */}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[var(--brand-primary)]"
                  />
                )}
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0 transition-colors',
                    active
                      ? 'text-[var(--brand-primary)]'
                      : 'text-[var(--text-muted)] group-hover:text-[var(--text-primary)]',
                  )}
                />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                {!sidebarCollapsed && isWorkoutLive && (
                  <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-[var(--status-warning-bg)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--status-warning-ink)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--status-warning)] animate-pulse" />
                    ATIVO
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Expand button when collapsed */}
        {sidebarCollapsed && (
          <div className="flex justify-center border-t border-[var(--border-subtle)] py-2">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              title="Expandir barra lateral ([)"
              aria-label="Expandir barra lateral"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-surface-2)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Sidebar Athlete Footer Card */}
        <div className="border-t border-[var(--border-subtle)] p-2.5">
          <Link
            href="/profile"
            className={cn(
              'flex items-center gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/70 p-2 transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-2)]',
              sidebarCollapsed && 'justify-center p-1.5',
            )}
            title={`${profile.displayName} — ${styleMeta.label}`}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--bg-surface-3)] font-mono text-xs font-bold text-[var(--brand-primary)] border border-[var(--border-default)]">
              {getInitials(profile.displayName)}
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                  {profile.displayName}
                </p>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span className="font-mono text-[10px] font-semibold text-[var(--brand-primary)]">
                    {styleMeta.badge}
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">•</span>
                  <span className="font-mono text-[10px] tabular-nums text-[var(--text-secondary)]">
                    {profile.bodyweightKg}kg
                  </span>
                  {profile.advancedFatigueMode && (
                    <span
                      title="Modo Avançado ativo"
                      className="ml-auto rounded bg-[var(--axis-neural-bg)] px-1 py-0.2 font-mono text-[9px] font-semibold text-[var(--axis-neural-ink)]"
                    >
                      ADV
                    </span>
                  )}
                </div>
              </div>
            )}
          </Link>
        </div>
      </aside>

      {/* === CONTENT COLUMN === */}
      <div
        className={cn(
          'flex min-h-dvh flex-col transition-[padding] duration-200',
          sidebarCollapsed ? 'lg:pl-16' : 'lg:pl-60',
        )}
      >
        {/* === TOP UTILITY BAR (Desktop + Compact Mobile) === */}
        <header className="sticky top-0 z-20 flex h-13 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/95 px-3 backdrop-blur-sm sm:px-5">
          {/* Left: Mobile Brand or Desktop Breadcrumb */}
          <div className="flex min-w-0 items-center gap-2.5">
            <Link href="/" className="flex items-center gap-2 lg:hidden">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--brand-primary)] text-[var(--text-inverse)]">
                <Activity className="h-3.5 w-3.5 stroke-[2.5]" />
              </span>
              <span className="font-display text-xs font-bold tracking-tight">
                CALISTENIA <span className="text-[var(--brand-primary)]">// OS</span>
              </span>
            </Link>

            <div className="hidden min-w-0 lg:flex lg:items-center lg:gap-2.5">
              <h2 className="truncate font-display text-sm font-semibold text-[var(--text-primary)]">
                {currentRouteMeta.title}
              </h2>
              <span className="hidden xl:inline text-xs text-[var(--text-muted)]">•</span>
              <span className="hidden xl:inline truncate text-xs text-[var(--text-secondary)]">
                {currentRouteMeta.subtitle}
              </span>
            </div>
          </div>

          {/* Right: Telemetry Context Pills + Modo Sol + Quick Action */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Active Responsiveness Profile Badge */}
            <Link
              href="/profile"
              title={`Perfil ativo: ${styleMeta.label}`}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface-1)] px-2.5 py-1 text-xs transition-colors hover:border-[var(--border-strong)]"
            >
              <span className="micro-label text-[10px]">Perfil</span>
              <span className="font-mono text-[11px] font-semibold text-[var(--brand-primary)]">
                {styleMeta.badge}
              </span>
            </Link>

            {/* Active Mesocycle Pill */}
            {activeMesocycle && mesoFocusMeta && (
              <Link
                href="/periodization"
                title={activeMesocycle.name}
                className="hidden md:inline-flex items-center gap-2 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface-1)] px-2.5 py-1 text-xs transition-colors hover:border-[var(--border-strong)]"
              >
                <span
                  aria-hidden="true"
                  className={cn('h-2 w-2 rounded-full shrink-0', MESO_FOCUS_DOT[activeMesocycle.focus])}
                />
                <span className="max-w-[160px] truncate font-medium text-[var(--text-primary)]">
                  {mesoFocusMeta.short}
                </span>
                {currentMesoWeek && (
                  <span className="font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
                    Sem {currentMesoWeek.current}/{currentMesoWeek.total}
                  </span>
                )}
              </Link>
            )}

            {/* Toggle Modo Sol (.outdoor-contrast) */}
            <button
              type="button"
              onClick={handleToggleOutdoor}
              aria-pressed={profile.outdoorContrast}
              aria-label={
                profile.outdoorContrast
                  ? 'Desativar Modo Sol (alto contraste)'
                  : 'Ativar Modo Sol (alto contraste)'
              }
              title="Modo Sol — Alto contraste para treino outdoor"
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer',
                profile.outdoorContrast
                  ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)] text-[var(--brand-primary)]'
                  : 'border-[var(--border-default)] bg-[var(--bg-surface-1)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]',
              )}
            >
              <Sun className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {profile.outdoorContrast ? 'Modo Sol ON' : 'Modo Sol'}
              </span>
            </button>

            {/* Desktop Quick Start / Resume Workout CTA */}
            <Link
              href="/workout"
              className={cn(
                'hidden lg:inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors',
                activeSession
                  ? 'bg-[var(--status-warning)] text-[var(--text-inverse)] hover:brightness-110'
                  : 'bg-[var(--brand-primary)] text-[var(--text-inverse)] hover:bg-[var(--brand-hover)]',
              )}
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>{activeSession ? 'Continuar' : 'Treinar'}</span>
            </Link>

            {/* Mobile Profile Avatar Shortcut */}
            <Link
              href="/profile"
              aria-label="Ir para Perfil & Motor"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-1)] font-mono text-[11px] font-bold text-[var(--brand-primary)] lg:hidden"
            >
              {getInitials(profile.displayName)}
            </Link>
          </div>
        </header>

        {/* === MAIN PAGE CONTENT === */}
        <main className="flex-1 pb-24 lg:pb-8">{children}</main>
      </div>

      {/* === MOBILE "MAIS / PERFIL" DRAWER === */}
      {mobileMoreOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu Mais e Perfil"
        >
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileMoreOpen(false)}
          />
          <div className="relative z-10 rounded-t-2xl border-t border-[var(--border-default)] bg-[var(--bg-surface-2)] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--bg-surface-3)] font-mono text-xs font-bold text-[var(--brand-primary)]">
                  {getInitials(profile.displayName)}
                </div>
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    {profile.displayName}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="brand">{styleMeta.badge}</Badge>
                    {profile.advancedFatigueMode && <Badge variant="neural">Modo Avançado</Badge>}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                aria-label="Fechar menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--bg-surface-3)] text-[var(--text-secondary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {[
                { href: '/profile', label: 'Perfil & Motor', icon: UserCog, desc: 'Marcos & Mapa Articular' },
                { href: '/exercises', label: 'Biblioteca', icon: Library, desc: '60+ exercícios & overrides' },
                { href: '/periodization', label: 'Periodização', icon: CalendarRange, desc: 'Macro e Mesociclos' },
                { href: '/analytics', label: 'Analytics', icon: BarChart3, desc: 'Deload & Calibração' },
                { href: '/onboarding', label: 'Assistente Inicial', icon: Compass, desc: 'Refazer setup guiado' },
              ].map((entry) => {
                const Icon = entry.icon;
                const active = pathname.startsWith(entry.href);
                return (
                  <Link
                    key={entry.href}
                    href={entry.href}
                    className={cn(
                      'flex flex-col gap-1 rounded-xl border p-3 transition-colors',
                      active
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)]'
                        : 'border-[var(--border-default)] bg-[var(--bg-surface-1)] active:bg-[var(--bg-surface-3)]',
                    )}
                  >
                    <Icon
                      className={cn(
                        'h-4 w-4',
                        active ? 'text-[var(--brand-primary)]' : 'text-[var(--text-secondary)]',
                      )}
                    />
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      {entry.label}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">{entry.desc}</span>
                  </Link>
                );
              })}

              <button
                type="button"
                onClick={handleToggleOutdoor}
                className={cn(
                  'flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors cursor-pointer',
                  profile.outdoorContrast
                    ? 'border-[var(--brand-primary)] bg-[var(--brand-subtle)]'
                    : 'border-[var(--border-default)] bg-[var(--bg-surface-1)]',
                )}
              >
                <Sun
                  className={cn(
                    'h-4 w-4',
                    profile.outdoorContrast
                      ? 'text-[var(--brand-primary)]'
                      : 'text-[var(--text-secondary)]',
                  )}
                />
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Modo Sol {profile.outdoorContrast ? 'ON' : 'OFF'}
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">Alto contraste outdoor</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === MOBILE BOTTOM NAVIGATION (5 ITENS COM FAB CENTRAL VOLT LIME) === */}
      <nav
        aria-label="Navegação inferior mobile"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-default)] bg-[var(--bg-surface-1)]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center px-1.5">
          {/* 1. Hoje */}
          <Link
            href="/"
            className={cn(
              'flex h-12 flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-medium transition-colors',
              pathname === '/' ? 'text-[var(--brand-primary)]' : 'text-[var(--text-secondary)]',
            )}
          >
            <LayoutDashboard className="h-5 w-5" />
            <span>Hoje</span>
          </Link>

          {/* 2. Montar */}
          <Link
            href="/builder"
            className={cn(
              'flex h-12 flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-medium transition-colors',
              pathname.startsWith('/builder')
                ? 'text-[var(--brand-primary)]'
                : 'text-[var(--text-secondary)]',
            )}
          >
            <SlidersHorizontal className="h-5 w-5" />
            <span>Montar</span>
          </Link>

          {/* 3. Central Highlighted Volt Lime CTA: Treinar */}
          <div className="flex items-center justify-center">
            <Link
              href="/workout"
              className={cn(
                '-mt-5 flex h-14 min-w-[74px] flex-col items-center justify-center gap-0.5 rounded-2xl px-3 font-display text-[11px] font-bold tracking-wide shadow-lg transition-transform active:scale-95',
                activeSession
                  ? 'bg-[var(--status-warning)] text-[var(--text-inverse)] ring-2 ring-[var(--status-warning)]/40 animate-pulse'
                  : 'bg-[#A3E635] text-[#090B0E] ring-4 ring-[var(--bg-canvas)] hover:bg-[var(--brand-hover)]',
              )}
            >
              <Play className="h-5 w-5 fill-current" />
              <span>{activeSession ? 'Continuar' : 'Treinar'}</span>
            </Link>
          </div>

          {/* 4. Skills */}
          <Link
            href="/skills"
            className={cn(
              'flex h-12 flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-medium transition-colors',
              pathname.startsWith('/skills')
                ? 'text-[var(--brand-primary)]'
                : 'text-[var(--text-secondary)]',
            )}
          >
            <GitBranch className="h-5 w-5" />
            <span>Skills</span>
          </Link>

          {/* 5. Mais / Perfil */}
          <button
            type="button"
            onClick={() => setMobileMoreOpen((prev) => !prev)}
            aria-expanded={mobileMoreOpen}
            className={cn(
              'flex h-12 flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer',
              mobileMoreOpen ||
                pathname.startsWith('/profile') ||
                pathname.startsWith('/exercises') ||
                pathname.startsWith('/periodization') ||
                pathname.startsWith('/analytics')
                ? 'text-[var(--brand-primary)]'
                : 'text-[var(--text-secondary)]',
            )}
          >
            <Menu className="h-5 w-5" />
            <span>Perfil</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
