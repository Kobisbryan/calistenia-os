# 01 — Motor de Desgaste, Fisiologia Aplicada e Individualização ("Training Fingerprint")

> **Versão da Especificação (`formula_version`):** `v1.0.0`  
> **Escopo:** Especificação matemática, fisiológica e algorítmica do pacote de domínio puro (`src/domain/fatigue-engine`) da plataforma web/PWA de calistenia (força, hipertrofia e skills).  
> **Princípio de Projeto:** Heurística **caixa-branca (explicável)**, determinística, 100% testável em TypeScript puro (sem dependências de banco/UI) e auditável série a série. O atleta sempre consegue abrir qualquer alerta ou medidor e ver *exatamente* qual fator gerou aquele custo.

---

## 0. Contrato de Domínio Canônico e Unidades

Para garantir interoperabilidade total entre o Motor de Desgaste (`01`), a Biblioteca de Exercícios e Skill Tree (`02`), a Arquitetura de Dados (`03`) e a Interface (`04`), toda a especificação adota estritamente os identificadores abaixo:

| Entidade | Valores Canônicos | Observações |
| :--- | :--- | :--- |
| **3 Eixos de Desgaste** | `muscular`, `articular`, `neural` | Medidos em **UD (Unidades de Desgaste)** |
| **7 Regiões Articulares** (`JointRegion`) | `wrist`, `elbow`, `distal_biceps`, `shoulder`, `scapula`, `lower_back`, `knee` | Vetor completo obrigatório para cada exercício e sessão |
| **Natureza** (`arm_type`) | `straight_arm`, `bent_arm`, `explosive`, `balance` | Define amplificadores biomecânicos e regras de ordem/recuperação |
| **Padrões de Movimento** (`movement_pattern`) | `horizontal_push`, `vertical_push`, `horizontal_pull`, `vertical_pull`, `legs`, `core_compression`, `mobility_prehab` | Base para contagem de séries efetivas e marcos MEV/MAV/MRV |
| **Métricas da Série** | `reps`, `hold_seconds`, `tempo`, `added_weight_kg`, `band_assistance`, `leverage_level`, `leverage_factor`, `rpe` (`6.0–10.0`) / `rir` (`0–4`) | `tempo` em `E-B-C-T`; `leverage_level` é o rótulo nominal (`tuck`/`adv_tuck`/`straddle`/`full`) e `leverage_factor` (`0.75–1.35`, default `1.00`) é o multiplicador numérico |
| **Focos de Mesociclo** (`MesocycleFocus`) | `accumulation_hypertrophy`, `strength_intensification`, `skill_acquisition`, `consolidation_peaking`, `deload_resensitization` | Alinhado aos presets de periodização (`02`) e enum do schema (`03`) |
| **Perfis de Responsividade** (`responsiveness_style`) | `low_vol_high_int`, `moderate_hybrid`, `high_vol_controlled`, `high_freq_skill` | Determinam MEV/MAV/MRV padrão, tetos de UD e agressividade de alertas |
| **Marcos Individuais** | `MEV`, `MAV` (`MAV_low`–`MAV_high`), `MRV` | Medidos em **séries efetivas/semana** por `movement_pattern` |
| **Fatores Base do Exercício** | `muscular_stress_factor`, `neural_stress_factor`, `joint_stress_profile[region]` | Escala contínua `0.00 – 2.00` (alinhada ao seed da Biblioteca) |

### Definição da Unidade de Referência (`1.00 UD` e `1.00 UE`)
- **`1.00 UD` (Unidade de Desgaste):** custo gerado por **1 série de trabalho padrão** de um exercício composto `bent_arm` moderado (`fator = 1.00`), `8 reps`, `tempo = 2-0-1-0`, peso corporal (`+0 kg`, sem elástico, `leverage_factor = 1.00`), executada em **`RIR 2.0 / RPE 8.0`** por um atleta com sensibilidade articular `normal (1.00)`.
- **`1.00 UE` (Unidade de Estímulo Efetivo):** estímulo útil produzido por essa mesma série de referência em `RIR 2.0`, gerando **`SFR = 1.00`**.

```mermaid
flowchart LR
    A["Dados da Série (reps/hold, tempo, lastro, RIR)"] --> B["Modificadores Biomecânicos (M_arm, M_RIR, M_vol, M_tut, M_load, M_lev)"]
    C["Fatores Base do Exercício (0.0–2.0)"] --> B
    D["Perfil do Atleta (BW, Sensibilidade Articular S_user)"] --> B
    B --> E["Custos nos 3 Eixos (C_musc, C_joint[7], C_neural)"]
    B --> F["Estímulo Efetivo (E_i) + Penalidade Ordem/Retorno Decrescente"]
    E --> G["SFR + Agregação Sessão/Semana + Decaimento Temporal"]
    F --> G
    G --> H["Motor de Alertas (Montador) & Auto-regulação / Calibração"]
```

---

## 1. Especificação Matemática do Custo por Série nos 3 Eixos

### 1.1 Normalização de Esforço (`RPE` ↔ `RIR`) e Curva Não-Linear de Fadiga

O atleta pode registrar `rpe` (`6.0` a `10.0`) ou `rir` (`0.0` a `4.0`). O motor converte sempre para `rir` canônico:

$$\text{rir} = \text{clamp}(10.0 - \text{rpe},\ 0.0,\ 4.0), \qquad \text{rpe} = \text{clamp}(10.0 - \text{rir},\ 6.0,\ 10.0)$$

> **Séries de aquecimento / sub-limiar (`is_warmup = true` ou `rpe < 6.0`):** não entram na contagem de séries efetivas para `MEV/MAV/MRV`. Recebem fator fixo reduzido de esforço (`M_RIR = 0.25` muscular, `0.30` articular, `0.15` neural) apenas para refletir carga tecidual mínima sem distorcer o SFR da sessão.

#### Fundamentação Fisiológica da Não-Linearidade (Por que RIR 0 custa muito mais que RIR 2)
O ganho de estímulo mecânico útil (recrutamento das unidades motoras de alto limiar e velocidade de contração lenta — *stimulating reps*) segue uma curva **côncava** com retorno marginal decrescente à medida que nos aproximamos da falha. Já o desgaste fisiológico segue uma curva **convexa/exponencial**, especialmente nos eixos **articular** e **neural**:

1. **Muscular:** nas últimas 1–2 repetições até a falha concêntrica (`RIR 0`), o acúmulo de fosfato inorgânico ($P_i$), íons $H^+$ e dano microestrutural em sarcômeros cresce desproporcionalmente (+74% vs. `RIR 2`).
2. **Articular / Tendíneo:** em `RIR ≤ 1`, ocorre perda de rigidez estabilizadora (*co-contraction breakdown*), micro-compensações de escápula/ombro/punho e picos de cisalhamento tendíneo (+101% vs. `RIR 2`). Em `straight_arm` (ex.: *Straddle Planche*), segurar os últimos 1–2 segundos até a falha total sobrecarrega diretamente a inserção do bíceps distal e a cápsula anterior do ombro.
3. **Neural (SNC):** o *drive* motor supraespinhal máximo sustentado contra fadiga periférica gera inibição aferente (fibras grupos III/IV) e depleção da taxa de disparo motor que pode exigir 48–72h para normalizar (**+187% vs. `RIR 2`**).

#### Fórmulas Fechadas dos Multiplicadores de Esforço (Ancoradas em `RIR = 2.0 → 1.00`)

$$M_{\text{RIR}}^{\text{musc}}(r) = 0.35 + 0.65 \cdot e^{0.38 \cdot (2.0 - r)}$$

$$M_{\text{RIR}}^{\text{joint}}(r) = 0.45 + 0.55 \cdot e^{0.52 \cdot (2.0 - r)}$$

$$M_{\text{RIR}}^{\text{neural}}(r) = 0.30 + 0.70 \cdot e^{0.65 \cdot (2.0 - r)}$$

#### Tabela de Referência da Curva Não-Linear (Série Padrão `F = 1.0`, `bent_arm`, `8 reps`, `BW`)

| RPE | RIR | $M_{\text{RIR}}^{\text{musc}}$ | $M_{\text{RIR}}^{\text{joint}}$ | $M_{\text{RIR}}^{\text{neural}}$ | Estímulo $S_{\text{RIR}}$ | Fadiga Composta $D_{\text{ref}}$ | $\text{SFR}_{\text{ref}}$ | Leitura Fisiológica |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **6.0** | **4.0** | `0.65` | `0.64` | `0.49` | `0.64` | `0.60` | `1.06` | Técnico / velocidade / aquecimento avançado |
| **7.0** | **3.0** | `0.79` | `0.78` | `0.67` | `0.85` | `0.75` | `1.13` | Zona ouro de acúmulo e aquisição de skill |
| **7.5** | **2.5** | `0.89` | `0.87` | `0.81` | `0.93` | `0.86` | `1.09` | Alto volume controlado |
| **8.0** | **2.0** | **`1.00`** | **`1.00`** | **`1.00`** | **`1.00`** | **`1.00`** | **`1.00`** | **Referência canônica (equilíbrio estímulo/custo)** |
| **8.5** | **1.5** | `1.14` | `1.16` | `1.27` | `1.05` | `1.19` | `0.89` | Força / hipertrofia intensa controlada |
| **9.0** | **1.0** | `1.30` | `1.38` | `1.64` | `1.09` | `1.43` | `0.76` | Intensificação (usar estrategicamente) |
| **9.5** | **0.5** | `1.50` | `1.65` | `2.16` | `1.11` | `1.75` | `0.64` | Custo elevado (reservar para finais de bloco) |
| **10.0** | **0.0** | **`1.74`** | **`2.01`** | **`2.87`** | **`1.12`** | **`2.17`** | **`0.52`** | **Falha total: +12% estímulo por +187% SNC e +101% articular** |

---

### 1.2 Modificadores de Modalidade, Repetições, Isometria e Tempo Sob Tensão (TUT)

#### A. Séries Dinâmicas (`reps > 0`, `hold_seconds = 0`)
1. **Zona de Repetições ($M_{\text{rep}}$):**
   - **Muscular** (cresce com volume metabólico por série):
     $$M_{\text{rep}}^{\text{musc}}(\text{reps}) = \text{clamp}\left(0.80 + 0.025 \cdot \text{reps},\ 0.85,\ 1.35\right)$$
     *(3 reps → `0.88`; 8 reps → `1.00`; 12 reps → `1.10`; 16 reps → `1.20`; ≥22 reps → `1.35`)*
   - **Articular** (curva em U suave: carga de pico máxima em baixas reps + cisalhamento repetitivo em reps muito altas):
     $$M_{\text{rep}}^{\text{joint}}(\text{reps}) = \text{clamp}\left(1.00 + 0.05 \cdot \max(0,\ 6 - \text{reps}) + 0.015 \cdot \max(0,\ \text{reps} - 12),\ 0.95,\ 1.35\right)$$
     *(3 reps → `1.15`; 5 reps → `1.05`; 6–12 reps → `1.00`; 16 reps → `1.06`; 20 reps → `1.12`)*
   - **Neural** (pico de recrutamento máximo na zona de força 1–5RM):
     $$M_{\text{rep}}^{\text{neural}}(\text{reps}) = \text{clamp}\left(1.42 - 0.045 \cdot \text{reps},\ 0.80,\ 1.35\right)$$
     *(2 reps → `1.33`; 3 reps → `1.29`; 5 reps → `1.20`; 8 reps → `1.06`; 10 reps → `0.97`; ≥14 reps → `0.80`)*

