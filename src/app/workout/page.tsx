'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { LiveWorkoutFlow } from '@/components/workout';

function WorkoutPageInner() {
  const searchParams = useSearchParams();
  const templateId = searchParams.get('templateId');

  return <LiveWorkoutFlow initialTemplateId={templateId} />;
}

export default function WorkoutPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl space-y-4 px-4 py-8">
          <div className="h-10 w-64 animate-pulse rounded-xl bg-[var(--bg-surface-2)]" />
          <div className="h-64 w-full animate-pulse rounded-xl bg-[var(--bg-surface-1)]" />
        </div>
      }
    >
      <WorkoutPageInner />
    </Suspense>
  );
}
