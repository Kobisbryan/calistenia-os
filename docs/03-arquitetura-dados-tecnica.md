# 03 — Arquitetura de Software, Modelagem de Dados, Contratos de Domínio e PWA Offline-First

Este documento define a arquitetura técnica completa da plataforma web/PWA de calistenia, cobrindo separação de camadas, modelagem relacional (PostgreSQL + Drizzle ORM + Supabase RLS), contratos TypeScript puros do domínio (`src/domain/`), estratégia offline-first para o Modo Treino mobile, APIs, testes e deploy da **Fase 1 à Fase 4**.

---

## 1. Arquitetura Geral do Sistema

### 1.1 Premissas Arquiteturais

1. **Domínio 100% Puro e Isomórfico (`src/domain/`):** toda a inteligência do Motor de Desgaste nos 3 eixos (`muscular`, `articular`, `neural`), alertas do Montador, avaliação da Skill Tree e calibração de mesociclo vive em funções puras TypeScript sem dependências de React, Next.js, Drizzle ou Browser APIs. O mesmo código executa em `< 16ms` no navegador (feedback instantâneo ao editar séries e no Modo Treino offline) e no servidor (recálculo autoritativo e analytics).
2. **Dual-Contexto (Desktop Cloud-First + Mobile Offline-First):**
   - **Desktop (Planejamento, Periodização, Skill Tree, Analytics):** utiliza Server Components (RSC), Server Actions e leituras diretas do PostgreSQL com baixa latência.
   - **Mobile PWA (Modo Treino ao Vivo):** grava todas as mutações localmente no IndexedDB (Dexie.js) com resposta otimista imediata (`0ms` percebido) e sincroniza em background com o Supabase via protocolo de fila idempotente (`Outbox`).
3. **Uso Pessoal Hoje, Multiusuário Sem Refatoração Amanhã:** todas as tabelas transacionais carregam `user_id` obrigatório e políticas de Row Level Security (RLS) desde o primeiro commit; o catálogo seed global de exercícios e a Skill Tree ficam desacoplados das personalizações do atleta.
4. **Contrato Canônico Compartilhado:** todos os enums, colunas, schemas Zod e interfaces TypeScript seguem estritamente os identificadores canônicos definidos pelo domínio (`muscular`/`articular`/`neural`, 7 regiões articulares, 4 `arm_type`, 7 `movement_pattern`, 4 `responsiveness_style`, marcos `MEV`/`MAV`/`MRV`).

### 1.2 Diagrama de Arquitetura Geral

```mermaid
flowchart TD
    subgraph Client["Cliente Web / PWA (Desktop & Mobile)"]
        UI_Desktop["Desktop Workspace (Montador, Periodização, Skill Tree, Analytics)"]
        UI_Mobile["Mobile Modo Treino (Execução ao Vivo, Timers, Biofeedback)"]
        Domain_Client["src/domain/ (Isomórfico: FatigueEngine, AlertEngine, SkillEvaluator)"]
        HW_APIs["Browser Hardware APIs (Wake Lock, Web Audio, Vibration)"]
        Dexie["IndexedDB via Dexie.js (Cache Local + Sync Outbox)"]
        SW["Serwist Service Worker (App Shell, Runtime Cache, Background Sync)"]
    end

    subgraph Server["Camada de Aplicação (Next.js App Router on Vercel)"]
        RSC["React Server Components (Queries de Leitura e Analytics)"]
        Actions["Server Actions (Mutações Online + Validação Zod)"]
        SyncAPI["Route Handlers (/api/sync/push, /api/sync/pull, /api/export)"]
        Domain_Server["src/domain/ (Mesmo Pacote Puro: Validação e Calibração)"]
        Repo["Camada de Repositórios (Drizzle ORM + Guardas de Auth)"]
    end

    subgraph Data["Infraestrutura Supabase"]
        Auth["Supabase Auth (JWT / Cookies SSR)"]
        PG["PostgreSQL 16 (Tabelas + Índices + RLS)"]
    end

    UI_Desktop --> Domain_Client
    UI_Desktop --> RSC
    UI_Desktop --> Actions

    UI_Mobile --> Domain_Client
    UI_Mobile --> HW_APIs
    UI_Mobile --> Dexie
    Dexie <--> SW
    SW -->|"Batch Idempotente (Online)"| SyncAPI
    Dexie -->|"Fallback iOS/Online Event"| SyncAPI

    RSC --> Repo
    Actions --> Domain_Server
    Actions --> Repo
    SyncAPI --> Domain_Server
    SyncAPI --> Repo

    Actions -.->|"Valida Sessão"| Auth
    SyncAPI -.->|"Valida Sessão"| Auth
    RSC -.->|"Valida Sessão"| Auth
    Repo -->|"SQL Parametrizado + RLS"| PG
```

### 1.3 Separação de Camadas e Regras de Dependência

| Camada | Diretório | Responsabilidade | Dependências Permitidas | Proibido Importar |
| :--- | :--- | :--- | :--- | :--- |
| **Domínio Puro** | `src/domain/` | Fórmulas de desgaste, SFR, alertas, desbloqueio de skills, calibração de mesociclo, enums e tipos canônicos | Apenas TypeScript puro e `zod` (opcional para schemas de valor) | `react`, `next/*`, `drizzle-orm`, `dexie`, `window`, `fetch` |
| **Dados & Persistência** | `src/db/` | Schema Drizzle, migrations SQL, seeds, repositórios tipados, cliente Postgres | `drizzle-orm`, `postgres`, `src/domain/` | `react`, `next/navigation`, `dexie`, componentes UI |
| **Offline & Sync** | `src/lib/offline/` | Schema Dexie, Outbox Queue, reconciliador de conflitos, hooks de rede/sync, `AudioTimerEngine`, `WakeLock` | `dexie`, `src/domain/`, Browser APIs | `drizzle-orm`, `src/db/`, credenciais server-only |
| **Aplicação / API** | `src/actions/` e `src/app/api/` | Autenticação, autorização, validação de entrada (Zod), orquestração transacional, revalidação de cache | `next/*`, `zod`, `src/domain/`, `src/db/`, Supabase Auth | Componentes UI, `dexie` |
| **Interface (UI)** | `src/app/` e `src/components/` | Telas Desktop/Mobile, gráficos (Recharts), Skill Tree (React Flow), formulários e estado efêmero | `react`, `next/*`, `src/domain/`, `src/lib/offline/`, `src/actions/` | `drizzle-orm`, acesso direto ao banco |

### 1.4 Evolução Arquitetural por Fase (Sem Reescrita)

| Fase | Camada de Dados (`src/db`) | Camada de Domínio (`src/domain`) | Camada Sync/PWA (`src/lib/offline`) |
| :--- | :--- | :--- | :--- |
| **Fase 1 — MVP Treinável** | `user_profiles`, `exercises`, `user_exercise_overrides`, `workout_templates`, `template_exercises`, `workout_sessions`, `set_logs`, `readiness_logs` | `FatigueEngine` v1, `AlertEngine` (sessão + semana), Auto-regulação básica pré-treino | Manifest PWA + `Wake Lock` + `Web Audio` + cache local de sessão ativa em Dexie |
| **Fase 2 — Periodização** | `macrocycles`, `mesocycles`, `microcycles` + vínculo de `workout_templates` e `workout_sessions` | Regras de foco de mesociclo, progressão semanal e gatilhos iniciais de `Deload` | Pré-carregamento da semana atual (microciclo ativo) no Dexie |
| **Fase 3 — Skill Tree** | `skill_nodes`, `skill_prerequisites`, `user_skill_progress` + seed dos 8+ ramos | `SkillEvaluator` (desbloqueio automático pós-sessão a partir de `set_logs`) | Cache read-only do grafo de skills para consulta rápida no treino |
| **Fase 4 — Analytics & Offline Completo** | `calibration_snapshots`, índices avançados de séries temporais, views de rollup | `CalibrationEngine` (comparativo de mesociclos e proposta de MEV/MAV/MRV) | Serwist completo + `Outbox` multi-sessão + Background Sync + resolução de conflitos |

---

## 2. Modelagem de Dados Completa (PostgreSQL 16 + Drizzle ORM)

### 2.1 Diagrama Entidade-Relacionamento (ER)

