import type { Metadata } from 'next';
import { PeriodizationClient } from '@/components/periodization/periodization-client';

export const metadata: Metadata = {
  title: 'Periodização de Longo Prazo',
  description:
    'Planejamento estratégico de macrociclo, mesociclos coloridos por foco, microciclos semanais e monitor reativo de DeloadScore.',
};

export default function PeriodizationPage() {
  return <PeriodizationClient />;
}
