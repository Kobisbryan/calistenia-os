# 05 — Revisão Técnica de Integração Cross-Documento e Guia Mestre de Implementação

> **Papel deste documento:** Consolidação da auditoria técnica e científica de coerência entre os quatro pilares do planejamento da plataforma de calistenia (`01` a `04`), registro das correções aplicadas na Rodada 1 de verificação e **Guia Mestre de Implementação (Fases 1 a 4)** com ordem exata de construção de módulos e testes de contrato.
>
> **Documentos Auditados:**
> - [`01-motor-desgaste-individualizacao.md`](./01-motor-desgaste-individualizacao.md) — Motor de Desgaste (`formula_version: v1.0.0`), SFR, Alertas, Training Fingerprint e Biofeedback
> - [`02-biblioteca-skills-periodizacao.md`](./02-biblioteca-skills-periodizacao.md) — Biblioteca Seed (60 exercícios), Skill Tree (9 ramos / 51 nós), Periodização e 4 Templates por perfil
> - [`03-arquitetura-dados-tecnica.md`](./03-arquitetura-dados-tecnica.md) — Schema PostgreSQL/Drizzle (15 tabelas + RLS), Contratos TypeScript `src/domain/`, PWA Offline-First (Serwist/Dexie) e APIs
> - [`04-ux-telas-design-system.md`](./04-ux-telas-design-system.md) — Design System Dark Mode Técnico/Atlético, Navegação Dual-Context e Wireframes das 6 Telas
>
> **Veredito da Auditoria:** **APROVADO PARA IMPLEMENTAÇÃO (FASE 1 PRONTA)** — Todas as divergências bloqueantes identificadas na auditoria inicial foram corrigidas pelos autores responsáveis (`fatigue-engine`, `data-arch` e `ux-design`) e revalidadas numericamente e estruturalmente.

---

## 1. Matriz de Alinhamento Cross-Documento

### 1.1 Contratos Canônicos e Enums Compartilhados

| Contrato / Enum | Valores Canônicos Finais | `01` Motor | `02` Catálogo | `03` Schema/TS | `04` UX/UI | Status |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **3 Eixos (`FatigueAxis`)** | `muscular`, `articular`, `neural` | Alinhado | Alinhado | Alinhado | Alinhado (`#3B82F6`, `#14B8A6`, `#A855F7`) | **100% OK** |
| **7 Regiões (`JointRegion`)** | `wrist`, `elbow`, `distal_biceps`, `shoulder`, `scapula`, `lower_back`, `knee` | Alinhado | Alinhado (60/60) | Alinhado | Alinhado (SVG + chips) | **100% OK** |
| **Natureza (`arm_type`)** | `straight_arm`, `bent_arm`, `explosive`, `balance` | Alinhado | Alinhado (60/60) | `armTypeEnum` | Alinhado (`SA`, `BA`, `EXP`, `BAL`) | **100% OK** |
| **Padrões (`movement_pattern`)** | `horizontal_push`, `vertical_push`, `horizontal_pull`, `vertical_pull`, `legs`, `core_compression`, `mobility_prehab` | Alinhado | Alinhado (60/60) | `movementPatternEnum` | Alinhado (7 rótulos) | **100% OK** |
| **Métricas (`metric_type`)** | `reps`, `hold_seconds`, `tempo`, `hybrid` | Suporta dinâmico, isométrico, tempo e híbrido | Usa `reps`, `hold_seconds`, `tempo` | `metricTypeEnum` alinhado *(corrigido R1)* | Seletores adaptativos para todas | **100% OK** |
| **Perfis (`responsiveness_style`)** | `low_vol_high_int`, `moderate_hybrid`, `high_vol_controlled`, `high_freq_skill` | Alinhado | Alinhado (4 templates) | `responsivenessStyleEnum` | Alinhado (4 cards + badges) | **100% OK** |
| **Experiência (`training_age_tier`)** | `beginner`, `intermediate`, `advanced` | Seção 4.2 (`×0.80/1.00/1.15`, tendão `×0.75/1.00/1.20`) | Referenciado em 48–72h SA | `user_profiles` + `AthleteProfileContext` *(corrigido R1)* | Onboarding / Perfil | **100% OK** |
| **Mesociclos (`mesocycle_focus`)** | `accumulation_hypertrophy`, `strength_intensification`, `skill_acquisition`, `consolidation_peaking`, `deload_resensitization` | Seções 2.1, 2.2, 3, 6 *(corrigido R1)* | 5 presets seed | `mesocycleFocusEnum` *(corrigido R1)* | 5 cores + legenda Tela 4 | **100% OK** |
| **Elásticos (`band_assistance`)** | `none` (`0`), `extra_light` (`5`), `light` (`10`), `medium` (`18`), `heavy` (`28`), `extra_heavy` (`40`), `custom` | Seção 1.3 | Modificador no seed | `BandAssistanceSpec` *(corrigido R1)* | Seção 1.3 e Tela 3 *(corrigido R1)* | **100% OK** |
| **Alavanca (`leverage_level` + `leverage_factor`)** | `leverage_level` (`text`, tag da Skill Tree) + `leverage_factor` (`0.75–1.35`, default `1.00`, multiplicador algébrico) | Seções 0 e 1.3 *(corrigido R1)* | Modificador + nós compartilhados | `template_exercises`, `set_logs`, `SetPerformanceInput` *(corrigido R1)* | Tela 2 e Tela 3 | **100% OK** |
| **Alertas (`AlertCode`)** | 12 regras canônicas de `01` Seção 3 + `JOINT_PAIN_CONFLICT` (check-in ativo) | 12 regras com gatilhos booleanos | Alinhado (`≥ 6.0 UD` em SA) | `AlertCode` + `scope: 'mesocycle'` *(corrigido R1)* | Cards Quick-Fix Tela 2 | **100% OK** |
| **Ações (`QuickFixAction`)** | `REDUCE_SETS`, `ADD_SETS`, `INCREASE_RIR`, `CAP_ACCESSORIES_RIR`, `REORDER_EXERCISE_FIRST`, `SHIFT_SESSION_DAY`, `SWAP_EXERCISE`, `SPLIT_VOLUME_TO_DAY`, `ADD_EXERCISE_SUGGESTION`, `INSERT_DELOAD_WEEK` | Mapeado na Seção 3 *(corrigido R1)* | N/A | Union discriminada 10 ações *(corrigido R1)* | 1 clique + Toast Desfazer (6s) | **100% OK** |
| **Estados Skill Tree (`SkillStatus`)** | `locked`, `available`, `in_focus`, `mastered` | Referenciado | 51 nós / 9 ramos | `skillStatusEnum` | 4 estados visuais Tela 5 | **100% OK** |