```mermaid
erDiagram
    USER_PROFILES ||--o{ USER_EXERCISE_OVERRIDES : customizes
    USER_PROFILES ||--o{ EXERCISES : creates_custom
    USER_PROFILES ||--o{ MACROCYCLES : owns
    USER_PROFILES ||--o{ WORKOUT_TEMPLATES : owns
    USER_PROFILES ||--o{ WORKOUT_SESSIONS : performs
    USER_PROFILES ||--o{ READINESS_LOGS : logs
    USER_PROFILES ||--o{ USER_SKILL_PROGRESS : tracks
    USER_PROFILES ||--o{ CALIBRATION_SNAPSHOTS : records

    EXERCISES ||--o{ USER_EXERCISE_OVERRIDES : overridden_by
    EXERCISES ||--o{ TEMPLATE_EXERCISES : prescribed_in
    EXERCISES ||--o{ SET_LOGS : executed_in
    EXERCISES ||--o{ SKILL_NODES : primary_exercise_for

    MACROCYCLES ||--o{ MESOCYCLES : contains
    MESOCYCLES ||--o{ MICROCYCLES : divides_into
    MESOCYCLES ||--o{ WORKOUT_TEMPLATES : schedules
    MESOCYCLES ||--o{ CALIBRATION_SNAPSHOTS : evaluated_by
    MICROCYCLES ||--o{ WORKOUT_SESSIONS : groups

    WORKOUT_TEMPLATES ||--o{ TEMPLATE_EXERCISES : defines
    WORKOUT_TEMPLATES ||--o{ WORKOUT_SESSIONS : instantiated_as

    WORKOUT_SESSIONS ||--o{ SET_LOGS : contains
    WORKOUT_SESSIONS ||--o| READINESS_LOGS : paired_with

    SKILL_NODES ||--o{ SKILL_PREREQUISITES : requires
    SKILL_NODES ||--o{ SKILL_PREREQUISITES : unlocks
    SKILL_NODES ||--o{ USER_SKILL_PROGRESS : status_of

    USER_PROFILES {
        uuid id PK
        text responsiveness_style
        text training_age_tier
        boolean advanced_fatigue_mode
        numeric bodyweight_kg
        jsonb available_equipment
        jsonb volume_landmarks
        jsonb joint_sensitivity_map
        jsonb fatigue_ceilings
        timestamptz updated_at
    }

    EXERCISES {
        uuid id PK
        uuid user_id FK
        text slug UK
        text name
        text movement_pattern
        text arm_type
        text metric_type
        numeric muscular_stress_factor
        numeric neural_stress_factor
        jsonb joint_stress_profile
        int default_rest_seconds
        int recommended_rest_min_seconds
        int recommended_rest_max_seconds
    }

    USER_EXERCISE_OVERRIDES {
        uuid id PK
        uuid user_id FK
        uuid exercise_id FK
        numeric muscular_stress_factor
        numeric neural_stress_factor
        jsonb joint_stress_profile
        int default_rest_seconds
        text personal_notes
    }

    MACROCYCLES {
        uuid id PK
        uuid user_id FK
        text title
        date start_date
        date end_date
        jsonb primary_goals
        text status
    }

    MESOCYCLES {
        uuid id PK
        uuid user_id FK
        uuid macrocycle_id FK
        text name
        text focus
        int planned_weeks
        int order_index
        date start_date
        date end_date
        text status
        jsonb target_volume_overrides
    }

    MICROCYCLES {
        uuid id PK
        uuid user_id FK
        uuid mesocycle_id FK
        int week_number
        boolean is_deload
        date start_date
        date end_date
    }

    WORKOUT_TEMPLATES {
        uuid id PK
        uuid user_id FK
        uuid mesocycle_id FK
        text name
        text split_tag
        int day_of_week
        int version
        timestamptz deleted_at
    }

    TEMPLATE_EXERCISES {
        uuid id PK
        uuid template_id FK
        uuid exercise_id FK
        int order_index
        text superset_group
        int target_sets
        int target_reps_min
        int target_reps_max
        int target_hold_seconds
        text target_tempo
        text target_leverage_level
        numeric target_leverage_factor
        numeric target_rpe
        numeric target_rir
        int rest_seconds
    }

    WORKOUT_SESSIONS {
        uuid id PK
        uuid user_id FK
        uuid template_id FK
        uuid microcycle_id FK
        text title
        text status
        timestamptz started_at
        timestamptz completed_at
        numeric bodyweight_at_session_kg
        int session_srpe
        int technical_quality_score
        jsonb fatigue_summary_snapshot
        uuid client_mutation_id UK
        int version
        timestamptz deleted_at
    }

    SET_LOGS {
        uuid id PK
        uuid user_id FK
        uuid session_id FK
        uuid exercise_id FK
        int set_order
        boolean is_warmup
        int reps
        int hold_seconds
        text tempo
        numeric added_weight_kg
        text band_assistance
        text leverage_level
        numeric leverage_factor
        text form_quality
        numeric rpe
        numeric rir
        numeric computed_muscular_cost
        numeric computed_neural_cost
        numeric computed_articular_cost
        numeric computed_articular_peak
        jsonb computed_joint_costs
        numeric computed_stimulus
        text formula_version
        timestamptz completed_at
        uuid client_mutation_id UK
        int version
        timestamptz deleted_at
    }

    READINESS_LOGS {
        uuid id PK
        uuid user_id FK
        uuid session_id FK
        date log_date
        text timing
        int sleep_score
        int energy_score
        int motivation_score
        jsonb joint_discomfort_scores
        jsonb auto_regulation_applied
        uuid client_mutation_id UK
        int version
        timestamptz deleted_at
    }

    SKILL_NODES {
        uuid id PK
        text slug UK
        text branch
        text name
        int tier_level
        uuid primary_exercise_id FK
        jsonb unlock_criteria
        jsonb canvas_position
    }

    SKILL_PREREQUISITES {
        uuid id PK
        uuid skill_node_id FK
        uuid prerequisite_node_id FK
        text requirement_type
    }

    USER_SKILL_PROGRESS {
        uuid id PK
        uuid user_id FK
        uuid skill_node_id FK
        text status
        numeric progress_pct
        boolean is_priority_focus
        timestamptz unlocked_at
        jsonb best_evidence_snapshot
        timestamptz updated_at
    }

    CALIBRATION_SNAPSHOTS {
        uuid id PK
        uuid user_id FK
        uuid mesocycle_id FK
        text trigger_reason
        jsonb previous_landmarks
        jsonb proposed_landmarks
        jsonb previous_joint_sensitivity
        jsonb proposed_joint_sensitivity
        jsonb metrics_summary
        boolean accepted_by_user
        timestamptz created_at
    }
```

### 2.2 Enums Canônicos e Tipos JSONB Tipados (`src/db/schema/enums.ts` e `types.ts`)

Todos os valores respeitam estritamente o contrato de domínio compartilhado:

```typescript
// src/db/schema/enums.ts
import { pgEnum } from 'drizzle-orm/pg-core';

export const responsivenessStyleEnum = pgEnum('responsiveness_style', [
  'low_vol_high_int',
  'moderate_hybrid',
  'high_vol_controlled',
  'high_freq_skill',
]);

export const trainingAgeTierEnum = pgEnum('training_age_tier', [
  'beginner',
  'intermediate',
  'advanced',
]);

export const armTypeEnum = pgEnum('arm_type', [
  'straight_arm',
  'bent_arm',
  'explosive',
  'balance',
]);

export const movementPatternEnum = pgEnum('movement_pattern', [
  'horizontal_push',
  'vertical_push',
  'horizontal_pull',
  'vertical_pull',
  'legs',
  'core_compression',
  'mobility_prehab',
]);

export const metricTypeEnum = pgEnum('metric_type', [
  'reps',         // Repetições dinâmicas (ex.: weighted pull-ups, dips)
  'hold_seconds', // Isometria pura em segundos (ex.: planche, front lever, L-sit)
  'tempo',        // Excêntrica/ritmo controlado (ex.: negativas lentas, RTO tempo dips)
  'hybrid',       // Combina reps + hold ou transição controlada (ex.: press-to-HS, MU + hold)
]);

export const formQualityEnum = pgEnum('form_quality', [
  'clean',     // Linha corporal e bloqueio articular limpos
  'partial',   // Pequena perda de linha/amplitude aceitável
  'breakdown', // Quebra técnica relevante (não conta para desbloqueio de Skill)
]);

export const mesocycleFocusEnum = pgEnum('mesocycle_focus', [
  'accumulation_hypertrophy',
  'strength_intensification',
  'skill_acquisition',
  'consolidation_peaking',
  'deload_resensitization',
]);

export const cycleStatusEnum = pgEnum('cycle_status', [
  'planned',
  'active',
  'completed',
  'archived',
]);

export const sessionStatusEnum = pgEnum('session_status', [
  'planned',
  'in_progress',
  'completed',
  'abandoned',
]);

export const readinessTimingEnum = pgEnum('readiness_timing', [
  'morning_daily',
  'pre_workout',
  'post_workout',
]);

export const skillStatusEnum = pgEnum('skill_status', [
  'locked',
  'available',
  'in_focus',
  'mastered',
]);

export const skillPrereqTypeEnum = pgEnum('skill_prereq_type', [
  'strength',
  'tendon_prep',
  'mobility',
  'balance',
]);
```

Tipos TypeScript associados às colunas `jsonb.$type<T>()`:

```typescript
// src/domain/types/jsonb.ts
export type FatigueAxis = 'muscular' | 'articular' | 'neural';

export type JointRegion =
  | 'wrist'
  | 'elbow'
  | 'distal_biceps'
  | 'shoulder'
  | 'scapula'
  | 'lower_back'
  | 'knee';

export type MovementPattern =
  | 'horizontal_push'
  | 'vertical_push'
  | 'horizontal_pull'
  | 'vertical_pull'
  | 'legs'
  | 'core_compression'
  | 'mobility_prehab';

export interface VolumeLandmarks {
  MEV: number;        // mínimo efetivo (séries/semana; para mobility_prehab, mínimo semanal)
  MAV_low: number;    // limite inferior da zona ótima de adaptação
  MAV_high: number;   // limite superior da zona ótima de adaptação
  MRV: number | null; // teto recuperável (null para mobility_prehab, que não possui MRV limitante)
}

export type VolumeLandmarksByPattern = Record<MovementPattern, VolumeLandmarks>;

/** Coeficientes de desgaste articular por região (escala 0.0 a 2.0) */
export type JointStressProfile = Record<JointRegion, number>;

/**
 * Modificador de sensibilidade individual por região (S_user[j]):
 * 0.85 = resiliente; 1.00 = normal; 1.25 = sensível; 1.50 = protegida/histórico recente.
 * Aplicado uma única vez multiplicando o custo articular (sem penalizar o teto em duplicidade).
 */
export type JointSensitivityMap = Record<JointRegion, number>;

/** Dor/incômodo reportado no check-in (escala inteira 0 a 10 por região) */
export type JointDiscomfortMap = Partial<Record<JointRegion, number>>;

export interface FatigueCeilings {
  sessionMuscularMax: number;
  weeklyMuscularMax: number;
  sessionNeuralMax: number;
  weeklyNeuralMax: number;
  sessionJointMaxByRegion: Record<JointRegion, number>;
  weeklyJointMaxByRegion: Record<JointRegion, number>;
  minStraightArmRestHours: number; // ex.: 48h (ou 72h para perfil mais sensível)
}

/** Alinhado à tabela de assistência de elásticos de 01 Seção 1.3 (0, 5, 10, 18, 28, 40 kg) */
export interface BandAssistanceSpec {
  code:
    | 'none'
    | 'extra_light' // 5 kg
    | 'light'       // 10 kg
    | 'medium'      // 18 kg
    | 'heavy'       // 28 kg
    | 'extra_heavy' // 40 kg
    | 'custom';
  estimatedAssistanceKg: number;
  label?: string;
}

export interface FatigueSummarySnapshot {
  formulaVersion: string;
  totalEffectiveSets: number;
  muscularCost: number;
  neuralCost: number;
  articularTotalCost: number; // composto híbrido C^joint_total (0.70*max + 0.30*(sum/4))
  articularCostsByRegion: Record<JointRegion, number>;
  articularPeakRegion: JointRegion | null;
  articularPeakValue: number;
  totalStimulus: number;
  sfr: number;
}
```

### 2.3 Definição Completa das Tabelas em Drizzle ORM (`src/db/schema/`)

> [!NOTE]
> As chaves primárias utilizam `uuid` gerado no cliente (**UUIDv7**, ordenável no tempo) para todas as tabelas que podem ser criadas offline (`workout_sessions`, `set_logs`, `readiness_logs`), evitando colisão de IDs e mantendo excelente localidade de índice B-Tree no PostgreSQL.