2. **Tempo Sob Tensão / Cadência (`tempo = "E-B-C-T"`):**
   - Parser: `E` = excêntrica (s), `B` = pausa na posição alongada/base (s), `C` = concêntrica (s; `"X"` = `0.5s`), `T` = pausa no topo (s). Padrão se omitido: `"2-0-1-0"`.
   - $\text{TUT}_{\text{série}} = \text{reps} \cdot (E + B + C + T)$ (armazenado para telemetria).
   - Excêntricas acentuadas ($E > 2\text{s}$) e pausas sob tensão em alongamento ($B > 0\text{s}$) elevam o dano mecânico e o estresse tendíneo (comum em *PPPU*, *Ring Dips* profundos e negativas lentas de *Front Lever* / *OAP*):
     $$M_{\text{tut}}^{\text{musc}} = \text{clamp}\left(1.00 + 0.06 \cdot \max(0,\ E - 2) + 0.05 \cdot B,\ 1.00,\ 1.40\right)$$
     $$M_{\text{tut}}^{\text{joint}} = \text{clamp}\left(1.00 + 0.08 \cdot \max(0,\ E - 2) + 0.06 \cdot B,\ 1.00,\ 1.45\right)$$
     $$M_{\text{tut}}^{\text{neural}} = \text{clamp}\left(1.00 + 0.03 \cdot \max(0,\ E - 2),\ 1.00,\ 1.18\right)$$

#### B. Séries Isométricas (`hold_seconds > 0`, `reps = 0`)
Ancoradas em **`10 segundos = 1.00`** (referência clássica de isometria de força/skill na calistenia). Para séries puramente isométricas, $M_{\text{tut}} = 1.00$ nos 3 eixos.

- **Muscular:**
  $$M_{\text{hold}}^{\text{musc}}(h) = \text{clamp}\left(0.55 + 0.45 \cdot \sqrt{\frac{h}{10}},\ 0.65,\ 1.55\right)$$
  *(4s → `0.83`; 7s → `0.93`; 10s → `1.00`; 15s → `1.10`; 20s → `1.19`; 30s → `1.33`)*
- **Articular** (*creep* tendíneo e compressão sustentada crescem com a duração sob tensão):
  $$M_{\text{hold}}^{\text{joint}}(h) = \text{clamp}\left(0.65 + 0.35 \cdot \left(\frac{h}{10}\right)^{0.80},\ 0.70,\ 1.80\right)$$
  *(4s → `0.82`; 7s → `0.91`; 10s → `1.00`; 15s → `1.13`; 20s → `1.26`; 30s → `1.49`)*
- **Neural** (isometrias curtas e máximas recrutam mais SNC do que holds longos de resistência):
  $$M_{\text{hold}}^{\text{neural}}(h) = \text{clamp}\left(1.22 - 0.022 \cdot h,\ 0.80,\ 1.20\right)$$
  *(4s → `1.13`; 7s → `1.07`; 10s → `1.00`; 15s → `0.89`; ≥20s → `0.80`)*

#### C. Séries Híbridas (`reps > 0` e `hold_seconds > 0`)
Exemplos: *Front Lever Pull + 5s Hold*, *Planche Press + 4s Hold*. O modificador de volume combina a componente dinâmica com acréscimo proporcional ao hold:

$$M_{\text{vol}}^{\text{eixo}} = \text{clamp}\left(M_{\text{rep}}^{\text{eixo}}(\text{reps}) + 0.35 \cdot \left(M_{\text{hold}}^{\text{eixo}}(h) - 0.50\right),\ 0.80,\ 1.75\right)$$

---

### 1.3 Modificadores de Lastro (`added_weight_kg`), Assistência (`band_assistance`) e Alavanca (`leverage_level` / `leverage_factor`)

1. **Mapeamento Canônico de Elásticos (`band_assistance` → `band_kg`):**

| Código `band_assistance` | Equivalência Padrão (`band_kg`) | Uso típico |
| :--- | :---: | :--- |
| `none` | `0 kg` | Peso corporal livre |
| `extra_light` (amarelo/vermelho fino) | `5 kg` | Ajuste fino de skill (`straddle_planche_hold`, `OAP`) |
| `light` (vermelho) | `10 kg` | Assistência leve |
| `medium` (preto/roxo) | `18 kg` | Assistência moderada (`Front Lever`, `Muscle-Up`) |
| `heavy` (verde) | `28 kg` | Assistência alta / volume técnico |
| `extra_heavy` (azul) | `40 kg` | Aprendizado inicial / reabilitação |

*(Se o usuário informar um valor customizado em kg — `code: 'custom'` — para seu elástico, ele sobrescreve o padrão da tabela.)*

2. **Razão de Carga Externa Relativa ($\rho_{\text{load}}$):**
   $$\rho_{\text{load}} = \frac{\text{added\_weight\_kg} - \text{band\_kg}}{\text{bodyweight\_kg}}$$

   - **Muscular:** $M_{\text{load}}^{\text{musc}} = \text{clamp}\left(1.00 + 0.25 \cdot \rho_{\text{load}},\ 0.75,\ 1.35\right)$
   - **Articular:** $M_{\text{load}}^{\text{joint}} = \text{clamp}\left(1.00 + 0.65 \cdot \rho_{\text{load}},\ 0.70,\ 1.75\right)$ *(cargas externas pesadas amplificam forças compressivas e de cisalhamento nas articulações muito mais que o estresse metabólico local)*
   - **Neural:** $M_{\text{load}}^{\text{neural}} = \text{clamp}\left(1.00 + 0.55 \cdot \rho_{\text{load}},\ 0.75,\ 1.65\right)$

3. **Alavanca Nominal (`leverage_level`) vs. Multiplicador Numérico (`leverage_factor`):**
   - **`leverage_level` (`string | null`):** rótulo nominal da progressão corporal registrado na série para rastreamento na Skill Tree (ex.: `'tuck'`, `'adv_tuck'`, `'one_leg'`, `'straddle'`, `'full'`, `'lean_15cm'`). Não entra diretamente na multiplicação algébrica.
   - **`leverage_factor` (`number ∈ [0.75, 1.35]`, default `1.00`):** multiplicador numérico incremental aplicado às fórmulas abaixo. Quando o exercício do catálogo já representa a progressão específica (ex.: `straddle_planche_hold`, `tuck_front_lever_row`), `leverage_factor = 1.00` (neutro, pois os fatores base do catálogo já refletem aquela progressão). Quando o atleta ajusta uma variação contínua (ex.: maior inclinação no `planche_lean`, altura das argolas ou abertura de `straddle`), define-se `leverage_factor ∈ [0.75, 1.35]`:
     $$M_{\text{lev}}^{\text{musc}} = 1.00 + 0.40 \cdot (\text{leverage\_factor} - 1.00)$$
     $$M_{\text{lev}}^{\text{joint}} = 1.00 + 1.00 \cdot (\text{leverage\_factor} - 1.00)$$
     $$M_{\text{lev}}^{\text{neural}} = 1.00 + 0.80 \cdot (\text{leverage\_factor} - 1.00)$$

---

### 1.4 Modificador de Natureza Biomecânica (`arm_type`)

Os fatores base do catálogo (`0.0–2.0`) já capturam a distribuição anatômica de cada exercício. O modificador $M_{\text{arm}}$ adiciona apenas o **amplificador sistêmico do regime de contração**, calibrado de forma conservadora para evitar dupla contagem:

| `arm_type` | $M_{\text{arm}}^{\text{musc}}$ | $M_{\text{arm}}^{\text{joint}}$ | $M_{\text{arm}}^{\text{neural}}$ | Justificativa Fisiológica |
| :--- | :---: | :---: | :---: | :--- |
| `bent_arm` | `1.00` | `1.00` | `1.00` | Referência canônica de força e hipertrofia |
| `straight_arm` | `0.85` | `1.15` | `1.10` | Menor amplitude/dano metabólico; torque tendíneo contínuo em articulação travada |
| `explosive` | `0.80` | `1.10` | `1.15` | Alta Taxa de Desenvolvimento de Força (RFD), impacto excêntrico-concêntrico e alto custo de SNC |
| `balance` | `0.60` | `0.75` | `0.85` | Estresse predominantemente proprioceptivo/coordenativo com menor dano estrutural |

---

### 1.5 Equações Finais de Custo por Série (3 Eixos)

Para uma série $i$ do exercício $e$ e cada região articular $j \in \{\text{wrist, elbow, distal\_biceps, shoulder, scapula, lower\_back, knee}\}$:

1. **Custo Muscular da Série ($C_i^{\text{musc}}$):**
   $$C_i^{\text{musc}} = F_e^{\text{musc}} \cdot M_{\text{arm}}^{\text{musc}} \cdot M_{\text{RIR}}^{\text{musc}}(r_i) \cdot M_{\text{vol}}^{\text{musc}} \cdot M_{\text{tut}}^{\text{musc}} \cdot M_{\text{load}}^{\text{musc}} \cdot M_{\text{lev}}^{\text{musc}}$$

2. **Custo Articular por Região $j$ ($C_{i,j}^{\text{joint}}$):**
   $$C_{i,j}^{\text{joint}} = F_{e,j}^{\text{joint}} \cdot M_{\text{arm}}^{\text{joint}} \cdot M_{\text{RIR}}^{\text{joint}}(r_i) \cdot M_{\text{vol}}^{\text{joint}} \cdot M_{\text{tut}}^{\text{joint}} \cdot M_{\text{load}}^{\text{joint}} \cdot M_{\text{lev}}^{\text{joint}} \cdot S_{\text{user}, j}$$
   Onde $S_{\text{user}, j} \in [0.85, 1.50]$ é o **Modificador de Sensibilidade Articular Individual** na região $j$ (ver Seção 4.3).

   - **Custo Articular Composto da Série ($C_i^{\text{joint\_total}}$):** usa agregação híbrida **Pico + Carga Difusa** para que uma articulação isoladamente sobrecarregada nunca seja "diluída" por outras 6 articulações zeradas, mantendo a escala normalizada de `1.00 UD`:
     $$C_i^{\text{joint\_total}} = 0.70 \cdot \max_{j} C_{i,j}^{\text{joint}} + 0.30 \cdot \left(\frac{1}{4.0} \sum_{j=1}^{7} C_{i,j}^{\text{joint}}\right)$$
   - *Regra de persistência:* o motor sempre retorna e persiste **tanto** o escalar $C_i^{\text{joint\_total}}$ (para barras de resumo e SFR) **quanto** o mapa completo das 7 regiões `joint_cost_by_region[j]` (para o mapa de calor articular e alertas por articulação).

3. **Custo Neural da Série ($C_i^{\text{neural}}$):**
   $$C_i^{\text{neural}} = F_e^{\text{neural}} \cdot M_{\text{arm}}^{\text{neural}} \cdot M_{\text{RIR}}^{\text{neural}}(r_i) \cdot M_{\text{vol}}^{\text{neural}} \cdot M_{\text{tut}}^{\text{neural}} \cdot M_{\text{load}}^{\text{neural}} \cdot M_{\text{lev}}^{\text{neural}}$$