---

### 1.2 Coerência Matemática, Escalas e Validação Numérica

| Dimensão / Escala | Especificação Canônica Unificada | Verificação Executada | Status |
| :--- | :--- | :--- | :---: |
| **Fatores Base dos Exercícios** | Escala contínua `0.00 – 2.00` em `muscular`, `neural` e nas 7 chaves de `joint_stress_profile` | 60/60 exercícios de `02` dentro de `[0.0, 2.0]`; `CHECK BETWEEN 0 AND 2.0` em `03` | **100% OK** |
| **Esforço `RPE` / `RIR`** | `rpe ∈ [6.0, 10.0]` (`numeric(3,1)`), `rir ∈ [0.0, 4.0]` (`numeric(2,1)` com passos `0.5`) | Curva não-linear ancorada em `RIR 2.0 → 1.00`; todos os 8 pontos da tabela de `01` Seção 1.1 conferidos em Python (`±0.00`) | **100% OK** |
| **Sensibilidade Articular (`S_user[j]`)** | Multiplicador de custo (aplicado 1× no numerador, sem dupla penalização): `resilient = 0.85×`, `normal = 1.00×`, `sensitive = 1.25×`, `protected = 1.50×` | Direção e valores unificados em `01`, `03` e `04` *(invertido em `04` corrigido na R1)* | **100% OK** |
| **Faixas Semânticas de `SFR`** | `≥ 1.00` Excelente (Verde), `0.80–0.99` Sustentável (Ciano), `0.65–0.79` Custo Elevado (Âmbar), `< 0.65` Crítico (Vermelho); `LOW_SFR_WARNING < 0.72` (acúmulo/skill) ou `< 0.65` (força/peaking) | Escalas e wireframes de `04` alinhados à âncora `RIR 2.0 → 1.00` de `01` *(corrigido R1)* | **100% OK** |
| **Séries Efetivas (`MEV/MAV/MRV`)** | `is_warmup`, `rpe < 6.0` ou `mobility_prehab` = `0.0`; `rpe 6.0–6.9` = `0.5`; `rpe ≥ 7.0` = `1.0` (+`0.5` secundário). Marcos `{ MEV, MAV_low, MAV_high, MRV }` (`MRV: null` para `mobility_prehab`) | `effectiveSetWeight: 0 \| 0.5 \| 1` e `VolumeLandmarks` com `MAV_low`/`MAV_high` alinhados entre `01`, `03` e `04` | **100% OK** |
| **Auto-regulação (`R_pre`)** | `0–100` em 4 zonas determinísticas: `green` (`≥75` e dor `≤2`), `yellow` (`55–74` ou dor `3–4`), `orange` (`35–54` ou dor `5–6`), `red` (`<35` ou dor `≥7`) | Alinhado em `01` Seção 5.1, `03` `AutoRegulationProposal` e `04` Tela 3 | **100% OK** |
| **Tetos UD vs. Catálogo Seed `02`** | `session_muscular_cap`: `20/24/28/18` (`weekly`: `54/74/94/70`); `session_neural_cap`: `28/25/22/19` (`weekly`: `72/76/70/80`); `session_joint_cap` base: `18/20/22/26/24/20/24` (`weekly`: `42/50/54/68/64/52/64`); `SA_CONSECUTIVE_DAYS ≥ 6.0 UD` (`critical`) / `≥ 4.0 UD` (`warning`) | Simulação cruzada executada com os fatores reais de `02` nos templates nativos (`Upper A`, `Push 1`, `FB-A`) sem falsos alertas críticos | **100% OK** |
| **Golden Fixtures (`01` Seção 6)** | Sessão A Bruta (`straddle_planche_hold`, `weighted_dip`, `bar_muscle_up`): `Musc 16.71`, `Joint_tot 31.77`, `Neural 41.02`, `distal_biceps 23.33`, `E 15.26`, `D 29.28`, `SFR 0.52` • QuickFix A: `Musc 10.84`, `Neural 19.59`, `distal_biceps 13.44`, `SFR 0.68` • Sessão B (`pseudo_planche_push_up`, `ring_dip_rto`, `weighted_pull_up`, `tuck_front_lever_row` `@RIR 2.5` + `scapular_pulls_and_pushes` `@RIR 4.0`): `Musc 22.57`, `Joint_tot 21.60`, `Neural 18.52`, `E 21.24`, `D 21.02`, `SFR 1.01` | 100% dos subtotais intermediários e finais verificados por script Python independente com erro `0.00` contra o catálogo seed de `02` | **100% OK** |

