import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { RoutineBuilder } from '@/components/builder';

export const metadata: Metadata = {
  title: 'Montador de Rotinas',
  description:
    'Monte sessões e microciclos de calistenia com analisador de desgaste ao vivo nos 3 eixos (Muscular, Articular e Neural), mapa das 7 regiões articulares, SFR e QuickFix em 1 clique.',
};

function BuilderFallback() {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-8">
      <div className="h-40 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-1)] animate-pulse" />
    </div>
  );
}

export default function BuilderPage() {
  return (
    <Suspense fallback={<BuilderFallback />}>
      <RoutineBuilder />
    </Suspense>
  );
}
