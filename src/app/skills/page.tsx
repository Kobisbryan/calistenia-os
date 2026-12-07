import type { Metadata } from 'next';
import { SkillTreeClient } from '@/components/skills/skill-tree-client';

export const metadata: Metadata = {
  title: 'Árvore de Habilidades',
  description:
    'Skill Tree interativa com 9 ramos e 51 progressões de calistenia avaliadas automaticamente pelos treinos registrados.',
};

export default function SkillsPage() {
  return <SkillTreeClient />;
}