---

### 1.3 Cobertura Schema (`03`) ↔ Domínio (`01`/`02`) ↔ UX (`04`)

| Tela / Funcionalidade | Requisitos de `01` / `02` / `04` | Suporte no Schema Drizzle & Contratos (`03`) | Status |
| :--- | :--- | :--- | :---: |
| **Tela 1 — Onboarding & Perfil** | `responsiveness_style`, `training_age_tier`, `bodyweight_kg`, `preferred_rpe_scale`, `available_equipment`, `MEV/MAV_low/MAV_high/MRV`, 7 regiões `joint_sensitivity_map`, `advanced_fatigue_mode`, `user_exercise_overrides` | `user_profiles` + `user_exercise_overrides` + `AthleteProfileContext` cobrem 100% dos campos | **100% OK** |
| **Tela 2 — Montador & Analisador** | Rota `/builder` e `/builder/[templateId]`, recálculo `< 16ms`, 3 eixos + 7 regiões + `SFR`, 12+1 `AlertCode`, 10 `QuickFixAction`, `superset_group`, `leverage_level` + `leverage_factor`, `target_rir` decimal `.5` | `workout_templates`, `template_exercises`, `FatigueEngine`, `AlertEngine` e `QuickFixAction` completos | **100% OK** |
| **Tela 3 — Modo Treino Mobile PWA** | Rota `/workout/today` e `/workout/[sessionId]`, Check-in 10s (`R_pre` 4 zonas), pré-preenchimento última sessão, `form_quality`, timers monotônicos + Web Audio + Wake Lock, IndexedDB + Outbox idempotente, Pós-treino (`session_srpe`, `technical_quality_score`, dor pós) | `workout_sessions`, `set_logs` (com `computed_articular_cost` + `computed_articular_peak` + `computed_joint_costs` + `form_quality` + `formula_version = 'v1.0.0'`), `readiness_logs`, `CalisthenicsOfflineDB` | **100% OK** |
| **Tela 4 — Periodização** | Macrociclo (6–12 meses, `primary_goals`), Mesociclos (5 focos canônicos, `priority_skill_node_ids`, `target_volume_overrides`), Microciclos (`week_number`, `is_deload`, `target_rpe_ceiling`), deload planejado e reativo (`DeloadScore 0–100`) | `macrocycles`, `mesocycles`, `microcycles` + `CalibrationEngine.evaluateDeloadNeed` (6 regras + `deloadScore`) | **100% OK** |
| **Tela 5 — Skill Tree** | 9 ramos / 51 nós (`exercise_slug` válido em 51/51), 4 estados (`locked/available/in_focus/mastered`), regra de 2 sessões em 14 dias com `form_quality = 'clean'` e `joint_discomfort <= 3/10`, override manual | `skill_nodes`, `skill_prerequisites`, `user_skill_progress` + `UnlockCriteria` (`requiredSessionsCount`, `windowDays`, `requireCleanForm`, `maxJointDiscomfort`) | **100% OK** |
| **Tela 6 — Analytics & Calibração** | Volume semanal vs `MEV/MAV_low/MAV_high/MRV`, Estímulo vs Fadiga + dor, Heatmap 16 sem, comparativo de blocos (`EfficiencyIndex`), proposta de recalibração de marcos **e** sensibilidade articular | `calibration_snapshots` (com `previous/proposedLandmarks`, `previous/proposedJointSensitivity`, `efficiencyIndex`) + índices parciais em `set_logs` e `readiness_logs` | **100% OK** |

---

### 1.4 Auditoria de Diagramas Mermaid (`01` a `04`)

| Documento | Blocos | Tipos Utilizados | Rótulos com Especiais entre Aspas | Tags HTML | Resultado |
| :--- | :---: | :--- | :---: | :---: | :---: |
| `01-motor-desgaste-individualizacao.md` | 2 | `flowchart LR`, `flowchart TD` | Sim (100%) | 0 | **Válido** |
| `02-biblioteca-skills-periodizacao.md` | 4 | `flowchart LR` (4×) | Sim (100%) | 0 | **Válido** |
| `03-arquitetura-dados-tecnica.md` | 3 | `flowchart TD`, `erDiagram`, `sequenceDiagram` | Sim (100%) | 0 | **Válido** |
| `04-ux-telas-design-system.md` | 1 | `flowchart TD` | Sim (100%) | 0 | **Válido** |
| **Total** | **10** | Todos suportados pelo padrão Mermaid | **10/10** | **0** | **100% Aprovado** |