```typescript
// src/db/schema/tables.ts
import {
  pgTable,
  uuid,
  text,
  boolean,
  integer,
  numeric,
  date,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
  check,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import {
  responsivenessStyleEnum,
  trainingAgeTierEnum,
  armTypeEnum,
  movementPatternEnum,
  metricTypeEnum,
  formQualityEnum,
  mesocycleFocusEnum,
  cycleStatusEnum,
  sessionStatusEnum,
  readinessTimingEnum,
  skillStatusEnum,
  skillPrereqTypeEnum,
} from './enums';
import type {
  VolumeLandmarksByPattern,
  JointSensitivityMap,
  JointStressProfile,
  JointDiscomfortMap,
  FatigueCeilings,
  FatigueSummarySnapshot,
} from '@/domain/types/jsonb';
import type { UnlockCriteria, SkillEvidenceSnapshot } from '@/domain/skill-evaluator/types';

// 1. PERFIL DO ATLETA (1:1 com auth.users do Supabase)
export const userProfiles = pgTable('user_profiles', {
  id: uuid('id').primaryKey(), // Mesmo UUID de auth.users(id)
  displayName: text('display_name').notNull(),
  responsivenessStyle: responsivenessStyleEnum('responsiveness_style')
    .notNull()
    .default('moderate_hybrid'),
  trainingAgeTier: trainingAgeTierEnum('training_age_tier')
    .notNull()
    .default('intermediate'),
  advancedFatigueMode: boolean('advanced_fatigue_mode').notNull().default(false),
  bodyweightKg: numeric('bodyweight_kg', { precision: 5, scale: 2 }).notNull().default('75.00'),
  availableEquipment: jsonb('available_equipment').$type<string[]>().notNull().default([]), // ex.: ['pullup_bar', 'rings', 'parallettes', 'dip_belt', 'bands']
  preferredRpeScale: text('preferred_rpe_scale').notNull().default('rir'), // 'rpe' | 'rir'
  volumeLandmarks: jsonb('volume_landmarks').$type<VolumeLandmarksByPattern>().notNull(),
  jointSensitivityMap: jsonb('joint_sensitivity_map').$type<JointSensitivityMap>().notNull(),
  fatigueCeilings: jsonb('fatigue_ceilings').$type<FatigueCeilings>().notNull(),
  timezone: text('timezone').notNull().default('America/Sao_Paulo'),
  onboardingCompleted: boolean('onboarding_completed').notNull().default(false),
  version: integer('version').notNull().default(1),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// 2. BIBLIOTECA DE EXERCÍCIOS (user_id NULL = catálogo global seed; preenchido = custom do usuário)
export const exercises = pgTable(
  'exercises',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => userProfiles.id, { onDelete: 'cascade' }),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    aliases: jsonb('aliases').$type<string[]>().notNull().default([]),
    movementPattern: movementPatternEnum('movement_pattern').notNull(),
    secondaryPatterns: jsonb('secondary_patterns').$type<string[]>().notNull().default([]),
    armType: armTypeEnum('arm_type').notNull(),
    metricType: metricTypeEnum('metric_type').notNull(),
    supportsAddedWeight: boolean('supports_added_weight').notNull().default(true),
    supportsBandAssistance: boolean('supports_band_assistance').notNull().default(true),
    leverageOptions: jsonb('leverage_options').$type<string[]>().notNull().default([]),
    muscularStressFactor: numeric('muscular_stress_factor', { precision: 3, scale: 2 }).notNull(),
    neuralStressFactor: numeric('neural_stress_factor', { precision: 3, scale: 2 }).notNull(),
    jointStressProfile: jsonb('joint_stress_profile').$type<JointStressProfile>().notNull(),
    defaultRestSeconds: integer('default_rest_seconds').notNull().default(150),
    recommendedRestMinSeconds: integer('recommended_rest_min_seconds').notNull().default(120),
    recommendedRestMaxSeconds: integer('recommended_rest_max_seconds').notNull().default(180),
    cues: text('cues'),
    isArchived: boolean('is_archived').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Seed global tem slug único; custom do usuário tem slug único por usuário
    uniqueIndex('uq_exercises_global_slug')
      .on(table.slug)
      .where(sql`${table.userId} IS NULL`),
    uniqueIndex('uq_exercises_user_slug')
      .on(table.userId, table.slug)
      .where(sql`${table.userId} IS NOT NULL`),
    index('idx_exercises_pattern_arm').on(table.movementPattern, table.armType),
    check('chk_muscular_factor_range', sql`${table.muscularStressFactor} BETWEEN 0 AND 2.0`),
    check('chk_neural_factor_range', sql`${table.neuralStressFactor} BETWEEN 0 AND 2.0`),
  ]
);

// 3. OVERRIDE DE COEFICIENTES POR USUÁRIO (sem duplicar o seed global)
export const userExerciseOverrides = pgTable(
  'user_exercise_overrides',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => userProfiles.id, { onDelete: 'cascade' }),
    exerciseId: uuid('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    muscularStressFactor: numeric('muscular_stress_factor', { precision: 3, scale: 2 }),
    neuralStressFactor: numeric('neural_stress_factor', { precision: 3, scale: 2 }),
    jointStressProfile: jsonb('joint_stress_profile').$type<Partial<JointStressProfile>>(),
    defaultRestSeconds: integer('default_rest_seconds'),
    personalNotes: text('personal_notes'),
    version: integer('version').notNull().default(1),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('uq_user_exercise_override').on(table.userId, table.exerciseId),
  ]
);

// 4. PERIODIZAÇÃO: MACROCICLOS, MESOCICLOS E MICROCICLOS
export const macrocycles = pgTable(
  'macrocycles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => userProfiles.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description'),
    startDate: date('start_date').notNull(),
    endDate: date('end_date').notNull(),
    primaryGoals: jsonb('primary_goals').$type<string[]>().notNull().default([]),
    status: cycleStatusEnum('status').notNull().default('planned'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('idx_macrocycles_user_status').on(table.userId, table.status)]
);

export const mesocycles = pgTable(
  'mesocycles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => userProfiles.id, { onDelete: 'cascade' }),
    macrocycleId: uuid('macrocycle_id').references(() => macrocycles.id, {
      onDelete: 'set null',
    }),
    name: text('name').notNull(),
    focus: mesocycleFocusEnum('focus').notNull(),
    plannedWeeks: integer('planned_weeks').notNull().default(5),
    orderIndex: integer('order_index').notNull().default(0),
    startDate: date('start_date').notNull(),
    endDate: date('end_date'),
    status: cycleStatusEnum('status').notNull().default('planned'),
    prioritySkillNodeIds: jsonb('priority_skill_node_ids').$type<string[]>().notNull().default([]),
    targetVolumeOverrides: jsonb('target_volume_overrides').$type<Partial<VolumeLandmarksByPattern>>(),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_mesocycles_user_status').on(table.userId, table.status),
    index('idx_mesocycles_macro_order').on(table.macrocycleId, table.orderIndex),
  ]
);

export const microcycles = pgTable(
  'microcycles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => userProfiles.id, { onDelete: 'cascade' }),
    mesocycleId: uuid('mesocycle_id')
      .notNull()
      .references(() => mesocycles.id, { onDelete: 'cascade' }),
    weekNumber: integer('week_number').notNull(),
    isDeload: boolean('is_deload').notNull().default(false),
    targetRpeCeiling: numeric('target_rpe_ceiling', { precision: 3, scale: 1 }),
    startDate: date('start_date').notNull(),
    endDate: date('end_date').notNull(),
    notes: text('notes'),
  },
  (table) => [
    uniqueIndex('uq_microcycle_meso_week').on(table.mesocycleId, table.weekNumber),
    index('idx_microcycles_user_dates').on(table.userId, table.startDate, table.endDate),
  ]
);

// 5. TEMPLATES DE ROTINAS E PRESCRIÇÕES
export const workoutTemplates = pgTable(
  'workout_templates',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => userProfiles.id, { onDelete: 'cascade' }),
    mesocycleId: uuid('mesocycle_id').references(() => mesocycles.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    splitTag: text('split_tag'), // ex.: 'SA', 'BA', 'Upper', 'Push', 'FullBody'
    dayOfWeek: integer('day_of_week'), // 0 (Dom) a 6 (Sáb), opcional
    notes: text('notes'),
    version: integer('version').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    index('idx_templates_user_meso')
      .on(table.userId, table.mesocycleId)
      .where(sql`${table.deletedAt} IS NULL`),
  ]
);

export const templateExercises = pgTable(
  'template_exercises',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => userProfiles.id, { onDelete: 'cascade' }),
    templateId: uuid('template_id')
      .notNull()
      .references(() => workoutTemplates.id, { onDelete: 'cascade' }),
    exerciseId: uuid('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'restrict' }),
    orderIndex: integer('order_index').notNull(),
    supersetGroup: text('superset_group'), // ex.: 'A', 'B'
    targetSets: integer('target_sets').notNull().default(3),
    targetRepsMin: integer('target_reps_min'),
    targetRepsMax: integer('target_reps_max'),
    targetHoldSeconds: integer('target_hold_seconds'),
    targetTempo: text('target_tempo'), // ex.: '3-1-1-0'
    targetLeverageLevel: text('target_leverage_level'), // tag da Skill Tree (ex.: 'tuck', 'adv_tuck', 'straddle', 'full')
    targetLeverageFactor: numeric('target_leverage_factor', { precision: 3, scale: 2 }).default('1.00'), // 0.75 a 1.35
    targetAddedWeightKg: numeric('target_added_weight_kg', { precision: 5, scale: 2 }),
    targetBandAssistance: text('target_band_assistance'), // 'none' | 'extra_light' | 'light' | 'medium' | 'heavy' | 'extra_heavy' | 'custom'
    targetRpe: numeric('target_rpe', { precision: 3, scale: 1 }),
    targetRir: numeric('target_rir', { precision: 2, scale: 1 }), // suporta incrementos de 0.5 (ex.: 0.5, 1.5, 2.5)
    restSeconds: integer('rest_seconds').notNull().default(150),
    notes: text('notes'),
  },
  (table) => [
    index('idx_template_exercises_order').on(table.templateId, table.orderIndex),
    check(
      'chk_template_leverage_factor',
      sql`${table.targetLeverageFactor} IS NULL OR (${table.targetLeverageFactor} BETWEEN 0.75 AND 1.35)`
    ),
    check(
      'chk_template_rir_range',
      sql`${table.targetRir} IS NULL OR (${table.targetRir} >= 0.0 AND ${table.targetRir} <= 4.0)`
    ),
  ]
);

// 6. EXECUÇÃO AO VIVO: SESSÕES E SÉRIES (OFFLINE-FIRST)
export const workoutSessions = pgTable(
  'workout_sessions',
  {
    id: uuid('id').primaryKey(), // UUIDv7 gerado no cliente para suporte offline
    userId: uuid('user_id')
      .notNull()
      .references(() => userProfiles.id, { onDelete: 'cascade' }),
    templateId: uuid('template_id').references(() => workoutTemplates.id, {
      onDelete: 'set null',
    }),
    microcycleId: uuid('microcycle_id').references(() => microcycles.id, {
      onDelete: 'set null',
    }),
    title: text('title').notNull(),
    status: sessionStatusEnum('status').notNull().default('in_progress'),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    bodyweightAtSessionKg: numeric('bodyweight_at_session_kg', { precision: 5, scale: 2 }),
    sessionSrpe: integer('session_srpe'), // 1 a 10
    technicalQualityScore: integer('technical_quality_score'), // 1 a 5
    notes: text('notes'),
    fatigueSummarySnapshot: jsonb('fatigue_summary_snapshot').$type<FatigueSummarySnapshot>(),
    clientMutationId: uuid('client_mutation_id').notNull(),
    version: integer('version').notNull().default(1),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('uq_sessions_user_mutation').on(table.userId, table.clientMutationId),
    index('idx_sessions_user_started')
      .on(table.userId, table.startedAt.desc())
      .where(sql`${table.deletedAt} IS NULL`),
    index('idx_sessions_user_updated').on(table.userId, table.updatedAt),
    check('chk_srpe_range', sql`${table.sessionSrpe} IS NULL OR ${table.sessionSrpe} BETWEEN 1 AND 10`),
  ]
);

export const setLogs = pgTable(
  'set_logs',
  {
    id: uuid('id').primaryKey(), // UUIDv7 gerado no cliente
    userId: uuid('user_id')
      .notNull()
      .references(() => userProfiles.id, { onDelete: 'cascade' }),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => workoutSessions.id, { onDelete: 'cascade' }),
    exerciseId: uuid('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'restrict' }),
    setOrder: integer('set_order').notNull(),
    isWarmup: boolean('is_warmup').notNull().default(false),

    // Métricas canônicas da série
    reps: integer('reps'),
    holdSeconds: integer('hold_seconds'),
    tempo: text('tempo'), // ex.: '3-1-1-0'
    addedWeightKg: numeric('added_weight_kg', { precision: 5, scale: 2 }).default('0.00'),
    bandAssistance: text('band_assistance'), // 'none' | 'extra_light' | 'light' | 'medium' | 'heavy' | 'extra_heavy' | 'custom'
    leverageLevel: text('leverage_level'), // tag nominal da Skill Tree (ex.: 'tuck', 'adv_tuck', 'straddle', 'full')
    leverageFactor: numeric('leverage_factor', { precision: 3, scale: 2 }).notNull().default('1.00'), // multiplicador 0.75 a 1.35
    formQuality: formQualityEnum('form_quality').notNull().default('clean'),
    rpe: numeric('rpe', { precision: 3, scale: 1 }), // 6.0 a 10.0 (passos de 0.5)
    rir: numeric('rir', { precision: 2, scale: 1 }), // 0.0 a 4.0 (passos de 0.5)

    // Custos materializados (snapshot da fórmula na data da execução)
    computedMuscularCost: numeric('computed_muscular_cost', { precision: 6, scale: 3 }).notNull().default('0'),
    computedNeuralCost: numeric('computed_neural_cost', { precision: 6, scale: 3 }).notNull().default('0'),
    computedArticularCost: numeric('computed_articular_cost', { precision: 6, scale: 3 }).notNull().default('0'), // composto C_i^joint_total
    computedArticularPeak: numeric('computed_articular_peak', { precision: 6, scale: 3 }).notNull().default('0'),
    computedJointCosts: jsonb('computed_joint_costs').$type<JointStressProfile>().notNull(),
    computedStimulus: numeric('computed_stimulus', { precision: 6, scale: 3 }).notNull().default('0'),
    formulaVersion: text('formula_version').notNull().default('v1.0.0'),

    notes: text('notes'),
    completedAt: timestamp('completed_at', { withTimezone: true }).notNull().defaultNow(),
    clientMutationId: uuid('client_mutation_id').notNull(),
    version: integer('version').notNull().default(1),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('uq_set_logs_user_mutation').on(table.userId, table.clientMutationId),
    // Pré-preenchimento instantâneo da "última sessão" e gráficos de PR por exercício
    index('idx_set_logs_user_exercise_time')
      .on(table.userId, table.exerciseId, table.completedAt.desc())
      .where(sql`${table.deletedAt} IS NULL AND ${table.isWarmup} = false`),
    // Agregação semanal de volume e fadiga
    index('idx_set_logs_user_completed')
      .on(table.userId, table.completedAt.desc())
      .where(sql`${table.deletedAt} IS NULL AND ${table.isWarmup} = false`),
    index('idx_set_logs_session_order').on(table.sessionId, table.setOrder),
    index('idx_set_logs_user_updated').on(table.userId, table.updatedAt),
    check('chk_rpe_range', sql`${table.rpe} IS NULL OR (${table.rpe} >= 6.0 AND ${table.rpe} <= 10.0)`),
    check('chk_rir_range', sql`${table.rir} IS NULL OR (${table.rir} >= 0.0 AND ${table.rir} <= 4.0)`),
    check('chk_leverage_factor_range', sql`${table.leverageFactor} BETWEEN 0.75 AND 1.35`),
  ]
);

// 7. BIOFEEDBACK E PRONTIDÃO (OFFLINE-FIRST)
export const readinessLogs = pgTable(
  'readiness_logs',
  {
    id: uuid('id').primaryKey(), // UUIDv7 gerado no cliente
    userId: uuid('user_id')
      .notNull()
      .references(() => userProfiles.id, { onDelete: 'cascade' }),
    sessionId: uuid('session_id').references(() => workoutSessions.id, {
      onDelete: 'set null',
    }),
    logDate: date('log_date').notNull(),
    timing: readinessTimingEnum('timing').notNull().default('pre_workout'),
    sleepScore: integer('sleep_score'), // 1 a 10
    energyScore: integer('energy_score'), // 1 a 10
    motivationScore: integer('motivation_score'), // 1 a 10
    jointDiscomfortScores: jsonb('joint_discomfort_scores')
      .$type<JointDiscomfortMap>()
      .notNull()
      .default({}),
    autoRegulationApplied: jsonb('auto_regulation_applied').$type<{
      accepted: boolean;
      volumeDeltaPct: number;
      rirDelta: number;
      reason: string;
    } | null>(),
    notes: text('notes'),
    clientMutationId: uuid('client_mutation_id').notNull(),
    version: integer('version').notNull().default(1),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('uq_readiness_user_mutation').on(table.userId, table.clientMutationId),
    index('idx_readiness_user_date')
      .on(table.userId, table.logDate.desc())
      .where(sql`${table.deletedAt} IS NULL`),
    index('idx_readiness_user_updated').on(table.userId, table.updatedAt),
  ]
);

// 8. ÁRVORE DE HABILIDADES (SKILL TREE)
export const skillNodes = pgTable(
  'skill_nodes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    slug: text('slug').notNull().unique(),
    branch: text('branch').notNull(), // ex.: 'planche', 'front_lever', 'handstand', 'oap', 'muscle_up'
    name: text('name').notNull(),
    tierLevel: integer('tier_level').notNull(), // 1 (base) a 6 (elite)
    primaryExerciseId: uuid('primary_exercise_id').references(() => exercises.id, {
      onDelete: 'set null',
    }),
    unlockCriteria: jsonb('unlock_criteria').$type<UnlockCriteria>().notNull(),
    description: text('description'),
    canvasPosition: jsonb('canvas_position').$type<{ x: number; y: number }>().notNull(),
  },
  (table) => [index('idx_skill_nodes_branch_tier').on(table.branch, table.tierLevel)]
);

export const skillPrerequisites = pgTable(
  'skill_prerequisites',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    skillNodeId: uuid('skill_node_id')
      .notNull()
      .references(() => skillNodes.id, { onDelete: 'cascade' }),
    prerequisiteNodeId: uuid('prerequisite_node_id')
      .notNull()
      .references(() => skillNodes.id, { onDelete: 'cascade' }),
    requirementType: skillPrereqTypeEnum('requirement_type').notNull().default('strength'),
    isStrict: boolean('is_strict').notNull().default(true),
  },
  (table) => [
    uniqueIndex('uq_skill_prereq_pair').on(table.skillNodeId, table.prerequisiteNodeId),
  ]
);

export const userSkillProgress = pgTable(
  'user_skill_progress',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => userProfiles.id, { onDelete: 'cascade' }),
    skillNodeId: uuid('skill_node_id')
      .notNull()
      .references(() => skillNodes.id, { onDelete: 'cascade' }),
    status: skillStatusEnum('status').notNull().default('locked'),
    progressPct: numeric('progress_pct', { precision: 5, scale: 2 }).notNull().default('0'),
    isPriorityFocus: boolean('is_priority_focus').notNull().default(false),
    unlockedAt: timestamp('unlocked_at', { withTimezone: true }),
    bestEvidenceSnapshot: jsonb('best_evidence_snapshot').$type<SkillEvidenceSnapshot | null>(),
    manualOverrideMastered: boolean('manual_override_mastered').notNull().default(false),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('uq_user_skill_progress').on(table.userId, table.skillNodeId),
    index('idx_user_skill_focus').on(table.userId, table.isPriorityFocus, table.status),
  ]
);

// 9. HISTÓRICO DE CALIBRAÇÃO DE MESOCICLO
export const calibrationSnapshots = pgTable(
  'calibration_snapshots',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => userProfiles.id, { onDelete: 'cascade' }),
    mesocycleId: uuid('mesocycle_id').references(() => mesocycles.id, {
      onDelete: 'set null',
    }),
    triggerReason: text('trigger_reason').notNull(), // 'mesocycle_completed' | 'deload_triggered' | 'manual_review'
    previousLandmarks: jsonb('previous_landmarks').$type<VolumeLandmarksByPattern>().notNull(),
    proposedLandmarks: jsonb('proposed_landmarks').$type<VolumeLandmarksByPattern>().notNull(),
    previousJointSensitivity: jsonb('previous_joint_sensitivity')
      .$type<JointSensitivityMap>()
      .notNull(),
    proposedJointSensitivity: jsonb('proposed_joint_sensitivity').$type<JointSensitivityMap | null>(),
    metricsSummary: jsonb('metrics_summary').$type<{
      avgReadiness: number;
      peakJointDiscomfort: number;
      strengthGainPct: number;
      avgWeeklySfr: number;
      efficiencyIndex: number;
      deloadWeeksNeeded: number;
    }>().notNull(),
    rationale: text('rationale').notNull(),
    acceptedByUser: boolean('accepted_by_user'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('idx_calibration_user_created').on(table.userId, table.createdAt.desc())]
);
```

