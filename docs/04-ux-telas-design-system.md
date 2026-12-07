# 04 — UX, Arquitetura de Telas e Design System

> **Escopo:** Especificação completa de UX/UI, Design System (*Dark Mode Técnico/Atlético*), arquitetura de navegação Dual-Context (Desktop para planejar + Mobile PWA para treinar), wireframes detalhados das 6 telas principais, estados de borda/offline, acessibilidade e microinterações.  
> **Stack alvo:** Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui + Recharts + React Flow + Serwist PWA.

---

## Sumário

1. [Contrato de Domínio & Mapeamento de Rótulos UI](#1-contrato-de-domínio--mapeamento-de-rótulos-ui)
2. [Design System — "Dark Mode Técnico/Atlético"](#2-design-system--dark-mode-técnicoatlético)
3. [Arquitetura de Informação e Navegação Dual-Context](#3-arquitetura-de-informação-e-navegação-dual-context)
4. [Especificação Completa e Wireframes das 6 Telas Principais](#4-especificação-completa-e-wireframes-das-6-telas-principais)
   - [Tela 1: Onboarding & Perfil de Responsividade](#tela-1-onboarding--perfil-de-responsividade)
   - [Tela 2: Montador de Rotinas com Analisador de Desgaste em Tempo Real](#tela-2-montador-de-rotinas-com-analisador-de-desgaste-em-tempo-real)
   - [Tela 3: Modo Treino ao Vivo (Mobile-First, Ergonomia de Uma Mão)](#tela-3-modo-treino-ao-vivo-mobile-first-ergonomia-de-uma-mão)
   - [Tela 4: Periodização de Longo Prazo](#tela-4-periodização-de-longo-prazo)
   - [Tela 5: Árvore de Habilidades Interativa (Skill Tree)](#tela-5-árvore-de-habilidades-interativa-skill-tree)
   - [Tela 6: Analytics & Calibração Pessoal](#tela-6-analytics--calibração-pessoal)
5. [Acessibilidade (WCAG 2.1 AA/AAA), Estados de Borda/Offline e Microinterações Críticas](#5-acessibilidade-wcag-21-aaaaa-estados-de-bordaoffline-e-microinterações-críticas)
6. [Guia de Mapeamento para Implementação Frontend](#6-guia-de-mapeamento-para-implementação-frontend)

---

## 1. Contrato de Domínio & Mapeamento de Rótulos UI

Para garantir consistência total entre motor de desgaste, banco de dados e interface, todos os componentes devem consumir os identificadores canônicos abaixo e renderizar rótulos PT-BR padronizados (com versões curtas para chips mobile).

### 1.1 Os 3 Eixos de Desgaste e 7 Regiões Articulares

| Chave Canônica | Rótulo Desktop | Rótulo Curto (Mobile) | Ícone Lucide | Cor de Canal |
| :--- | :--- | :--- | :--- | :--- |
| `muscular` | Muscular / Local | `MUS` | `Dumbbell` | Cobalt Blue `#3B82F6` |
| `articular` | Articular / Tendíneo | `ART` | `Activity` / `ShieldAlert` | Ice Teal `#14B8A6` |
| `neural` | Neural (SNC) | `SNC` | `Zap` | Electric Violet `#A855F7` |

| Chave Canônica (`articular`) | Rótulo PT-BR | Rótulo Curto | Região no Mapa SVG |
| :--- | :--- | :--- | :--- |
| `wrist` | Punhos | Punho | Extremidade distal do antebraço |
| `elbow` | Cotovelos | Cotovelo | Articulação umeroulnar (medial/lateral) |
| `distal_biceps` | Bíceps Distal | Bíc. Distal | Fossa cubital / inserção distal (crítico em SA) |
| `shoulder` | Ombros | Ombro | Glenoumeral anterior/superior |
| `scapula` | Escápula | Escápula | Cintura escapular / trapézio inferior / serrátil |
| `lower_back` | Lombar | Lombar | Coluna lombar / eretores |
| `knee` | Joelhos | Joelho | Patelar / tibiofemoral |

### 1.2 Natureza (`arm_type`), Padrões (`movement_pattern`) e Perfis (`responsiveness_style`)

| Grupo | Chave Canônica | Rótulo PT-BR | Badge Curta |
| :--- | :--- | :--- | :--- |
| **`arm_type`** | `straight_arm` | Braço Esticado | `SA` |
| | `bent_arm` | Braço Flexionado | `BA` |
| | `explosive` | Explosivo / Dinâmico | `EXP` |
| | `balance` | Equilíbrio / Controle | `BAL` |
| **`movement_pattern`** | `horizontal_push` | Empurrar Horizontal | `Emp. H` |
| | `vertical_push` | Empurrar Vertical | `Emp. V` |
| | `horizontal_pull` | Puxar Horizontal | `Pux. H` |
| | `vertical_pull` | Puxar Vertical | `Pux. V` |
| | `legs` | Membros Inferiores | `Pernas` |
| | `core_compression` | Core & Compressão | `Core` |
| | `mobility_prehab` | Mobilidade & Pré-hab | `Pré-hab` |
| **`responsiveness_style`** | `low_vol_high_int` | Baixo Volume / Alta Intensidade | `LV-HI` |
| | `moderate_hybrid` | Volume Moderado / Híbrido | `Híbrido` |
| | `high_vol_controlled` | Alto Volume / Esforço Controlado | `HV-Ctrl` |
| | `high_freq_skill` | Alta Frequência / Skill-First | `Skill-Freq` |

### 1.3 Métricas de Série e Marcos Individuais

- **Métricas de execução:** `reps` (ex.: `8 reps`), `hold_seconds` (ex.: `12s`), `tempo` (ex.: `3-1-1-0`), `added_weight_kg` (ex.: `+20.0 kg`), `band_assistance` (códigos canônicos: `none` `0 kg`, `extra_light` `-5 kg`, `light` `-10 kg`, `medium` `-18 kg`, `heavy` `-28 kg`, `extra_heavy` `-40 kg` ou `custom`; ex.: `Elástico Médio -18 kg`), `leverage_level` (rótulo nominal da progressão, ex.: `Adv. Tuck`, `Straddle`, `Full`, acompanhado no motor pelo multiplicador numérico `leverage_factor`), `rpe` (`6.0–10.0`, passo `0.5`) e `rir` (`0–4`, passo `0.5`).
- **Marcos individuais:** `MEV` (*Volume Mínimo Efetivo*), faixa `MAV` (`MAV_low`–`MAV_high`, *Volume Máximo Adaptativo*) e `MRV` (*Volume Máximo Recuperável*) em séries efetivas semanais para os 6 padrões de carga; `mobility_prehab` é acompanhado em **minutos semanais (`min/sem`)**, sem teto `MRV`.

---

## 2. Design System — "Dark Mode Técnico/Atlético"

### 2.1 Direção Estética: Telemetria de Performance

A identidade visual adota estética de **instrumentação esportiva de alta precisão** (inspirada em cockpits de telemetria atlética):
- **Superfícies escuras estratificadas** (grafite profundo `#090B0E` em vez de preto puro como base, reduzindo fadiga ocular no planejamento desktop e destacando bordas de 1px sem sombras exageradas).
- **Separação rigorosa entre Cor de Canal e Cor de Semáforo:** os 3 eixos de desgaste (`muscular`, `articular`, `neural`) usam matizes frios/distintos entre si (Azul, Teal, Violeta), enquanto **Verde / Âmbar / Vermelho** ficam reservados exclusivamente para o **Semáforo de Estado** (`Seguro`, `Atenção`, `Sobrecarga`) e risco articular — eliminando o erro clássico de confundir um eixo saudável com alerta.
- **CTA Primário em Volt Lime (`#A3E635`):** altíssima visibilidade periférica em ambientes externos (parque/academia sob sol), contraste `> 13:1` com texto escuro `#090B0E`, sem conflitar com o verde semântico (`#22C55E`).
- **Tipografia tabular obrigatória (`tabular-nums`):** cronômetros, séries, cargas e percentuais nunca "pulam" horizontalmente durante contagens ao vivo ou simulações no Montador.

### 2.2 Tokens de Cor (HEX, CSS Variables & Tailwind)

```css
/* src/app/globals.css — Tokens Oficiais do Design System */
:root,
.dark {
  /* === Superfícies & Elevação (4 níveis) === */
  --bg-canvas: #090b0e;         /* Fundo principal da aplicação */
  --bg-surface-1: #11151b;      /* Cards, painéis laterais, sidebar */
  --bg-surface-2: #181e27;      /* Modais, bottom sheets, popovers, header fixo */
  --bg-surface-3: #222b38;      /* Hover de cards, inputs ativos, chips selecionados */

  /* === Bordas & Divisores === */
  --border-subtle: #1e2633;     /* Divisores internos de tabela e linhas de grade */
  --border-default: #2c3647;    /* Borda padrão de cards e inputs */
  --border-strong: #435269;     /* Hover de bordas e controles secundários */
  --border-focus: #a3e635;      /* Anel de foco acessível (keyboard focus-visible) */

  /* === Tipografia (Ink) === */
  --text-primary: #f4f7fa;      /* Títulos, valores numéricos, labels principais (17.2:1) */
  --text-secondary: #9aa7b8;    /* Descrições, metadados, unidades secundárias (7.6:1) */
  --text-muted: #68768a;        /* Placeholders, timestamps, texto desabilitado (4.6:1) */
  --text-inverse: #090b0e;      /* Texto sobre Volt Lime / fundos claros de alto destaque */

  /* === Ação Primária (Brand Accent — Volt Lime) === */
  --brand-primary: #a3e635;     /* CTA principal: Iniciar Treino, Concluir Série, Salvar */
  --brand-hover: #bef264;       /* Estado hover */
  --brand-active: #84cc16;      /* Estado pressed */
  --brand-subtle: rgba(163, 230, 53, 0.14); /* Fundo de item ativo / Skill Em Foco */

  /* === 3 Eixos de Desgaste (Canais Neutros de Identidade) === */
  --axis-muscular: #3b82f6;
  --axis-muscular-ink: #60a5fa;
  --axis-muscular-bg: rgba(59, 130, 246, 0.14);

  --axis-articular: #14b8a6;
  --axis-articular-ink: #2dd4bf;
  --axis-articular-bg: rgba(20, 184, 166, 0.14);

  --axis-neural: #a855f7;
  --axis-neural-ink: #c084fc;
  --axis-neural-bg: rgba(168, 85, 247, 0.14);

  /* === Semáforo de Status (Seguro / Atenção / Sobrecarga) === */
  --status-safe: #22c55e;
  --status-safe-ink: #4ade80;
  --status-safe-bg: rgba(34, 197, 94, 0.14);

  --status-warning: #f59e0b;
  --status-warning-ink: #fbbf24;
  --status-warning-bg: rgba(245, 158, 11, 0.16);

  --status-overload: #ef4444;
  --status-overload-ink: #f87171;
  --status-overload-bg: rgba(239, 68, 68, 0.16);

  /* === Badges de Natureza (arm_type) === */
  --arm-sa-bg: rgba(20, 184, 166, 0.18);     /* straight_arm: destaque tendíneo */
  --arm-sa-ink: #2dd4bf;
  --arm-sa-border: rgba(45, 212, 191, 0.40);

  --arm-ba-bg: rgba(148, 163, 184, 0.14);    /* bent_arm: neutro técnico */
  --arm-ba-ink: #cbd5e1;
  --arm-ba-border: rgba(148, 163, 184, 0.30);

  --arm-exp-bg: rgba(168, 85, 247, 0.18);    /* explosive: demanda neural */
  --arm-exp-ink: #c084fc;
  --arm-exp-border: rgba(192, 132, 252, 0.40);

  --arm-bal-bg: rgba(56, 189, 248, 0.16);    /* balance: controle técnico */
  --arm-bal-ink: #38bdf8;
  --arm-bal-border: rgba(56, 189, 248, 0.38);

  /* === Blocos de Periodização (Mesociclos) === */
  --meso-accumulation: #3b82f6;   /* Acúmulo / Hipertrofia */
  --meso-strength: #a855f7;       /* Força / Intensificação */
  --meso-skill: #14b8a6;          /* Aquisição de Skill */
  --meso-peaking: #f59e0b;        /* Consolidação / Peaking */
  --meso-deload: #64748b;         /* Deload / Ressensibilização (hachurado) */
}

/* === Modo Alto Contraste Outdoor (Toggle Mobile para Sol Forte no Parque) === */
.outdoor-contrast {
  --bg-canvas: #000000;
  --bg-surface-1: #0b0e12;
  --bg-surface-2: #141920;
  --border-subtle: #334155;
  --border-default: #475569;
  --text-primary: #ffffff;
  --text-secondary: #cbd5e1;
  --brand-primary: #bef264;
}
```

#### Mapeamento Rápido Tailwind & shadcn/ui

| Token Semântico | Classe Tailwind Customizada | Mapeamento shadcn/ui |
| :--- | :--- | :--- |
| Canvas / Fundo | `bg-canvas` (`#090B0E`) | `--background` |
| Card / Painel | `bg-surface-1` (`#11151B`) | `--card`, `--popover` |
| Elevado / Sheet | `bg-surface-2` (`#181E27`) | `--secondary` |
| Borda Padrão | `border-default` (`#2C3647`) | `--border`, `--input` |
| CTA Primário | `bg-brand text-inverse` | `--primary` / `--primary-foreground` |
| Eixos | `text-axis-muscular`, `bg-axis-articular`, `text-axis-neural` | Tokens customizados `theme.extend.colors` |
| Semáforo | `text-status-safe`, `bg-status-warning-bg`, `border-status-overload` | Tokens customizados + `--destructive` (`#EF4444`) |

### 2.3 Sistema Tipográfico

- **Display / Headings Técnicos:** `Space Grotesk` (pesos `600`, `700`) — geometria esportiva nítida para títulos de página, nomes de mesociclos e cabeçalhos de painel.
- **UI & Corpo:** `Inter` (pesos `400`, `500`, `600`) — máxima legibilidade em tabelas densas e labels curtos.
- **Telemetria / Números / Timers:** `JetBrains Mono` (pesos `500`, `600`, `700`) com `font-variant-numeric: tabular-nums` (`tabular-nums`).

| Papel | Família | Tamanho (Desktop / Mobile) | Peso | Line-Height | Tracking | Uso |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `timer-hero` | `JetBrains Mono` | `64px` / `72px–96px` (iso) | `700` | `1.0` | `-0.03em` | Timer isométrico e descanso ativo |
| `kpi-value` | `JetBrains Mono` | `28px` / `24px` | `700` | `1.15` | `-0.02em` | SFR, pontuação de eixo, PRs |
| `page-title` | `Space Grotesk` | `24px` / `20px` | `700` | `1.2` | `-0.02em` | Título principal de tela |
| `section-title` | `Space Grotesk` | `16px` / `15px` | `600` | `1.3` | `-0.01em` | Cabeçalhos de card e painel |
| `body-ui` | `Inter` | `14px` / `15px` | `400/500` | `1.45` | `0` | Listas de exercício, alertas, textos |
| `metric-cell` | `JetBrains Mono` | `14px` / `16px` | `600` | `1.2` | `0` | Células de reps, `+kg`, RPE/RIR |
| `micro-label` | `Inter` | `11px` / `11px` | `600` | `1.2` | `+0.06em` | Cabeçalhos UPPERCASE de telemetria |

### 2.4 Densidade Visual Dual-Context, Espaçamento e Componentes-Chave

| Dimensão | Desktop — Modo Planejamento (`>= 1024px`) | Mobile PWA — Modo Treino (`< 768px`) |
| :--- | :--- | :--- |
| **Filosofia** | Alta densidade informacional limpa (visão panorâmica sem rolagem excessiva) | Ergonomia de uma mão + legibilidade sob sol forte |
| **Grid & Padding** | 12 colunas, gap `16px`, padding de card `16px`, sidebar `240px` (colapsável para `64px`) | 1 coluna, margem lateral `16px`, padding de card `14px–16px`, controles críticos no **terço inferior (zona do polegar)** |
| **Altura de Controles** | Botões `36px`, inputs `36px`, linhas de tabela `40px–44px` | Alvos de toque mínimos **`48×48px`**; CTA principal e steppers **`56px`** |
| **Raios de Borda** | Cards `10px` (`rounded-lg`), Inputs/Botões `8px`, Badges `6px` | Cards `12px`, Bottom Sheet `20px` topo, Botões primários `12px` |
| **Contraste sob Sol** | Padrão WCAG AA (`>= 4.5:1`) | Alvo WCAG AAA (`>= 7:1`) em valores de série/timer + botão rápido **"Modo Sol"** (`.outdoor-contrast`) |

#### Padrão Visual dos Componentes de Telemetria (Regras Fixas)

1. **Barra de Desgaste com Limiar (Axis Fatigue Bar):**
   - Altura `8px` (desktop) / `10px` (mobile), trilho `#1E2633`.
   - Preenchimento usa a cor do eixo (`muscular`, `articular` ou `neural`) até 80% do teto; trecho entre 80%–100% ganha borda/ponta em `--status-warning` (`#F59E0B`); acima de 100% muda a porção excedente para `--status-overload` (`#EF4444`) com padrão listrado diagonal (acessível para daltonismo).
   - Marcadores verticais finos (`2px`) sobre o trilho indicam `MEV`, `MAV` e `MRV` (quando aplicável a volume) ou `Teto Seguro` (80%) e `Limite Crítico` (100%).
2. **Semáforo Sempre Redundante (Cor + Ícone + Texto):**
   - `Seguro`: `CheckCircle2` + `#22C55E` + rótulo `"Seguro"`
   - `Atenção`: `AlertTriangle` + `#F59E0B` + rótulo `"Atenção"`
   - `Sobrecarga`: `OctagonAlert` + `#EF4444` + rótulo `"Sobrecarga"`
3. **Card de Alerta Acionável (Quick-Fix Alert Card):**
   - Borda esquerda espessa `3px` na cor do semáforo (`warning` ou `overload`), fundo tintado suave, título objetivo em 1 linha, explicação fisiológica em 1 linha, e **no máximo 2 botões de ação rápida** no rodapé (ex.: `[Mover para 1º]` `[Ignorar]`).

---

## 3. Arquitetura de Informação e Navegação Dual-Context

A plataforma adapta a hierarquia de navegação ao contexto físico de uso: no **Desktop**, prioriza planejamento, periodização e análise; no **Mobile PWA**, prioriza acesso em 1 toque ao treino do dia e registro ultrarrápido.

### 3.1 Mapa de Rotas (Next.js App Router)

| Rota | Tela | Prioridade Desktop | Prioridade Mobile PWA |
| :--- | :--- | :--- | :--- |
| `/onboarding` | Wizard Inicial (Perfil, MEV/MAV/MRV, 7 Regiões) | Primeira execução | Primeira execução |
| `/` | Dashboard "Hoje" (Prontidão, Próximo Treino, Resumo Semanal) | Sidebar #1 | Bottom Nav #1 |
| `/builder` e `/builder/[id]` | Montador de Rotinas + Analisador em Tempo Real | Sidebar #2 (Principal) | Bottom Nav #2 |
| `/workout/today` e `/workout/[sessionId]` | Modo Treino ao Vivo (Check-in → Séries → Timers → Pós) | Botão no Header / Home | **Botão Central Elevado (FAB)** |
| `/periodization` | Periodização (Macrociclo, Mesociclos, Semanas) | Sidebar #3 | Menu "Mais" / Atalho na Home |
| `/skills` | Árvore de Habilidades Interativa (Skill Tree) | Sidebar #4 | Bottom Nav #4 |
| `/analytics` | Analytics & Calibração Pessoal | Sidebar #5 | Bottom Nav #5 |
| `/exercises` | Biblioteca de Exercícios & Overrides Avançados | Sidebar #6 | Menu "Mais" / Modal no Montador |
| `/profile` | Perfil de Responsividade, 7 Regiões e Modo Avançado | Rodapé da Sidebar | Avatar no Top Header |

### 3.2 Estrutura de Navegação: Desktop vs. Mobile

- **Desktop (`>= 1024px`):**
  - **Sidebar Esquerda (`240px`, colapsável para `64px` via `[`):** Logo técnico no topo, 6 links primários com indicador ativo em barra vertical esquerda `#A3E635`, e card compacto do perfil no rodapé (mostrando badge do `responsiveness_style`, ex.: `LV-HI`, e acesso a `/profile`).
  - **Top Utility Bar (`52px`):** Breadcrumb contextual + Pill do Mesociclo Ativo (`Bloco Força • Sem 3/6`) + Indicador de Sync (`Sincronizado` / `Offline`) + botão secundário `Iniciar Treino Hoje`.
- **Mobile PWA (`< 768px`):**
  - **Top Header Compacto (`52px`, ocultado durante execução ativa no Modo Treino):** Título curto, indicador de status Offline/Sync, ícone "Modo Sol" (alto contraste) e avatar para `/profile` + menu secundário (`/periodization`, `/exercises`).
  - **Bottom Navigation Bar (`64px + env(safe-area-inset-bottom)`):**
    - `[Hoje]` • `[Rotinas]` • **`[ ▶ TREINAR ]` (Pill central elevada em Volt Lime `#A3E635`; muda para pulso âmbar `"CONTINUAR"` se houver sessão pausada)** • `[Skills]` • `[Analytics]`.

### 3.3 Fluxo de Usuário Integrado (Mermaid)

```mermaid
flowchart TD
    Start["Acesso Inicial"] --> HasProfile{"Perfil configurado?"}
    HasProfile -->|"Não"| T1["Tela 1: Onboarding e Perfil (responsiveness_style, MEV/MAV/MRV, 7 regiões)"]
    HasProfile -->|"Sim"| Context{"Dispositivo / Contexto"}

    T1 --> Context

    Context -->|"Desktop: Planejar"| T4["Tela 4: Periodização (Macrociclo e Mesociclos)"]
    Context -->|"Desktop: Montar"| T2["Tela 2: Montador de Rotinas (Analisador 3 Eixos, SFR e Quick Fix)"]
    Context -->|"Desktop: Progressão"| T5["Tela 5: Skill Tree (Pré-requisitos e Foco Atual)"]
    Context -->|"Mobile PWA: Treinar"| T3A["Tela 3A: Check-in Pré-Treino 10s (Sono, Energia, Dor Articular)"]

    T4 -->|"Abrir semana/dia"| T2
    T5 -->|"Vincular Skill ao Treino"| T2
    T2 -->|"Salvar Template e Sync"| T3A

    T3A --> AutoReg{"Índice R_pre (0-100) e Dor Articular"}
    AutoReg -->|"Verde: R_pre >= 75 e dor <= 2"| T3B["Tela 3B: Execução ao Vivo (Séries, Timer Descanso, Timer Isométrico)"]
    AutoReg -->|"Amarela / Laranja / Vermelha"| Adjust["Auto-regulação por Zona (Amarela +0.5 RIR | Laranja -1 série e RIR >= 2 | Vermelha Deload/Pré-hab)"]
    Adjust --> T3B

    T3B -->|"Offline-First (IndexedDB)"| T3C["Tela 3C: Feedback Pós-Treino 15s (sRPE, Qualidade, Dor Articular)"]
    T3C -->|"Sync Background"| T6["Tela 6: Analytics e Calibração (Volume vs MEV/MAV/MRV, Estímulo vs Fadiga)"]

    T6 -->|"Auto-desbloqueio via SetLogs"| T5
    T6 -->|"Recalibrar MEV/MAV/MRV e Sensibilidade"| T1
    T6 -->|"Sugestão de Deload"| T4
```

---

## 4. Especificação Completa e Wireframes das 6 Telas Principais

---

### Tela 1: Onboarding & Perfil de Responsividade

**Rotas:** `/onboarding` (wizard guiado em 4 etapas) e `/profile` (painel em abas permanente para edição contínua + Modo Avançado).  
**Objetivo:** Capturar a individualidade do atleta ("Training Fingerprint") em menos de 2 minutos usando presets inteligentes, permitindo ajuste fino opcional sem intimidar o usuário iniciante.

#### Wireframe Estruturado — Desktop (`/profile` e `/onboarding`)

```text
+---------------------------------------------------------------------------------------------------+
| [SIDEBAR]  |  PERFIL DE RESPONSIVIDADE & DESGASTE           [Restaurar Presets]  [Salvar Perfil]  |
|  Hoje      +--------------------------------------------------------------------------------------+
|  Rotinas   |  [1. Estilo & Base]   [2. Marcos MEV/MAV/MRV]   [3. Mapa Articular]   [4. Avançado]  |
|  Periodiz. +--------------------------------------------------------------------------------------+
|  Skills    |                                                                                      |
|  Analytics |  ESTILO DE RESPONSIVIDADE DOMINANTE (responsiveness_style)                           |
|  Exercíc.  |  +--------------------+ +--------------------+ +--------------------+ +------------+ |
| >Perfil    |  | [*] low_vol_high_  | | [ ] moderate_      | | [ ] high_vol_      | | [ ] high_  | |
|            |  |     int            | |     hybrid         | |     controlled     | | freq_skill | |
|            |  | Baixo Vol / Alta   | | Volume Moderado /  | | Alto Vol / Esforço | | Alta Freq  | |
|            |  | Intensidade        | | Híbrido            | | Controlado         | | Skill-First| |
|            |  | 6-10 ser • RPE 8.5+| | 10-16 ser • RPE 8  | | 16-22 ser • RIR 2-3| | Freq 4-6x  | |
|            |  +--------------------+ +--------------------+ +--------------------+ +------------+ |
|            |                                                                                      |
|            |  +----------------------------------------+  +-------------------------------------+ |
|            |  | MARCOS SEMANAIS (MEV/MAV_low-high/MRV) |  | MAPA DE SENSIBILIDADE ARTICULAR     | |
|            |  |                                        |  |                                     | |
|            |  | horizontal_push  (Empurrar Horizontal) |  |       (o) shoulder [Normal 1.00x]   | |
|            |  |  MEV 6   MAV 8–11   MRV 14             |  |      / | \ scapula [Normal 1.00x]   | |
|            |  |  |---[====|====]----|----              |  |   (•)  |  (•) elbow [Sensív. 1.25x] | |
|            |  |                                        |  |   (!)  |  (!) distal_biceps [1.50x] | |
|            |  | vertical_pull    (Puxar Vertical)      |  |  (•)  / \  (•) wrist [Sensív. 1.25x]| |
|            |  |  MEV 8   MAV 10–14  MRV 16             |  |      |   | lower_back [Normal 1.00x]| |
|            |  |  |-----[====|====]--|----              |  |     (+) (+) knee [Resil. 0.85x]     | |
|            |  |  mobility_prehab: [45 min/sem] (s/MRV) |  |                                     | |
|            |  +----------------------------------------+  +-------------------------------------+ |
|            |                                                                                      |
|            |  +---------------------------------------------------------------------------------+ |
|            |  | [ON/OFF] MODO AVANÇADO: Ajuste Fino de Coeficientes por Exercício               | |
|            |  | Motor pré-calibrado ativo. Ative para sobrescrever muscular/articular/neural.   | |
|            |  +---------------------------------------------------------------------------------+ |
+---------------------------------------------------------------------------------------------------+
```

#### Wireframe Estruturado — Mobile (`/onboarding` Passo 4: Mapa Articular)

```text
+-----------------------------------+
|  < Voltar   Etapa 4 de 4    Pular |
|  [=======================-------] |
+-----------------------------------+
|  Sensibilidade Articular          |
|  Toque nas regiões mais sensíveis |
|  para multiplicar o custo e       |
|  antecipar alertas de sobrecarga. |
|                                   |
|           [ SILHUETA SVG ]        |
|             (o) Ombro             |
|            /  |  \                |
|         (•)   |   (•) Cotovelo    |
|         (!)   |   (!) Bíc. Distal |
|        (•)   / \   (•) Punho      |
|             |   |   Lombar        |
|            (+) (+)  Joelho        |
|                                   |
|  +-------------------------------+|
|  | Bíceps Distal  [Proteg. 1.50x]||
|  | Punhos         [Sensív. 1.25x]||
|  | Cotovelos      [Sensív. 1.25x]||
|  | Ombros         [Normal  1.00x]||
|  | Joelhos        [Resil.  0.85x]||
|  +-------------------------------+|
|                                   |
|  +-------------------------------+|
|  |    [ CONCLUIR CONFIGURAÇÃO ]  ||
|  +-------------------------------+|
+-----------------------------------+
```

#### Especificação Detalhada de Componentes e Regras

1. **Dados Base & Preferência de Esforço:**
   - `bodyweight_kg` (input numérico `tabular-nums`, ex.: `74.5 kg`), nível de experiência tendínea (`trainingAgeTier`: `beginner` / `intermediate` / `advanced`), escala preferida de esforço (`RIR 0–4` vs. `RPE 6.0–10.0` — ambos sempre visíveis como equivalência sutil, mas o escolhido vira o controle primário no Modo Treino), e checkboxes de equipamento disponível (`availableEquipment`, usado para filtrar sugestões de Quick Fix).
2. **Seletor de `responsiveness_style` (4 Cards):**
   - Cada card exibe: chave/título, faixa de séries semanais/padrão, zona típica de RPE/RIR, mini-gráfico de perfil (Volume vs. Intensidade vs. Frequência).
   - **Regra:** Ao trocar o estilo, exibir diálogo/banner discreto `"Aplicar presets de MEV/MAV/MRV para <estilo>?"` para não sobrescrever calibrações manuais do usuário sem confirmação.
3. **Sliders de `MEV` / `MAV_low–MAV_high` / `MRV` por `movement_pattern`:**
   - 6 linhas de carga com faixa `{ MEV, MAV_low, MAV_high, MRV }` em séries efetivas semanais (`horizontal_push`, `vertical_push`, `horizontal_pull`, `vertical_pull`, `legs`, `core_compression`), mais 1 linha dedicada para `mobility_prehab` em **minutos semanais (`min/sem`) sem teto `MRV`** (ex.: meta `30–60 min/sem`, apenas mínimo recomendado).
   - Range slider sincronizado para os 6 padrões de carga (restrição rígida `0 <= MEV <= MAV_low <= MAV_high <= MRV <= 30`):
     - Zona `0 -> MEV`: cinza neutro (manutenção);
     - Zona `MEV -> MAV_low`: azul suave (estímulo mínimo efetivo);
     - Zona `MAV_low -> MAV_high`: verde-teal suave (faixa ótima adaptativa);
     - Zona `MAV_high -> MRV`: âmbar suave (overreaching funcional);
     - Zona `> MRV`: vermelho sutil (risco de sobrecarga).
   - No Mobile, cada linha oferece steppers `-`/`+` (evita frustração tátil ao arrastar múltiplas alças juntas).
4. **Mapa Clicável de Sensibilidade Articular (7 Regiões Canônicas):**
   - SVG anatômico limpo (estilo blueprint técnico sobre `#11151B`) com 7 hotspots interativos (`>= 44×44px` de área de toque no mobile) sincronizados bidirecionalmente com a lista das 7 regiões (`wrist`, `elbow`, `distal_biceps`, `shoulder`, `scapula`, `lower_back`, `knee`).
   - O multiplicador `S_user[j]` incide diretamente **uma única vez sobre o custo articular calculado** (`> 1.0` = mais sensível, evitando dupla penalização com o teto). Cada toque cicla (ou abre seletor segmentado com 4 níveis canônicos):
     - **Resiliente (`resilient`, `0.85×`)** — ponto verde-ciano `#2DD4BF`, `-15%` no custo articular efetivo (alta tolerância tendínea histórica);
     - **Normal (`normal`, `1.00×`)** — ponto cinza `#68768A`, multiplicador neutro padrão;
     - **Sensível (`sensitive`, `1.25×`)** — ponto âmbar `#F59E0B`, `+25%` no custo articular (equivale a `-20%` de margem antes do teto);
     - **Protegida / Crítica (`protected`, `1.50×`)** — ponto vermelho `#EF4444` com anel externo, `+50%` no custo articular (equivale a `-33%` de margem) e prioriza alertas de proteção no Montador.
5. **Toggle de Modo Avançado (Ajuste de Coeficientes por Exercício):**
   - Desligado por padrão (`advanced_fatigue_mode = false`).
   - Quando ligado: exibe tabela pesquisável da biblioteca de exercícios permitindo sobrescrever `muscular` (`0.0–2.0`), `neural` (`0.0–2.0`) e cada uma das 7 regiões `articular` (`0.0–2.0`), exibindo badge `Override` ao lado dos valores modificados e ação `[Resetar padrão]` individual ou global. Também libera o ícone de engrenagem direto nos cards do Montador (Tela 2).

---

### Tela 2: Montador de Rotinas com Analisador de Desgaste em Tempo Real

**Rotas:** `/builder` e `/builder/[templateId]`.  
**Objetivo:** Permitir montar sessões e semanas de treino enxergando instantaneamente o custo real em `muscular`, `articular` (por região) e `neural`, a eficiência (`SFR`) e alertas acionáveis de conflito ou ordem inadequada.

#### Wireframe Estruturado — Desktop (Split View `62% / 38%`)

```text
+---------------------------------------------------------------------------------------------------+
| [NAV] | Split: [SA / BA v]  Rotina: "Mesociclo Força — Sem 3"          [Salvar]  [Iniciar Hoje >] |
|       | Dias: [Seg: SA*] [Ter: BA] [Qua: Off] [Qui: SA] [Sex: BA] [Sáb: Legs] [Dom: Off]          |
+-------+-------------------------------------------------+-----------------------------------------+
|       | SESSÃO: SEGUNDA — STRAIGHT-ARM (SA)             | ANALISADOR EM TEMPO REAL                |
|       | [+ Adicionar Exercício]   [Auto-ordenar SNC]    | Escopo: (•) Sessão Atual  ( ) Semana    |
|       |                                                 +-----------------------------------------+
|       | +---------------------------------------------+ | EFICIÊNCIA (SFR)                        |
|       | | :: 1. Straddle Planche Hold   [SA] [FOCO]   | |  0.86 [Sustentável] Estím 16.4 / Fad 19 |
|       | |    horizontal_push • Descanso: 3:30         | +-----------------------------------------+
|       | |    [5] x [8s]  [Adv.Tuck v]  [@RIR 2 v]     | | 3 EIXOS DE DESGASTE                     |
|       | |    MUS 42% | ART 86% (!) | SNC 74% SFR 0.84 | |  MUS Muscular   [=======---]  64/100    |
|       | +---------------------------------------------+ |  ART Articular  [=========!]  92/100 !  |
|       |                                                 |  SNC Neural     [========--]  78/100    |
|       | +---------------------------------------------+ +-----------------------------------------+
|       | | :: 2. Adv. Tuck Front Lever   [SA]          | | CARGA ARTICULAR (7 REGIÕES)             |
|       | |    horizontal_pull • Descanso: 3:00         | |  [Mini SVG]  distal_biceps [======!] 94%|
|       | |    [4] x [10s] [Sem elást v] [@RIR 2 v]     | |              wrist         [=====! ] 84%|
|       | |    MUS 38% | ART 71%     | SNC 65% SFR 0.92 | |              shoulder      [====---] 68%|
|       | +---------------------------------------------+ |              elbow         [====---] 61%|
|       |                                                 |              scapula       [===----] 45%|
|       | +---------------------------------------------+ |              lower_back    [=------] 18%|
|       | | :: 3. Weighted Ring Dips      [BA]          | |              knee          [-------]  4%|
|       | |    vertical_push • Descanso: 2:30           | +-----------------------------------------+
|       | |    [4] x [6r]  [+25.0 kg]    [@RIR 0 v] (!) | | ALERTAS ATIVOS (2)                      |
|       | |    MUS 78% | ART 54%     | SNC 88% SFR 0.61!| | +-------------------------------------+ |
|       | +---------------------------------------------+ | |! [SOBRECARGA] Bíceps Distal (94%)   | |
|       |                                                 | |  Seu perfil marca distal_biceps     | |
|       | +---------------------------------------------+ | |  como Protegida (1.50x). 9 sér. SA. | |
|       | | :: 4. Ring Face Pulls         [BA] [Pré-hab]| | |  [Reduzir 1 série SA] [Trocar p/ BA]| |
|       | |    mobility_prehab • Descanso: 1:15         | | +-------------------------------------+ |
|       | |    [3] x [15r] [Tempo 2-1-2] [@RIR 3 v]     | | |! [ATENÇÃO] RIR 0 em Dips (SFR 0.61) | |
|       | |    MUS 28% | ART 12%     | SNC 15% SFR 1.08 | | |  RIR 0 eleva drasticamente o SNC.   | |
|       | +---------------------------------------------+ | |  [Ajustar p/ RIR 1-2]   [Ignorar]   | |
|       |                                                 | +-------------------------------------+ |
+-------+-------------------------------------------------+-----------------------------------------+
```

#### Wireframe Estruturado — Mobile (Lista + Pílula Fixa + Bottom Sheet)

```text
+-----------------------------------+      +-----------------------------------+
|  < Rotinas   Seg: SA     [Salvar] |      |  ========= (Arraste p/ fechar)    |
|  [Seg*][Ter][Qua][Qui][Sex][Sáb]  |      |  ANALISADOR   (•) Sessão ( ) Sem  |
+-----------------------------------+      +-----------------------------------+
|  +-------------------------------+|      |  SFR 0.86 [Sustentável]           |
|  | 1. Straddle Planche  [SA] [⋮] ||      |  MUS [======----] 64%             |
|  | 5×8s • Adv.Tuck • RIR 2       ||      |  ART [=========!] 92% Sobrecarga  |
|  | MUS 42 • ART 86! • SNC 74     ||      |  SNC [=======---] 78% Atenção     |
|  +-------------------------------+|      +-----------------------------------+
|  +-------------------------------+|      |  ALERTAS (2)                      |
|  | 2. Adv. Tuck FL      [SA] [⋮] ||      |  +-------------------------------+|
|  | 4×10s • RIR 2 • Rest 3:00     ||      |  |! Bíceps Distal em 94% (1.50x) ||
|  | MUS 38 • ART 71 • SNC 65      ||      |  |  [Reduzir 1 série SA]         ||
|  +-------------------------------+|      |  +-------------------------------+|
|  +-------------------------------+|      |  CARGA POR ARTICULAÇÃO            |
|  | 3. Weighted Dips     [BA] [⋮] ||      |  distal_biceps  [========!] 94%   |
|  | 4×6 • +25kg • RIR 0 (SFR 0.61)||      |  wrist          [=======! ] 84%   |
|  +-------------------------------+|      |  shoulder       [=====----] 68%   |
|  [ + Adicionar Exercício ]        |      |  (Ver todas as 7 regiões v)       |
+-----------------------------------+      +-----------------------------------+
| ^ MUS 64% | ART 92%! | SNC 78%    |  <-- Pílula Sticky (toque abre Sheet ->)
|   SFR 0.86 • [2 alertas]          |
+-----------------------------------+
```

#### Especificação Detalhada de Componentes e Regras

1. **Recálculo Instantâneo (Zero Latência):**
   - Toda edição de séries, `reps`, `hold_seconds`, `tempo`, `added_weight_kg`, `band_assistance`, `leverage_level`, `rpe`/`rir` ou reordenação executa o `FatigueEngine` localmente no browser (`< 5ms`), atualizando barras, SFR, mapa articular e alertas em tempo real.
2. **Cards de Exercício na Lista:**
   - **Drag-and-drop acessível:** handle `GripVertical` + ações de teclado/menu (`Mover para cima`, `Mover para baixo`, `Duplicar`, `Trocar exercício`, `Remover`).
   - **Badges obrigatórios:** `arm_type` (`SA`, `BA`, `EXP`, `BAL`), `movement_pattern` e badge `FOCO` caso o exercício esteja vinculado a uma skill em foco na Tela 5.
   - **Seletor de Métrica Adaptativo:** exercícios isométricos exibem `hold_seconds` e `leverage_level`/`band_assistance`; exercícios dinâmicos exibem `reps`, `tempo` (opcional) e `added_weight_kg`/`band_assistance`.
   - **Modo Avançado (se ativo no perfil):** ícone `SlidersHorizontal` no card abre popover de ajuste dos coeficientes daquele exercício com preview ao vivo do impacto no painel lateral.
3. **Painel Analisador (Desktop Sticky / Mobile Bottom Sheet):**
   - **Alternador `Sessão Atual` vs. `Semana Completa`:**
     - Em `Sessão Atual`: mede orçamento de sessão, ordem dos exercícios, conflito imediato e SFR da sessão.
     - Em `Semana Completa`: agrega todos os dias da semana, compara séries efetivas por `movement_pattern` contra `MEV / MAV_low–MAV_high / MRV` individuais e detecta conflitos de espaçamento (ex.: `straight_arm` em dias consecutivos sem 48h de recuperação).
   - **Indicador SFR (Stimulus-to-Fatigue Ratio — ancorado em `RIR 2.0 → SFR 1.00`):**
     - Score numérico tabular + classificação em 4 faixas semânticas (alinhadas ao motor `01` Seção 2.2), sempre com cor + ícone + rótulo + tooltip explicativo:
       - **`≥ 1.00` — Excelente** (Verde `--status-safe-ink` `#4ADE80`): alto estímulo útil para desgaste controlado.
       - **`0.80–0.99` — Sustentável** (Ciano `--arm-bal-ink` `#38BDF8`): relação saudável para blocos de força/skill.
       - **`0.65–0.79` — Custo Elevado** (Âmbar `--status-warning-ink` `#FBBF24`; dispara alerta `LOW_SFR_WARNING` quando `< 0.72`).
       - **`< 0.65` — Crítico** (Vermelho `--status-overload-ink` `#F87171`): excesso de fadiga lixo/neural para ganho marginal.
   - **Mapa/Lista das 7 Regiões Articulares:**
     - Ordenado automaticamente da maior carga percentual para a menor (no mobile mostra Top 4 com expand para 7; no desktop mostra todas as 7 + mini-silhueta SVG colorida pelo semáforo).
     - Regiões com modificador de sensibilidade pessoal exibem ícone de escudo com tooltip (ex.: `Sensibilidade Protegida 1.50× aplicada — +50% custo / -33% margem`).
   - **Cards de Alerta com Botão de Correção Rápida (Quick Fix):**
     - Suporta ações determinísticas em 1 clique mapeadas aos códigos canônicos de `QuickFixAction`:
       - `Mover para o início da sessão` (`REORDER_EXERCISE_FIRST`, quando skill/SA/explosivo está após fadiga);
       - `Ajustar acessórios para RIR 2` (`CAP_ACCESSORIES_RIR` / `INCREASE_RIR`, quando há excesso de `RPE >= 9.5`);
       - `Reduzir 1 série` (`REDUCE_SETS`, quando ultrapassa teto articular ou `MRV`);
       - `Espaçar sessão SA (+1 dia)` (`SHIFT_SESSION_DAY`, no modo semana, sugere permuta de dia);
       - `Sugerir substituto com menor estresse em <região>` (`SWAP_EXERCISE`, abre drawer filtrado pelo mesmo `movement_pattern` com menor coeficiente naquela articulação).
     - Toda ação Quick Fix dispara **Toast com `[Desfazer]` (6 segundos)** e destaca o card modificado com borda animada breve.

---

### Tela 3: Modo Treino ao Vivo (Mobile-First, Ergonomia de Uma Mão)

**Rotas:** `/workout/today` e `/workout/[sessionId]`.  
**Objetivo:** Máxima velocidade e zero atrito durante o treino real perto da barra ou argolas, operável com um único polegar, tolerante a 100% offline, com *Screen Wake Lock* ativo e timers projetados para leitura à distância.

#### Wireframe Estruturado — Mobile (Fluxo em 3 Fases + Timer Isométrico)

```text
[FASE A: CHECK-IN 10s]                 [FASE B: EXECUÇÃO AO VIVO]             [TIMER ISOMÉTRICO FULL-SCREEN]
+-----------------------------------+  +-----------------------------------+  +-----------------------------------+
|  CHECK-IN PRÉ-TREINO       [Pular]|  | [X] Seg: SA   24:18  [☀] [●Sync] |  |  Adv. Tuck Front Lever  [Fechar] |
|  Segunda — Straight-Arm (SA)      |  |  Ex 2/4 • [====------] 45%        |  |  Série 3 de 4 • Alvo: 12s         |
+-----------------------------------+  +-----------------------------------+  +-----------------------------------+
|  SONO (1-10)                   [7]|  | Adv. Tuck Front Lever   [SA] [i]  |  |                                   |
|  [1][2][3][4][5][6][7*][8][9][10] |  | Meta: 4×10-12s @RIR 2 • Rest 3:00 |  |           [ HOLD ATIVO ]          |
|                                   |  | Última: 12s, 11s, 10s, 10s @RIR 2 |  |                                   |
|  ENERGIA / PRONTIDÃO           [5]|  +-----------------------------------+  |             00:11.8               |
|  [1][2][3][4][5*][6][7][8][9][10] |  | # | Última | Mod    | Seg  | RIR  |  |                                   |
|                                   |  | 1 | 12s R2 | Livre  | 12s  | 2 ✓  |  |      [=================---]       |
|  INCÔMODO ARTICULAR HOJE?         |  | 2 | 11s R2 | Livre  | 12s  | 2 ✓  |  |          Alvo 12s (+bip)          |
|  [Nenhum] [Punho] [Cotovelo 5/10!]|  |>3 | 10s R2 | Livre  |[10s] |[2]   |  |                                   |
|  [Bíc.Dist] [Ombro] [Escáp] [...] |  | 4 | 10s R2 | Livre  | 10s  | 2    |  |  Preparação: 5s | Bip a cada 5s   |
+-----------------------------------+  +-----------------------------------+  +-----------------------------------+
| ! AUTO-REGULAÇÃO [ZONA LARANJA]     |  | DOCK DO POLEGAR (SÉRIE 3 ATIVA)   |  |                                   |
|   R_pre 48/100 • Cotovelo 5/10.     |  |  Segundos: [-]  10s  [+] [⏱ ISO] |  |                                   |
|   Reduzir 1 série e travar RIR>=2?  |  |  Carga/Mod: [Livre] [+kg] [Elást] |  |  +-----------------------------+  |
|   [Aplicar Ajuste] [Manter Plano] |  |  RIR: [4] [3] [2*] [1] [0!]       |  |  |                             |  |
+-----------------------------------+  +-----------------------------------+  |  |     PARAR E REGISTRAR       |  |
|  +-------------------------------+|  | DESC: 02:48 [-15s] [+30s] [Pular] |  |  |        (TOQUE AMPLO)        |  |
|  |     [ INICIAR TREINO ]        ||  | +-------------------------------+ |  |  +-----------------------------+  |
|  +-------------------------------+|  | |    [ ✓ CONCLUIR SÉRIE 3 ]    | |  +-----------------------------------+
+-----------------------------------+  +-----------------------------------+
```

```text
[FASE C: FEEDBACK PÓS-TREINO 15s]              [DESKTOP — VISÃO HOME GYM (1280px+)]
+-----------------------------------+          +-------------------------------------------------------------------+
|  TREINO CONCLUÍDO! • 54 min       |          | Seg: SA • 24:18   [Wake Lock ON] [Sincronizado]  [Finalizar]      |
|  +1 PR Isométrico • Skill +12%    |          +------------------------+------------------------------------------+
+-----------------------------------+          | EXERCÍCIOS (2/4)       | SÉRIE 3/4 — ADV. TUCK FRONT LEVER [SA]   |
|  DESGASTE REAL VS. PLANEJADO      |          | ✓ 1. Straddle Planche  | Última: 10s @RIR 2 • Descanso: 3:00      |
|  MUS 62% (plan 64%)  [Seguro]     |          | > 2. Adv. Tuck FL (2/4)|                                          |
|  ART 81% (plan 86%)  [Atenção]    |          | ○ 3. Weighted Dips     | [Tabela de séries editável à esquerda]   |
|  SNC 70% (plan 74%)  [Seguro]     |          | ○ 4. Ring Face Pulls   | [Timer Descanso / Isométrico gigante     |
+-----------------------------------+          |                        |  fixo à direita + botão Concluir Série]  |
|  sRPE DA SESSÃO (Esforço Global)  |          +------------------------+------------------------------------------+
|  [5] [6] [7] [8*] [9] [10]        |
|                                   |
|  QUALIDADE TÉCNICA                |
|  [1] [2] [3] [4*] [5] (Limpa)     |
|                                   |
|  DOR ARTICULAR PÓS-TREINO?        |
|  [Sem dor*] [Punho] [Cotov] [...] |
+-----------------------------------+
|  +-------------------------------+|
|  |  [ FINALIZAR E SALVAR ]       ||
|  +-------------------------------+|
+-----------------------------------+
```

#### Especificação Detalhada de Componentes e Regras

1. **Fase A — Check-in Pré-Treino (Meta: <= 10 segundos):**
   - Sempre opcional (botão `[Pular]` visível no canto superior direito).
   - 3 controles de 1 toque: Sono (`1–10`), Energia (`1–10`) e Chips das 7 regiões articulares (`wrist`, `elbow`, `distal_biceps`, `shoulder`, `scapula`, `lower_back`, `knee`) — tocar numa região abre mini-slider `1–10` de dor.
   - **Auto-regulação proativa por `R_pre` (`0–100`) — 4 Zonas Canônicas (`01` Seção 5.1):** o card de prontidão exibe o índice calculado `R_pre` e o badge da zona ativa, oferecendo ajuste aplicável em 1 toque:
     - **Verde (`green`):** `R_pre >= 75` e dor máxima `<= 2/10` → Sem alteração; libera execução integral do plano.
     - **Amarela (`yellow`):** `R_pre 55–74` ou dor `3–4/10` → Card âmbar leve: sugere elevar `+0.5 RIR` nos compostos e monitorar a articulação reportada.
     - **Laranja (`orange`):** `R_pre 35–54` ou dor `5–6/10` → Card laranja destacado: sugere auto-regulação moderada (`-1 série` / `-20%` nos exercícios que estressam a região dolorida e travar `RIR >= 2`).
     - **Vermelha (`red`):** `R_pre < 35` ou dor `>= 7/10` → Card vermelho de proteção: recomenda substituir a sessão por bloco de recuperação/`mobility_prehab` ou antecipar deload, mantendo botão secundário `"Assumir risco e manter plano"`.
2. **Fase B — Ergonomia de Uma Mão & Pré-Preenchimento Inteligente:**
   - **Zona do Polegar:** todos os controles recorrentes (steppers, seletor de RIR/RPE, abrir timer isométrico, controles do timer de descanso e CTA `Concluir Série`) ficam ancorados nos `260px` inferiores da tela.
   - **Pré-preenchimento com a última sessão:** cada série já vem preenchida com os valores reais do último treino daquele exercício (mostrados em coluna `Última` como referência + pré-carregados nos inputs editáveis). Se o atleta repetir exatamente ou subir `+1 rep`/`+1s`/`+2.5kg`, gasta 1 ou 2 toques.
   - **Seletores Rápidos por Tipo de Métrica:**
     - `reps`: botões `-1` / `+1` (`48×48px`) + teclado numérico rápido ao tocar no número.
     - `hold_seconds`: botões `-1s` / `+1s` + botão dedicado `[⏱ ISO]` que abre o Timer Isométrico.
     - `added_weight_kg`: chips de incremento configurável (`-2.5`, `+2.5`, `+5.0 kg`) + toggle `+kg` / `Elástico` (`band_assistance`: `none` `0kg`, `extra_light` `-5kg`, `light` `-10kg`, `medium` `-18kg`, `heavy` `-28kg`, `extra_heavy` `-40kg`, `custom`) / `Alavanca` (`leverage_level`).
     - `rpe` / `rir`: barra segmentada de 5 botões grandes (`RIR 4` a `RIR 0` ou `RPE 6` a `RPE 10`, com passo `0.5` via toque longo/ajuste fino). Selecionar `RIR 0 / RPE 10` exibe micro-badge discreta `+SNC` para reforçar consciência de custo neural.
   - **Edição Rápida em Movimento:** botão `+ Adicionar Série`, menu `⋮` no exercício para `Substituir exercício (equipamento ocupado)`, `Adicionar nota técnica` ou `Definir tempo (ex.: 3-1-1-0)`.
3. **Timer de Descanso Inteligente:**
   - Inicia automaticamente ao tocar `[✓ Concluir Série]`.
   - Duração padrão derivada do perfil do exercício (`3:00–5:00` para `straight_arm`, `explosive` e compostos neurais `<= 5 reps`; `1:30–2:00` para acessórios `bent_arm` de hipertrofia; `0:45–1:00` para `mobility_prehab`).
   - Permanece como **barra compacta persistente** logo acima do CTA principal (não bloqueia edição da próxima série nem navegação entre exercícios).
   - Alerta suave aos `0:10` restantes e alerta final aos `0:00` (Web Audio API + vibração `navigator.vibrate([120, 60, 120])`, sem pausar reprodutores de música externos).
4. **Timer Isométrico com Contagem de Entrada (Hands-Free):**
   - Projetado para o atleta apoiar o celular no chão ou banco e olhar de relance a 1–2 metros de distância:
     - **Estágio 1 — Preparação (`countdown`, padrão `5s`, ajustável `3s/5s/8s/10s`):** tela âmbar escuro `#2A1F04`, número `96px` centralizado, bips agudos no `3`, `2`, `1` e bip duplo de início no `GO`.
     - **Estágio 2 — Hold Ativo:** tela verde-petróleo escuro (muda para verde brilhante sutil ao atingir a meta de segundos), cronômetro `00:00.0` em `JetBrains Mono 88px` com `tabular-nums`, barra de progresso até o alvo (ex.: `12s`), bip curto a cada intervalo configurável (`5s`) e bip distinto ao bater a meta.
     - **Botão de Parada Gigante:** toda a metade inferior da tela (`min-height: 180px`) é um único alvo `[PARAR E REGISTRAR]`, facilitando parar imediatamente após descer da barra/argolas.
     - **Estágio 3 — Registro:** injeta automaticamente os segundos arredondados (ex.: `12s`) na série atual e solicita apenas 1 toque de `RIR/RPE` + toggle opcional `Execução Limpa / Forma Parcial` (crítico para validação automática de Skill Tree).
5. **Screen Wake Lock & Offline-First:**
   - Solicita `navigator.wakeLock.request('screen')` automaticamente ao iniciar a sessão (re-adquirido em `visibilitychange`), com indicador discreto no header (`Tela ativa`).
   - Cada série concluída é gravada imediatamente no **IndexedDB** com UUID local e enfileirada para sincronização em background. Um treino inteiro pode ser iniciado, executado e concluído sem internet no parque.
6. **Fase C — Feedback Pós-Treino (Meta: <= 15 segundos):**
   - Mostra resumo comparativo (Desgaste Real vs. Planejado nos 3 eixos) e conquistas imediatas (PRs ou avanço de critério na Skill Tree).
   - Coleta `sRPE` (`1–10`), `qualidade_tecnica` (`1–5`) e eventual `dor_articular` nas 7 regiões, alimentando o algoritmo de calibração da Tela 6.

---

### Tela 4: Periodização de Longo Prazo

**Rotas:** `/periodization`.  
**Objetivo:** Dar visão estratégica de meses (Macrociclo), blocos focados (Mesociclos de 4–8 semanas) e progressão semana a semana (Microciclos), integrando foco do bloco, deloads planejados e alocação de treinos.

#### Wireframe Estruturado — Desktop (Timeline Macrociclo + Grade do Mesociclo Ativo)

```text
+---------------------------------------------------------------------------------------------------+
| [NAV] | MACROCICLO: "Temporada 2026 — Straddle FL + Pull-Up +40kg"     [+ Novo Mesociclo] [Editar]|
|       | Metas: [Skill: Straddle FL] [Força: Pull-Up +40kg] [Ombros +Hipertrofia]  • Sem 11 de 36  |
+-------+-------------------------------------------------------------------------------------------+
|       | TIMELINE DO MACROCICLO (Jan – Set 2026)                                                   |
|       | +---------------------+---------------------+---------------------+---------------------+ |
|       | | MESO 1 (Concluído)  | MESO 2 (ATIVO)    ▼ | MESO 3 (Planejado)  | MESO 4 (Planejado)  | |
|       | | Acúmulo / Hipertr.  | Força / Intensif.   | Aquisição de Skill  | Peaking / Teste PR  | |
|       | | 6 sem (5+1 Deload)  | 6 sem (5+1 Deload)  | 5 sem (4+1 Deload)  | 4 sem (3+1 Deload)  | |
|       | | [======//////]      | [====|---////]      | [----------////]    | [--------////]      | |
|       | +---------------------+---------------------+---------------------+---------------------+ |
|       |                              ^ Você está aqui (Sem 3/6)                                   |
|       |                                                                                           |
|       | MESOCICLO ATIVO: BLOCO 2 — FORÇA / INTENSIFICAÇÃO (Foco: RIR 1-2, Volume MEV->MAV)        |
|       | Regras ativas do motor: Teto Neural +10% | Volume Alvo 8-12 ser/padrão | Deload na Sem 6  |
|       | +-------------+-------------+-------------+-------------+-------------+-----------------+ |
|       | | SEM 1 (✓)   | SEM 2 (✓)   | SEM 3 (HOJE)| SEM 4       | SEM 5 (PICO)| SEM 6 (DELOAD)  | |
|       | | Alvo: MEV   | MEV -> MAV  | MAV         | MAV -> MRV  | Próx. MRV   | -45% Vol / RIR3 | |
|       | | Seg: SA ✓   | Seg: SA ✓   | Seg: SA ✓   | Seg: SA     | Seg: SA     | Seg: SA Leve    | |
|       | | Ter: BA ✓   | Ter: BA ✓   | Ter: BA [>] | Ter: BA     | Ter: BA     | Qua: BA Leve    | |
|       | | Qui: SA ✓   | Qui: SA ✓   | Qui: SA     | Qui: SA     | Qui: SA     | Sex: Mobilidade | |
|       | | Sex: BA ✓   | Sex: BA ✓   | Sex: BA     | Sex: BA     | Sex: BA     |                 | |
|       | | Sáb: Legs ✓ | Sáb: Legs ✓ | Sáb: Legs   | Sáb: Legs   | Sáb: Legs   |                 | |
|       | |-------------|-------------|-------------|-------------|-------------|-----------------| |
|       | | Fadiga: 68% | Fadiga: 76% | Fadiga: 84% | Proj: 91% ! | Proj: 96% ! | Recup: 42% ✓    | |
|       | | [Abrir]     | [Abrir]     | [Editar]    | [Editar]    | [Editar]    | [Config Deload] | |
|       | +-------------+-------------+-------------+-------------+-------------+-----------------+ |
|       |                                                                                           |
|       | ! ALERTA DE PERIODIZAÇÃO: Prontidão caiu 2 sessões seguidas na Sem 3.                     |
|       |   [Antecipar Deload p/ Sem 5]   [Reduzir 10% volume da Sem 4]   [Dispensar]               |
+-------+-------------------------------------------------------------------------------------------+
```

#### Wireframe Estruturado — Mobile (Carrossel de Blocos + Acordeão Semanal)

```text
+-----------------------------------+
|  Periodização        [+ Mesociclo]|
|  Temporada 2026 • Sem 11/36       |
+-----------------------------------+
|  < [MESO 1 ✓] [MESO 2: FORÇA*] >  |  <-- Carrossel horizontal de blocos
|  Bloco Força • Sem 3 de 6         |
|  [=======|---------////] Deload S6|
+-----------------------------------+
|  SEMANA 3 — ATUAL (MAV)      [v]  |
|  +-------------------------------+|
|  | Seg  Straight-Arm    [✓ 81%] ||
|  | Ter  Bent-Arm        [▶ Hoje]||
|  | Qua  Descanso / Pré-hab      ||
|  | Qui  Straight-Arm    [Plan.] ||
|  | Sex  Bent-Arm        [Plan.] ||
|  | Sáb  Membros Inf.    [Plan.] ||
|  +-------------------------------+|
|  Fadiga projetada: 84% [Atenção]  |
|  [Abrir Semana no Montador]       |
+-----------------------------------+
|  > SEMANA 4 — MAV -> MRV    91%!  |
|  > SEMANA 5 — PICO MRV      96%!  |
|  > SEMANA 6 — DELOAD       -45%   |
+-----------------------------------+
```

#### Especificação Detalhada de Componentes e Regras

1. **Hierarquia Clara (3 Níveis):**
   - **Macrociclo (6–12 meses):** título, intervalo de datas, até 3 metas estruturadas (vinculadas a um nó da Skill Tree, a uma marca de carga `+kg` ou a um foco hipertrófico).
   - **Mesociclos (4–8 semanas):** cards em timeline codificados por cor de foco (`Acúmulo/Hipertrofia`, `Força/Intensificação`, `Aquisição de Skill`, `Consolidação/Peaking`, `Deload/Ressensibilização`), sempre com legenda textual e barra de progresso + porção final hachurada indicando a semana de deload.
   - **Microciclos (Semanas):** grade horizontal no desktop (colunas `Sem 1..N`) e acordeão vertical no mobile, exibindo os dias alocados, status (`✓ Concluído`, `▶ Hoje`, `Planejado`), alvo de volume (`MEV`, `MAV`, `MRV`) e fadiga acumulada/projetada.
2. **Impacto Direto no Motor de Desgaste:**
   - Ao selecionar o foco do Mesociclo, o sistema exibe um resumo transparente dos parâmetros que o bloco injeta no Montador (ex.: *Aquisição de Skill* reduz teto de fadiga neural por série e exige `RIR >= 2` nos exercícios de skill; *Deload* aplica redução automática de `40–50%` nas séries ou intensidade).
3. **Gestão Proativa de Deload:**
   - Banner acionável quando o histórico recente ultrapassa o `MRV` ou apresenta queda consecutiva de prontidão, oferecendo botões de ação rápida para antecipar a semana de deload ou atenuar a semana seguinte sem reconstruir o bloco do zero.
4. **Clonagem & Progressão Automática de Semanas:**
   - Botão `[Propagar Progressão]` permite copiar a estrutura da Semana 1 para Semanas 2–5 aplicando regra escolhida (`+1 série/semana até MRV`, `+2.5kg`, ou `-0.5 RIR`), preservando a Semana de Deload intacta.

---

### Tela 5: Árvore de Habilidades Interativa (Skill Tree)

**Rotas:** `/skills`.  
**Objetivo:** Transformar progressões complexas da calistenia em um grafo visual claro de pré-requisitos (força + mobilidade/tendão), critérios objetivos de domínio alimentados pelos treinos reais e vínculo direto com o Montador.

#### Wireframe Estruturado — Desktop (Canvas React Flow + Drawer Lateral de Detalhes)

```text
+---------------------------------------------------------------------------------------------------+
| [NAV] | SKILL TREE   Ramos: [Todos] [Front Lever*] [Planche] [Handstand] [Muscle-Up] [OAP] [...]  |
|       | Em Foco (2/3): [● Adv. Tuck FL 68%] [● Straddle Planche 35%]        [Buscar skill...]     |
+-------+--------------------------------------------------------+----------------------------------+
|       | CANVAS INTERATIVO (React Flow — Pan / Zoom / Minimap)  | DETALHES DO NÓ SELECIONADO       |
|       |                                                        |                                  |
|       |   +------------------+        +------------------+     | ADV. TUCK FRONT LEVER            |
|       |   | ✓ Scapular Pulls |------->| ✓ Tuck Front     |     | [SA] [horizontal_pull]           |
|       |   |   [DOMINADO]     |        |   Lever          |     | Estado: [● EM FOCO — 68%]        |
|       |   |   3x15 • 12/08   |        |   [DOMINADO]     |     +----------------------------------+
|       |   +------------------+        +--------+---------+     | CRITÉRIO DE DESBLOQUEIO          |
|       |                                        |               | Meta: 3×12s limpo @RIR >= 2      |
|       |   +------------------+                 v               | Atual: 2×12s + 1×9s (via SetLogs)|
|       |   | ✓ Hollow Body    |-------->+==================+    | [==============------] 68%       |
|       |   |   [DOMINADO]     |         | ● ADV. TUCK FL   |    +----------------------------------+
|       |   +------------------+         |   [EM FOCO 68%]  |    | PRÉ-REQUISITOS                   |
|       |                                |   2x12s + 1x9s   |    | ✓ Tuck FL 3×15s @RIR 2           |
|       |                                +--------+---------+    | ✓ Scapular Pulls 3×15            |
|       |                                         |              | ✓ Hollow Body 3×45s              |
|       |                      +------------------+              +----------------------------------+
|       |                      v                  v              | PERFIL DE DESGASTE ARTICULAR     |
|       |           +------------------+  +------------------+   | scapula       [=======---] Alto  |
|       |           | ○ Single-Leg FL  |  | 🔒 Straddle FL   |   | distal_biceps [======----] Mod. !|
|       |           |   [DISPONÍVEL]   |  |    [BLOQUEADO]   |   | elbow         [=====-----] Mod.  |
|       |           +------------------+  |    Requer 1/2    |   | ! Atenção: distal_biceps está    |
|       |                                 +------------------+   |   Protegida (1.50x) no perfil.   |
|       |                                                        +----------------------------------+
|       |  [+][-][Fit]  Legenda: ✓Dom ●Foco ○Disp 🔒Bloq         | [★ Remover de Foco]              |
|       |                                                        | [+ Vincular ao Treino (1º slot)] |
+-------+--------------------------------------------------------+----------------------------------+
```

#### Wireframe Estruturado — Mobile (Canvas Fullscreen + Bottom Sheet do Nó)

```text
+-----------------------------------+
|  Skill Tree        [🔍] [Filtro]  |
|  [Front Lever*] [Planche] [HSPU]  |  <-- Scroll horizontal de ramos
+-----------------------------------+
|         +----------------+        |
|         | ✓ Tuck FL      |        |
|         +-------+--------+        |
|                 |                 |
|                 v                 |
|         +================+        |
|         | ● ADV. TUCK FL |        |  <-- Pan/pinch zoom fluido
|         |   68% EM FOCO  |        |
|         +-------+--------+        |
|                 |                 |
|                 v                 |
|         +----------------+        |
|         | 🔒 Straddle FL |        |
|         +----------------+        |
+-----------------------------------+
|  ========= Adv. Tuck Front Lever  |  <-- Bottom Sheet (snap 45% / 85%)
|  [SA] • Em Foco (68%)             |
|  Meta: 3×12s @RIR >= 2            |
|  Atual: 2×12s + 1×9s • Pré-req ✓  |
|  [+ Vincular ao Treino no Mont.]  |
+-----------------------------------+
```

#### Especificação Detalhada de Componentes e Regras

1. **Sistema Visual dos 4 Estados de Nó (Sem Ambiguidade):**

| Estado | Chave | Fundo | Borda | Ícone | Indicador Extra |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Bloqueado** | `locked` | `#11151B` (opac. 60%) | `1px dashed #2D3748` | `Lock` (`#68768A`) | Badge `1/3 pré-req` |
| **Disponível** | `available` | `#181E27` | `1px solid #435269` | `CircleDot` (`#9AA7B8`) | Hover eleva borda para `#A3E635` |
| **Em Foco** | `in_focus` | `#181E27` + tint `#A3E635/8` | `2px solid #A3E635` + glow sutil | `Crosshair` (`#A3E635`) | Barra/anel de progresso `%` |
| **Dominado** | `mastered` | `#22C55E/12` | `1.5px solid #22C55E` | `CheckCircle2` (`#4ADE80`) | Melhor marca + data |

2. **Conexões (Edges) & Caminho Crítico:**
   - Pré-requisito cumprido: aresta sólida `#22C55E/70`.
   - Pré-requisito pendente: aresta tracejada `#435269`.
   - Ao clicar em qualquer nó, destaca-se todos os ancestrais (pré-requisitos diretos e indiretos) e desbloqueios seguintes, reduzindo a opacidade dos demais nós para `30%` — facilita entender "o que falta para chegar no Full Planche".
   - Dependências cruzadas entre ramos (ex.: *Tuck Planche* ou *Dragon Flag* apoiando outro ramo) usam badge de ramo de origem na aresta.
3. **Atualização Automática & Sobrescrita Manual:**
   - O progresso do critério de desbloqueio é calculado automaticamente a partir dos `SetLogs` marcados com execução limpa (`clean`).
   - Botão discreto `[Marcar como dominado manualmente]` disponível com confirmação (para atletas que já dominavam a skill antes de adotar a plataforma).
4. **Vínculo com Treino & Proteção contra Dispersão:**
   - Botão `[Definir como Foco Atual]` exibe alerta amigável se o atleta tentar ativar `> 3 skills` simultâneas (ou `> 2 skills straight_arm` com a mesma articulação crítica), explicando o impacto tendíneo/neural.
   - Botão `[+ Vincular ao Treino]` abre modal rápido escolhendo o dia/template no Montador e insere o exercício correspondente **no slot #1 da sessão (SNC fresco)** com os parâmetros sugeridos para o critério de desbloqueio.

---

### Tela 6: Analytics & Calibração Pessoal

**Rotas:** `/analytics`.  
**Objetivo:** Fechar o ciclo de aprendizado individual respondendo a três perguntas objetivas: *"Estou treinando dentro do meu MEV/MAV/MRV?"*, *"Minha fadiga/dor está subindo mais rápido que minha adaptação?"* e *"Qual estilo de bloco funcionou melhor para mim?"*.

#### Wireframe Estruturado — Desktop (Dashboard Modular 2×2 + Card de Calibração)

```text
+---------------------------------------------------------------------------------------------------+
| [NAV] | ANALYTICS & CALIBRAÇÃO    Período: [Mesociclo Atual v]  Padrão: [Todos v]   [Exportar CSV]|
+-------+-------------------------------------------------------------------------------------------+
|       | +---------------------------------------------------------------------------------------+ |
|       | | ★ RECOMENDAÇÃO DE CALIBRAÇÃO PESSOAL (Baseada nos últimos 2 blocos)                   | |
|       | |   Seu progresso em vertical_pull foi 2.4x maior com 10-12 séries @RIR 1-2 do que      | |
|       | |   com 18 séries @RIR 2. Sugestão: ajustar MRV de vertical_pull (18 -> 14) e           | |
|       | |   marcar elbow como Sensível (1.25x).        [Aplicar ao Perfil]  [Ver Evidências]    | |
|       | +---------------------------------------------------------------------------------------+ |
|       |                                                                                           |
|       | +------------------------------------------+ +------------------------------------------+ |
|       | | 1. VOLUME SEMANAL VS. MEV / MAV / MRV    | | 2. ESTÍMULO VS. FADIGA & BIOFEEDBACK     | |
|       | | (Séries Efetivas — Média últimas 4 sem)  | | Filtro: [Todos] [MUS] [ART*] [SNC]       | |
|       | |                                          | | 100 |            /-\  ▲ Dor Cotov. 5/10  | |
|       | |  MRV ----+----+----+----+----+----+----  | |  75 |   /---\_  /   \  (Fadiga Articular)| |
|       | |          |    | ██ |    |    |    |      | |  50 |  /      \/     \__ (Estímulo)      | |
|       | |  MAV ----+ ██ + ██ + ██ +----+----+----  | |  25 | /  ●  ●   ●  ●   ● (Prontidão)     | |
|       | |  MEV ----+ ██ + ██ + ██ + ██ + ██ +----  | |   0 +----------------------------------  | |
|       | |          EmpH EmpV PuxH PuxV Legs Core   | |     S1   S2   S3   S4   S5   S6(Deload)  | |
|       | +------------------------------------------+ +------------------------------------------+ |
|       |                                                                                           |
|       | +------------------------------------------+ +------------------------------------------+ |
|       | | 3. CONSISTÊNCIA & MAPA ARTICULAR (16 SEM)| | 4. O QUE FUNCIONA MELHOR PARA VOCÊ       | |
|       | | Camada: (•) Carga  ( ) sRPE  ( ) Dor Art | | Comparar: [Bloco 1: HV-Ctrl] vs [Bloco 2]| |
|       | |                                          | |                                          | |
|       | | S ■■□■■■□■■□■■■□■■  Streaks: 6 semanas   | | Métrica       | Bloco 1    | Bloco 2 ★  | |
|       | | T □■■□■■□■■■□■■□■■  Adesão: 91% (29/32)  | | Estilo        | HV-Ctrl    | LV-HI      | |
|       | | Q ■□■■□■■□■□■■□■■■                       | | Vol. Semanal  | 18 ser     | 9 ser      | |
|       | |                                          | | RPE Médio     | 7.8        | 9.0        | |
|       | | TOP ESTRESSE ARTICULAR (14 DIAS)         | | Ganho Pull-Up | +2.0 kg    | +6.0 kg ✓  | |
|       | | distal_biceps [=======!] 88% • 2 alertas | | Ganho FL Hold | +1.5 s     | +4.0 s  ✓  | |
|       | | wrist         [======--] 74% • 0 dor     | | Dor Articular | 4.8/10 !   | 1.2/10  ✓  | |
|       | +------------------------------------------+ +------------------------------------------+ |
+-------+-------------------------------------------------------------------------------------------+
```

#### Wireframe Estruturado — Mobile (Pilha Vertical Escaneável)

```text
+-----------------------------------+
|  Analytics        [Meso Atual v]  |
+-----------------------------------+
|  +-------------------------------+|
|  | ★ CALIBRAÇÃO SUGERIDA         ||
|  | vertical_pull MRV: 18 -> 14   ||
|  | [Aplicar ao Perfil] [Detalhes]||
|  +-------------------------------+|
|  +-------------------------------+|
|  | VOLUME VS. MEV / MAV / MRV    ||
|  | Emp. H  10 ser  [====|==--] ✓ ||
|  | Pux. V  17 ser  [========!] ! ||
|  | Emp. V   8 ser  [===|-----] ✓ ||
|  | (Ver todos os 7 padrões v)    ||
|  +-------------------------------+|
|  +-------------------------------+|
|  | ESTÍMULO VS. FADIGA           ||
|  | [Gráfico responsivo c/ toque] ||
|  | [MUS] [ART*] [SNC]            ||
|  +-------------------------------+|
|  +-------------------------------+|
|  | CONSISTÊNCIA (12 SEMANAS)     ||
|  | [Heatmap scroll horizontal]   ||
|  | Adesão 91% • 29/32 treinos    ||
|  +-------------------------------+|
|  +-------------------------------+|
|  | COMPARATIVO DE BLOCOS         ||
|  | Bloco 2 (LV-HI) venceu:       ||
|  | +6kg Pull-Up • Dor 1.2/10 ✓   ||
|  | [Ver tabela comparativa]      ||
|  +-------------------------------+|
+-----------------------------------+
```

#### Especificação Detalhada de Componentes e Regras

1. **Gráfico 1 — Volume Semanal vs. `MEV` / `MAV_low–MAV_high` / `MRV`:**
   - **Desktop:** barras verticais (Recharts `ComposedChart`) para os 6 padrões de carga com faixas de referência individuais desenhadas por barra (`MEV`, banda `MAV_low–MAV_high`, teto `MRV`), mais indicador separado de `mobility_prehab` em `min/sem` (sem `MRV`).
   - **Mobile:** barras horizontais com marcadores verticais de `MEV`/`MAV_low–MAV_high`/`MRV` (muito mais legível em telas estreitas do que eixos X rotacionados).
   - Clicar em um padrão expande o breakdown dos exercícios que compuseram aquele volume + proporção `SA` vs. `BA`.
2. **Gráfico 2 — Estímulo vs. Fadiga (Fitness-Fatigue + Biofeedback):**
   - Eixo temporal por semana ou sessão; linhas separáveis por eixo (`muscular`, `articular`, `neural`) + linha de Estímulo/Adaptação.
   - Sobreposição de **Prontidão Pré-Treino** (pontos) e **Incidentes de Dor Articular `>= 4/10`** (marcadores triangulares vermelhos clicáveis com tooltip: *"14/05 — Dor cotovelo 5/10 após 3ª sessão SA em 5 dias"*).
3. **Bloco 3 — Heatmap de Consistência & Ranking Articular:**
   - Grade estilo calendário (16–26 semanas no desktop, 12 no mobile) com alternador de camada: `Carga Total`, `sRPE` ou `Dor Articular`.
   - Painel complementar listando as 7 regiões articulares ranqueadas por estresse acumulado nos últimos 14 dias vs. ocorrências de desconforto registradas.
4. **Bloco 4 — Comparativo de Blocos ("O que funciona melhor para você") & Recalibração:**
   - Permite selecionar quaisquer 2 ou 3 Mesociclos concluídos (com estilos/volumes distintos) para comparar lado a lado: `responsiveness_style`, volume semanal médio, RPE/RIR médio, delta de carga (`+kg` / 1RM estimado), delta de `hold_seconds`, taxa de desbloqueio na Skill Tree e média de dor articular/prontidão.
   - Destaca automaticamente o bloco vencedor em cada métrica com badge `✓` e gera **Card de Calibração Sugerida** no topo da página com diff explícito (`Antes -> Depois`) antes de aplicar ao perfil.

---

## 5. Acessibilidade (WCAG 2.1 AA/AAA), Estados de Borda/Offline e Microinterações Críticas

### 5.1 Checklist de Acessibilidade (WCAG 2.1 AA / AAA no Modo Treino)

- [ ] **Contraste Verificado:**
  - Texto primário (`#F4F7FA` sobre `#090B0E` = `17.2:1`, sobre `#11151B` = `15.5:1`) e secundário (`#9AA7B8` sobre `#11151B` = `7.1:1`) cumprem AAA/AA.
  - Modo **Alto Contraste Outdoor** disponível em 1 toque no header mobile para uso sob luz solar direta.
- [ ] **Independência de Cor (Daltonismo — Protanopia / Deuteranopia / Tritanopia):**
  - Os 3 eixos (`muscular`, `articular`, `neural`) sempre combinam **cor + ícone exclusivo + rótulo textual**.
  - O semáforo (`Seguro`, `Atenção`, `Sobrecarga`) sempre combina **cor + ícone (`CheckCircle2`/`AlertTriangle`/`OctagonAlert`) + rótulo** e padrão listrado diagonal na porção excedente (>100%) das barras.
- [ ] **Alvos de Toque & Ergonomia:**
  - Todos os elementos interativos no mobile têm área mínima `48×48px` (com `min-h-14` / `56px` para `Concluir Série`, steppers e botão de parada isométrica).
  - Espaçamento mínimo de `8px` entre alvos adjacentes para evitar toques acidentais com mãos suadas ou usando magnésio.
- [ ] **Navegação por Teclado & Leitores de Tela:**
  - `focus-visible` explícito (`2px solid #A3E635`, `outline-offset: 2px`) em todos os controles.
  - Drag-and-drop no Montador possui alternativa completa por teclado (`Space` para pegar, setas `↑/↓` para mover, `Space` para soltar) + botões no menu `⋮`.
  - Nós da Skill Tree são focáveis via `Tab`/setas e acompanhados de botão `"Ver como Lista Acessível"` que apresenta as progressões em árvore HTML semântica (`<ul>`/`<li>`).
  - Regiões dinâmicas usam `aria-live="polite"` (atualização de alertas no Montador e anúncios de timer) e `aria-live="assertive"` apenas para alertas críticos de perda de sync ou contagem final do timer.
- [ ] **Movimento Reduzido:**
  - Todas as transições respeitam `@media (prefers-reduced-motion: reduce)` (substituindo animações de slide/pulse/celebração por transições instantâneas de opacidade).

### 5.2 Matriz de Estados Vazios, Erro, Carregamento e Offline (PWA)

| Cenário / Estado | Onde Ocorre | Comportamento Visual & Copy Acionável |
| :--- | :--- | :--- |
| **Empty State — Sem Rotina Criada** | `/builder` | Ilustração vetorial minimalista + 4 botões de início rápido baseados no `responsiveness_style` do usuário (`Usar Template SA/BA`, `Upper/Lower`, `Full Body`, `Começar do Zero`). |
| **Empty State — Sem Mesociclo Ativo** | `/periodization` e `/` | Card técnico convidando a criar o primeiro bloco de 4–6 semanas (`[Criar Bloco de Força]` `[Criar Bloco de Skill]` `[Treinar Sem Periodização]`). |
| **Empty State — Poucos Dados para Calibração** | `/analytics` | Exibe gráficos parciais já disponíveis (ex.: volume da semana) e barra de progresso para calibração: `"Conclua ao menos 1 mesociclo (4 semanas) para liberar o comparativo 'O que funciona melhor para você' (2/4 sem)"`. |
| **Busca Sem Resultado** | Biblioteca / Montador | `"Nenhum exercício encontrado para '<termo>'."` + CTA imediato `[+ Cadastrar '<termo>' como Exercício Customizado]`. |
| **Loading (Skeletons)** | Todas as telas | Skeletons com geometria fiel aos cards/gráficos (`bg-surface-2` com shimmer lento `1.8s` em `#222B38`), mantendo layout estável (`CLS = 0`). |
| **Modo Offline Ativo (Parque/Academia)** | Global / Modo Treino | Pill discreta no header (`● Offline • Salvo no aparelho`) em âmbar suave; **nunca bloqueia o treino**. Exibe contador de mutações na fila (`4 séries aguardando envio`) e sincroniza automaticamente ao recuperar sinal com toast verde `"Treino sincronizado com a nuvem"`. |
| **Falha de Sincronização / Erro de Rede** | Background Sync | Banner não-intrusivo no topo (fora da execução de série): `"Falha ao sincronizar 1 sessão. Seus dados estão seguros localmente."` + botão `[Tentar agora]`. |
| **Conflito Multi-Dispositivo (PC + Celular)** | Sync de Template / Sessão | Modal claro comparando timestamp: `"Esta rotina foi editada no Desktop às 18:10. Manter versão do Celular ou atualizar para a do Desktop?"` (para `SetLogs`, sempre faz merge aditivo por UUID para nunca perder séries). |
| **Permissão Negada (Áudio ou Wake Lock)** | Modo Treino / Timers | Fallback gracioso silencioso: se `Wake Lock` não for suportado (ex.: iOS antigo/economia de bateria), exibe micro-aviso único `"Mantenha a tela ativa nas configurações do aparelho"` e continua funcionando normalmente; se áudio bloqueado, ativa flash visual de borda + vibração. |

### 5.3 Microinterações Críticas & Feedback Sensorial

1. **Recálculo do Analisador no Montador (`<= 150ms`):**
   - Barras dos 3 eixos animam largura com `transition: width 150ms cubic-bezier(0.22, 1, 0.36, 1)`.
   - Quando um ajuste faz um eixo cruzar o limiar de `Seguro -> Atenção` ou `Atenção -> Sobrecarga`, o chip de status executa um pulso sutil único (`scale 1.0 -> 1.06 -> 1.0`, `220ms`) e o novo card de alerta entra com fade+slide suave (`180ms`) — sem empurrar o scroll do usuário.
2. **Ação Quick Fix com Reversão Segura:**
   - Ao clicar em um botão de Quick Fix (ex.: `[Ajustar acessórios para RIR 2]`), os cards afetados recebem highlight de borda `#A3E635` por `900ms` e surge Toast inferior com `[Desfazer]` durante `6s`.
3. **Conclusão de Série (Feedback Tátil Imediato):**
   - Tocar `[✓ Concluir Série]` dispara `navigator.vibrate(25)` (quando suportado), marca a linha da série com transição rápida de check (`120ms`), rola suavemente o foco para a próxima série pré-preenchida e inicia o Timer de Descanso no dock inferior.
4. **Sinalização Sonora do Timer Isométrico (Web Audio API):**
   - Sintetização local em oscilador puro (sem depender de arquivos MP3 externos ou rede):
     - Preparação `3, 2, 1`: tom curto `660Hz` (`80ms`).
     - Início `GO`: tom limpo `990Hz` (`220ms`) + vibração `60ms`.
     - Pulso de intervalo (`5s`): clique suave `520Hz` (`45ms`).
     - Meta atingida (ex.: `12s`): acorde ascendente curto `880Hz -> 1175Hz` (`180ms`) + flash sutil na borda da tela.
5. **Desbloqueio de Skill (Celebração Técnica Contida):**
   - Quando um `SetLog` completa os critérios objetivos de uma skill, o resumo pós-treino exibe card especial em borda `#22C55E` (`Skill Dominada: Adv. Tuck Front Lever!`) com brilho radial discreto e CTA `[Ver na Skill Tree]`. Na Tela 5, o nó transiciona suavemente para o estado `mastered` e ilumina as arestas dos novos nós desbloqueados (`locked -> available`).

---

## 6. Guia de Mapeamento para Implementação Frontend

Para acelerar o desenvolvimento da Fase 1 à Fase 4 sem desvios visuais:

| Componente do Design System | Base Recomendada | Observações de Implementação |
| :--- | :--- | :--- |
| **Botões, Inputs, Switches, Dialogs, Tabs, Popovers, Tooltips** | `shadcn/ui` (Radix UI) | Sobrescrever variáveis CSS em `globals.css` conforme Seção 2.2; adicionar variante `brand` (`#A3E635`) e tamanho `touch` (`h-14`) para Modo Treino. |
| **Bottom Sheet (Mobile Analisador & Skill Detalhes)** | `vaul` (Drawer do `shadcn/ui`) | Configurar `snapPoints={[0.48, 0.92]}` com alça arrastável clara e scroll interno bloqueado corretamente. |
| **Drag-and-Drop (Montador)** | `@dnd-kit/core` + `@dnd-kit/sortable` | Usar `PointerSensor` (com `activationConstraint: { distance: 8 }` para não conflitar com scroll mobile) + `KeyboardSensor`. |
| **Gráficos (Analytics & Periodização)** | `Recharts` | Envolver em `<ResponsiveContainer>`; estilizar `CartesianGrid` com `#1E2633`, `Tooltip` com `bg-surface-2 border-default`, números em `JetBrains Mono tabular-nums`. |
| **Skill Tree Interativa** | `@xyflow/react` (React Flow) | Criar Custom Node `<SkillTreeNode />` memoizado consumindo os 4 estados da Tela 5; `minZoom={0.4}` e `maxZoom={1.6}`; desabilitar conexões manuais do usuário (grafo dirigido pelo domínio). |
| **Mapa Corporal das 7 Regiões** | Componente SVG customizado `<JointMapSvg />` | Um único componente reutilizável nas Telas 1 (seleção de sensibilidade), 2 (carga em tempo real) e 3 (dor pré/pós-treino), recebendo prop `mode: 'sensitivity' | 'load' | 'pain'` e mapa tipado `Record<JointRegion, number>`. |
| **Timers & Wake Lock** | Hooks dedicados `useWakeLock`, `useIsometricTimer`, `useRestTimer` | Basear contagem em `performance.now()` / delta de timestamp (nunca apenas `setInterval` acumulativo) para não perder precisão se a aba ficar em background. |