> **Integridade referencial de `02`:** 60 exercícios seed (60 slugs únicos), 51 nós na Skill Tree (51 `node_slug` únicos, 51/51 `exercise_slug` existentes no seed) e 4 templates completos com 100% dos `exercise_slug` validados no seed. Os 4 nós adicionais do Diagrama A (`wrist_prep_conditioning`, `scapular_pulls_and_pushes`, `rto_support_hold`, `seated_pike_straddle_compression`) representam pré-requisitos de exercício/pré-hab do próprio catálogo seed.

---

## 2. Registro de Inconsistências Encontradas e Resolvidas

### 2.1 Divergências Bloqueantes Corrigidas na Rodada 1 (Revalidadas)

1. **[CRÍTICO — Segurança Fisiológica] Escala invertida de `joint_sensitivity_map` em `04` vs. `01`/`03`:**
   - *Problema:* `04` especificava `Sensível (0.80×)` e `Crítica (0.65×)` (redução de teto), enquanto `01` e `03` definem `joint_sensitivity_map` como multiplicador de custo articular (`> 1.0` = mais sensível). Persistir `0.65` teria reduzido o desgaste calculado em 35% para uma articulação lesionada.
   - *Resolução (`ux-design`):* Unificado em todas as Telas (1, 2, 5 e 6) de `04` para os 4 níveis canônicos: `resilient (0.85×)`, `normal (1.00×)`, `sensitive (1.25×)` e `protected (1.50×)`. Zero ocorrências legadas restantes.

2. **[CRÍTICO — Erro de Enum PostgreSQL] `metric_type` incompatível entre `02` e `03`:**
   - *Problema:* `02` usa `reps`, `hold_seconds`, `tempo` nos 60 exercícios seed; `03` definia `pgEnum('metric_type', ['reps', 'isometric', 'hybrid'])`, o que quebraria o script de seed.
   - *Resolução (`data-arch`):* `metricTypeEnum` e `MetricType` em `03` atualizados para `['reps', 'hold_seconds', 'tempo', 'hybrid']`.

3. **[CRÍTICO — Erro de Enum PostgreSQL] `mesocycle_focus` divergente entre `01`, `02` e `03`:**
   - *Problema:* `02` usava `consolidation_peaking`, `03` usava `peaking_consolidation`, e `01` usava apelidos curtos (`hypertrophy`, `strength`, `skill`, `peaking`, `deload`).
   - *Resolução (`data-arch` e `fatigue-engine`):* Padronizado em todos os documentos para os 5 valores canônicos `accumulation_hypertrophy`, `strength_intensification`, `skill_acquisition`, `consolidation_peaking`, `deload_resensitization`.

4. **[CRÍTICO — Erro de Tipo em Runtime] `rir` como `integer` em `03` vs. incrementos `.5` em `01`/`02`/`04`:**
   - *Problema:* `template_exercises.target_rir` e `set_logs.rir` estavam como `integer`, quebrando gravações de `RIR 0.5`, `1.5`, `2.5` e `3.5`.
   - *Resolução (`data-arch`):* Alterados para `numeric(..., { precision: 2, scale: 1 })` em tabelas, CHECKs e `erDiagram`.

5. **[CRÍTICO — Contratos de Alerta e QuickFix] `AlertCode` e `QuickFixAction` desconectados entre `01` e `03`:**
   - *Problema:* `01` definia 12 `rule_id`s e 15 ações descritivas; `03` definia 9 códigos com nomes diferentes e apenas 5 ações tipadas, sem `scope: 'mesocycle'`.
   - *Resolução (`data-arch` e `fatigue-engine`):* `AlertCode` em `03` alinhado 1:1 aos 12 códigos de `01` (+ `JOINT_PAIN_CONFLICT`), `scope` ampliado com `'mesocycle'` e `QuickFixAction` expandida para 10 ações discriminadas referenciadas diretamente em `01` Seção 3.

6. **[CRÍTICO — Calibração Matemática] Tetos de `01` Seção 4.3 vs. fatores reais do catálogo `02`:**
   - *Problema:* Simulação cruzada dos templates nativos saudáveis de `02` (`Upper A`, `Push 1`) com os tetos iniciais de `01` disparava falsos alertas `CRITICAL`, e os exemplos da Seção 6 de `01` usavam fatores ilustrativos divergentes de `02` (além de `Ring Muscle-Up` como `explosive`, enquanto `#36 ring_muscle_up_strict` em `02` é `bent_arm`).
   - *Resolução (`fatigue-engine`):* Tetos da Seção 4.3 recalibrados para o catálogo seed real de `02`, limiar de `SA_CONSECUTIVE_DAYS` alinhado a `≥ 6.0 UD` (`critical`) / `≥ 4.0 UD` (`warning`) (igual a `02` Seção 3.4B), e toda a Seção 6 recalculada usando os fatores exatos de `02` (`straddle_planche_hold`, `weighted_dip`, `bar_muscle_up` `#35 explosive` e Sessão B em `RIR 2.5`), validada numericamente como *golden fixtures* Vitest.

