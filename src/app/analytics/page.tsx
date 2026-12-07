import type { Metadata } from 'next';
import { AnalyticsClient } from '@/components/analytics/analytics-client';

export const metadata: Metadata = {
  title: 'Analytics & Calibração Individual',
  description:
    'Volume semanal vs. MEV/MAV/MRV, Estímulo vs. 3 Eixos de Desgaste, ranking articular 14d, heatmap de consistência e calibração assistida.',
};

export default function AnalyticsPage() {
  return <AnalyticsClient />;
}