### 2.4 Customização de Exercícios e Coeficientes (Override Não-Destrutivo)

Para atender ao requisito de **motor pré-calibrado com ajuste avançado opcional por exercício** sem quebrar atualizações futuras do catálogo seed nem referências da Skill Tree:

1. **Catálogo Global (`exercises.user_id IS NULL`):** populado via script idempotente (`upsert` por `slug` a partir de `02-biblioteca-skills-periodizacao.md`). Nenhum usuário altera essas linhas diretamente.
2. **Override Pessoal (`user_exercise_overrides`):** quando o atleta ativa o *Modo Avançado* e ajusta, por exemplo, o desgaste de `wrist` em `straddle-planche` de `1.8` para `2.0` ou muda o descanso padrão para `240s`, apenas o delta é gravado em `user_exercise_overrides`.
3. **Resolução Unificada (SQL / Domínio):** na leitura da biblioteca (e no cache Dexie), fazemos `LEFT JOIN user_exercise_overrides` e mesclamos os valores com `COALESCE` (no JSONB articular, merge chave a chave `base.joint_stress_profile || COALESCE(override.joint_stress_profile, '{}')`).
4. **Exercício 100% Customizado:** se o usuário criar um exercício novo (ex.: *"Supino em Argolas com Pés Elevados"*), uma linha própria é inserida em `exercises` com `user_id = auth.uid()`.
5. **Preservação Histórica:** como `set_logs` persiste os custos materializados (`computed_*` + `formula_version`) no momento da execução, alterar um coeficiente hoje **não distorce retroativamente** relatórios de mesociclos antigos (mas podemos oferecer um botão explícito "Recalcular semana atual").

### 2.5 Políticas de Segurança RLS no Supabase

O PostgreSQL aplica RLS em todas as tabelas do schema `public`. Usamos `(select auth.uid())` para permitir *initPlan caching* no planejador de queries do Postgres (evitando reavaliação linha a linha).