7. **[ALTO — Semântica de UI] Faixas de SFR e Auto-regulação em `04` vs. `01`:**
   - *Problema:* `04` classificava `< 0.90` como "Fadiga Lixo" e `> 1.25` como "Alta Eficiência" (incompatível com a âncora `RIR 2.0 → SFR 1.00` de `01`), e citava `Prontidão < 6` em vez das 4 zonas de `R_pre (0–100)`.
   - *Resolução (`ux-design`):* Faixas e wireframes de `04` alinhados exatamente às 4 faixas de SFR e às 4 zonas de `R_pre (0–100)` de `01`.

8. **[ALTO — Cobertura de Schema/Contratos] Campos faltantes em `03`:**
   - *Resolução (`data-arch`):* Adicionados `trainingAgeTier`, `availableEquipment`, `MAV_low`/`MAV_high` (`MRV: number | null`), `weeklyMuscularMax`, `recommendedRestMinSeconds`/`MaxSeconds`, `CHECK 0..2.0`, `leverageFactor` junto de `leverageLevel`, `formQuality`, `computedArticularCost` (`C_i^joint_total`), `effectiveSetWeight: 0 | 0.5 | 1`, 4 zonas em `AutoRegulationProposal`, guardrails de 2 sessões / 14 dias / `clean` / dor `≤ 3` em `UnlockCriteria`, `previous/proposedJointSensitivity` + `efficiencyIndex` em `calibration_snapshots`, `deloadScore` + 6 regras em `DeloadRecommendation`, `BandAssistanceSpec` canônico e rotas alinhadas a `04` (`/`, `/onboarding`, `/builder`, `/workout/today`).

---

### 2.2 Pontos de Atenção Menores (Para Decisão/Implementação — Não Bloqueantes)

1. **`secondary_patterns` no seed de exercícios:** `01` Seção 2.3 (crédito de `0.5` série efetiva para padrões sinérgicos) e `03` (`exercises.secondary_patterns`) suportam padrões secundários. Como a tabela compacta de `02` lista apenas o `movement_pattern` primário, o arquivo `src/db/seeds/seed-exercises.ts` deve preencher `secondary_patterns` explicitamente para os compostos sinérgicos-chave (ex.: `bar_muscle_up` / `ring_muscle_up_strict` → `['vertical_push']`; `parallel_bar_dip` / `weighted_dip` / `ring_dip_rto` → `['horizontal_push']`; `tuck/adv_tuck/straddle_front_lever_hold` → `['core_compression']`; `straddle_press_to_handstand` → `['core_compression']`).
2. **Frequências do oscilador Web Audio API:** `03` Seção 4.7 sugere `520 / 880 / 660 / 784→1046 Hz` e `04` Seção 5.3 sugere `660 / 990 / 520 / 880→1175 Hz`. Adotar um único arquivo de constantes em `src/lib/offline/audio-timer-engine.ts` (recomendado: perfil de `04`, que tem maior destaque agudo ao ar livre sob ruído urbano).
3. **Persistência de `.outdoor-contrast` ("Modo Sol"):** manter em `localStorage` no dispositivo (preferência específica do celular no parque, não precisa disparar write no Supabase para o desktop).
4. **Critério de saída de `deload_resensitization` em `02` Seção 3.3:** `"Prontidão ≥ 8/10"` corresponde diretamente a `R_pre ≥ 80` na escala `0–100` de `01` Seção 5.1.
5. **Regra de `SA_CONSECUTIVE_DAYS` com `mobility_prehab` pesado:** conforme nota da Seção 1.8 de `02`, `german_hang_skin_the_cat` e `biceps_tendon_rto_eccentric_curl` têm `arm_type = 'straight_arm'` e carga relevante em `distal_biceps`/`elbow` (`0.9–1.2`), mas não entram no `MEV/MRV`; o `FatigueEngine` contabiliza seu custo articular normalmente na soma diária/semanal e na janela de 48h.

---

## 3. Guia Mestre de Implementação (Sequência de Build da Fase 1 à Fase 4)

A regra de ouro da arquitetura é **Bottom-Up por Contrato**: nunca construir UI ou rotas antes de o pacote de domínio puro (`src/domain/`) e o schema Drizzle (`src/db/`) estarem verdes na suíte de testes.

```mermaid
flowchart TD
    F0["0. Bootstrap: Next.js, Tailwind/shadcn Tokens, Supabase, Drizzle, Vitest"] --> F1A["Fase 1A: src/domain/ (Tipos, Presets, FatigueEngine, AlertEngine)"]
    F1A --> F1B["Fase 1B: src/db/ Fase 1 (8 tabelas + RLS + Seed 60 exercicios)"]
    F1B --> F1C["Fase 1C: UI Fase 1 (Onboarding/Perfil, Montador /builder, Modo Treino /workout + Dexie)"]
    F1C --> F2A["Fase 2A: Periodizacao DB (macrocycles, mesocycles, microcycles) + Regras de Bloco"]
    F2A --> F2B["Fase 2B: UI /periodization + Integracao Foco do Bloco no Montador"]
    F2B --> F3A["Fase 3A: Skill Tree DB (3 tabelas + Seed 51 nos) + SkillEvaluator"]
    F3A --> F3B["Fase 3B: UI /skills (React Flow) + Desbloqueio Automatico pos-sessao"]
    F3B --> F4A["Fase 4A: CalibrationEngine + calibration_snapshots + Sync Outbox/Serwist Completo"]
    F4A --> F4B["Fase 4B: UI /analytics (Recharts + Comparativo de Blocos) + E2E Playwright Offline"]
```