> **Decisão de Explicabilidade (Separação Limpa):** o custo bruto de cada série ($C_i^{\text{musc}}, C_{i,j}^{\text{joint}}, C_i^{\text{neural}}$) depende exclusivamente dos parâmetros da própria série, do exercício e do perfil do usuário. Efeitos de **ordem na sessão** e **volume redundante** são aplicados sobre o **Estímulo Efetivo ($E_i$)** e nos **Alertas**, garantindo que ao clicar em qualquer série na UI o usuário entenda o cálculo em 3 segundos.

---

### 1.6 Modelo de Decaimento Temporal Entre Sessões (Fadiga Residual)

Para monitorar acúmulo entre dias consecutivos (ex.: `straight_arm` em dias seguidos) e alimentar o gráfico *Fitness-Fatigue*, cada eixo decai exponencialmente conforme sua meia-vida fisiológica ($t_{1/2}$):

$$F_{\text{res}}^{\text{eixo}}(t) = \sum_{k:\ t_k < t} C_{\text{sessão}, k}^{\text{eixo}} \cdot 2^{-\frac{t - t_k}{t_{1/2}^{\text{eixo}}}}$$

| Eixo / Subsistema | Meia-vida ($t_{1/2}$) | Condição | Recuperação ~75% ($2 \cdot t_{1/2}$) |
| :--- | :---: | :--- | :---: |
| `muscular` (por padrão) | **30 h** | Sessões padrão | ~60 h (2,5 dias) |
| `articular` — `bent_arm` / `balance` | **42 h** | Estresse mecânico padrão | ~84 h (3,5 dias) |
| `articular` — `straight_arm` / `explosive` | **60 h** | Alta carga tendínea/colágeno tipo I | ~120 h (5 dias) |
| `neural` — moderado | **24 h** | `< 30%` das séries em `RPE ≥ 9.0` | ~48 h (2 dias) |
| `neural` — pico extremo | **36 h** | `≥ 30%` das séries em `RPE ≥ 9.0` | ~72 h (3 dias) |

*(Se o usuário tiver sensibilidade `sensitive` ou `protected` na região $j$, o $t_{1/2}$ articular daquela região recebe fator `1.15x` ou `1.30x` respectivamente.)*

---

## 2. Estímulo Efetivo e SFR (*Stimulus-to-Fatigue Ratio*)

### 2.1 Potencial de Estímulo Efetivo por Série ($E_i$)

$$E_i = B_e^{\text{stim}} \cdot S_{\text{RIR}}(r_i) \cdot M_{\text{goal}} \cdot M_{\text{dim}} \cdot M_{\text{order}}$$

Onde cada componente é rigorosamente definido:

1. **Estímulo Base do Exercício ($B_e^{\text{stim}}$):** derivado diretamente dos fatores do catálogo (eliminando campos redundantes no banco):
   - Se `movement_pattern == 'mobility_prehab'`: $B_e^{\text{stim}} = 0.35$
   - Caso contrário: $B_e^{\text{stim}} = \text{clamp}\left(0.60 \cdot F_e^{\text{musc}} + 0.40 \cdot F_e^{\text{neural}},\ 0.40,\ 1.35\right)$
2. **Curva Côncava de Estímulo por RIR ($S_{\text{RIR}}$):** ancorada em `RIR 2.0 → 1.00`:
   $$S_{\text{RIR}}(r) = 1.12 - 0.030 \cdot r^2$$
3. **Especificidade pelo Objetivo do Mesociclo (`MesocycleFocus` → $M_{\text{goal}}$):**

| Foco do Mesociclo (`MesocycleFocus`) | Regra para $M_{\text{goal}}$ |
| :--- | :--- |
| `accumulation_hypertrophy` | Dinâmico `6–20 reps`: `1.05`; `<6 reps`: `0.80`; `>20 reps`: `0.90`. Isometria `≥10s`: `0.90`; `<10s`: `0.78`. `mobility_prehab`: `1.00`. |
| `strength_intensification` | Dinâmico `1–6 reps` ou Isometria `4–12s`: `1.10`; Dinâmico `7–10 reps` ou Isometria `>12s`: `0.95`; `≥11 reps`: `0.70`. |
| `consolidation_peaking` | Dinâmico `1–6 reps` ou Isometria `4–12s`: `1.10`; Dinâmico `7–10 reps` ou Isometria `>12s`: `0.95`; `≥11 reps`: `0.70`. |
| `skill_acquisition` | `RIR ∈ [1.5, 3.5]`: `1.05`; `RIR > 3.5`: `0.95`; `RIR < 1.0` (degradação técnica): `0.75`. |
| `deload_resensitization` | Padrão neutro `1.00`. |

4. **Fator de Retorno Decrescente Intra-Sessão ($M_{\text{dim}}$):**
   Evita o *"junk volume"* (séries excessivas do mesmo padrão em uma única sessão após esgotamento local). Seja $n_{\text{pat}}$ o índice da série efetiva dentro do mesmo `movement_pattern` naquela sessão:
   - $n_{\text{pat}} \in [1, 6]$: `1.00`
   - $n_{\text{pat}} \in [7, 9]$: `0.85`
   - $n_{\text{pat}} \in [10, 12]$: `0.65`
   - $n_{\text{pat}} \ge 13$: `0.45`

5. **Fator de Ordem / Prontidão Intra-Sessão ($M_{\text{order}}$):**
   Avaliado usando a **fadiga neural acumulada antes do início do exercício atual** (`pre_ex_neural`), nunca penalizando séries posteriores do próprio 1º exercício:
   - Se o exercício exige SNC fresco (`arm_type ∈ {explosive, balance}` ou (`arm_type == straight_arm` e `F_e^neural ≥ 1.20`)) **E** `pre_ex_neural ≥ 5.50 UD`:
     $$M_{\text{order}} = 0.80$$
   - Caso contrário: $M_{\text{order}} = 1.00$.

---

### 2.2 Fadiga Composta ($D_i$) e Cálculo de SFR (Exercício, Sessão e Semana)

Para combinar os 3 eixos em um índice único de custo para o SFR, usamos pesos adaptáveis ao `MesocycleFocus` (ou padrão equilibrado):

$$D_i = w_m \cdot C_i^{\text{musc}} + w_j \cdot C_i^{\text{joint\_total}} + w_n \cdot C_i^{\text{neural}}$$

| Foco do Mesociclo (`MesocycleFocus`) | $w_m$ (Muscular) | $w_j$ (Articular) | $w_n$ (Neural) |
| :--- | :---: | :---: | :---: |
| **Padrão / `strength_intensification` / `consolidation_peaking` / `deload_resensitization`** | `0.35` | `0.35` | `0.30` |
| **`accumulation_hypertrophy`** | `0.40` | `0.35` | `0.25` |
| **`skill_acquisition`** | `0.20` | `0.40` | `0.40` |

> *Nota:* Para comparabilidade direta entre sessões de blocos diferentes na tela do Montador, o painel padrão usa os pesos canônicos `(0.35, 0.35, 0.30)`.

#### Fórmulas de SFR nos 3 Níveis
- **Por Exercício:**
  $$\text{SFR}_{\text{ex}} = \frac{\sum_{i \in \text{ex}} E_i}{\sum_{i \in \text{ex}} D_i}$$
- **Por Sessão:**
  $$\text{SFR}_{\text{sessão}} = \frac{\sum_{i \in \text{sessão}} E_i}{\sum_{i \in \text{sessão}} D_i}$$
- **Por Semana (Microciclo):** penaliza semanas que extrapolam o `MRV` em qualquer padrão de movimento ou o teto articular/neural semanal:
  $$\text{ExcessoMRV\_ratio} = \sum_{p} \frac{\max\left(0,\ V_p - \text{MRV}_p\right)}{\text{MRV}_p}$$
  $$\text{SFR}_{\text{semana}} = \frac{\sum_{s \in \text{semana}} E_s}{\left(\sum_{s \in \text{semana}} D_s\right) \cdot \left(1 + 0.15 \cdot \text{ExcessoMRV\_ratio}\right)}$$

#### Escala Semântica do SFR (Telemetria no Dark Mode)

| Faixa de SFR | Classificação | Cor Semântica | Interpretação Prática |
| :---: | :--- | :--- | :--- |
| **`≥ 1.00`** | **Excelente** | Verde Esmeralda | Estímulo alto por unidade de desgaste; zona ideal para acúmulo e skills |
| **`0.80 – 0.99`** | **Sustentável** | Azul Ciano | Relação equilibrada; típico de blocos híbridos e hipertrofia densa |
| **`0.65 – 0.79`** | **Custo Elevado** | Âmbar | Aceitável em blocos curtos de `strength_intensification` / `consolidation_peaking`, exige atenção ao descanso |
| **`< 0.65`** | **Ineficiente / Crítico** | Vermelho Coral | Fadiga desproporcional ("fadiga lixo", RIR 0 excessivo ou erro de ordem/sensibilidade articular) |

### 2.3 Regra de Contagem de Séries Efetivas (para `MEV / MAV / MRV`)
Nem toda série registrada vale `1.0` no volume semanal (`effectiveSetWeight ∈ {0, 0.5, 1}`):
- `is_warmup = true`, `rpe < 6.0`, ou `movement_pattern == 'mobility_prehab'` → **`0.0` série efetiva**. *(Nota: exercícios de `mobility_prehab` continuam tendo seu custo articular contabilizado no orçamento diário/semanal para evitar acumular pré-hab tendíneo pesado no mesmo dia de `straight_arm`.)*
- `rpe ∈ [6.0, 6.9]` (`RIR ∈ (3.0, 4.0]`) → **`0.5` série efetiva** (trabalho técnico/submáximo).
- `rpe ≥ 7.0` (`RIR ≤ 3.0`) → **`1.0` série efetiva** no `movement_pattern` primário.
- **Crédito Secundário (padrões sinérgicos):** exercícios multiarticulares com padrão secundário explícito no catálogo (ex.: `bar_muscle_up` / `ring_muscle_up_strict` = `vertical_pull` primário + `vertical_push` secundário; `tuck_front_lever_hold` = `horizontal_pull` + `core_compression`; `weighted_dip` = `vertical_push` + `horizontal_push` opcional) atribuem **`0.5` série efetiva** ao padrão secundário.

---

## 3. Motor de Alertas em Tempo Real (Montador de Treinos)

Toda vez que o usuário adiciona/remove um exercício, reordena a lista, altera `reps`/`hold_seconds`/`+kg`/`RIR` ou move sessões no calendário semanal, o `AlertEngine` executa de forma síncrona (`< 5 ms` no browser) e retorna uma lista priorizada de alertas (`critical` > `warning` > `info`), cada um acompanhado de um **`QuickFixAction`** aplicável em 1 clique.