```sql
-- Habilitar RLS em todas as tabelas de domínio
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_exercise_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE macrocycles ENABLE ROW LEVEL SECURITY;
ALTER TABLE mesocycles ENABLE ROW LEVEL SECURITY;
ALTER TABLE microcycles ENABLE ROW LEVEL SECURITY;
ALTER TABLE workout_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE template_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE workout_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE set_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE readiness_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE skill_nodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE skill_prerequisites ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_skill_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE calibration_snapshots ENABLE ROW LEVEL SECURITY;

-- 1) Perfil do usuário (id = auth.uid())
CREATE POLICY "profile_owner_all" ON user_profiles
  FOR ALL TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));

-- 2) Exercícios híbridos: leitura global + próprios; escrita apenas nos próprios
CREATE POLICY "exercises_select_global_or_own" ON exercises
  FOR SELECT TO authenticated
  USING (user_id IS NULL OR user_id = (SELECT auth.uid()));

CREATE POLICY "exercises_modify_own" ON exercises
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "exercises_update_own" ON exercises
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "exercises_delete_own" ON exercises
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- 3) Catálogo global da Skill Tree: somente leitura para usuários autenticados
CREATE POLICY "skill_nodes_read_all" ON skill_nodes
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "skill_prereqs_read_all" ON skill_prerequisites
  FOR SELECT TO authenticated
  USING (true);

-- 4) Demais tabelas privadas (template aplicado para:
--    user_exercise_overrides, macrocycles, mesocycles, microcycles,
--    workout_templates, template_exercises, workout_sessions, set_logs,
--    readiness_logs, user_skill_progress, calibration_snapshots)
CREATE POLICY "owner_isolation_set_logs" ON set_logs
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));
```

> [!IMPORTANT]
> **Defesa em Profundidade com Drizzle ORM:** no backend Next.js, o Drizzle se conecta via Supavisor (Transaction Pooler) utilizando uma role de aplicação com `RLS` ativo ou definindo `SET LOCAL request.jwt.claim.sub = '<userId>'` dentro de um helper transacional `withUserDb(userId, fn)`. Além disso, todo método da camada `src/db/repositories/` exige `userId: string` como primeiro argumento obrigatório e inclui `eq(table.userId, userId)` em todas as cláusulas `WHERE`.

### 2.6 Caminho Sem Dor para Multiusuário no Futuro

A arquitetura já nasce preparada para SaaS/multi-atleta sem nenhuma migração destrutiva de schema:
- **Isolamento nativo:** `user_id` + RLS + índices prefixados por `user_id` garantem particionamento lógico e performance previsível com milhares de usuários.
- **Seeds desacoplados:** `exercises (user_id IS NULL)` e `skill_nodes` são compartilhados com custo zero de duplicação; overrides ficam em `user_exercise_overrides`.
- **O que adicionar no futuro (estritamente aditivo):**
  1. Habilitar cadastro público no Supabase Auth (hoje pode ficar restrito a `invite-only` / e-mail único).
  2. Adicionar tabela `subscriptions` / `plan_tier` vinculada a `user_profiles`.
  3. (Opcional para treinadores) Adicionar tabela `coach_athlete_links (coach_id, athlete_id, permissions)` e estender a política RLS de leitura para `user_id IN (SELECT athlete_id FROM coach_athlete_links WHERE coach_id = (SELECT auth.uid()))`.

---

## 3. Contratos TypeScript do Domínio (`src/domain/`)

Todos os arquivos abaixo são **módulos TypeScript puros** sem efeitos colaterais, compartilhados entre frontend (Montador, Modo Treino offline) e backend (Sync, Analytics).

### 3.1 Tipos Canônicos Base (`src/domain/types/canonical.ts`)

```typescript
export const FATIGUE_FORMULA_VERSION = 'v1.0.0' as const;

export const JOINT_REGIONS = [
  'wrist',
  'elbow',
  'distal_biceps',
  'shoulder',
  'scapula',
  'lower_back',
  'knee',
] as const;
export type JointRegion = (typeof JOINT_REGIONS)[number];

export const ARM_TYPES = [
  'straight_arm',
  'bent_arm',
  'explosive',
  'balance',
] as const;
export type ArmType = (typeof ARM_TYPES)[number];

export const MOVEMENT_PATTERNS = [
  'horizontal_push',
  'vertical_push',
  'horizontal_pull',
  'vertical_pull',
  'legs',
  'core_compression',
  'mobility_prehab',
] as const;
export type MovementPattern = (typeof MOVEMENT_PATTERNS)[number];

export const RESPONSIVENESS_STYLES = [
  'low_vol_high_int',
  'moderate_hybrid',
  'high_vol_controlled',
  'high_freq_skill',
] as const;
export type ResponsivenessStyle = (typeof RESPONSIVENESS_STYLES)[number];

export const TRAINING_AGE_TIERS = ['beginner', 'intermediate', 'advanced'] as const;
export type TrainingAgeTier = (typeof TRAINING_AGE_TIERS)[number];

export const METRIC_TYPES = ['reps', 'hold_seconds', 'tempo', 'hybrid'] as const;
export type MetricType = (typeof METRIC_TYPES)[number];

export const FORM_QUALITIES = ['clean', 'partial', 'breakdown'] as const;
export type FormQuality = (typeof FORM_QUALITIES)[number];

export type MesocycleFocus =
  | 'accumulation_hypertrophy'
  | 'strength_intensification'
  | 'skill_acquisition'
  | 'consolidation_peaking'
  | 'deload_resensitization';

export type SkillStatus = 'locked' | 'available' | 'in_focus' | 'mastered';

export interface EffectiveExercise {
  id: string;
  slug: string;
  name: string;
  movementPattern: MovementPattern;
  secondaryPatterns: MovementPattern[];
  armType: ArmType;
  metricType: MetricType;
  muscularStressFactor: number; // 0.0 – 2.0 (já com override aplicado)
  neuralStressFactor: number;   // 0.0 – 2.0 (já com override aplicado)
  jointStressProfile: Record<JointRegion, number>; // 0.0 – 2.0 por região
  defaultRestSeconds: number;
  recommendedRestMinSeconds: number;
  recommendedRestMaxSeconds: number;
  hasUserOverride: boolean;
}

export interface AthleteProfileContext {
  responsivenessStyle: ResponsivenessStyle;
  trainingAgeTier: TrainingAgeTier;
  bodyweightKg: number;
  availableEquipment: string[];
  volumeLandmarks: Record<
    MovementPattern,
    { MEV: number; MAV_low: number; MAV_high: number; MRV: number | null }
  >;
  jointSensitivityMap: Record<JointRegion, number>;
  fatigueCeilings: {
    sessionMuscularMax: number;
    weeklyMuscularMax: number;
    sessionNeuralMax: number;
    weeklyNeuralMax: number;
    sessionJointMaxByRegion: Record<JointRegion, number>;
    weeklyJointMaxByRegion: Record<JointRegion, number>;
    minStraightArmRestHours: number;
  };
}
```

### 3.2 Motor de Desgaste Isomórfico (`src/domain/fatigue-engine/contracts.ts`)

```typescript
import type {
  AthleteProfileContext,
  EffectiveExercise,
  FormQuality,
  JointRegion,
  MesocycleFocus,
  MovementPattern,
} from '../types/canonical';

export interface SetPerformanceInput {
  exercise: EffectiveExercise;
  isWarmup: boolean;
  reps?: number | null;
  holdSeconds?: number | null;
  tempo?: string | null;            // ex.: "3-1-1-0"
  addedWeightKg?: number | null;    // ex.: +25
  bandAssistanceKg?: number | null; // ex.: 10 (0, 5, 10, 18, 28, 40 kg)
  leverageLevel?: string | null;    // tag nominal da Skill Tree (ex.: "adv_tuck", "straddle")
  leverageFactor?: number | null;   // multiplicador numérico 0.75 – 1.35 (default 1.00)
  formQuality?: FormQuality | null; // default 'clean'
  rpe?: number | null;              // 6.0 – 10.0 (passos de 0.5)
  rir?: number | null;              // 0.0 – 4.0 (passos de 0.5; normalizado: rpe = 10 - rir)
}

export interface SetFatigueOutput {
  formulaVersion: string;
  normalizedRpe: number;
  normalizedRir: number;
  /** Peso da série na contagem semanal: 1.0 (RPE >= 7.0), 0.5 (RPE 6.0–6.9), 0 (warmup/prehab) */
  effectiveSetWeight: 0 | 0.5 | 1;
  muscularCost: number;
  neuralCost: number;
  articularTotalCost: number; // composto C_i^joint_total = 0.70*max + 0.30*(sum/4)
  articularCosts: Record<JointRegion, number>;
  articularPeakRegion: JointRegion | null;
  articularPeakValue: number;
  stimulusScore: number;
  sfr: number; // stimulusScore / weightedFatigueTotal
}

export interface SessionFatigueInput {
  sessionId?: string;
  scheduledDayOfWeek?: number;
  mesocycleFocus?: MesocycleFocus;
  sets: Array<SetPerformanceInput & { orderIndex: number }>;
  athlete: AthleteProfileContext;
}

export interface SessionFatigueSummary {
  formulaVersion: string;
  totalEffectiveSets: number;
  setsByPattern: Record<MovementPattern, number>;
  straightArmEffectiveSets: number;
  muscularCost: number;
  neuralCost: number;
  articularTotalCost: number;
  articularCosts: Record<JointRegion, number>;
  articularPeakRegion: JointRegion | null;
  articularPeakValue: number;
  totalStimulus: number;
  sfr: number;
  /** Porcentagem de uso do orçamento de sessão (0 a 150%+) */
  budgetUtilizationPct: {
    muscular: number;
    neural: number;
    articularMax: number;
    articularByRegion: Record<JointRegion, number>;
  };
  perSetResults: SetFatigueOutput[];
}

export interface MicrocycleFatigueInput {
  sessions: Array<{
    sessionId: string;
    dayOfWeek: number; // 0-6
    startedAtIso?: string;
    summary: SessionFatigueSummary;
    hasHeavyStraightArm: boolean;
    highRpeSetCount: number; // séries com RPE >= 9.0
  }>;
  athlete: AthleteProfileContext;
  mesocycleFocus?: MesocycleFocus;
}

export interface MicrocycleFatigueSummary {
  weeklySetsByPattern: Record<MovementPattern, number>;
  landmarkStatusByPattern: Record<
    MovementPattern,
    'below_mev' | 'mev_to_mav' | 'mav_to_mrv' | 'above_mrv'
  >;
  weeklyMuscularCost: number;
  weeklyNeuralCost: number;
  weeklyArticularCosts: Record<JointRegion, number>;
  highRpeSharePct: number;
  straightArmSessionsCount: number;
  minHoursBetweenStraightArmSessions: number | null;
  weeklySfr: number;
}

export interface PreWorkoutReadinessInput {
  sleepScore: number; // 1–10
  energyScore: number; // 1–10
  jointDiscomfort: Partial<Record<JointRegion, number>>; // 0–10
}

export interface AutoRegulationProposal {
  readinessIndex: number; // R_pre: 0–100
  /** 4 zonas alinhadas à Seção 5.1 de 01: Verde (>=75), Amarela (55-74), Laranja (35-54), Vermelha (<35) */
  status: 'green' | 'yellow' | 'orange' | 'red';
  recommendedVolumeDeltaPct: number; // ex.: 0, -20, -45, -100
  recommendedRirDelta: number;       // ex.: 0, +1.0, +2.0
  flaggedJoints: JointRegion[];      // articulações com dor >= 3/10
  suggestedModifications: string[];
}

/** Interface principal do Motor de Desgaste Isomórfico */
export interface FatigueEngine {
  normalizeEffort(input: { rpe?: number | null; rir?: number | null }): {
    rpe: number;
    rir: number;
  };
  computeSetFatigue(
    input: SetPerformanceInput,
    athlete: AthleteProfileContext
  ): SetFatigueOutput;
  computeSessionFatigue(input: SessionFatigueInput): SessionFatigueSummary;
  computeMicrocycleFatigue(input: MicrocycleFatigueInput): MicrocycleFatigueSummary;
  computeAutoRegulation(
    readiness: PreWorkoutReadinessInput,
    plannedSession: SessionFatigueSummary
  ): AutoRegulationProposal;
}
```