---

### Fase 1 — MVP Treinável (Domínio Puro + Biblioteca + Montador + Modo Treino)

| Ordem | Módulo / Arquivos a Construir | Fonte da Especificação | Testes que Garantem o Contrato |
| :---: | :--- | :--- | :--- |
| **1.1** | **Bootstrap & Design System:** `src/lib/env.ts`, `src/app/globals.css` (tokens Dark Mode + `.outdoor-contrast`), fontes (`Space Grotesk`, `Inter`, `JetBrains Mono`), `src/components/ui/*` (`shadcn/ui`), `src/lib/auth/*` (Supabase SSR) | `03` Sec 5.1/5.4 · `04` Sec 2.2/2.3 | `tsc --noEmit`, `eslint`, build limpo + validação Zod de env vars |
| **1.2** | **Tipos Canônicos & Presets (`src/domain/`):** `src/domain/types/canonical.ts`, `src/domain/types/jsonb.ts`, `src/domain/presets/responsiveness-presets.ts` (tabelas `MEV/MAV_low/MAV_high/MRV`, tetos UD recalibrados, `training_age_tier`, `joint_sensitivity` `0.85/1.00/1.25/1.50`, `band_assistance` kg) | `01` Sec 0, 1.3, 4.1–4.4 · `03` Sec 3.1 | `tests/unit/domain/presets.test.ts` (invariante `2 ≤ MEV < MAV_low ≤ MAV_high < MRV ≤ 30` para todos os perfis/tiers; `mobility_prehab` com `MRV: null`) |
| **1.3** | **Motor de Desgaste (`src/domain/fatigue-engine/`):** `effort.ts` (`RPE↔RIR` + curva exponencial), `modifiers.ts` (`rep`, `hold`, `hybrid`, `tut`, `load`, `leverage_factor`, `arm_type`), `set-cost.ts`, `session-fatigue.ts` (`M_dim`, `M_order`, `SFR`, `effectiveSetWeight`), `microcycle-fatigue.ts`, `decay.ts` (meia-vida), `auto-regulation.ts` (`R_pre` 4 zonas) | `01` Sec 1, 2, 5.1, 6, 7 · `03` Sec 3.2 | `tests/unit/domain/fatigue-engine.test.ts`: **(a) Golden Fixtures exatos de `01` Seção 6** (Sessão A `SFR 0.52`, QuickFix A `SFR 0.68`, Sessão B `SFR 1.01`, tolerância `±0.01`); **(b) Property-based `fast-check`** (monotonicidade RIR `4→0`, isolamento de `M_order` no 1º exercício, isolamento de `S_user[j]`, ausência de `NaN`/`Infinity`) |
| **1.4** | **Motor de Alertas (`src/domain/alert-engine/`):** `rules.ts` (12 regras canônicas + `JOINT_PAIN_CONFLICT`), `quick-fix.ts` (aplicador puro das 10 `QuickFixAction` sobre lista de exercícios/sessões) | `01` Sec 3 · `03` Sec 3.3 | `tests/unit/domain/alert-engine.test.ts`: disparo determinístico dos 13 `AlertCode` + verificação de que aplicar o `QuickFixAction` elimina/reduz a severidade (incluindo simulação da Sessão A → 0 alertas) |
| **1.5** | **Schema Drizzle Fase 1, RLS & Seed (`src/db/`):** `schema/enums.ts`, `schema/tables.ts` (`user_profiles`, `exercises`, `user_exercise_overrides`, `workout_templates`, `template_exercises`, `workout_sessions`, `set_logs`, `readiness_logs`), `migrations/*` + SQL de RLS, `seeds/seed-exercises.ts` (60 exercícios de `02` + `secondary_patterns`), `seeds/seed-templates.ts` (4 templates nativos de `02`), `repositories/*` (`withUserDb`) | `02` Sec 1 e 4 · `03` Sec 2.2–2.5 | `tests/integration/db/seed-and-rls.test.ts`: (a) seed idempotente (rodar 2× mantém 60 linhas globais); (b) isolamento RLS real entre `userA` e `userB`; (c) validação de `rir = 1.5` / `2.5` e CHECK `0..2.0`; (d) smoke test dos 4 templates seed de `02` no `FatigueEngine` sem falsos `CRITICAL` |
| **1.6** | **Offline Base & Hardware APIs (`src/lib/offline/`):** `db.ts` (Dexie v1), `use-wake-lock.ts` (re-aquisição em `visibilitychange`), `audio-timer-engine.ts` (relógio monotônico + `AudioContext`), `sync-manager.ts` (MVP push/pull básico para sessão ativa) | `03` Sec 4.3, 4.6, 4.7 · `04` Sec 4 (Tela 3) e 5.3 | `tests/unit/offline/audio-timer.test.ts` (drift zero após suspensão simulada) + `tests/integration/offline/dexie-outbox.test.ts` (`fake-indexeddb`) |
| **1.7** | **Server Actions & Sync MVP (`src/actions/`, `src/app/api/sync/`):** `profile.actions.ts`, `exercises.actions.ts`, `templates.actions.ts`, `POST /api/sync/push` (idempotente por `clientMutationId` + recálculo autoritativo no servidor), `GET /api/sync/pull` | `03` Sec 5.2 | `tests/integration/api/sync-idempotency.test.ts`: reenviar o mesmo payload 2× resulta em 0 duplicatas; recalcula `computed_*` no servidor |
| **1.8** | **Telas da Fase 1 (`src/app/`, `src/components/`):** Layout Dual-Context (Sidebar Desktop + Bottom Nav Mobile), `/onboarding` & `/profile` (Tela 1 + `<JointMapSvg />` + Modo Avançado), `/exercises`, `/builder` & `/builder/[templateId]` (Tela 2 + Analisador em tempo real + `@dnd-kit` + QuickFix com Undo), `/workout/today` & `/workout/[sessionId]` (Tela 3 + Check-in 10s + Dock Polegar + Timer Descanso + Timer Isométrico Fullscreen + Pós-treino 15s), `/` (Dashboard Hoje) | `04` Sec 3, 4 (Telas 1–3), 5 e 6 | `tests/e2e/phase1-core-flow.spec.ts` (Playwright Desktop + Mobile `Pixel 7`): Onboarding → Montar rotina (disparar alerta e aplicar QuickFix) → Executar sessão com Timer Isométrico e concluir |