| `rule_id` (`AlertCode`) | Severidade | Escopo | Gatilho Objetivo (Condição Booleana Exata) | Mensagem ao Usuário (Template PT-BR) | `QuickFixAction` Sugerida |
| :--- | :---: | :---: | :--- | :--- | :--- |
| **`SA_CONSECUTIVE_DAYS`** | `critical` (se `≥ 6.0 UD` ambos dias) / `warning` (se `≥ 4.0 UD`) | `microcycle` | Duas sessões com intervalo `< 48h` possuindo carga articular de exercícios `straight_arm` `≥ 6.0 UD` em `distal_biceps`, `wrist` ou `elbow` (ou `≥ 4.0 UD` para `warning`; também dispara `critical` se `≥ 3` sessões `straight_arm` `≥ 6.0 UD` em qualquer janela móvel de 5 dias — alinhado à regra das 48h–72h de `02` Seção 3.4) | *"Conflito de Braço Esticado: sessões de `{dia1}` e `{dia2}` acumulam `{x} UD` tendíneas em `< 48h`. Tendões de `distal_biceps`, `wrist` e `elbow` exigem 48–72h."* | `SHIFT_SESSION_DAY` (+24h de intervalo) ou `SWAP_EXERCISE` (variante `bent_arm`) |
| **`JOINT_SESSION_OVERLOAD`** | `warning` (`85–100%`) / `critical` (`> 100%`) | `session` | Existe região $j \in \text{JointRegion}$ tal que $\sum_i C_{i,j}^{\text{joint}} \ge 0.85 \cdot \text{Cap}_{\text{sessão}, j}$ (`critical` se `> 1.00`) | *"Sobrecarga em `{região}`: `{valor} UD` ({pct}% do seu teto diário de `{cap} UD`). Maior contribuinte: `{exercício_top}`."* | `INCREASE_RIR` (+1 RIR) ou `REDUCE_SETS` (-1 série) no exercício de maior impacto |
| **`JOINT_WEEKLY_OVERLOAD`** | `warning` (`85–100%`) / `critical` (`> 100%`) | `microcycle` | Existe região $j$ com soma semanal $\ge 0.85 \cdot \text{Cap}_{\text{semana}, j}$ OU fadiga residual $F_{\text{res}, j} > 0.90 \cdot \text{Cap}_{\text{sessão}, j}$ antes de nova sessão pesada | *"Acúmulo semanal em `{região}` atingiu `{pct}%` do orçamento. Risco elevado de tendinopatia."* | `SWAP_EXERCISE` (alternativa de menor estresse articular) ou `REDUCE_SETS` |
| **`NEURAL_SESSION_SPIKE`** | `warning` (`85–100%`) / `critical` (`> 100%`) | `session` | $\sum_i C_i^{\text{neural}} \ge 0.85 \cdot \text{Cap}_{\text{sessão}}^{\text{neural}}$ (`critical` se `> 1.00`) **OU** proporção de séries em `RPE ≥ 9.0` ultrapassa `max_high_rpe_ratio` do perfil (`0.65` em `low_vol_high_int`, `0.35` em `moderate_hybrid`, `0.20` em `high_vol_controlled`, `0.15` em `high_freq_skill`) | *"Pico de Fadiga Neural: `{valor} UD` ({pct}% do limite) com `{pct_rpe9}%` das séries em RPE ≥ 9.0."* | `CAP_ACCESSORIES_RIR` (ajusta acessórios para `RIR ≥ 2.0`) |
| **`NEURAL_WEEKLY_ACCUMULATION`** | `warning` / `critical` | `microcycle` | Soma neural semanal `> 100%` de $\text{Cap}_{\text{semana}}^{\text{neural}}$ **OU** `≥ 3` sessões consecutivas com `> 75%` do teto neural sem dia de descanso neural | *"Fadiga Neural Acumulada na semana ({pct}%). Queda provável de força máxima e coordenação em skills."* | `SHIFT_SESSION_DAY` (inserir dia de descanso/baixa carga neural) |
| **`SKILL_ORDER_FATIGUED`** | `warning` (`5.5–12 UD`) / `critical` (`> 12 UD`) | `session` | Exercício com `arm_type ∈ {explosive, balance}` ou (`straight_arm` e `F_neural ≥ 1.2`) iniciado com `pre_ex_neural ≥ 5.5 UD` (ou após `≥ 6` séries fatigantes do mesmo complexo) | *"Ordem subótima: `{exercício}` posicionado após `{pre_ex_neural} UD` de fadiga neural (estímulo técnico reduzido em -20%)."* | `REORDER_EXERCISE_FIRST` (move para o início da sessão) |
| **`VOLUME_ABOVE_MRV`** | `warning` (`MAV_high < V ≤ MRV`) / `critical` (`V > MRV`) | `microcycle` | Séries efetivas semanais $V_p > \text{MRV}_p$ em algum padrão $p$, **OU** soma de empurrar (`horizontal_push + vertical_push`) `> 0.80 × (MRV_hp + MRV_vp)` (idem para puxar) | *"Volume acima do MRV em `{padrão}`: `{V} séries` (MRV: `{MRV}`). Risco de fadiga superar adaptação."* | `REDUCE_SETS` até `MAV_high` |
| **`VOLUME_BELOW_MEV`** | `info` | `microcycle` | Padrão ativo no mesociclo (exceto `deload_resensitization` ou manutenção) com $V_p < \text{MEV}_p$ | *"Abaixo do MEV em `{padrão}`: `{V} séries` (MEV: `{MEV}`). Estímulo pode ser insuficiente para progredir."* | `ADD_SETS` (+1 série no exercício principal do padrão) |
| **`JUNK_VOLUME_SESSION`** | `warning` | `session` | Mais de `9` séries efetivas para o mesmo `movement_pattern` em uma única sessão (`> 7` em `low_vol_high_int`, `> 6` em `high_freq_skill`) | *"Retorno decrescente em `{padrão}`: `{n} séries` na mesma sessão reduzem o estímulo das últimas séries para 65%."* | `SPLIT_VOLUME_TO_DAY` (redistribuir para 2ª sessão semanal) |
| **`LOW_SFR_WARNING`** | `warning` | `session` / `set` | $\text{SFR}_{\text{sessão}} < 0.72$ em `accumulation_hypertrophy` / `skill_acquisition` (ou `< 0.65` em `strength_intensification` / `consolidation_peaking`), **OU** qualquer exercício acessório (`F_neural < 1.0`) executado a `RIR = 0` com $\text{SFR}_{\text{ex}} < 0.65$ | *"Eficiência baixa (SFR `{sfr}`): o custo articular/neural está alto demais para o estímulo gerado."* | `INCREASE_RIR` (elevar séries de `RIR 0` para `RIR 1.5–2.0`) |
| **`PUSH_PULL_IMBALANCE`** | `info` (`1.25–1.35`) / `warning` (`> 1.35`) | `microcycle` | Razão de séries efetivas ou desgaste articular anterior $\frac{V_{\text{hpush}} + V_{\text{vpush}}}{V_{\text{hpull}} + V_{\text{vpull}}} > 1.35$ (com mínimo de 6 séries de push) | *"Desequilíbrio Push/Pull ({ratio}:1): excesso de empurrar eleva risco em `shoulder` e `scapula`."* | `ADD_EXERCISE_SUGGESTION` (adicionar remada horizontal ou pré-hab escapular) |
| **`DELOAD_TRIGGERED`** | `critical` | `mesocycle` | `DeloadScore ≥ 60` ou dor articular persistente `≥ 6/10` (calculado na Seção 5.3) | *"Recomendação de Deload (score `{score}/100`): sinais convergentes de fadiga acumulada."* | `INSERT_DELOAD_WEEK` (gera semana `deload_resensitization`: `-45%` vol, `RIR ≥ 3.0`) |

---

## 4. Modelo Completo de Individualidade ("Training Fingerprint")

A plataforma modela o atleta como um **vetor individual evolutivo**, e não uma média populacional. O perfil inicial parte de 4 arquétipos fisiológicos validados na prática da calistenia e é refinado ao longo dos mesociclos.

### 4.1 Os 4 Perfis de Responsividade (`responsiveness_style`)

| Perfil (`responsiveness_style`) | Arquétipo Fisiológico | RIR/RPE Alvo | Faixa Típica de Reps / Holds | Frequência por Padrão | Máx. % Séries em `RPE ≥ 9.0` |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **`low_vol_high_int`** | Alta recrutabilidade neural, menor tolerância a volume lixo; responde muito bem a tensão máxima e alavancas pesadas | `RIR 0.5–1.5` (`RPE 8.5–9.5`) | `1–6 reps` / `4–10s` | `1.5 – 2×/sem` | `65%` |
| **`moderate_hybrid`** | Perfil equilibrado entre força, hipertrofia e skills; boa versatilidade entre blocos | `RIR 1.5–2.5` (`RPE 7.5–8.5`) | `5–12 reps` / `8–15s` | `2 – 3×/sem` | `35%` |
| **`high_vol_controlled`** | Alta capacidade de trabalho estrutural/metabólico; evolui melhor acumulando volume sem ir à falha | `RIR 2.0–3.0` (`RPE 7.0–8.0`) | `8–16 reps` / `10–20s` | `2.5 – 3.5×/sem` | `20%` |
| **`high_freq_skill`** | Aprendizado motor e força neural via exposição frequente com baixíssima fadiga residual (*Grease the Groove* estruturado) | `RIR 2.5–4.0` (`RPE 6.0–7.5`) | `2–6 reps` / `5–12s` (alta qualidade) | `4 – 6×/sem` | `15%` |

### 4.2 Marcos Iniciais de Volume Semanal (`MEV / MAV / MRV`) por Perfil e Padrão

Valores em **séries efetivas/semana** (nível **Intermediário** como base; escalonamento de experiência abaixo).

| Padrão (`movement_pattern`) | `low_vol_high_int` (MEV / MAV / MRV) | `moderate_hybrid` (MEV / MAV / MRV) | `high_vol_controlled` (MEV / MAV / MRV) | `high_freq_skill` (MEV / MAV / MRV) |
| :--- | :---: | :---: | :---: | :---: |
| `horizontal_push` | `4 / 6–8 / 10` | `6 / 9–12 / 15` | `8 / 12–16 / 20` | `6 / 10–14 / 18` |
| `vertical_push` | `4 / 5–7 / 9` | `6 / 8–11 / 14` | `8 / 11–15 / 18` | `6 / 9–13 / 16` |
| `horizontal_pull` | `5 / 7–9 / 11` | `6 / 10–13 / 16` | `8 / 13–17 / 22` | `6 / 10–15 / 19` |
| `vertical_pull` | `5 / 7–9 / 11` | `6 / 10–13 / 16` | `8 / 13–17 / 22` | `6 / 10–15 / 19` |
| `legs` | `4 / 6–8 / 11` | `6 / 9–13 / 16` | `8 / 12–17 / 22` | `4 / 6–10 / 14` |
| `core_compression` | `4 / 6–8 / 12` | `6 / 8–12 / 16` | `8 / 10–15 / 20` | `6 / 10–14 / 18` |
| `mobility_prehab` | *Sem MRV* (alvo: `30–60 min/sem`, `3–5×/sem`) | *Sem MRV* (`30–60 min/sem`) | *Sem MRV* (`30–60 min/sem`) | *Sem MRV* (`45–90 min/sem`) |

> **Regra de Teto Combinado de Cadeia (Anti-Sobrecarga Sistêmica de Ombro/Cotovelo):**
> Na calistenia, `horizontal_push` (Planche/Flexões) e `vertical_push` (HSPU/Dips) compartilham deltoide anterior, tríceps e cápsula do ombro. O teto combinado semanal é limitado a:
> $$\text{MRV}_{\text{push\_total}} = \text{round}\left(0.80 \cdot (\text{MRV}_{\text{hpush}} + \text{MRV}_{\text{vpush}})\right), \qquad \text{MRV}_{\text{pull\_total}} = \text{round}\left(0.80 \cdot (\text{MRV}_{\text{hpull}} + \text{MRV}_{\text{vpull}})\right)$$
> *Exemplo (`moderate_hybrid`):* `MRV_hpush (15) + MRV_vpush (14) = 29`, porém `MRV_push_total = 23 séries/semana` (evita estourar o ombro tentando atingir o MRV dos dois padrões simultaneamente).