### 3.3 Motor de Alertas em Tempo Real no Montador (`src/domain/alert-engine/contracts.ts`)

O Montador de Rotinas chama o `AlertEngine` sincronamente a cada alteração de série/exercício/ordem, produzindo alertas acionáveis com `QuickFixAction` estruturado para a UI aplicar em um clique:

```typescript
import type { JointRegion, MovementPattern } from '../types/canonical';
import type {
  MicrocycleFatigueSummary,
  SessionFatigueInput,
  SessionFatigueSummary,
} from '../fatigue-engine/contracts';

export type AlertSeverity = 'info' | 'warning' | 'critical';

/** 12 códigos canônicos de 01 Seção 3 + conflito direto de dor no check-in */
export type AlertCode =
  | 'SA_CONSECUTIVE_DAYS'
  | 'JOINT_SESSION_OVERLOAD'
  | 'JOINT_WEEKLY_OVERLOAD'
  | 'NEURAL_SESSION_SPIKE'
  | 'NEURAL_WEEKLY_ACCUMULATION'
  | 'SKILL_ORDER_FATIGUED'
  | 'VOLUME_ABOVE_MRV'
  | 'VOLUME_BELOW_MEV'
  | 'JUNK_VOLUME_SESSION'
  | 'LOW_SFR_WARNING'
  | 'PUSH_PULL_IMBALANCE'
  | 'DELOAD_TRIGGERED'
  | 'JOINT_PAIN_CONFLICT';

export type QuickFixAction =
  | { type: 'REDUCE_SETS'; templateExerciseId: string; newSets: number }
  | { type: 'ADD_SETS'; templateExerciseId: string; newSets: number }
  | { type: 'INCREASE_RIR'; templateExerciseId: string; targetRir: number }
  | { type: 'CAP_ACCESSORIES_RIR'; templateId: string; minRir: number }
  | { type: 'REORDER_EXERCISE_FIRST'; templateExerciseId: string }
  | { type: 'SHIFT_SESSION_DAY'; templateId: string; suggestedDayOfWeek: number }
  | { type: 'SWAP_EXERCISE'; templateExerciseId: string; suggestedExerciseSlug: string }
  | { type: 'SPLIT_VOLUME_TO_DAY'; templateExerciseId: string; setsToMove: number; targetDayOfWeek: number }
  | { type: 'ADD_EXERCISE_SUGGESTION'; templateId: string; pattern: MovementPattern; suggestedExerciseSlug: string }
  | { type: 'INSERT_DELOAD_WEEK'; mesocycleId: string };

export interface PlannerAlert {
  id: string; // determinístico: `${code}:${scopeKey}` para evitar flicker na UI
  code: AlertCode;
  severity: AlertSeverity;
  scope: 'exercise' | 'session' | 'microcycle' | 'mesocycle';
  title: string;
  message: string;
  affectedJoints?: JointRegion[];
  affectedPattern?: MovementPattern;
  affectedExerciseIds?: string[];
  quickFix?: {
    label: string;
    action: QuickFixAction;
  };
}

export interface AlertEngine {
  evaluateSession(
    input: SessionFatigueInput,
    summary: SessionFatigueSummary
  ): PlannerAlert[];

  evaluateMicrocycle(
    microcycle: MicrocycleFatigueSummary,
    sessionInputs: SessionFatigueInput[]
  ): PlannerAlert[];
}
```

### 3.4 Avaliador Automático da Skill Tree (`src/domain/skill-evaluator/contracts.ts`)

Converte os `set_logs` registrados em progresso objetivo dos nós da Skill Tree, respeitando critérios isométricos, dinâmicos, lastreados, qualidade técnica (`formQuality`), consistência multi-sessão (`requiredSessionsCount` em `windowDays`), segurança articular (`maxJointDiscomfort`) e pré-requisitos:

```typescript
import type { FormQuality, SkillStatus } from '../types/canonical';

export interface SkillValidationGuardrails {
  requiredSessionsCount?: number; // default 2 (confirmar domínio em 2 sessões distintas)
  windowDays?: number;            // default 14 dias entre sessões válidas
  requireCleanForm?: boolean;     // default true (exige formQuality === 'clean')
  maxJointDiscomfort?: number;    // default 3 (dor pós-sessão <= 3/10 na região envolvida)
}

export type UnlockCriteria = SkillValidationGuardrails &
  (
    | {
        kind: 'isometric_sets';
        minSetsInSingleSession: number; // ex.: 3
        minHoldSeconds: number;         // ex.: 12
        minRir?: number;                // ex.: 2.0 (garante controle limpo)
        requiredLeverageLevel?: string; // ex.: 'adv_tuck'
        minTechnicalQuality?: number;   // 1–5
      }
    | {
        kind: 'rep_sets';
        minSetsInSingleSession: number; // ex.: 3
        minReps: number;                // ex.: 5
        minAddedWeightKg?: number;      // ex.: 20
        minAddedWeightPctBw?: number;   // ex.: 0.50 (+50% do peso corporal)
        minRir?: number;
        maxBandAssistanceKg?: number;   // 0 = sem elástico
      }
    | {
        kind: 'single_max_hold';
        minHoldSeconds: number;         // ex.: 30 (Handstand freestanding)
        minTechnicalQuality?: number;
      }
    | {
        kind: 'composite_all';
        subCriteria: Array<
          Exclude<UnlockCriteria, { kind: 'composite_all' }>
        >;
      }
  );

export interface SkillNodeDefinition {
  id: string;
  slug: string;
  branch: string;
  name: string;
  tierLevel: number;
  primaryExerciseId: string | null;
  unlockCriteria: UnlockCriteria;
  strictPrerequisiteIds: string[];
}

export interface SetLogForSkillEval {
  id: string;
  sessionId: string;
  exerciseId: string;
  completedAtIso: string;
  isWarmup: boolean;
  reps: number | null;
  holdSeconds: number | null;
  addedWeightKg: number;
  bandAssistanceKg: number;
  leverageLevel: string | null;
  leverageFactor: number;
  formQuality: FormQuality;
  rir: number | null;
  sessionTechnicalQuality: number | null;
  postSessionMaxJointDiscomfort: number | null; // maior dor 0–10 reportada na sessão
  bodyweightAtSessionKg: number;
}

export interface SkillEvidenceSnapshot {
  sessionId: string;
  setLogIds: string[];
  achievedAtIso: string;
  summaryText: string; // ex.: "3×12s @RIR 2.0 (Adv. Tuck, clean)"
  metricValue: number;
  targetValue: number;
}

export interface SkillEvaluationResult {
  skillNodeId: string;
  previousStatus: SkillStatus;
  computedStatus: SkillStatus;
  progressPct: number; // 0 a 100
  newlyMastered: boolean;
  newlyAvailable: boolean;
  missingStrictPrerequisiteIds: string[];
  bestEvidence: SkillEvidenceSnapshot | null;
}

export interface SkillEvaluator {
  evaluateNode(
    node: SkillNodeDefinition,
    matchingLogs: SetLogForSkillEval[],
    masteredNodeIds: ReadonlySet<string>,
    currentStatus: SkillStatus,
    isPriorityFocus: boolean
  ): SkillEvaluationResult;

  evaluateGraph(
    nodes: SkillNodeDefinition[],
    recentLogs: SetLogForSkillEval[],
    currentProgressByNodeId: Record<
      string,
      { status: SkillStatus; isPriorityFocus: boolean; manualOverrideMastered: boolean }
    >
  ): SkillEvaluationResult[];
}
```

### 3.5 Motor de Calibração de Mesociclo e Detecção de Deload (`src/domain/calibration-engine/contracts.ts`)

```typescript
import type {
  AthleteProfileContext,
  JointRegion,
  MesocycleFocus,
  MovementPattern,
} from '../types/canonical';
import type { JointSensitivityMap, VolumeLandmarks } from '../types/jsonb';

export interface WeeklyTelemetryPoint {
  weekNumber: number;
  isDeload: boolean;
  effectiveSetsByPattern: Record<MovementPattern, number>;
  weeklyNeuralCost: number;
  weeklyArticularPeak: number;
  avgReadinessScore: number;          // R_pre médio: 0–100
  peakJointDiscomfort: number;        // 0–10
  peakDiscomfortRegion: JointRegion | null;
  avgSessionSrpe: number;             // 1–10
  avgSrpeDivergence: number;          // média de ΔsRPE = session_srpe - expected_srpe
  avgTechnicalQuality: number;        // 1–5
  performanceTrendPct: number;        // variação de e1RM / hold max vs. semana anterior
}

/** 6 gatilhos objetivos do DeloadScore (01 Seção 5.3) + override de dor aguda */
export type DeloadTriggerRule =
  | 'readiness_drop_streak'            // +30 pts
  | 'performance_regression'           // +30 pts
  | 'joint_pain_escalation'            // +35 pts
  | 'mrv_or_cap_overload'              // +25 pts
  | 'tech_quality_or_srpe_divergence'  // +20 pts
  | 'accumulation_duration'            // +15 pts
  | 'acute_joint_pain_override';       // override imediato: dor >= 6/10 em 2 sessões

export interface DeloadRecommendation {
  deloadScore: number; // 0–100
  shouldDeload: boolean;
  urgency: 'none' | 'preventive_amber' | 'active_deload';
  triggeredRules: DeloadTriggerRule[];
  recommendedProtocol: {
    durationDays: number;          // 5–7 dias
    volumeReductionPct: number;    // 40–50%
    maxRpeCap: number;             // <= 7.0 (RIR >= 3.0)
    pauseStraightArmHeavy: boolean;
  };
  explanation: string;
}

export interface MesocycleOutcomeSummary {
  mesocycleId: string;
  name: string;
  focus: MesocycleFocus;
  weeksCompleted: number;
  avgWeeklySetsByPattern: Record<MovementPattern, number>;
  avgRpe: number;
  strengthOrSkillGainPct: number;
  avgReadiness: number;
  jointIncidentWeeks: number; // semanas com dor articular >= 4/10
  efficiencyIndex: number;    // EfficiencyIndex (01 Seção 5.4: progresso ajustado por fadiga/dor)
}

export interface LandmarkCalibrationProposal {
  pattern: MovementPattern;
  current: VolumeLandmarks;
  proposed: VolumeLandmarks;
  confidence: 'low' | 'medium' | 'high';
  rationale: string;
}

export interface JointSensitivityCalibrationProposal {
  region: JointRegion;
  currentFactor: number;
  proposedFactor: number;
  rationale: string;
}

export interface CalibrationEngine {
  evaluateDeloadNeed(
    recentWeeks: WeeklyTelemetryPoint[],
    athlete: AthleteProfileContext
  ): DeloadRecommendation;

  summarizeMesocycle(
    mesocycleMeta: { id: string; name: string; focus: MesocycleFocus },
    weeks: WeeklyTelemetryPoint[]
  ): MesocycleOutcomeSummary;

  proposeLandmarkAdjustments(
    completedMesocycle: MesocycleOutcomeSummary,
    weeks: WeeklyTelemetryPoint[],
    athlete: AthleteProfileContext
  ): {
    landmarkProposals: LandmarkCalibrationProposal[];
    jointSensitivityProposals: JointSensitivityCalibrationProposal[];
    proposedJointSensitivityMap: JointSensitivityMap | null;
  };

  compareMesocycles(
    blocks: MesocycleOutcomeSummary[]
  ): {
    bestPerformingBlockId: string | null;
    lowestJointStressBlockId: string | null;
    recommendedResponsivenessStyle?: AthleteProfileContext['responsivenessStyle'];
    insights: string[];
  };
}
```