---

### Fase 2 — Periodização de Longo Prazo (Macrociclo → Mesociclo → Microciclo)

| Ordem | Módulo / Arquivos a Construir | Fonte da Especificação | Testes que Garantem o Contrato |
| :---: | :--- | :--- | :--- |
| **2.1** | **Schema & Presets de Mesociclo:** migration aditiva para `macrocycles`, `mesocycles`, `microcycles` + RLS; `src/domain/presets/mesocycle-presets.ts` (5 presets canônicos de `02` Seção 3.3 + guardrails de conflito SA de macrociclo) | `02` Sec 3 · `03` Sec 2.3 | `tests/unit/domain/periodization-rules.test.ts`: validação dos 5 `MesocycleFocus`, geração de `N` microciclos com semana de deload, regra de máx. 2 skills SA conflitantes |
| **2.2** | **Progressão Semanal & Deload Reativo v1:** `src/domain/calibration-engine/deload.ts` (`DeloadScore 0–100` nos 6 critérios + `ΔsRPE`) e propagação de progressão (Dupla Progressão, Prilepin Isométrico, Onda 4:1, Micro-progressão Neural) | `01` Sec 5.2–5.3 · `02` Sec 3.5 | `tests/unit/domain/deload-score.test.ts`: cenários `< 35` (prosseguir), `35–59` (preventivo), `≥ 60` e override dor `≥ 6/10` (`DELOAD_TRIGGERED`) |
| **2.3** | **Actions & UI `/periodization` (Tela 4):** `periodization.actions.ts`, timeline do Macrociclo, grade de Microciclos (Desktop) / acordeão (Mobile), botão `[Propagar Progressão]`, vínculo automático do `mesocycleFocus` ativo no Analisador de `/builder` e pré-cache da semana ativa no Dexie | `03` Sec 1.4, 5.2 · `04` Sec 4 (Tela 4) | `tests/e2e/phase2-periodization.spec.ts`: criar macrociclo + mesociclo `strength_intensification`, propagar 5 semanas + deload e conferir alteração de `M_goal` e `LOW_SFR_WARNING` no `/builder` |

---

### Fase 3 — Árvore de Habilidades Interativa (Skill Tree)

| Ordem | Módulo / Arquivos a Construir | Fonte da Especificação | Testes que Garantem o Contrato |
| :---: | :--- | :--- | :--- |
| **3.1** | **Schema & Seed do Grafo:** migration para `skill_nodes`, `skill_prerequisites`, `user_skill_progress` + RLS; `src/db/seeds/seed-skills.ts` (9 ramos / 51 nós + pré-requisitos cruzados + `unlock_criteria` estruturados + `canvas_position`) | `02` Sec 2 · `03` Sec 2.3 | `tests/integration/db/seed-skills.test.ts`: integridade de 51 nós, 0 ciclos no DAG (`skill_prerequisites`), 100% de `primary_exercise_id` resolvidos nos 60 exercícios seed |
| **3.2** | **Avaliador Automático (`src/domain/skill-evaluator/`):** `evaluator.ts` (`evaluateNode` + `evaluateGraph` topológico validando 2 sessões válidas em 14 dias, `formQuality === 'clean'`, `postSessionMaxJointDiscomfort <= 3`, `leverageLevel` e `manualOverrideMastered`) | `02` Sec 2.1 · `03` Sec 3.4 | `tests/unit/domain/skill-evaluator.test.ts`: bloqueio por pré-requisito estrito, rejeição de sessão única (1/2) ou forma `partial` ou dor `4/10`, desbloqueio em cascata `locked → available → mastered` |
| **3.3** | **Hook Pós-Sessão & UI `/skills` (Tela 5):** acionar `SkillEvaluator` no `POST /api/sync/push` ao completar sessão; construir `/skills` com `@xyflow/react` (`<SkillTreeNode />`, 4 estados, highlight de caminho crítico, Drawer/Bottom Sheet, `[+ Vincular ao Treino (1º slot)]`, lista acessível HTML) e card de celebração pós-treino na Tela 3 | `03` Sec 5.2 · `04` Sec 4 (Tela 5), 5.1, 5.3 | `tests/e2e/phase3-skill-tree.spec.ts`: concluir 2 sessões válidas de `tuck_front_lever_hold` → validar transição automática para `mastered` e desbloqueio de `fl_adv_tuck` para `available` |