#### Fator de Condicionamento / Experiência Tendínea (`training_age_tier`)
Ajusta os marcos iniciais e tetos articulares no onboarding:
- **`beginner` (< 1 ano de calistenia estruturada):** `MEV/MAV/MRV × 0.80` e tetos articulares `× 0.75` (tendões adaptam-se mais devagar que músculos!).
- **`intermediate` (1–3 anos):** `× 1.00` (referência das tabelas).
- **`advanced` (3+ anos / histórico `straight_arm` sólido):** `MEV/MAV/MRV × 1.15` e tetos articulares `× 1.20`.

### 4.3 Tetos de Desgaste (Orçamento de UD) por Perfil — Sessão e Semana

*(Calibrados diretamente sobre os coeficientes seed `0.0–2.0` do catálogo de 60 exercícios em `02-biblioteca-skills-periodizacao.md`, evitando falsos positivos em templates saudáveis como `Upper A` e `Push 1`.)*

#### Tetos Sistêmicos (`muscular` e `neural`) — Nível Intermediário

| Perfil (`responsiveness_style`) | `session_muscular_cap` | `weekly_muscular_cap` | `session_neural_cap` | `weekly_neural_cap` |
| :--- | :---: | :---: | :---: | :---: |
| **`low_vol_high_int`** | `20.0 UD` | `54.0 UD` | `28.0 UD` | `72.0 UD` |
| **`moderate_hybrid`** | `24.0 UD` | `74.0 UD` | `25.0 UD` | `76.0 UD` |
| **`high_vol_controlled`** | `28.0 UD` | `94.0 UD` | `22.0 UD` | `70.0 UD` |
| **`high_freq_skill`** | `18.0 UD` | `70.0 UD` | `19.0 UD` | `80.0 UD` |

#### Tetos Articulares Base por Região (`JointRegion`) — Nível Intermediário
As 7 regiões possuem tolerâncias anatômicas diferentes (ex.: `distal_biceps` e `wrist` têm margem muito menor para sobrecarga súbita do que `shoulder` ou `knee`):

| Região Articular (`JointRegion`) | `session_joint_cap` Base (UD) | `weekly_joint_cap` Base (UD) | Multiplicador por Perfil (`low_vol` / `mod` / `high_vol` / `high_freq`) |
| :--- | :---: | :---: | :---: |
| **`distal_biceps`** | `18.0 UD` | `42.0 UD` | `1.00 / 1.00 / 1.00 / 0.90` |
| **`wrist`** | `20.0 UD` | `50.0 UD` | `1.00 / 1.00 / 1.00 / 1.05` |
| **`elbow`** | `22.0 UD` | `54.0 UD` | `1.00 / 1.00 / 1.00 / 0.95` |
| **`shoulder`** | `26.0 UD` | `68.0 UD` | `1.00 / 1.05 / 1.05 / 1.00` |
| **`scapula`** | `24.0 UD` | `64.0 UD` | `1.00 / 1.05 / 1.05 / 1.05` |
| **`lower_back`** | `20.0 UD` | `52.0 UD` | `1.00 / 1.00 / 1.00 / 0.95` |
| **`knee`** | `24.0 UD` | `64.0 UD` | `1.00 / 1.05 / 1.10 / 1.00` |

### 4.4 Modificadores de Sensibilidade Articular Individual (`joint_sensitivity_map`)

Cada uma das 7 regiões possui um estado individual configurado no perfil do atleta (e ajustável pela calibração assistida):

| Nível | Valor ($S_{\text{user}, j}$) | Efeito Prático no Orçamento | Quando usar |
| :--- | :---: | :--- | :--- |
| **`resilient`** | `0.85` | Reduz custo articular em -15% (permite ~18% mais carga) | Articulação altamente condicionada, sem histórico de dor |
| **`normal`** | `1.00` | Padrão neutro | Sem queixas ou limitações específicas |
| **`sensitive`** | `1.25` | Amplifica custo articular em +25% (reduz margem efetiva em ~20%) | Histórico de rigidez, epicondilite prévia ou início de transição para `straight_arm` |
| **`protected`** | `1.50` | Amplifica custo articular em +50% (reduz margem efetiva em ~33% e antecipa alertas) | Retorno de lesão, tendinopatia recente ou desconforto recorrente |

> **Regra Anti-Dupla Penalização:** $S_{\text{user}, j}$ é aplicado **exclusivamente no numerador** (no cálculo de $C_{i,j}^{\text{joint}}$ na Seção 1.5), mantendo `session_joint_cap[j]` e `weekly_joint_cap[j]` fixos na escala base. Na UI, o atleta visualiza de forma cristalina: *"Bíceps Distal: 23.3 / 18.0 UD (130%) — inclui modificador Sensível (1.25×)"*.

### 4.5 Modo Pré-Calibrado vs. Ajuste Avançado (Governança de Parâmetros)

| Dimensão | Modo Pré-Calibrado (Padrão — 90% dos usuários) | Modo Ajuste Avançado (Opt-in) |
| :--- | :--- | :--- |
| **Configuração exigida** | Escolher `responsiveness_style`, `training_age_tier`, `bodyweight_kg` e marcar sensibilidades nas 7 articulações | Todos os controles do Modo Pré-Calibrado + overrides granulares |
| **Marcos `MEV / MAV / MRV`** | Calculados automaticamente pelas tabelas da Seção 4.2 | Editáveis por `movement_pattern` com invariante Zod obrigatório: `2 ≤ MEV < MAV_low ≤ MAV_high < MRV ≤ 30` |
| **Coeficientes dos exercícios** | Valores pré-calibrados do catálogo seed (`0.0–2.0`) | Override pessoal em `user_exercise_overrides` (`0.0–2.0`, nunca sobrescreve o catálogo global) |
| **Tetos de UD (Sessão/Semana)** | Derivados do perfil + experiência | Ajuste fino por multiplicador global ou por eixo (`0.70×` a `1.30×`) |
| **Segurança e Reversibilidade** | Protegido contra configurações inválidas | Auditoria de alterações + botão **"Restaurar Padrão Pré-Calibrado"** por exercício ou global |

---

## 5. Algoritmo de Biofeedback, Auto-regulação e Calibração Assistida

O sistema fecha o ciclo **Planejar → Executar → Medir → Recalibrar**, ajustando tanto o **treino de hoje** (curto prazo) quanto o **perfil individual** (médio/longo prazo).

```mermaid
flowchart TD
    A["Check-in Pré-Treino (10s): Sono, Energia, Dor Articular 0-10"] --> B["Cálculo do Índice de Prontidão (R_pre: 0-100)"]
    B --> C{"Zona de Prontidão"}
    C -->|"Verde >= 75 e dor <= 2"| D["Executar 100% do Plano"]
    C -->|"Amarela 55-74 ou dor 3-4"| E["Auto-regulação Leve (-20% vol, RIR +1)"]
    C -->|"Laranja 35-54 ou dor 5-6"| F["Micro-sessão (-45% vol, RPE <= 7.5, trocar exerc. da região)"]
    C -->|"Vermelha < 35 ou dor >= 7"| G["Bloqueio de Segurança na Região / Descanso Ativo"]
    D & E & F --> H["Execução & Log Pós-Treino (sRPE, Qualidade Técnica, Dor Pós)"]
    H --> I["Monitoramento Semanal: DeloadScore (0-100)"]
    I -->|"Score >= 60"| J["Sugestão Ativa de Semana de Deload"]
    I -->|"Fim do Mesociclo"| K["Motor de Calibração: Progresso vs. Recuperação -> Proposta de ajuste MEV/MAV/MRV e S_user"]
```

### 5.1 Check-in Pré-Treino e Auto-regulação da Sessão do Dia

**Entradas (escala unificada):**
- `sleep_score` (`1–10`; na UI rápida de 5 ícones mapeia para `2, 4, 6, 8, 10`)
- `energy_score` (`1–10`)
- `joint_discomfort_scores[j]` (`0–10` para cada região sinalizada; `0` = sem incômodo, `10` = dor aguda incapacitante). Seja $p_{\max} = \max_j \text{joint\_discomfort}[j]$.

**Cálculo do Índice de Prontidão ($R_{\text{pre}} \in [0, 100]$):**

$$R_{\text{base}} = 10 \cdot \left(0.45 \cdot \text{sleep\_score} + 0.55 \cdot \text{energy\_score}\right)$$

$$\text{PenalidadeDor}(p_{\max}) = \begin{cases} 0 & \text{se } p_{\max} \le 2 \\ 10 & \text{se } p_{\max} \in \{3, 4\} \\ 25 & \text{se } p_{\max} \in \{5, 6\} \\ 45 & \text{se } p_{\max} \ge 7 \end{cases}$$

$$R_{\text{pre}} = \text{clamp}\left(R_{\text{base}} - \text{PenalidadeDor}(p_{\max}),\ 0,\ 100\right)$$

#### Matriz Determinística de Auto-regulação da Sessão

| Zona | Condição | Ajuste de Volume | Ajuste de Esforço (RIR/RPE) | Regra para Articulação com Dor ($j^*$) |
| :--- | :--- | :--- | :--- | :--- |
| **Verde** | `R_pre ≥ 75` **E** `p_max ≤ 2` | `100%` (se `R_pre ≥ 90`, permitir progressão de `+1 rep/+2s/+2.5kg` mantendo RIR alvo) | Conforme planejado | Sem restrições |
| **Amarela** | `55 ≤ R_pre < 75` **OU** `p_max ∈ {3, 4}` | **-20% a -25%** (ex.: `4→3` séries nos exercícios principais) | **`+1.0 RIR`** (teto `RPE ≤ 8.5`; eliminar `RIR 0`) | Reduzir `session_joint_cap[j*]` em `-25%`; substituir `straight_arm` máximo por variação assistida/elástico |
| **Laranja** | `35 ≤ R_pre < 55` **OU** `p_max ∈ {5, 6}` | **-40% a -50%** (modo manutenção técnica) | **`RPE ≤ 7.5` (`RIR ≥ 2.5`)** | **Remover/substituir** exercícios com $F_{e, j^*}^{\text{joint}} \ge 1.0$ por alternativas neutras ou `mobility_prehab` |
| **Vermelha** | `R_pre < 35` **OU** `p_max ≥ 7` | **Sessão suspensa** ou substituída por mobilidade/caminhada leve | Apenas `RPE ≤ 6.0` fora da região afetada | **Bloqueio de segurança** em $j^*$ (aviso explícito: não carregar articulação com dor aguda `≥ 7/10`) |

---

### 5.2 Feedback Pós-Treino e Divergência de Custo Interno ($\Delta_{\text{sRPE}}$)

Ao concluir o treino (15 segundos), o atleta registra:
- `session_srpe` (`1–10`): percepção global de esforço da sessão;
- `technical_quality` (`1–5`): qualidade da linha corporal, bloqueio de cotovelo/escápula e controle de ritmo;
- `post_joint_discomfort[j]` (`0–10`): incômodo imediato ou tardio (editável em até 24h).

O motor compara o esforço subjetivo real com o **`expected_srpe`** previsto pelo desgaste nos 3 eixos:

$$U_{\max} = \max\left(\frac{C_{\text{sessão}}^{\text{musc}}}{\text{Cap}_{\text{sessão}}^{\text{musc}}},\ \frac{C_{\text{sessão}}^{\text{neural}}}{\text{Cap}_{\text{sessão}}^{\text{neural}}},\ \max_{j}\frac{C_{\text{sessão}, j}^{\text{joint}}}{\text{Cap}_{\text{sessão}, j}^{\text{joint}}}\right)$$

$$\text{expected\_srpe} = \text{clamp}\left(4.0 + 4.8 \cdot U_{\max},\ 4.0,\ 10.0\right)$$

$$\Delta_{\text{sRPE}} = \text{session\_srpe} - \text{expected\_srpe}$$

- Se $\Delta_{\text{sRPE}} \ge +1.5$ em **2 sessões consecutivas**, o atleta está sentindo a carga significativamente mais pesada do que seus tetos preveem — indicador precoce de fadiga sistêmica acumulada ou tetos superestimados.
- Se $\Delta_{\text{sRPE}} \le -1.5$ de forma consistente com boa progressão, a capacidade real de recuperação do atleta está acima dos tetos atuais.

---

### 5.3 Algoritmo Objetivo de Sugestão de Deload (`DeloadScore`)

Avaliado automaticamente ao final de cada sessão e na virada de microciclo. O `DeloadScore` soma pontos (`0–100`, limitado a `100`) a partir de 6 gatilhos objetivos:

| # | Indicador | Regra Objetiva | Pontos |
| :---: | :--- | :--- | :---: |
| **1** | **Queda de Prontidão** | `R_pre` caiu por **3 sessões consecutivas** **OU** média móvel 7 dias de `R_pre < 60` | `+30` |
| **2** | **Regressão de Performance** | Queda `≥ 5%` em carga efetiva (`BW + lastro`), reps no mesmo RIR ou `hold_seconds` em `≥ 2` exercícios principais por 2 sessões seguidas | `+30` |
| **3** | **Tendência de Dor Articular** | Qualquer região com `joint_discomfort ≥ 4` em `≥ 2` sessões na mesma semana **OU** elevação média `≥ +2.0 pts` vs. Semana 1 do bloco | `+35` |
| **4** | **Sobrecarga de MRV / Tetos** | Semana atual com `≥ 2` padrões `> MRV` **OU** desgaste semanal articular/neural `> 105%` do teto por 2 semanas seguidas | `+25` |
| **5** | **Qualidade Técnica & sRPE** | `technical_quality ≤ 2/5` **OU** $\Delta_{\text{sRPE}} \ge +1.5$ em `≥ 2` sessões consecutivas | `+20` |
| **6** | **Tempo em Acúmulo** | `≥ 6` semanas seguidas sem deload (ou `≥ 4` semanas para `low_vol_high_int` em intensificação) | `+15` |

#### Regra de Disparo e Protocolo de Deload Gerado
- **`DeloadScore < 35`:** Prosseguir com progressão planejada do mesociclo.
- **`35 ≤ DeloadScore < 60`:** *Alerta Preventivo (Âmbar)* — manter volume/carga constantes nesta semana (não adicionar séries nem subir RPE) e monitorar sono/articulações.
- **`DeloadScore ≥ 60`** *(ou gatilho de override: dor articular `≥ 6/10` em 2 sessões)*: **Disparo Ativo de Deload (`DELOAD_TRIGGERED`)**. Protocolo automático sugerido por 5–7 dias:
  - **Volume:** `-40% a -50%` das séries efetivas;
  - **Esforço:** travar `RPE ≤ 7.0` (`RIR ≥ 3.0`);
  - **Proteção Tendínea:** suspender isometrias `straight_arm` máximas e cargas `> 85% 1RM`; manter frequência de `balance` leve e `mobility_prehab`.

---

### 5.4 Calibração Assistida Entre Mesociclos (Recalibração de `MEV / MAV / MRV` e `S_user`)

Ao concluir um mesociclo (`≥ 4 semanas` com `≥ 70%` de aderência registrada), o `CalibrationEngine` gera um **Relatório de Calibração** (sempre como proposta explícita com botão *"Aplicar Ajustes"* / *"Manter Atual"* — nunca altera o perfil silenciosamente).

Para cada `movement_pattern` $p$, calcula-se:
- **Taxa de Progressão ($P_{\text{rate}, p}$):** variação percentual média da melhor série normalizada (e1RM `BW + lastro`, reps no mesmo RIR ou `hold_seconds` limpo) entre a Semana 1 e o pico do bloco:
  - **Alta:** `≥ +5.0%` (ou desbloqueio de novo nó na Skill Tree)
  - **Moderada:** `+2.0% a +4.9%`
  - **Estagnada / Regressão:** `< +2.0%`
- **Índice de Recuperação do Bloco ($Rec_{\text{block}}$):**
  - **Ótima:** `R_pre` médio `≥ 75`, dor máxima semanal recorrente `≤ 2`, `ΔsRPE` médio `≤ +0.5`, sem deload precoce.
  - **Limiar:** `R_pre` `62–74`, dor esporádica `3`, deload apenas na semana alvo.
  - **Sobrecarga:** `R_pre < 62`, dor `≥ 4` recorrente, `ΔsRPE ≥ +1.2`, ou deload disparado antes da semana 4.

#### Matriz de Decisão de Recalibração Assistida

| Progresso ($P_{\text{rate}, p}$) | Recuperação ($Rec_{\text{block}}$) | Volume Médio Executado | Ação Proposta no Perfil Individual |
| :--- | :--- | :--- | :--- |
| **Alto (`≥ +5%`)** | **Ótima** | Dentro do `MAV` | **Manter `MEV/MAV`**; opcional testar **`MRV +1 série`** e tetos `+5%` |
| **Estagnado (`< +2%`)** | **Ótima** | Próximo ao `MEV` | Estímulo insuficiente → propor **`MEV +1`, `MAV +1..2` séries** (ou testar perfil com mais volume) |
| **Moderado/Alto** | **Limiar** | Próximo ao `MRV` | Zona exata encontrada → **fixar `MAV_high` e `MRV` atuais** como calibração validada |
| **Estagnado ou Regressão** | **Sobrecarga** | Qualquer (especialmente `≥ MAV_high`) | Fadiga excedeu recuperação → propor **`MRV -2 séries` (`-15%`)**, reduzir tetos articular/neural em **`-10% a -15%`** |
| **Qualquer** | **Dor recorrente `≥ 4`** em região $j^*$ | Qualquer | Propor aumento de sensibilidade **`S_user[j*] +0.25`** (ex.: `normal 1.00 → sensitive 1.25`) |

#### Índice de Eficiência Entre Blocos ("O que funciona melhor para você")
Compara mesociclos concluídos de estilos diferentes usando:

$$\text{EfficiencyIndex}_{\text{bloco}} = \frac{\overline{P_{\text{rate}}} \cdot 100}{\overline{D_{\text{semanal}}} \cdot \left(1 + 0.10 \cdot \overline{p_{\max}}\right)}$$

Se após 2+ blocos concluídos um estilo apresentar `EfficiencyIndex` `≥ 25%` superior com menor incidência de dor articular, a plataforma recomenda atualizar o `responsiveness_style` primário do atleta.

---

## 6. Dois Exemplos Numéricos Completos Passo a Passo (Fixtures Vitest)

**Atleta de Referência:** `bodyweight_kg = 75.0 kg`, `training_age_tier = 'intermediate'`, `leverage_factor = 1.00`.  
Todos os fatores base abaixo correspondem **exatamente** aos registros seed do catálogo em `02-biblioteca-skills-periodizacao.md` e servem diretamente como *golden fixtures* para a suíte unitária Vitest (`src/domain/fatigue-engine`). Arredondamento de exibição: 2 casas decimais (precisão IEEE-754 mantida internamente).

---

### 6.1 Sessão A — Alta Intensidade / Baixo Volume (10 séries totais)

- **Perfil:** `low_vol_high_int` (`session_muscular_cap = 20.0`, `session_neural_cap = 28.0`; tetos articulares: `wrist = 20.0`, `elbow = 22.0`, `distal_biceps = 18.0`, `shoulder = 26.0`, `scapula = 24.0`, `lower_back = 20.0`, `knee = 24.0`).
- **Foco do Bloco (`MesocycleFocus`):** `strength_intensification`.
- **Sensibilidade Articular:** **`distal_biceps = sensitive (1.25)`**; demais regiões `normal (1.00)`.

#### Exercícios e Fatores Base (Catálogo Seed `02`)
1. **`straddle_planche_hold`** (`#9` em `02`) — `horizontal_push`, `straight_arm`, `leverage_level = 'straddle'`  
   `F_musc = 1.4`, `F_neural = 1.8`, `F_joints = {wrist: 1.9, elbow: 1.6, distal_biceps: 1.9, shoulder: 2.0, scapula: 1.5, lower_back: 0.6, knee: 0.0}`  
   *Prescrição:* `3 × 7s @RIR 1.0 (RPE 9.0)` + `1 × 7s @RIR 0.0 (RPE 10.0)` (última série levada à falha).
2. **`weighted_dip`** (`#12` em `02`) — `vertical_push`, `bent_arm`  
   `F_musc = 1.6`, `F_neural = 1.6`, `F_joints = {wrist: 0.7, elbow: 1.1, distal_biceps: 0.3, shoulder: 1.4, scapula: 0.8, lower_back: 0.2, knee: 0.0}`  
   *Prescrição:* `3 × 5 reps`, `tempo = 2-1-1-0`, `+30 kg`, `@RIR 1.0 (RPE 9.0)`.
3. **`bar_muscle_up`** (`#35` em `02`) — `vertical_pull`, `explosive` *(propositalmente posicionado em 3º lugar para demonstrar o alerta de ordem)*  
   `F_musc = 1.4`, `F_neural = 1.8`, `F_joints = {wrist: 1.3, elbow: 1.6, distal_biceps: 0.9, shoulder: 1.5, scapula: 1.2, lower_back: 0.3, knee: 0.0}`  
   *Prescrição:* `3 × 3 reps`, `tempo = 1-0-X-0`, peso corporal, `@RIR 1.0 (RPE 9.0)`.

---

#### Cálculo Passo a Passo — Sessão A

##### Exercício 1: `straddle_planche_hold` (`pre_ex_neural = 0.00 UD` → $M_{\text{order}} = 1.00$)
- Modificadores fixos (`straight_arm`, `hold = 7s`, `BW`, `leverage_factor = 1.00`):
  - $M_{\text{arm}} = (0.85,\ 1.15,\ 1.10)$
  - $M_{\text{hold}}(7\text{s}) = (0.55 + 0.45\sqrt{0.7},\ 0.65 + 0.35 \cdot 0.7^{0.8},\ 1.22 - 0.022 \cdot 7) = (0.93,\ 0.91,\ 1.07)$
  - $M_{\text{tut}} = M_{\text{load}} = M_{\text{lev}} = 1.00$
  - $B_e^{\text{stim}} = \text{clamp}(0.60(1.4) + 0.40(1.8),\ 0.40,\ 1.35) = \mathbf{1.35}$; $M_{\text{goal}}(\text{strength\_intensification}, 7\text{s}) = 1.10$; $M_{\text{dim}} = 1.00$.