---

## 4. Arquitetura PWA & Offline-First (Modo Treino no Celular)

O atleta frequentemente treina em parques, praças ou academias de subsolo sem sinal estável. O Modo Treino nunca pode travar esperando rede nem perder séries registradas.

### 4.1 Fluxo Offline-First e Sincronização (Diagrama de Sequência)

```mermaid
sequenceDiagram
    participant U as Atleta (Mobile PWA)
    participant UI as Modo Treino UI
    participant Dom as src/domain (Isomórfico)
    participant IDB as Dexie.js (IndexedDB)
    participant SW as Serwist / SyncManager
    participant API as Next.js /api/sync/push
    participant DB as Supabase PostgreSQL

    U->>UI: Registra série (5 reps, +20kg, RIR 2)
    UI->>Dom: computeSetFatigue(set, athlete)
    Dom-->>UI: custos 3 eixos + SFR (< 2ms)
    UI->>IDB: tx: put(setLogs) + add(syncOutbox com clientMutationId)
    IDB-->>UI: Confirmado localmente (0ms rede)
    UI-->>U: Feedback visual + inicia timer descanso

    Note over SW,API: Rede indisponível -> mutação aguarda na syncOutbox

    Note over SW,API: Rede retorna (online / visibilitychange / Background Sync)
    SW->>IDB: Lê lote ordenado de syncOutbox (status = pending)
    SW->>API: POST /api/sync/push (mutations[], lastSyncedAt)
    API->>API: Valida JWT + Zod + recalcula custos (src/domain)
    API->>DB: INSERT ... ON CONFLICT (user_id, client_mutation_id) DO NOTHING / LWW UPDATE
    DB-->>API: appliedIds[], conflicts[], serverTime
    API-->>SW: 200 OK + delta pull (mudanças feitas no PC)
    SW->>IDB: Marca appliedIds como synced + aplica delta do servidor
    SW-->>UI: Atualiza indicador "Sincronizado"
```

### 4.2 Estratégia de Service Worker com Serwist (`@serwist/next`)

| Tipo de Recurso | Estratégia Serwist | Justificativa |
| :--- | :--- | :--- |
| **App Shell (JS/CSS chunks, `/workout/today`, `/manifest.webmanifest`, ícones)** | `Precache` (gerado no build) | Garante abertura instantânea do app mesmo em modo avião no parque |
| **Fontes e assets estáticos** | `CacheFirst` (expiração 30 dias) | Evita tráfego redundante em 4G |
| **Catálogo de exercícios & Skill Tree (GET)** | `StaleWhileRevalidate` + espelho no Dexie | Abertura instantânea offline; atualiza silenciosamente online |
| **Rotas de Sync (`/api/sync/*`) e Auth (`/auth/*`)** | `NetworkOnly` | Nunca servir resposta cacheada de autenticação ou sync |
| **Atualização de nova versão do SW** | `skipWaiting: false` durante treino ativo | Evita recarregar a página e matar um timer em andamento; mostra banner discreto "Atualização disponível" apenas fora do Modo Treino |

### 4.3 Schema Local IndexedDB com Dexie.js (`src/lib/offline/db.ts`)

```typescript
import Dexie, { type Table } from 'dexie';

export interface SyncMutationRecord {
  localId?: number;             // auto-increment para ordem estrita FIFO
  clientMutationId: string;     // UUIDv4/v7 idempotente enviado ao servidor
  entityType: 'workout_session' | 'set_log' | 'readiness_log';
  entityId: string;             // UUIDv7 do registro
  operation: 'upsert' | 'delete';
  payload: Record<string, unknown>;
  baseVersion: number;
  createdAt: string;
  status: 'pending' | 'in_flight' | 'failed_retryable' | 'failed_permanent';
  retryCount: number;
  nextRetryAt: string | null;
  lastError: string | null;
}

export class CalisthenicsOfflineDB extends Dexie {
  userProfile!: Table<any, string>;
  exercises!: Table<any, string>;
  exerciseOverrides!: Table<any, string>;
  workoutTemplates!: Table<any, string>;
  workoutSessions!: Table<any, string>;
  setLogs!: Table<any, string>;
  readinessLogs!: Table<any, string>;
  skillNodes!: Table<any, string>;
  syncOutbox!: Table<SyncMutationRecord, number>;
  syncMeta!: Table<{ key: string; value: string }, string>;

  constructor() {
    super('calisthenics_pwa_v1');
    this.version(1).stores({
      userProfile: 'id',
      exercises: 'id, slug, movementPattern, armType',
      exerciseOverrides: 'id, exerciseId',
      workoutTemplates: 'id, mesocycleId, updatedAt',
      workoutSessions: 'id, status, startedAt, updatedAt',
      setLogs: 'id, sessionId, exerciseId, completedAt, [sessionId+setOrder]',
      readinessLogs: 'id, sessionId, logDate',
      skillNodes: 'id, slug, branch',
      syncOutbox: '++localId, clientMutationId, entityId, status, nextRetryAt',
      syncMeta: 'key',
    });
  }
}

export const offlineDb = new CalisthenicsOfflineDB();
```

### 4.4 Fila de Mutações Idempotentes e Retentativa (Android + iOS)

1. **Transação Atômica Local:** toda gravação no Modo Treino (`logSet`, `updateSet`, `finishSession`, `saveReadiness`) executa dentro de `offlineDb.transaction('rw', ...)` atualizando a tabela local **e** inserindo a mutação na `syncOutbox` com `clientMutationId` único.
2. **Coalescência Segura:** antes de disparar o push, se houver múltiplas mutações `pending` de `upsert` para o mesmo `entityId` sem um `delete` intermediário, mantemos apenas o payload mais recente (preservando a ordem causal: `workout_session` sempre precede seus `set_logs` e `readiness_logs`).
3. **Disparo Multiplataforma:**
   - **Android / Chrome:** registra `registration.sync.register('calisthenics-outbox-sync')` (Background Sync API).
   - **iOS Safari / PWA (sem suporte a Background Sync):** o `SyncManager` no cliente escuta `window.addEventListener('online')`, `document.addEventListener('visibilitychange')`, foco da janela e um timer leve (30s) **somente** quando `syncOutbox.where('status').equals('pending').count() > 0`.
4. **Backoff Exponencial:** falhas de rede (`5xx`, timeout) entram em backoff `2s → 4s → 8s → 30s → 2min` (máx. 5min) com jitter. Erros de autenticação (`401`) pausam a fila e pedem re-login sem descartar os dados locais.
5. **Idempotência no Postgres:** cada tabela offline possui `UNIQUE (user_id, client_mutation_id)`. Reenviar o mesmo lote 2 ou 10 vezes produz exatamente o mesmo estado final no banco, sem duplicar séries.

### 4.5 Resolução de Conflitos

| Entidade | Perfil de Uso | Estratégia de Conflito | Comportamento Determinístico |
| :--- | :--- | :--- | :--- |
| **`set_logs`** | Append-mostly no celular durante treino | **Idempotente + LWW por registro (`updated_at`)** + tombstones (`deleted_at`) | Exclusões nunca ressuscitam; edições concorrentes vencem pelo timestamp mais recente e incrementam `version`. |
| **`readiness_logs`** | 1–2 registros/dia | **LWW por registro (`updated_at`)** | Mesma lógica de `set_logs`. |
| **`workout_sessions`** | Iniciada no mobile, revisada no desktop | **Merge de estado monotônico** (`planned` → `in_progress` → `completed`) | Uma sessão `completed` nunca regride para `in_progress` por pacote atrasado; `fatigueSummarySnapshot` é recalculado no servidor com base no conjunto final de `set_logs` ativos. |
| **`workout_templates` / `mesocycles`** | Editados online no Desktop | **Optimistic Locking (`version`) — Server Wins** | Se o usuário abrir duas abas e tentar salvar uma versão antiga, retorna `409 Conflict` e oferece recarregar a versão mais recente. |

### 4.6 Screen Wake Lock API (`src/lib/offline/use-wake-lock.ts`)

Para evitar que a tela apague durante uma isometria de Planche/Front Lever ou descanso:
- Solicita `navigator.wakeLock.request('screen')` ao entrar em uma sessão `in_progress` (com toggle manual de economia de bateria).
- **Regra crítica de ciclo de vida:** navegadores liberam automaticamente o Wake Lock quando o usuário minimiza o PWA ou alterna para o Spotify. Por isso, o hook registra um listener em `document.addEventListener('visibilitychange', ...)` que **re-adquire** o `WakeLockSentinel` assim que `document.visibilityState === 'visible'` e a sessão continua ativa.
- Degradação graciosa: checa `'wakeLock' in navigator` e falha silenciosamente em navegadores sem suporte sem bloquear o treino.

### 4.7 Web Audio API & Cronômetros Precisos (`src/lib/offline/audio-timer-engine.ts`)

Problemas comuns em PWAs de treino são `setInterval` atrasando em background e tags `<audio>` pausando a música do usuário. Nossa solução:

1. **Relógio Baseado em Timestamp Monotônico:** em vez de decrementar `seconds--` a cada tick de 1000ms, o timer armazena `targetEndEpochMs = Date.now() + durationMs` (ou `startEpochMs` para cronômetro crescente). O loop de UI (`requestAnimationFrame` / `setInterval(100ms)`) calcula sempre `remainingMs = Math.max(0, targetEndEpochMs - Date.now())`. Se o celular bloquear por 40s, ao voltar o tempo restante está exato ao milissegundo.
2. **Síntese Pura via `AudioContext` (Zero Latência e 100% Offline):**
   - Desbloqueio obrigatório (`ctx.resume()`) no primeiro gesto do usuário (clique em *"Iniciar Treino"* ou *"Iniciar Timer"* — exigência do iOS Safari).
   - Osciladores curtos (`OscillatorNode` + `GainNode` com envelope exponencial para evitar *clicks*):
     - **Contagem regressiva de entrada isométrica (5s–1s):** pulso `520 Hz` (80ms) a cada segundo para o atleta se posicionar na barra/argolas sem olhar a tela.
     - **Início da isometria (`0s`):** tom claro `880 Hz` (220ms).
     - **Marcação periódica (a cada 5s de hold):** tick discreto `660 Hz` (45ms) — atleta sabe quantos segundos segurou de olhos fechados.
     - **Fim do descanso / meta batida:** duplo bipe `784 Hz → 1046 Hz` + `navigator.vibrate?.([120, 60, 120])`.
   - Não ocupa a sessão de mídia exclusiva do SO quando reproduzido como efeito curto sintetizado, convivendo bem com players de música.

---

## 5. Estrutura de Pastas, APIs, Testes e Deploy/Segurança

### 5.1 Estrutura de Pastas do App Next.js