---

### Fase 4 — Analytics, Calibração Individual e PWA Offline-First Completo

| Ordem | Módulo / Arquivos a Construir | Fonte da Especificação | Testes que Garantem o Contrato |
| :---: | :--- | :--- | :--- |
| **4.1** | **Motor de Calibração (`src/domain/calibration-engine/`):** `mesocycle-summary.ts`, `landmark-calibrator.ts` (matriz de recalibração de `MEV/MAV_low/MAV_high/MRV` + `S_user[j]`), `block-comparator.ts` (`EfficiencyIndex` entre blocos) + migration `calibration_snapshots` + `calibration.actions.ts` | `01` Sec 5.4 · `03` Sec 2.3, 3.5, 5.2 | `tests/unit/domain/calibration-engine.test.ts`: propostas determinísticas nos 5 cenários da matriz de `01` Seção 5.4; verificação de que `applyCalibrationAction` exige aceite explícito e salva diff auditável |
| **4.2** | **Service Worker Serwist & Sync Resiliente:** `src/workers/sw.ts` (`@serwist/next` com `Precache`, `CacheFirst`, `StaleWhileRevalidate`, `NetworkOnly` e `skipWaiting: false` durante treino ativo), coalescência FIFO da `syncOutbox`, backoff exponencial, fallback iOS sem Background Sync, resolução de conflitos (tombstones + merge monotônico de sessão + `409 Conflict` em templates), `GET /api/export` (JSON/CSV) e `GET /api/analytics/weekly` | `03` Sec 4.1–4.5, 5.2, 5.4 | `tests/integration/sync/conflict-resolution.test.ts`: sessão `completed` não regride para `in_progress`, `deleted_at` não ressuscita, `version` divergente retorna `409` |
| **4.3** | **UI `/analytics` (Tela 6) & Observabilidade:** 4 módulos Recharts (Volume vs `MEV/MAV/MRV`, Estímulo vs Fadiga + marcadores de dor `>= 4/10`, Heatmap 16 sem + ranking articular 14d, Comparativo de Blocos + Card de Calibração com diff `Antes → Depois`), botão Exportar CSV/JSON, Sentry e headers de segurança | `03` Sec 5.4 · `04` Sec 4 (Tela 6) | `tests/e2e/phase4-offline-pwa.spec.ts` (Playwright `Pixel 7` + `iPhone 14`): carregar treino → `setOffline(true)` → check-in → logar séries isométricas e lastradas → recarregar página offline → concluir sessão → `setOffline(false)` → validar sync completo, atualização da Skill Tree e gráficos em `/analytics` |

---

## 4. Checklist de Prontidão para Iniciar a Fase 1

Antes de abrir o primeiro PR de código, confirmar que todos os critérios de entrada abaixo estão atendidos:

- [x] **Contrato Canônico Unificado:** todos os enums (`FatigueAxis`, `JointRegion`, `ArmType`, `MovementPattern`, `MetricType`, `ResponsivenessStyle`, `TrainingAgeTier`, `MesocycleFocus`, `SkillStatus`, `AlertCode`, `QuickFixAction`, `BandAssistanceSpec`) estão 100% idênticos entre `01`, `02`, `03` e `04`.
- [x] **Matemática & Golden Fixtures Auditados:** equações de `01` (`formula_version: v1.0.0`), tabela de `RIR`, tetos recalibrados para o catálogo seed `02` e exemplos numéricos da Seção 6 (Sessão A `SFR 0.52`, QuickFix A `SFR 0.68`, Sessão B `SFR 1.01`) validados com erro `0.00`.
- [x] **Segurança Fisiológica e Semântica de UI Alinhadas:** `joint_sensitivity_map` (`0.85 / 1.00 / 1.25 / 1.50`), faixas de `SFR`, `R_pre (0–100)` em 4 zonas e `MAV_low`–`MAV_high` consistentes no motor, banco e telas.
- [x] **Integridade do Seed e Grafo:** 60 exercícios seed, 51 nós da Skill Tree e 4 templates por perfil com 0 referências quebradas; 10/10 diagramas Mermaid validados.
- [ ] **Ambiente Provisionado (Passo 0 do Dev):** projeto Supabase criado (Auth + Postgres 16 + Supavisor), repositório Next.js App Router + Drizzle + Vitest + Playwright inicializado, variáveis de ambiente validadas em `src/lib/env.ts` e CI configurada (`tsc`, `eslint`, `vitest`, `drizzle-kit check`).
- [ ] **Primeira Meta Executável (Milestone 1):** `src/domain/fatigue-engine` + `src/domain/alert-engine` implementados em TypeScript puro com ≥ 95% de cobertura e passando os 3 *golden fixtures* da Seção 6 de `01` antes de subir a primeira tela.