- **Séries 1 a 3 (`RIR = 1.0 / RPE = 9.0`):** $M_{\text{RIR}} = (1.30,\ 1.38,\ 1.64)$, $S_{\text{RIR}} = 1.09$.
  - $C^{\text{musc}} = 1.4 \times 0.85 \times 1.30 \times 0.93 = \mathbf{1.43\text{ UD}}$
  - $C^{\text{neural}} = 1.8 \times 1.10 \times 1.64 \times 1.07 = \mathbf{3.46\text{ UD}}$
  - Custos articulares (fator comum $1.15 \times 1.38 \times 0.91 = 1.444$):
    - `wrist`: $1.9 \times 1.444 = 2.74$; `elbow`: $1.6 \times 1.444 = 2.31$; **`distal_biceps`**: $1.9 \times 1.444 \times \mathbf{1.25} = \mathbf{3.43}$; `shoulder`: $2.0 \times 1.444 = 2.89$; `scapula`: $2.17$; `lower_back`: $0.87$.
    - Soma = $14.40$, Máximo = $3.43$ (`distal_biceps`) $\Rightarrow C^{\text{joint\_total}} = 0.70(3.43) + 0.30(14.40/4) = \mathbf{3.48\text{ UD}}$.
  - Estímulo: $E = 1.35 \times 1.09 \times 1.10 = \mathbf{1.62\text{ UE}}$.
  - Fadiga Composta: $D = 0.35(1.43) + 0.35(3.48) + 0.30(3.46) = \mathbf{2.76\text{ UD}} \Rightarrow \text{SFR} = \mathbf{0.59}$.

- **Série 4 (`RIR = 0.0 / RPE = 10.0` — salto não-linear da falha!):** $M_{\text{RIR}} = (1.74,\ 2.01,\ 2.87)$, $S_{\text{RIR}} = 1.12$.
  - $C^{\text{musc}} = 1.4 \times 0.85 \times 1.74 \times 0.93 = \mathbf{1.92\text{ UD}}$ *(+34% vs. série em RIR 1)*
  - $C^{\text{neural}} = 1.8 \times 1.10 \times 2.87 \times 1.07 = \mathbf{6.05\text{ UD}}$ *(+75% vs. RIR 1!)*
  - Custos articulares (fator comum $1.15 \times 2.01 \times 0.91 = 2.106$):
    - `wrist`: $4.00$; `elbow`: $3.37$; **`distal_biceps`**: $1.9 \times 2.106 \times 1.25 = \mathbf{5.00}$; `shoulder`: $4.21$; `scapula`: $3.16$; `lower_back`: $1.26$.
    - Soma = $21.01$, Máximo = $5.00$ $\Rightarrow C^{\text{joint\_total}} = 0.70(5.00) + 0.30(21.01/4) = \mathbf{5.08\text{ UD}}$.
  - Estímulo: $E = 1.35 \times 1.12 \times 1.10 = \mathbf{1.66\text{ UE}}$ *(ganho de apenas `+0.04 UE` = `+2.5%` vs. RIR 1!)*.
  - Fadiga Composta: $D = 0.35(1.92) + 0.35(5.08) + 0.30(6.05) = \mathbf{4.27\text{ UD}} \Rightarrow \text{SFR} = \mathbf{0.39}$!

- **Subtotal `straddle_planche_hold` (4 séries):** `Musc = 6.22`, `Joint_tot = 15.52`, `Neural = 16.44`, `Estímulo = 6.52`, `D = 12.54`, **`SFR = 0.52`**.

##### Exercício 2: `weighted_dip` (`3 × 5 reps +30 kg`, `2-1-1-0`, `RIR 1.0`)
- `pre_ex_neural = 16.44 UD` (mas é `bent_arm`, logo $M_{\text{order}} = 1.00$).
- Modificadores:
  - $M_{\text{arm}} = (1.00,\ 1.00,\ 1.00)$; $M_{\text{RIR}}(1.0) = (1.30,\ 1.38,\ 1.64)$
  - $M_{\text{rep}}(5) = (0.93,\ 1.05,\ 1.20)$
  - $M_{\text{tut}}(E=2, B=1) = (1.05,\ 1.06,\ 1.00)$
  - $\rho_{\text{load}} = +30 / 75 = +0.40 \Rightarrow M_{\text{load}} = (1.10,\ 1.26,\ 1.22)$
- **Por série (×3):**
  - $C^{\text{musc}} = 1.6 \times 1.30 \times 0.93 \times 1.05 \times 1.10 = \mathbf{2.22\text{ UD}}$
  - $C^{\text{neural}} = 1.6 \times 1.64 \times 1.20 \times 1.00 \times 1.22 = \mathbf{3.83\text{ UD}}$
  - Articular (fator $1.38 \times 1.05 \times 1.06 \times 1.26 = 1.928$): `shoulder = 2.70`, `elbow = 2.12`, `scapula = 1.54`, `wrist = 1.35`, `distal_biceps = 0.72` (com `1.25×`), `lower_back = 0.39` (soma `8.82`) $\Rightarrow C^{\text{joint\_total}} = \mathbf{2.55\text{ UD}}$.
  - $B_e^{\text{stim}} = \text{clamp}(0.60(1.6) + 0.40(1.6),\ 0.40,\ 1.35) = 1.35 \Rightarrow E = 1.35 \times 1.09 \times 1.10 = \mathbf{1.62\text{ UE}}$.
  - $D = 0.35(2.22) + 0.35(2.55) + 0.30(3.83) = \mathbf{2.82\text{ UD}} \Rightarrow \text{SFR} = \mathbf{0.57}$.
- **Subtotal `weighted_dip` (3 séries):** `Musc = 6.67`, `Joint_tot = 7.65`, `Neural = 11.48`, `Estímulo = 4.86`, `D = 8.46`, **`SFR = 0.57`**.

##### Exercício 3: `bar_muscle_up` (`3 × 3 reps`, `1-0-X-0`, `RIR 1.0`)
- **`pre_ex_neural = 16.44 + 11.48 = 27.93 UD ≥ 5.50 UD`** e `arm_type = explosive` $\Rightarrow$ **Penalidade de ordem aplicada: $M_{\text{order}} = 0.80$!**
- Modificadores:
  - $M_{\text{arm}} = (0.80,\ 1.10,\ 1.15)$; $M_{\text{RIR}}(1.0) = (1.30,\ 1.38,\ 1.64)$
  - $M_{\text{rep}}(3) = (0.88,\ 1.15,\ 1.29)$; $M_{\text{tut}} = M_{\text{load}} = 1.00$.
- **Por série (×3):**
  - $C^{\text{musc}} = 1.4 \times 0.80 \times 1.30 \times 0.88 = \mathbf{1.27\text{ UD}}$
  - $C^{\text{neural}} = 1.8 \times 1.15 \times 1.64 \times 1.29 = \mathbf{4.36\text{ UD}}$
  - Articular (fator $1.10 \times 1.38 \times 1.15 = 1.741$): `elbow = 2.78`, `shoulder = 2.61`, `wrist = 2.26`, `scapula = 2.09`, `distal_biceps = 1.96` (com `1.25×`), `lower_back = 0.52` (soma `12.22`) $\Rightarrow C^{\text{joint\_total}} = \mathbf{2.86\text{ UD}}$.
  - $B_e^{\text{stim}} = 1.35 \Rightarrow E = 1.35 \times 1.09 \times 1.10 \times \mathbf{0.80} = \mathbf{1.29\text{ UE}}$.
  - $D = 0.35(1.27) + 0.35(2.86) + 0.30(4.36) = \mathbf{2.76\text{ UD}} \Rightarrow \text{SFR} = \mathbf{0.47}$.
- **Subtotal `bar_muscle_up` (3 séries):** `Musc = 3.82`, `Joint_tot = 8.59`, `Neural = 13.09`, `Estímulo = 3.88`, `D = 8.27`, **`SFR = 0.47`**.

#### Totais e Alertas Gerados em Tempo Real — Sessão A

- **Totais (10 séries):** `Muscular = 16.71 / 20.0 UD` (`84%` — parece controlado no papel!), `Articular Composto = 31.77 UD`, **`Neural = 41.02 / 28.0 UD` (`147%` — CRÍTICO!)**, `Estímulo = 15.26 UE`, `D = 29.28 UD`, **`SFR = 0.52` (Crítico)**.
- **Mapa Articular da Sessão A vs. Tetos Recalibrados:**
  - `distal_biceps`: **`23.33 / 18.0 UD (130% — CRÍTICO)`**
  - `wrist`: **`23.07 / 20.0 UD (115% — CRÍTICO)`**
  - `elbow`: **`25.02 / 22.0 UD (114% — CRÍTICO)`**
  - `shoulder`: **`28.80 / 26.0 UD (111% — CRÍTICO)`**
  - `scapula`: `20.55 / 24.0 UD (86% — WARNING)` | `lower_back`: `6.59 / 20.0 UD (33% — OK)` | `knee`: `0.00 UD`.
- **Alertas Disparados pelo Montador:**
  1. `NEURAL_SESSION_SPIKE` (**CRITICAL**): `41.02 UD` (`147%` do limite) + `100%` das séries em `RPE ≥ 9.0` (limite do perfil `low_vol_high_int`: `65%`).
  2. `JOINT_SESSION_OVERLOAD` (**CRITICAL**): 4 articulações acima de 100% (`distal_biceps 130%`, `wrist 115%`, `elbow 114%`, `shoulder 111%`) + `scapula` em `86%` (`warning`).
  3. `SKILL_ORDER_FATIGUED` (**CRITICAL**): `bar_muscle_up` explosivo iniciado com `27.93 UD` de fadiga neural prévia (-20% de estímulo técnico).
  4. `LOW_SFR_WARNING` (**WARNING**): `SFR = 0.52 < 0.65` (limite de `strength_intensification`) — custo desproporcional para o estímulo gerado.

> **Simulação Instantânea de Correção (`QuickFix` na Sessão A):**  
> Ao aceitar as sugestões do Montador — (1) `INCREASE_RIR`: segurar todas as séries de `straddle_planche_hold` (`4×7s`) e `weighted_dip` (`3×5 +30 kg`) em **`RIR 1.5 (RPE 8.5)`** em vez de ir a RIR 0–1, e (2) `SHIFT_SESSION_DAY` / realocar `bar_muscle_up` para o início do dia de Pull (fresco):
> - `Muscular`: `10.84 / 20.0 UD` (`54%` — Verde) | `Articular Composto`: `18.25 UD`
> - `Neural`: cai de `41.02` para **`19.59 / 28.0 UD` (`70%` — Verde)**;
> - `distal_biceps`: cai de `23.33` para **`13.44 / 18.0 UD` (`75%` — Verde)**; `shoulder`: cai de `28.80` para **`16.62 / 26.0 UD` (`64%` — Verde)**; `wrist`: **`12.71 (64%)`**; `elbow`: **`13.20 (60%)`**;
> - `Estímulo`: `10.94 UE`, `D`: `16.06 UD` $\Rightarrow$ **`SFR` sobe de `0.52` para `0.68`** (sustentável em `strength_intensification`, acima de `0.65`) e **todos os alertas (críticos e warnings) desaparecem**.

---

### 6.2 Sessão B — Alto Volume / Esforço Controlado (16 séries de trabalho + 2 pré-hab)