```text
calisthenics-app/
├── public/
│   ├── icons/                      # Ícones PWA (192, 512, maskable)
│   └── manifest.webmanifest
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   │   ├── login/              # Login Supabase Auth
│   │   │   └── onboarding/         # Onboarding & Perfil Inicial (responsiveness_style, MEV/MAV/MRV, 7 articulações)
│   │   ├── (desktop)/              # Workspace Desktop (Sidebar) + Home
│   │   │   ├── page.tsx            # Home / Cockpit (/)
│   │   │   ├── builder/            # Montador de Rotinas + Analisador 3 Eixos (/builder)
│   │   │   ├── periodization/      # Macrociclos, Mesociclos, Microciclos (/periodization)
│   │   │   ├── skills/             # Skill Tree React Flow (/skills)
│   │   │   ├── exercises/          # Biblioteca + Modo Avançado de Coeficientes (/exercises)
│   │   │   ├── analytics/          # Gráficos Recharts + Calibração (/analytics)
│   │   │   └── profile/            # Perfil de Responsividade & Sensibilidade Articular (/profile)
│   │   ├── (mobile)/
│   │   │   └── workout/
│   │   │       ├── today/          # Atalho direto do Bottom Nav para treino do dia (/workout/today)
│   │   │       └── [sessionId]/    # Modo Treino ao Vivo PWA Fullscreen (/workout/[sessionId])
│   │   └── api/
│   │       ├── sync/
│   │       │   ├── push/route.ts   # Recebe lote idempotente da Outbox
│   │       │   └── pull/route.ts   # Delta incremental (?since=ISO)
│   │       ├── analytics/
│   │       │   └── weekly/route.ts # Agregações pesadas cacheadas
│   │       └── export/route.ts     # Export JSON/CSV completo do atleta
│   ├── domain/                     # 100% PURO & ISOMÓRFICO (zero I/O)
│   │   ├── types/                  # canonical.ts, jsonb.ts
│   │   ├── fatigue-engine/         # fórmulas 3 eixos, RPE/RIR, SFR, auto-regulação
│   │   ├── alert-engine/           # regras de conflito e QuickFixes
│   │   ├── skill-evaluator/        # avaliação de nós e desbloqueio por SetLogs
│   │   ├── calibration-engine/     # detecção de deload e recalibração MEV/MAV/MRV
│   │   └── presets/                # defaults dos 4 perfis de responsividade
│   ├── db/
│   │   ├── index.ts                # Conexão Drizzle + helper withUserDb
│   │   ├── schema/                 # enums.ts, tables.ts, relations.ts
│   │   ├── migrations/             # Drizzle Kit SQL migrations + RLS SQL
│   │   ├── seeds/                  # seed-exercises.ts, seed-skills.ts (idempotentes)
│   │   └── repositories/           # exercises.repo.ts, sessions.repo.ts, etc.
│   ├── actions/                    # Next.js Server Actions (validação Zod + Auth)
│   │   ├── profile.actions.ts
│   │   ├── exercises.actions.ts
│   │   ├── templates.actions.ts
│   │   ├── periodization.actions.ts
│   │   └── calibration.actions.ts
│   ├── lib/
│   │   ├── auth/                   # Supabase SSR client & getAuthenticatedUser()
│   │   ├── env.ts                  # Validação de env vars (@t3-oss/env-nextjs + Zod)
│   │   └── offline/                # db.ts (Dexie), sync-manager.ts, use-wake-lock.ts, audio-timer-engine.ts
│   ├── components/
│   │   ├── ui/                     # shadcn/ui customizado (dark mode atlético)
│   │   ├── fatigue/                # Barras 3 eixos, mapa articular, cards de alerta
│   │   ├── workout/                # SetLogger, RestTimer, IsometricTimer, CheckIn
│   │   ├── skill-tree/             # Nodes/Edges customizados React Flow
│   │   └── charts/                 # Wrappers Recharts (SFR, MEV/MAV/MRV, Heatmap)
│   └── workers/
│       └── sw.ts                   # Service Worker Serwist
├── tests/
│   ├── unit/domain/                # Vitest (FatigueEngine, Alerts, Skills, Calibration)
│   ├── integration/db/             # Vitest + Postgres local (RLS, Sync idempotency)
│   └── e2e/                        # Playwright (Desktop Planner + Mobile Offline PWA)
├── drizzle.config.ts
├── next.config.ts                  # Configurado com withSerwist
└── playwright.config.ts
```

### 5.2 Superfície de API: Server Actions vs. Route Handlers

**Regra de decisão:**
- **Server Actions (`src/actions/`):** operações online disparadas diretamente pela UI (Desktop Planner, Perfil, Periodização, Overrides de exercício, Aceite de calibração). Beneficiam-se de tipagem end-to-end e `revalidatePath`/`revalidateTag`.
- **Route Handlers (`src/app/api/`):** protocolo de sincronização offline (precisa de status HTTP semânticos `200/401/409/429`, retries controlados fora do ciclo React/RSC e acionamento via Service Worker) e download de arquivos (`/api/export`).

| Interface | Tipo | Contrato Principal (Entrada → Saída) | Garantias |
| :--- | :--- | :--- | :--- |
| `updateProfileAction` | Server Action | `ProfileUpdateZod` → `UserProfile` | Recalcula tetos padrão se `responsivenessStyle` mudar (com confirmação para não sobrescrever ajustes manuais) |
| `upsertExerciseOverrideAction` | Server Action | `{ exerciseId, muscular?, neural?, jointStressProfile?, defaultRestSeconds? }` → `EffectiveExercise` | Valida limites `0.0–2.0`; invalida cache do catálogo |
| `saveWorkoutTemplateAction` | Server Action | `{ templateId?, expectedVersion, exercises[] }` → `WorkoutTemplate` | Transacional; retorna `CONFLICT` se `version` divergir |
| `createMesocycleAction` | Server Action | `MesocycleInputZod` → `{ mesocycle, microcycles[] }` | Gera automaticamente os N microciclos (incluindo semana de deload se marcado) |
| `applyCalibrationAction` | Server Action | `{ snapshotId, accepted }` → `UserProfile` | Atualiza `volume_landmarks` e registra decisão no histórico |
| `POST /api/sync/push` | Route Handler | `{ mutations: SyncMutationRecord[] }` → `{ applied: string[], conflicts: ConflictItem[], unlockedSkills: SkillEvaluationResult[], serverTime: string }` | Idempotente por `clientMutationId`; recalcula custos via `src/domain/fatigue-engine`; ao concluir uma sessão (`status = completed`), executa `SkillEvaluator` e devolve eventuais desbloqueios |
| `GET /api/sync/pull` | Route Handler | `?since=ISO_TIMESTAMP` → `{ exercises, overrides, templates, sessions, setLogs, readinessLogs, skillProgress, serverTime }` | Delta incremental baseado em `updated_at > since` (inclui registros com `deleted_at IS NOT NULL` como tombstones) |
| `GET /api/export` | Route Handler | `?format=json\|csv` → Stream de download | Portabilidade total dos dados do atleta |

### 5.3 Estratégia de Testes

1. **Testes Unitários do Domínio (`Vitest`) — Alvo: ≥ 95% de cobertura em `src/domain/`:**
   - **FatigueEngine:** validação dos 2 exemplos numéricos completos de `01-motor-desgaste-individualizacao.md`, curva não-linear de RPE/RIR (garantir que `RIR 0` > `RIR 1` > `RIR 2` em custo neural/articular), isometrias em segundos, tempo sob tensão, lastro `+kg`, assistência de elástico e séries de aquecimento (`isWarmup: true` => custo efetivo 0).
   - **Property-Based Tests (com `fast-check`):** invariantes matemáticas (aumentar RPE ou reps nunca reduz fadiga; aumentar sensibilidade articular nunca reduz o custo articular efetivo daquela região; SFR nunca retorna `NaN` ou `Infinity`).
   - **AlertEngine:** cobrir 100% dos 12 códigos canônicos de alerta (`SA_CONSECUTIVE_DAYS`, `SKILL_ORDER_FATIGUED`, `VOLUME_ABOVE_MRV`, `LOW_SFR_WARNING`, `DELOAD_TRIGGERED`, etc.) + `JOINT_PAIN_CONFLICT` e verificar que aplicar a `QuickFixAction` sugerida efetivamente resolve ou reduz a severidade do alerta.
   - **SkillEvaluator & CalibrationEngine:** cenários de desbloqueio em 2 sessões dentro de 14 dias com `formQuality === 'clean'` e `postSessionMaxJointDiscomfort <= 3`, bloqueio por pré-requisito estrito faltando, `DeloadScore` com os 6 gatilhos objetivos e proposta de recalibração de `MEV/MAV_low/MAV_high/MRV` e `jointSensitivityMap`.

2. **Testes de Integração (`Vitest` + Supabase/Postgres Local + `fake-indexeddb`):**
   - **Verificação real de RLS:** criar `userA` e `userB`, garantir que `userB` consegue ler o catálogo global (`user_id IS NULL`), mas recebe 0 linhas ao tentar ler/atualizar `set_logs`, `workout_sessions` ou `user_exercise_overrides` de `userA`.
   - **Idempotência do Sync:** enviar o mesmo lote `POST /api/sync/push` duas vezes consecutivas e validar que o número de linhas em `set_logs` é idêntico e `version` não diverge.
   - **Resolução de Conflitos:** simular atualização de sessão no desktop enquanto o mobile estava offline e verificar merge monotônico de status.

3. **Testes E2E Mobile & Offline (`Playwright`):**
   - Perfis de dispositivo emulados: `Pixel 7` (Chrome Android) e `iPhone 14` (WebKit).
   - **Cenário Crítico Offline:** autenticar → carregar treino do dia → ativar `context.setOffline(true)` → fazer check-in pré-treino → registrar 3 séries isométricas e 3 séries lastradas → recarregar a página ainda offline (validar que nada foi perdido no IndexedDB) → finalizar sessão → desativar offline (`setOffline(false)`) → aguardar badge "Sincronizado" → conferir persistência no Postgres e atualização automática da Skill Tree.

### 5.4 Deploy, Segurança e Observabilidade

| Pilar | Decisão Técnica | Detalhes Operacionais |
| :--- | :--- | :--- |
| **Hospedagem & CI/CD** | **Vercel (Next.js) + Supabase (DB/Auth)** | GitHub Actions roda `tsc --noEmit`, `eslint`, `vitest run` (domínio) e `drizzle-kit check` em todo PR; migrations SQL aplicadas de forma controlada no deploy de produção. |
| **Gestão de Segredos** | `@t3-oss/env-nextjs` + Zod | Segregação estrita: apenas `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` vão ao cliente; `DATABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` existem exclusivamente no runtime server-side. |
| **Autoridade do Servidor** | Recálculo no `/api/sync/push` | Embora o cliente calcule custos offline para UX instantânea, o servidor sempre valida o payload com Zod e recalcula `computed_*` via `src/domain/fatigue-engine` antes de persistir no Postgres. |
| **Headers & Proteção** | `next.config.ts` + Rate Limit | `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, CSP compatível com Serwist/AudioContext; rate limit leve em `/api/sync/*` por `userId`. |
| **Backups & Portabilidade** | Point-in-Time / Daily Backup Supabase + `/api/export` | Exportação completa em JSON (estruturado) e CSV (séries) disponível a qualquer momento no perfil do usuário. |
| **Observabilidade** | Sentry + Telemetria de Sync | Captura de exceções de runtime + alerta silencioso se houver mutações presas em `failed_permanent` na `syncOutbox`; indicador visual discreto de pendências offline no cabeçalho do PWA. |