- **Perfil:** `high_vol_controlled` (`session_muscular_cap = 28.0`, `session_neural_cap = 22.0`; tetos articulares com multiplicadores do perfil: `wrist = 20.0`, `elbow = 22.0`, `distal_biceps = 18.0`, `shoulder = 27.3`, `scapula = 25.2`, `lower_back = 20.0`, `knee = 26.4`).
- **Foco do Bloco (`MesocycleFocus`):** `accumulation_hypertrophy`.
- **Sensibilidade Articular:** todas as 7 regiões `normal (1.00)`.

#### Exercícios e Prescrição (Fatores Exatos do Catálogo Seed `02`)
1. **`pseudo_planche_push_up`** (`#2` em `02`: `horizontal_push`, `bent_arm`, `F_musc=1.3`, `F_neural=1.2`, `F_joints={wrist:1.4, elbow:1.1, distal_biceps:1.0, shoulder:1.4, scapula:1.1, lower_back:0.4}`): `4 × 10 reps`, `tempo = 3-1-1-0`, `BW`, **`RIR 2.5 (RPE 7.5)`**.
2. **`ring_dip_rto`** (`#13` em `02`: `vertical_push`, `bent_arm`, `F_musc=1.5`, `F_neural=1.3`, `F_joints={wrist:0.6, elbow:1.1, distal_biceps:0.8, shoulder:1.5, scapula:1.2, lower_back:0.2}`): `4 × 10 reps`, `tempo = 2-0-1-0`, `BW`, **`RIR 2.5 (RPE 7.5)`**.
3. **`weighted_pull_up`** (`#32` em `02`: `vertical_pull`, `bent_arm`, `F_musc=1.6`, `F_neural=1.6`, `F_joints={wrist:0.5, elbow:1.3, distal_biceps:0.9, shoulder:1.0, scapula:1.1, lower_back:0.2}`): `4 × 8 reps`, `tempo = 2-0-1-0`, `+10 kg` ($\rho = +0.133$), **`RIR 2.5 (RPE 7.5)`**.
4. **`tuck_front_lever_row`** (`#23` em `02`: `horizontal_pull`, `bent_arm`, `F_musc=1.4`, `F_neural=1.3`, `F_joints={wrist:0.5, elbow:1.2, distal_biceps:0.8, shoulder:1.1, scapula:1.3, lower_back:0.4}`): `4 × 8 reps`, `tempo = 2-1-1-0`, `BW`, **`RIR 2.5 (RPE 7.5)`**.
5. **`scapular_pulls_and_pushes`** (`#56` em `02`: `mobility_prehab`, `straight_arm`, `F_musc=0.4`, `F_neural=0.3`, `F_joints={wrist:0.2, elbow:0.2, distal_biceps:0.1, shoulder:0.4, scapula:0.7, lower_back:0.1}`): `2 × 12 reps`, `tempo = 2-1-1-0`, `BW`, **`RIR 4.0 (RPE 6.0)`**.

#### Resumo dos Cálculos por Exercício — Sessão B

| Exercício (`slug` em `02`) | Séries | Modificadores-Chave (`M_RIR` / `M_rep` / `M_tut` / `M_load`) | `C_musc` (1 / Total) | `C_joint_tot` (1 / Total) | `C_neural` (1 / Total) | Estímulo `E` (1 / Total) | `D` Total | `SFR` |
| :--- | :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **`pseudo_planche_push_up`** (`3-1-1-0`, RIR 2.5) | 4 | RIR `(0.89,0.87,0.81)` · Rep `(1.05,1.00,0.97)` · TUT `(1.11,1.14,1.03)` | `1.34` / **`5.38`** | `1.45` / **`5.82`** | `0.97` / **`3.86`** | `1.23` / **`4.93`** | `5.08` | **`0.97`** |
| **`ring_dip_rto`** (`2-0-1-0`, RIR 2.5) | 4 | RIR `(0.89,0.87,0.81)` · Rep `(1.05,1.00,0.97)` · TUT `1.00` | `1.40` / **`5.59`** | `1.27` / **`5.09`** | `1.02` / **`4.06`** | `1.32` / **`5.29`** | `4.96` | **`1.07`** |
| **`weighted_pull_up`** (`+10kg`, RIR 2.5) | 4 | RIR `(0.89,0.87,0.81)` · Rep `(1.00,1.00,1.06)` · Load `(1.03,1.09,1.07)` | `1.47` / **`5.87`** | `1.22` / **`4.88`** | `1.47` / **`5.87`** | `1.32` / **`5.29`** | `5.52` | **`0.96`** |
| **`tuck_front_lever_row`** (`2-1-1-0`, RIR 2.5) | 4 | RIR `(0.89,0.87,0.81)` · Rep `(1.00,1.00,1.06)` · TUT `(1.05,1.06,1.00)` | `1.30` / **`5.22`** | `1.21` / **`4.85`** | `1.11` / **`4.44`** | `1.32` / **`5.29`** | `4.85` | **`1.09`** |
| **`scapular_pulls_and_pushes`** (RIR 4.0) | 2 | `straight_arm` · RIR `(0.65,0.64,0.49)` · Rep `(1.10,1.00,0.88)` · TUT `(1.05,1.06,1.00)` | `0.26` / **`0.51`** | `0.49` / **`0.97`** | `0.14` / **`0.29`** | `0.22` / **`0.45`** | `0.60` | `0.74` |
| **TOTAL SESSÃO B** | **16 (+2)** | *Push/Pull = 8:8 (1.00:1) · 0% em RPE ≥ 9.0* | **`22.57 UD`** | **`21.60 UD`** | **`18.52 UD`** | **`21.24 UE`** | **`21.02 UD`** | **`1.01`** |

- **Mapa Articular da Sessão B vs. Tetos Recalibrados:**
  - `elbow`: `17.93 / 22.0 UD (82%)` | `distal_biceps`: `13.32 / 18.0 UD (74%)` | `scapula`: `18.68 / 25.2 UD (74%)` | `shoulder`: `19.33 / 27.3 UD (71%)` | `wrist`: `11.74 / 20.0 UD (59%)` | `lower_back`: `4.69 / 20.0 UD (23%)` | `knee`: `0.00 UD`.
- **Orçamento Sistêmico:** `Muscular = 22.57 / 28.0 UD (81%)`, `Neural = 18.52 / 22.0 UD (84%)`.
- **Alertas Disparados:** **Zero alertas críticos ou warnings.** *(Todas as 7 regiões articulares e os 2 eixos sistêmicos permanecem abaixo de 85%; `scapular_pulls_and_pushes` contabiliza `0.0` séries efetivas para MEV/MRV e apenas `0.97 UD` articular).*

---

### 6.3 Comparativo Lado a Lado: Por que "Séries ≠ Fadiga"

| Métrica | Sessão A (Bruta — 10 séries) | Sessão A (Otimizada — 7 séries) | Sessão B (16 trab. + 2 prehab) | Insight do Motor |
| :--- | :---: | :---: | :---: | :--- |
| **Séries Efetivas** | `10` | `7` | `16` | Sessão B tem **+60% mais séries efetivas** que Sessão A |
| **Custo Muscular** | `16.71 UD` (84%) | `10.84 UD` (54%) | `22.57 UD` (81%) | Sessão B entrega mais estímulo metabólico/estrutural sustentável |
| **Custo Articular Composto** | **`31.77 UD`** | `18.25 UD` | `21.60 UD` | **10 séries da Sessão A custam +47% mais articulação que 18 séries da Sessão B** |
| **Pico em `distal_biceps`** | **`23.33 UD` (130%)** | `13.44 UD` (75%) | `13.32 UD` (74%) | `straight_arm` + `RIR 0` + sensibilidade `1.25×` concentra risco tendíneo |
| **Custo Neural (SNC)** | **`41.02 UD` (147%)** | `19.59 UD` (70%) | `18.52 UD` (84%) | Sessão A custa **2.21× mais SNC** que Sessão B |
| **Estímulo Efetivo (`UE`)** | `15.26 UE` | `10.94 UE` | **`21.24 UE`** | RIR `2.5` controlado + ordem limpa maximizam estímulo útil |
| **SFR da Sessão** | **`0.52`** (Crítico) | **`0.68`** (Força OK) | **`1.01`** (Excelente) | Valida a curva não-linear de RPE/RIR e o posicionamento de skills |
| **Alertas Disparados** | **3 Críticos + 2 Warnings** | **0** | **0** | O Montador previne sobrecarga antes de o atleta subir na barra |

---

## 7. Referência de Implementação (`src/domain/fatigue-engine`)

Para acelerar a implementação fiel em TypeScript puro (100% testável com Vitest sem dependência de IO):

```ts
export const FORMULA_VERSION = 'v1.0.0' as const;

export type JointRegion =
  | 'wrist' | 'elbow' | 'distal_biceps' | 'shoulder'
  | 'scapula' | 'lower_back' | 'knee';

export type ArmType = 'straight_arm' | 'bent_arm' | 'explosive' | 'balance';
export type MovementPattern =
  | 'horizontal_push' | 'vertical_push' | 'horizontal_pull' | 'vertical_pull'
  | 'legs' | 'core_compression' | 'mobility_prehab';
export type ResponsivenessStyle =
  | 'low_vol_high_int' | 'moderate_hybrid' | 'high_vol_controlled' | 'high_freq_skill';
export type MesocycleFocus =
  | 'accumulation_hypertrophy' | 'strength_intensification'
  | 'skill_acquisition' | 'consolidation_peaking' | 'deload_resensitization';

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export const rirEffortMultipliers = (rir: number) => {
  const r = clamp(rir, 0, 4);
  return {
    muscular: 0.35 + 0.65 * Math.exp(0.38 * (2.0 - r)),
    articular: 0.45 + 0.55 * Math.exp(0.52 * (2.0 - r)),
    neural: 0.30 + 0.70 * Math.exp(0.65 * (2.0 - r)),
    stimulus: 1.12 - 0.030 * r * r,
  };
};
```

### Invariantes de Teste Unitário Recomendados (Property-Based / Vitest)
1. **Monotonicidade de Esforço:** para quaisquer entradas fixas, diminuir `rir` de `4 → 0` deve ser estritamente crescente em `muscular`, `articular` e `neural`, e estritamente decrescente em `SFR` para `rir ≤ 2.5`.
2. **Âncora de Referência:** série padrão (`F = 1.0`, `bent_arm`, `8 reps`, `2-0-1-0`, `BW`, `leverage_factor = 1.0`, `RIR 2.0`, `S_user = 1.0`) deve produzir `muscular ≈ 1.00`, `articular ≈ 1.00`, `neural ≈ 1.06` (`1.00` em `9.3 reps`), `stimulus = 1.00`.
3. **Isolamento de Ordem:** a penalidade `M_order = 0.80` nunca pode disparar dentro do 1º exercício da sessão, independentemente do número de séries dele.
4. **Invariante de Sensibilidade:** dobrar `S_user[j]` altera apenas `joint_cost_by_region[j]` e `joint_total`, jamais `muscular` ou `neural`.
5. **Determinismo de Reprocessamento & Golden Fixtures:** reexecutar `computeSetCost` com `formula_version = 'v1.0.0'` sobre Sessão A, Sessão A Otimizada e Sessão B (Seção 6) deve reproduzir os totais e alertas com tolerância `±0.01 UD` tanto no cliente (PWA offline) quanto no servidor (Next.js).
