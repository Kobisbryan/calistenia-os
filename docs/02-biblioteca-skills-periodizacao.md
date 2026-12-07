# Biblioteca de Exercícios, Árvore de Habilidades (Skill Tree) e Periodização de Longo Prazo

> **Papel deste documento:** Especificação canônica de domínio de Calistenia — pronta para ser ingerida diretamente como **seed do banco de dados PostgreSQL/Drizzle** (`exercises`, `skill_nodes`, `skill_prerequisites`, `mesocycle_presets`, `routine_templates`) e consumida pelo Motor de Desgaste (`FatigueEngine`) e pelo Montador de Rotinas.

---

## 0. Contrato de Domínio e Escala de Calibração

Todos os catálogos, grafos e templates abaixo seguem rigorosamente o contrato compartilhado da plataforma:

| Conceito | Valores Canônicos | Observações de Modelagem |
| :--- | :--- | :--- |
| **3 Eixos de Desgaste** | `muscular`, `articular`, `neural` | Fatores base por exercício calibrados na escala `0.0` – `2.0` (editáveis pelo usuário no Modo Avançado). |
| **7 Regiões de `articular`** | `wrist`, `elbow`, `distal_biceps`, `shoulder`, `scapula`, `lower_back`, `knee` | Armazenadas em `joint_stress_profile` (JSONB), todas as 7 chaves explícitas em cada exercício. |
| **Natureza (`arm_type`)** | `straight_arm`, `bent_arm`, `explosive`, `balance` | Para `movement_pattern: legs`, `bent_arm` indica trabalho dinâmico multiarticular de membros inferiores sem carga tendínea de braço esticado (e todas as articulações superiores ficam em `0.0`). |
| **Padrões (`movement_pattern`)** | `horizontal_push`, `vertical_push`, `horizontal_pull`, `vertical_pull`, `legs`, `core_compression`, `mobility_prehab` | Base de cálculo dos marcos individuais `MEV` / `MAV` / `MRV`. |
| **Métricas de Execução (`metric_type`)** | `reps`, `hold_seconds`, `tempo` | Modificadores compatíveis por série: `added_weight_kg`, `band_assistance`, `leverage_level`, `tempo`, `rpe` (`6.0–10.0`) / `rir` (`0–4`). |
| **Perfis (`responsiveness_style`)** | `low_vol_high_int`, `moderate_hybrid`, `high_vol_controlled`, `high_freq_skill` | Controlam metas de volume (`MEV`/`MAV`/`MRV`), RIR alvo e distribuição semanal. |

### Legenda da Escala de Fatores Pré-Calibrados (`0.0` – `2.0`)

| Faixa | Interpretação `muscular` | Interpretação `neural` | Interpretação `articular` (por região) |
| :--- | :--- | :--- | :--- |
| `0.0` | Estímulo irrelevante ou ausente | Demanda de SNC desprezível | Região não submetida a carga relevante |
| `0.1 – 0.5` | Trabalho de ativação, mobilidade ou estabilização leve | Baixa coordenação / baixo recrutamento | Estresse leve / condicionamento seguro |
| `0.6 – 1.0` | Estímulo moderado ou padrão de referência (`1.0` = flexão/barra clássica) | Recrutamento moderado, execução estável | Carga articular cotidiana de treino bem tolerada |
| `1.1 – 1.5` | Alta tensão mecânica / alto dano local | Alta exigência de coordenação, potência ou carga | Estresse tendíneo/articular elevado; requer gestão de espaçamento |
| `1.6 – 2.0` | Tensão mecânica máxima ou sobrecarga excêntrica extrema | Recrutamento máximo de SNC (1–5RM, alavanca máxima, unilateral avançado) | Carga tendínea/ligamentar crítica (ex.: `distal_biceps` em Back Lever/Planche, `elbow` em OAP); exige 48–96h+ de recuperação |

---

## 1. Biblioteca Seed de Exercícios de Calistenia (60 Exercícios)

### 1.1 Contrato JSON de Referência para Seed (`exercises`)

Cada linha das tabelas das seções `1.2` a `1.8` serializa diretamente para o registro de seed abaixo:

```json
{
  "slug": "straddle_planche_hold",
  "name": "Straddle Planche (Isometria)",
  "movement_pattern": "horizontal_push",
  "arm_type": "straight_arm",
  "metric_type": "hold_seconds",
  "supported_modifiers": ["band_assistance", "leverage_level"],
  "muscular_stress_factor": 1.4,
  "neural_stress_factor": 1.8,
  "joint_stress_profile": {
    "wrist": 1.9,
    "elbow": 1.6,
    "distal_biceps": 1.9,
    "shoulder": 2.0,
    "scapula": 1.5,
    "lower_back": 0.6,
    "knee": 0.0
  },
  "recommended_rest_seconds": { "min": 180, "max": 300, "default": 240 }
}
```

> **Abreviações das colunas nas tabelas abaixo:** `Musc` = `muscular`, `Neur` = `neural`, `Wri` = `wrist`, `Elb` = `elbow`, `DBic` = `distal_biceps`, `Sho` = `shoulder`, `Scap` = `scapula`, `LBk` = `lower_back`, `Kne` = `knee`, `Desc.` = descanso recomendado em segundos (`min–max`).

---

### 1.2 Empurrar Horizontal (`horizontal_push`) — 10 Exercícios

| # | `slug` | Nome | `arm_type` | `metric_type` | Modificadores | Musc | Neur | Wri | Elb | DBic | Sho | Scap | LBk | Kne | Desc. (s) |
| :-: | :--- | :--- | :--- | :--- | :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| 1 | `push_up_standard` | Flexão de Braço Clássica | `bent_arm` | `reps` | `added_weight_kg`, `tempo` | 0.9 | 0.6 | 0.6 | 0.6 | 0.2 | 0.7 | 0.6 | 0.3 | 0.0 | 90–120 |
| 2 | `pseudo_planche_push_up` | Pseudo Planche Push-Up (PPPU) | `bent_arm` | `reps` | `leverage_level`, `tempo` | 1.3 | 1.2 | 1.4 | 1.1 | 1.0 | 1.4 | 1.1 | 0.4 | 0.0 | 120–180 |
| 3 | `ring_push_up_rto` | Flexão nas Argolas com RTO | `bent_arm` | `reps` | `leverage_level`, `added_weight_kg` | 1.3 | 1.0 | 0.5 | 0.9 | 0.8 | 1.2 | 1.0 | 0.3 | 0.0 | 120–150 |
| 4 | `archer_push_up` | Flexão Arqueiro (Archer Push-Up) | `bent_arm` | `reps` | `leverage_level`, `tempo` | 1.2 | 1.1 | 0.9 | 1.0 | 0.7 | 1.2 | 0.9 | 0.4 | 0.0 | 120–150 |
| 5 | `clap_explosive_push_up` | Flexão Explosiva / Pliométrica | `explosive` | `reps` | `leverage_level` | 0.9 | 1.4 | 1.3 | 1.1 | 0.4 | 1.1 | 0.8 | 0.4 | 0.0 | 150–180 |
| 6 | `planche_lean` | Planche Lean (Inclinação de Planche) | `straight_arm` | `hold_seconds` | `leverage_level` | 0.9 | 1.0 | 1.5 | 1.2 | 1.4 | 1.4 | 1.2 | 0.4 | 0.0 | 120–180 |
| 7 | `tuck_planche_hold` | Tuck Planche (Isometria) | `straight_arm` | `hold_seconds` | `band_assistance`, `leverage_level` | 1.1 | 1.4 | 1.6 | 1.4 | 1.6 | 1.6 | 1.3 | 0.4 | 0.0 | 150–240 |
| 8 | `adv_tuck_planche_hold` | Advanced Tuck Planche (Isometria) | `straight_arm` | `hold_seconds` | `band_assistance`, `leverage_level` | 1.3 | 1.6 | 1.8 | 1.5 | 1.8 | 1.8 | 1.4 | 0.5 | 0.0 | 180–240 |
| 9 | `straddle_planche_hold` | Straddle / Full Planche (Isometria) | `straight_arm` | `hold_seconds` | `band_assistance`, `leverage_level` | 1.4 | 1.8 | 1.9 | 1.6 | 1.9 | 2.0 | 1.5 | 0.6 | 0.0 | 180–300 |
| 10 | `tuck_planche_push_up` | Tuck Planche Push-Up | `bent_arm` | `reps` | `band_assistance`, `leverage_level` | 1.5 | 1.7 | 1.7 | 1.4 | 1.2 | 1.8 | 1.4 | 0.5 | 0.0 | 180–240 |

---

### 1.3 Empurrar Vertical (`vertical_push`) — 10 Exercícios

| # | `slug` | Nome | `arm_type` | `metric_type` | Modificadores | Musc | Neur | Wri | Elb | DBic | Sho | Scap | LBk | Kne | Desc. (s) |
| :-: | :--- | :--- | :--- | :--- | :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| 11 | `parallel_bar_dip` | Paralela Clássica (Parallel Bar Dip) | `bent_arm` | `reps` | `band_assistance`, `tempo` | 1.2 | 0.9 | 0.5 | 0.8 | 0.2 | 1.1 | 0.7 | 0.1 | 0.0 | 90–150 |
| 12 | `weighted_dip` | Paralela Lastrada (Weighted Dip `+kg`) | `bent_arm` | `reps` | `added_weight_kg`, `tempo` | 1.6 | 1.6 | 0.7 | 1.1 | 0.3 | 1.4 | 0.8 | 0.2 | 0.0 | 180–240 |
| 13 | `ring_dip_rto` | Paralela nas Argolas (Ring Dip + RTO) | `bent_arm` | `reps` | `added_weight_kg`, `band_assistance` | 1.5 | 1.3 | 0.6 | 1.1 | 0.8 | 1.5 | 1.2 | 0.2 | 0.0 | 150–180 |
| 14 | `rto_support_hold` | Suporte nas Argolas com RTO | `straight_arm` | `hold_seconds` | `leverage_level`, `added_weight_kg` | 0.8 | 0.9 | 0.5 | 1.2 | 1.4 | 1.2 | 1.1 | 0.2 | 0.0 | 120–150 |
| 15 | `pike_push_up_elevated` | Pike Push-Up Elevado | `bent_arm` | `reps` | `leverage_level`, `tempo` | 1.2 | 1.0 | 1.1 | 0.9 | 0.3 | 1.2 | 0.9 | 0.3 | 0.0 | 120–150 |
| 16 | `wall_hspu_chest_to_wall` | HSPU na Parede (Peito para a Parede) | `bent_arm` | `reps` | `leverage_level`, `tempo` | 1.5 | 1.5 | 1.4 | 1.2 | 0.4 | 1.5 | 1.1 | 0.4 | 0.0 | 150–240 |
| 17 | `freestanding_hspu` | Freestanding HSPU (Parada Livre) | `bent_arm` | `reps` | `tempo` | 1.6 | 1.8 | 1.6 | 1.3 | 0.5 | 1.6 | 1.2 | 0.5 | 0.0 | 180–240 |
| 18 | `chest_to_wall_handstand` | Handstand Peito na Parede (Alinhamento) | `balance` | `hold_seconds` | `leverage_level` | 0.6 | 0.8 | 1.2 | 0.4 | 0.2 | 0.8 | 0.8 | 0.3 | 0.0 | 90–120 |
| 19 | `freestanding_handstand` | Handstand Livre (Parada de Mãos) | `balance` | `hold_seconds` | `leverage_level` | 0.6 | 1.1 | 1.3 | 0.4 | 0.2 | 0.9 | 0.9 | 0.3 | 0.0 | 90–150 |
| 20 | `straddle_press_to_handstand` | Straddle Press to Handstand | `straight_arm` | `reps` | `leverage_level`, `tempo` | 1.3 | 1.6 | 1.7 | 1.1 | 1.1 | 1.6 | 1.4 | 0.5 | 0.0 | 180–240 |

---

### 1.4 Puxar Horizontal (`horizontal_pull`) — 9 Exercícios

| # | `slug` | Nome | `arm_type` | `metric_type` | Modificadores | Musc | Neur | Wri | Elb | DBic | Sho | Scap | LBk | Kne | Desc. (s) |
| :-: | :--- | :--- | :--- | :--- | :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| 21 | `australian_ring_row` | Remada Australiana nas Argolas | `bent_arm` | `reps` | `leverage_level`, `added_weight_kg` | 1.0 | 0.6 | 0.3 | 0.6 | 0.4 | 0.6 | 0.9 | 0.3 | 0.0 | 90–120 |
| 22 | `archer_ring_row` | Remada Arqueiro nas Argolas | `bent_arm` | `reps` | `leverage_level`, `tempo` | 1.2 | 1.0 | 0.4 | 0.9 | 0.7 | 0.9 | 1.1 | 0.4 | 0.0 | 120–150 |
| 23 | `tuck_front_lever_row` | Remada em Tuck Front Lever | `bent_arm` | `reps` | `leverage_level`, `band_assistance` | 1.4 | 1.3 | 0.5 | 1.2 | 0.8 | 1.1 | 1.3 | 0.4 | 0.0 | 150–180 |
| 24 | `adv_tuck_front_lever_row` | Remada em Advanced Tuck Front Lever | `bent_arm` | `reps` | `band_assistance`, `leverage_level` | 1.6 | 1.6 | 0.6 | 1.4 | 1.0 | 1.3 | 1.5 | 0.5 | 0.0 | 180–240 |
| 25 | `tuck_front_lever_hold` | Tuck Front Lever (Isometria) | `straight_arm` | `hold_seconds` | `band_assistance` | 1.1 | 1.2 | 0.5 | 1.1 | 0.7 | 1.2 | 1.3 | 0.4 | 0.0 | 120–180 |
| 26 | `adv_tuck_front_lever_hold` | Advanced Tuck Front Lever (Isometria) | `straight_arm` | `hold_seconds` | `band_assistance`, `leverage_level` | 1.3 | 1.5 | 0.6 | 1.3 | 0.9 | 1.4 | 1.5 | 0.5 | 0.0 | 150–240 |
| 27 | `straddle_front_lever_hold` | Straddle / Full Front Lever (Isometria) | `straight_arm` | `hold_seconds` | `band_assistance`, `leverage_level` | 1.5 | 1.8 | 0.7 | 1.6 | 1.2 | 1.7 | 1.7 | 0.6 | 0.0 | 180–300 |
| 28 | `front_lever_raises` | Front Lever Raises (Pulls de Braço Esticado) | `straight_arm` | `reps` | `leverage_level`, `band_assistance` | 1.4 | 1.6 | 0.6 | 1.5 | 1.1 | 1.6 | 1.6 | 0.5 | 0.0 | 180–240 |
| 29 | `back_lever_progression_hold` | Back Lever (Tuck → Full, Supinado/Pronado) | `straight_arm` | `hold_seconds` | `leverage_level`, `band_assistance` | 1.2 | 1.5 | 0.6 | 1.9 | 2.0 | 1.8 | 1.3 | 0.7 | 0.0 | 180–240 |

---

### 1.5 Puxar Vertical (`vertical_pull`) — 11 Exercícios

| # | `slug` | Nome | `arm_type` | `metric_type` | Modificadores | Musc | Neur | Wri | Elb | DBic | Sho | Scap | LBk | Kne | Desc. (s) |
| :-: | :--- | :--- | :--- | :--- | :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| 30 | `pull_up_pronated` | Barra Fixa Pronada (Pull-Up) | `bent_arm` | `reps` | `band_assistance`, `tempo` | 1.1 | 0.9 | 0.4 | 0.8 | 0.5 | 0.8 | 0.9 | 0.1 | 0.0 | 90–150 |
| 31 | `chin_up_supinated` | Barra Fixa Supinada (Chin-Up) | `bent_arm` | `reps` | `added_weight_kg`, `band_assistance` | 1.2 | 0.9 | 0.5 | 1.0 | 0.9 | 0.7 | 0.8 | 0.1 | 0.0 | 90–150 |
| 32 | `weighted_pull_up` | Barra Fixa Lastrada (Weighted Pull-Up `+kg`) | `bent_arm` | `reps` | `added_weight_kg`, `tempo` | 1.6 | 1.6 | 0.5 | 1.3 | 0.9 | 1.0 | 1.1 | 0.2 | 0.0 | 180–240 |
| 33 | `false_grip_pull_up_rings` | Barra Fixa com False Grip nas Argolas | `bent_arm` | `reps` | `tempo`, `added_weight_kg` | 1.3 | 1.2 | 1.5 | 1.2 | 0.9 | 0.9 | 1.0 | 0.1 | 0.0 | 150–180 |
| 34 | `explosive_chest_to_bar_pull_up` | Barra Fixa Explosiva (Peito/Umbigo na Barra) | `explosive` | `reps` | `band_assistance` | 1.1 | 1.6 | 0.6 | 1.3 | 0.8 | 1.1 | 1.1 | 0.2 | 0.0 | 150–240 |
| 35 | `bar_muscle_up` | Muscle-Up na Barra Fixa (Estrito) | `explosive` | `reps` | `band_assistance`, `added_weight_kg` | 1.4 | 1.8 | 1.3 | 1.6 | 0.9 | 1.5 | 1.2 | 0.3 | 0.0 | 180–240 |
| 36 | `ring_muscle_up_strict` | Muscle-Up Estrito nas Argolas | `bent_arm` | `reps` | `band_assistance`, `added_weight_kg` | 1.5 | 1.7 | 1.6 | 1.5 | 1.1 | 1.5 | 1.3 | 0.2 | 0.0 | 180–240 |
| 37 | `archer_pull_up` | Barra Fixa Arqueiro (Archer Pull-Up) | `bent_arm` | `reps` | `leverage_level`, `band_assistance` | 1.4 | 1.4 | 0.5 | 1.4 | 1.1 | 1.2 | 1.2 | 0.2 | 0.0 | 150–210 |
| 38 | `oap_eccentric_assisted` | Negativa / Assistida de One-Arm Pull-Up | `bent_arm` | `tempo` | `band_assistance`, `leverage_level` | 1.6 | 1.8 | 0.6 | 1.9 | 1.6 | 1.5 | 1.4 | 0.3 | 0.0 | 180–300 |
| 39 | `one_arm_pull_up` | One-Arm Pull-Up (OAP Completo) | `bent_arm` | `reps` | `band_assistance` | 1.5 | 2.0 | 0.7 | 2.0 | 1.6 | 1.6 | 1.5 | 0.3 | 0.0 | 240–300 |
| 40 | `human_flag_progression_hold` | Human Flag (Tuck / Straddle / Full) | `straight_arm` | `hold_seconds` | `leverage_level`, `band_assistance` | 1.4 | 1.7 | 1.1 | 1.2 | 1.0 | 1.8 | 1.6 | 1.2 | 0.0 | 180–240 |

---

### 1.6 Membros Inferiores (`legs`) — 8 Exercícios

| # | `slug` | Nome | `arm_type` | `metric_type` | Modificadores | Musc | Neur | Wri | Elb | DBic | Sho | Scap | LBk | Kne | Desc. (s) |
| :-: | :--- | :--- | :--- | :--- | :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| 41 | `bulgarian_split_squat` | Agachamento Búlgaro | `bent_arm` | `reps` | `added_weight_kg`, `tempo` | 1.4 | 1.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.6 | 1.1 | 90–150 |
| 42 | `shrimp_squat` | Shrimp Squat | `bent_arm` | `reps` | `added_weight_kg`, `leverage_level` | 1.4 | 1.1 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.5 | 1.4 | 120–150 |
| 43 | `pistol_squat` | Pistol Squat (Agachamento Unilateral) | `bent_arm` | `reps` | `added_weight_kg`, `band_assistance` | 1.4 | 1.2 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.6 | 1.5 | 120–180 |
| 44 | `dragon_squat` | Dragon Squat | `bent_arm` | `reps` | `leverage_level`, `band_assistance` | 1.5 | 1.6 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.9 | 1.8 | 150–240 |
| 45 | `nordic_hamstring_curl` | Flexão Nórdica (Nordic Curl) | `bent_arm` | `tempo` | `band_assistance`, `leverage_level` | 1.8 | 1.4 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.6 | 1.4 | 150–180 |
| 46 | `sissy_squat` | Sissy Squat (Controle Excêntrico) | `bent_arm` | `reps` | `added_weight_kg`, `tempo` | 1.3 | 0.9 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.4 | 1.6 | 90–120 |
| 47 | `single_leg_rdl_weighted` | Stiff Unilateral / Hip Hinge Corporal | `bent_arm` | `reps` | `added_weight_kg`, `tempo` | 1.2 | 0.9 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 1.0 | 0.5 | 90–120 |
| 48 | `box_jump_explosive` | Salto Vertical / Box Jump Pliométrico | `explosive` | `reps` | `leverage_level` | 0.8 | 1.6 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.7 | 1.5 | 120–180 |

---

### 1.7 Core e Compressão (`core_compression`) — 6 Exercícios

| # | `slug` | Nome | `arm_type` | `metric_type` | Modificadores | Musc | Neur | Wri | Elb | DBic | Sho | Scap | LBk | Kne | Desc. (s) |
| :-: | :--- | :--- | :--- | :--- | :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| 49 | `hollow_body_hold` | Hollow Body Hold | `straight_arm` | `hold_seconds` | `leverage_level` | 0.8 | 0.5 | 0.0 | 0.0 | 0.0 | 0.2 | 0.3 | 0.6 | 0.0 | 60–90 |
| 50 | `hanging_leg_raise_toes_to_bar` | Elevação de Pernas na Barra (Toes-to-Bar Estrito) | `straight_arm` | `reps` | `tempo`, `added_weight_kg` | 1.2 | 0.9 | 0.4 | 0.5 | 0.3 | 0.7 | 0.7 | 0.7 | 0.0 | 90–120 |
| 51 | `l_sit_floor_parallettes` | L-Sit (Chão / Paralelas) | `straight_arm` | `hold_seconds` | `leverage_level` | 1.0 | 0.9 | 1.0 | 0.7 | 0.5 | 1.0 | 1.1 | 0.4 | 0.0 | 90–120 |
| 52 | `v_sit_progression_hold` | V-Sit (Progressão de Compressão) | `straight_arm` | `hold_seconds` | `leverage_level` | 1.2 | 1.3 | 1.4 | 1.1 | 1.0 | 1.5 | 1.4 | 0.5 | 0.0 | 120–180 |
| 53 | `manna_wall_slide_hold` | Manna / Middle Split Hold (Progressão) | `straight_arm` | `hold_seconds` | `leverage_level` | 1.4 | 1.8 | 1.8 | 1.5 | 1.6 | 2.0 | 1.7 | 0.5 | 0.0 | 180–240 |
| 54 | `dragon_flag` | Dragon Flag (Estrita) | `straight_arm` | `tempo` | `leverage_level` | 1.5 | 1.4 | 0.3 | 0.4 | 0.2 | 0.8 | 0.9 | 1.3 | 0.0 | 120–180 |

---

### 1.8 Mobilidade e Pré-Habilitação Articular (`mobility_prehab`) — 6 Exercícios

| # | `slug` | Nome | `arm_type` | `metric_type` | Modificadores | Musc | Neur | Wri | Elb | DBic | Sho | Scap | LBk | Kne | Desc. (s) |
| :-: | :--- | :--- | :--- | :--- | :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| 55 | `wrist_prep_conditioning` | Condicionamento de Punhos em Carga (Extensão/Flexão) | `straight_arm` | `reps` | `leverage_level` | 0.3 | 0.3 | 0.8 | 0.2 | 0.1 | 0.1 | 0.0 | 0.0 | 0.0 | 45–60 |
| 56 | `scapular_pulls_and_pushes` | Ativação Escapular (Scapular Pulls & Push-Ups) | `straight_arm` | `reps` | `tempo` | 0.4 | 0.3 | 0.2 | 0.2 | 0.1 | 0.4 | 0.7 | 0.1 | 0.0 | 45–60 |
| 57 | `ring_face_pull_external_rot` | Face Pull + Rotação Externa nas Argolas | `bent_arm` | `reps` | `leverage_level` | 0.6 | 0.4 | 0.1 | 0.3 | 0.1 | 0.5 | 0.8 | 0.2 | 0.0 | 60–90 |
| 58 | `german_hang_skin_the_cat` | Skin the Cat & German Hang (Condicionamento Tendíneo) | `straight_arm` | `hold_seconds` | `leverage_level` | 0.4 | 0.4 | 0.3 | 1.0 | 1.2 | 1.2 | 0.7 | 0.2 | 0.0 | 90–120 |
| 59 | `seated_pike_straddle_compression` | Compressão Ativa Seated Pike / Straddle | `straight_arm` | `reps` | `leverage_level` | 0.7 | 0.5 | 0.2 | 0.0 | 0.0 | 0.1 | 0.1 | 0.4 | 0.0 | 60–90 |
| 60 | `biceps_tendon_rto_eccentric_curl` | Pré-Hab de Bíceps Distal (Pelican Curl Assistido / Supinated Hang) | `straight_arm` | `tempo` | `leverage_level` | 0.6 | 0.4 | 0.4 | 0.9 | 1.1 | 0.7 | 0.3 | 0.0 | 0.0 | 90–120 |

> **Nota para o Motor de Desgaste (`FatigueEngine`):** Exercícios de `mobility_prehab` possuem baixo custo `muscular`/`neural`, mas `german_hang_skin_the_cat` e `biceps_tendon_rto_eccentric_curl` carregam deliberadamente `distal_biceps` e `elbow` (`0.9–1.2`) como estímulo de remodelagem tendínea. O motor não conta `mobility_prehab` nos marcos de volume hipertrófico (`MEV`/`MAV`/`MRV`), mas **contabiliza seu peso articular** para evitar acumular pré-hab pesado no mesmo dia de `back_lever_progression_hold` ou `straddle_planche_hold`.

---

## 2. Árvore de Habilidades (Skill Tree) Completa

### 2.1 Estados do Nó e Regras de Desbloqueio Automático

Cada nó em `user_skill_progress` transita entre **4 estados canônicos**:
1. `locked` — Pelo menos um pré-requisito de força ou mobilidade/tendão ainda não está em `mastered`.
2. `available` — Todos os pré-requisitos cumpridos; pronto para ser selecionado como foco no mesociclo.
3. `in_focus` — Nó vinculado ao mesociclo atual (prioridade no início da sessão, com SNC fresco).
4. `mastered` — Critério objetivo validado automaticamente a partir dos `SetLogs` registrados.

**Regra de Validação Automática (`SkillUnlockEvaluator`):**
- Um nó transita para `mastered` quando o atleta completa **100% do critério objetivo de séries × reps/segundos** em **2 sessões válidas dentro de 14 dias** (evitando falso positivo de um dia isolado), respeitando:
  - `rpe <= 8.5` (ou `rir >= 1.5`) quando o critério exigir reserva técnica;
  - Flag `form_quality = "clean"` registrada no log;
  - `joint_discomfort <= 3/10` nas regiões críticas do exercício no pós-treino.

---

### 2.2 Diagramas da Skill Tree e Dependências Cruzadas

#### Diagrama A — Ramos de Empurrar, Equilíbrio e Compressão (*Handstand & HSPU*, *Planche*, *L-Sit / V-Sit / Manna*)

```mermaid
flowchart LR
    WP["wrist_prep_conditioning (Mobilidade Punho)"]
    SC["scapular_pulls_and_pushes (Base Escapular)"]
    RTO["rto_support_hold (Suporte RTO)"]
    COMP["seated_pike_straddle_compression (Compressão)"]

    %% Handstand & HSPU
    HS1["hs_wall_plank (Wall Plank)"]
    HS2["hs_chest_to_wall (Chest-to-Wall HS)"]
    HS3["hs_freestanding (Freestanding HS)"]
    HSPU1["hspu_elevated_pike (Elevated Pike PU)"]
    HSPU2["hspu_wall (Wall HSPU)"]
    HSPU3["hspu_freestanding (Freestanding HSPU)"]
    PRESS["hs_straddle_press (Straddle Press to HS)"]

    %% Planche
    PL1["pl_lean (Planche Lean)"]
    PL2["pl_tuck (Tuck Planche)"]
    PL3["pl_adv_tuck (Adv. Tuck Planche)"]
    PL4["pl_straddle (Straddle Planche)"]
    PL5["pl_full (Full Planche)"]
    PLPU["pl_tuck_pu (Tuck Planche PU)"]

    %% L-Sit / V-Sit / Manna
    LS1["ls_tuck (Tuck L-Sit)"]
    LS2["ls_floor (Floor L-Sit)"]
    VS1["vs_45 (V-Sit 45 graus)"]
    VS2["vs_high (High V-Sit 75 graus)"]
    MN1["mn_msh (Middle Split Hold)"]
    MN2["mn_full (Manna)"]

    WP --> HS1
    WP --> PL1
    SC --> HS1
    SC --> PL1
    RTO --> PL2

    HS1 --> HS2 --> HS3
    HS2 --> HSPU2
    HSPU1 --> HSPU2 --> HSPU3
    HS3 --> HSPU3

    PL1 --> PL2 --> PL3 --> PL4 --> PL5
    PL2 --> PLPU
    HSPU1 --> PLPU

    COMP --> LS1 --> LS2 --> VS1 --> VS2 --> MN1 --> MN2
    RTO --> VS1

    %% Dependencias cruzadas chave
    HS3 --> PRESS
    LS2 --> PRESS
    PL2 --> PRESS
```

#### Diagrama B — Ramos de Puxar e Alavanca Lateral (*Front Lever*, *Back Lever*, *Muscle-Up*, *OAP*, *Human Flag*)

```mermaid
flowchart LR
    PU["pu_strict_base (Pull-Up Estrita)"]
    GH["bl_german_hang (German Hang / Skin the Cat)"]
    WPU1["oap_wpu_35 (Weighted Pull-Up +35% PC)"]
    WPU2["oap_wpu_50 (Weighted Pull-Up +50% PC)"]

    %% Front Lever
    FL1["fl_tuck (Tuck Front Lever)"]
    FL2["fl_adv_tuck (Adv. Tuck FL)"]
    FL3["fl_one_leg (One-Leg / Halflay FL)"]
    FL4["fl_straddle (Straddle FL)"]
    FL5["fl_full (Full Front Lever)"]

    %% Back Lever
    BL1["bl_tuck (Tuck Back Lever)"]
    BL2["bl_adv_tuck (Adv. Tuck BL)"]
    BL3["bl_straddle (Straddle BL)"]
    BL4["bl_full (Full Back Lever Supinado)"]

    %% Muscle-Up Barra & Argolas
    MUB1["mub_explosive (Explosive Chest-to-Bar)"]
    MUB2["mub_strict (Strict Bar Muscle-Up)"]
    MUR1["mur_false_grip (False Grip Pull-Up Argolas)"]
    MUR2["mur_strict (Strict Ring Muscle-Up)"]

    %% One-Arm Pull-Up
    OAP1["oap_archer (Archer Pull-Up)"]
    OAP2["oap_eccentric (OAP Eccentric 8s)"]
    OAP3["oap_assisted (OAP Counterweight)"]
    OAP4["oap_full (One-Arm Pull-Up)"]

    %% Human Flag
    HF1["hf_vertical_support (Vertical Pole Support)"]
    HF2["hf_tuck (Tuck Human Flag)"]
    HF3["hf_straddle (Straddle Human Flag)"]
    HF4["hf_full (Full Human Flag)"]

    PU --> FL1 --> FL2 --> FL3 --> FL4 --> FL5
    GH --> BL1 --> BL2 --> BL3 --> BL4
    PU --> MUB1 --> MUB2
    PU --> MUR1 --> MUR2
    PU --> WPU1 --> OAP1 --> OAP2 --> OAP3 --> OAP4
    WPU1 --> WPU2 --> OAP2

    %% Dependencias cruzadas chave
    WPU1 --> MUB1
    FL2 --> HF2
    HF1 --> HF2 --> HF3 --> HF4
    BL2 --> FL3
```

#### Diagrama C — Ramo de Membros Inferiores (*Pistol & Dragon Squat*)

```mermaid
flowchart LR
    LEG0["leg_bulgarian (Bulgarian Split Squat)"]
    LEG1["leg_shrimp (Shrimp Squat)"]
    LEG2["leg_pistol_assist (Assisted Pistol Squat)"]
    LEG3["leg_pistol_full (Full Pistol Squat)"]
    LEG4["leg_pistol_weighted (Weighted Pistol +25% PC)"]
    LEG5["leg_dragon_elevated (Elevated Dragon Squat)"]
    LEG6["leg_dragon_full (Full Dragon Squat)"]

    LEG0 --> LEG1
    LEG0 --> LEG2 --> LEG3 --> LEG4
    LEG1 --> LEG5
    LEG3 --> LEG5 --> LEG6
```

---

### 2.3 Especificação Detalhada dos 9 Ramos (Seed de `skill_nodes` e `skill_prerequisites`)

#### Ramo 1: Handstand & HSPU

| Tier | `node_slug` | Nome | `exercise_slug` | Pré-requisitos de Força | Pré-requisitos de Mobilidade / Tendão | Critério Objetivo de Domínio (`mastered`) |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `hs_wall_plank` | Wall Plank / Hollow Handstand Prep | `chest_to_wall_handstand` | `push_up_standard` 3×15; `hollow_body_hold` 3×45s | `wrist_prep_conditioning` sem dor em 90° extensão | `3x45s @RIR 2` (escápula elevada, costelas fechadas) |
| 2 | `hs_chest_to_wall` | Handstand Peito na Parede | `chest_to_wall_handstand` | `hs_wall_plank` | Flexão de ombro passiva ≥ 175° sem hiperextensão lombar | `3x45s @RIR 2` com mãos a ≤ 10 cm da parede, linha reta |
| 3 | `hs_freestanding` | Handstand Livre | `freestanding_handstand` | `hs_chest_to_wall` + Heel/Toe Pulls controlados | Rotina de `wrist_prep_conditioning` consolidada (3×/sem) | `3x30s` em pé livre sem caminhar com as mãos (linha limpa) |
| 2 | `hspu_elevated_pike` | Pike Push-Up Elevado | `pike_push_up_elevated` | `push_up_standard` 3×15; `parallel_bar_dip` 3×10 | Compressão pike mínima para quadril sobre ombros | `3x10 reps @RIR 2` em caixa na altura do quadril, cabeça à frente das mãos |
| 3 | `hspu_wall` | Wall HSPU (Peito na Parede) | `wall_hspu_chest_to_wall` | `hs_chest_to_wall` + `hspu_elevated_pike` | Extensão de punho sob carga vertical; controle escapular | `3x6 reps @RIR 2` amplitude completa (cabeça toca o chão, bloqueio total) |
| 4 | `hspu_freestanding` | Freestanding HSPU | `freestanding_hspu` | `hs_freestanding` + `hspu_wall` (3×8) | Estabilidade de punhos em deslocamento anterior | `3x3 reps @RIR 1.5` iniciando e finalizando em Handstand parado ≥ 2s |
| 5 | `hs_straddle_press` | Straddle Press to Handstand | `straddle_press_to_handstand` | `hs_freestanding` + `pl_tuck` + `ls_floor` | Compressão straddle ativa (`seated_pike_straddle_compression`) + flexibilidade pancake | `3x2 reps @RIR 2` braços 100% estendidos (sem impulso de salto) |

#### Ramo 2: Front Lever

| Tier | `node_slug` | Nome | `exercise_slug` | Pré-requisitos de Força | Pré-requisitos de Mobilidade / Tendão | Critério Objetivo de Domínio (`mastered`) |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `fl_tuck` | Tuck Front Lever | `tuck_front_lever_hold` | `pull_up_pronated` 3×10; `hollow_body_hold` 3×45s | `scapular_pulls_and_pushes` 3×12 com depressão escapular limpa | `3x20s @RIR 2` tronco horizontal (0°), braços estendidos |
| 2 | `fl_adv_tuck` | Advanced Tuck Front Lever | `adv_tuck_front_lever_hold` | `fl_tuck` + `tuck_front_lever_row` 3×8 | Tolerância de cotovelo/ombro em `straight_arm` (≥ 6 semanas sem dor) | `3x15s @RIR 2` costas planas, quadril alinhado aos ombros, joelhos a 90° |
| 3 | `fl_one_leg` | One-Leg / Halflay Front Lever | `straddle_front_lever_hold` | `fl_adv_tuck` + `adv_tuck_front_lever_row` 3×6 + `bl_adv_tuck` (recomendado) | Mobilidade torácica + estabilidade de retração/depressão escapular | `3x12s @RIR 2` (6s/perna ou halflay contínuo) sem queda de quadril |
| 4 | `fl_straddle` | Straddle Front Lever | `straddle_front_lever_hold` | `fl_one_leg` + `front_lever_raises` 3×5 | Abertura straddle ativa para reduzir momento de alavanca | `3x10s @RIR 2` tronco e pernas paralelos ao chão, cotovelos travados |
| 5 | `fl_full` | Full Front Lever | `straddle_front_lever_hold` | `fl_straddle` + `weighted_pull_up` +45% PC (3×3) | Preparo tendíneo de grande dorsal/tríceps longo e cotovelo medial | `3x8s @RIR 1.5` corpo totalmente estendido, pés juntos, linha horizontal ±5° |

#### Ramo 3: Back Lever

| Tier | `node_slug` | Nome | `exercise_slug` | Pré-requisitos de Força | Pré-requisitos de Mobilidade / Tendão | Critério Objetivo de Domínio (`mastered`) |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `bl_german_hang` | German Hang / Skin the Cat | `german_hang_skin_the_cat` | `pull_up_pronated` 3×8; `rto_support_hold` 3×20s | Extensão passiva de ombro sem pinçamento anterior | `3x30s @RIR 3` em German Hang controlado + `3x5` Skin the Cat lentos |
| 2 | `bl_tuck` | Tuck Back Lever | `back_lever_progression_hold` | `bl_german_hang` | `biceps_tendon_rto_eccentric_curl` 3×8 sem desconforto em `distal_biceps` | `3x20s @RIR 2` (pegada pronada inicialmente) com tronco horizontal |
| 3 | `bl_adv_tuck` | Advanced Tuck Back Lever | `back_lever_progression_hold` | `bl_tuck` | Adaptação tendínea de `distal_biceps` ≥ 8 semanas em pegada supinada leve | `3x15s @RIR 2` costas planas e escápula protraída/estável |
| 4 | `bl_straddle` | Straddle Back Lever | `back_lever_progression_hold` | `bl_adv_tuck` | Ausência total de dor em `elbow`/`distal_biceps` (`≤ 1/10`) pós-sessão | `3x12s @RIR 2` linha horizontal, cotovelos estendidos em supinação |
| 5 | `bl_full` | Full Back Lever (Supinado) | `back_lever_progression_hold` | `bl_straddle` | Condicionamento tendíneo completo (≥ 16 semanas de histórico `straight_arm`) | `3x10s @RIR 2` corpo reto em supinação, pés juntos, glúteos contraídos |

#### Ramo 4: Planche

| Tier | `node_slug` | Nome | `exercise_slug` | Pré-requisitos de Força | Pré-requisitos de Mobilidade / Tendão | Critério Objetivo de Domínio (`mastered`) |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `pl_lean` | Planche Lean (Inclinação) | `planche_lean` | `push_up_standard` 3×20; `pseudo_planche_push_up` 3×8 | `wrist_prep_conditioning` em extensão carregada + protração escapular ativa | `3x25s @RIR 2` ombros ≥ 15 cm à frente dos punhos, cotovelos travados, PPT (retroversão pélvica) |
| 2 | `pl_tuck` | Tuck Planche | `tuck_planche_hold` | `pl_lean` + `rto_support_hold` 3×30s | `biceps_tendon_rto_eccentric_curl` sem dor; punhos tolerando carga em 45° rotação externa | `3x15s @RIR 2` quadril na altura dos ombros, cotovelos travados 180°, protração mantida |
| 3 | `pl_tuck_pu` | Tuck Planche Push-Up | `tuck_planche_push_up` | `pl_tuck` + `hspu_elevated_pike` + `pseudo_planche_push_up` 3×10 | Controle escapular dinâmico sob carga anterior | `3x6 reps @RIR 2` sem perder a linha de inclinação dos ombros |
| 3 | `pl_adv_tuck` | Advanced Tuck Planche | `adv_tuck_planche_hold` | `pl_tuck` (3×20s) + `ring_dip_rto` 3×10 | Histórico mínimo de 10–12 semanas de `straight_arm` push sem sobrecarga de `distal_biceps` | `3x12s @RIR 2` costas planas (sem cifose lombar), joelhos atrás da linha do quadril |
| 4 | `pl_straddle` | Straddle Planche | `straddle_planche_hold` | `pl_adv_tuck` + `pl_tuck_pu` (3×8) | Abertura straddle ativa + tolerância máxima de `wrist` e `distal_biceps` | `3x8s @RIR 1.5` corpo paralelo ao solo (±10°), cotovelos travados |
| 5 | `pl_full` | Full Planche | `straddle_planche_hold` | `pl_straddle` (3×12s) + `weighted_dip` +60% PC | Maturidade tendínea de longo prazo (12+ meses em progressões de Planche) | `3x5s @RIR 1.5` pernas unidas, linha horizontal limpa, braços estendidos |

#### Ramo 5: Muscle-Up (Barra & Argolas)

| Tier | `node_slug` | Nome | `exercise_slug` | Pré-requisitos de Força | Pré-requisitos de Mobilidade / Tendão | Critério Objetivo de Domínio (`mastered`) |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `pu_strict_base` | Base de Barra Fixa Estrita | `pull_up_pronated` | — | Mobilidade overhead limpa; depressão escapular | `3x12 reps @RIR 2` peito próximo à barra, sem kipping |
| 2 | `mub_explosive` | Explosive Chest-to-Bar Pull-Up | `explosive_chest_to_bar_pull_up` | `pu_strict_base` + `oap_wpu_35` (ou +25% PC) | Preparo de cotovelo contra impacto balístico | `4x5 reps @RIR 2` tocando o esterno inferior/umbigo na barra |
| 3 | `mub_strict` | Strict Bar Muscle-Up | `bar_muscle_up` | `mub_explosive` + `parallel_bar_dip` 3×15 (ou Straight Bar Dip 3×10) | Extensão interna de ombro na transição sem pinçamento | `3x3 reps @RIR 2` sem kipping de pernas, ambos os braços sobem simétricos |
| 2 | `mur_false_grip` | False Grip Pull-Up nas Argolas | `false_grip_pull_up_rings` | `pu_strict_base` + False Grip Hang `3x20s` | Flexão de punho sob tração (`wrist` condicionado) | `3x6 reps @RIR 2` puxando argolas até o peito mantendo False Grip intacto |
| 3 | `mur_strict` | Strict Ring Muscle-Up | `ring_muscle_up_strict` | `mur_false_grip` + `ring_dip_rto` 3×10 (profundo) | Mobilidade de transição de ombro em rotação interna + `rto_support_hold` | `3x3 reps @RIR 2` transição lenta e contínua (sem balanço) |

#### Ramo 6: One-Arm Pull-Up (OAP)

| Tier | `node_slug` | Nome | `exercise_slug` | Pré-requisitos de Força | Pré-requisitos de Mobilidade / Tendão | Critério Objetivo de Domínio (`mastered`) |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `oap_wpu_35` | Weighted Pull-Up (+35% PC) | `weighted_pull_up` | `pu_strict_base` | Ausência de epicondilite medial (`elbow` ≤ 1/10) | `3x5 reps @RIR 2` com `+35%` do peso corporal (queixo acima da barra) |
| 2 | `oap_archer` | Archer Pull-Up | `archer_pull_up` | `oap_wpu_35` | Estabilidade escapular unilateral em elevação | `3x5 reps/lado @RIR 2` braço auxiliar estendido, controle na descida |
| 2 | `oap_wpu_50` | Weighted Pull-Up (+50% PC) | `weighted_pull_up` | `oap_wpu_35` | Condicionamento progressivo de tendão flexor do cotovelo | `3x3 reps @RIR 2` com `+50%` do peso corporal, pausa 1s no fundo |
| 3 | `oap_eccentric` | OAP Negativa Controlada (8s) | `oap_eccentric_assisted` | `oap_archer` + `oap_wpu_50` | Tolerância comprovada a carga excêntrica alta em `elbow` e `distal_biceps` | `3x2 reps/lado @RIR 1.5` descida uniforme de `8s` sem aceleração no ângulo 90° |
| 4 | `oap_assisted` | OAP Assistido (Contrapeso/Polia -10% PC) | `oap_eccentric_assisted` | `oap_eccentric` | Recuperação articular estável em 48–72h entre sessões | `3x2 reps/lado @RIR 2` com assistência ≤ 10% PC saindo de dead hang ativo |
| 5 | `oap_full` | One-Arm Pull-Up (OAP Completo) | `one_arm_pull_up` | `oap_assisted` | Histórico de 12+ semanas sem inflamação em `elbow`/`distal_biceps` | `3x1 rep/lado @RIR 1` de braço totalmente estendido até queixo sobre a barra |

#### Ramo 7: Human Flag

| Tier | `node_slug` | Nome | `exercise_slug` | Pré-requisitos de Força | Pré-requisitos de Mobilidade / Tendão | Critério Objetivo de Domínio (`mastered`) |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `hf_vertical_support` | Vertical Pole Support & Press | `human_flag_progression_hold` | `pull_up_pronated` 3×10; `hspu_elevated_pike` | Mobilidade lateral torácica e elevação de ombro ≥ 175° | `3x15s/lado @RIR 2` corpo vertical estável (braço inferior empurrando travado) |
| 2 | `hf_tuck` | Tuck Human Flag | `human_flag_progression_hold` | `hf_vertical_support` + `fl_adv_tuck` | Estabilidade de oblíquos e `lower_back` em flexão lateral isométrica | `3x10s/lado @RIR 2` tronco horizontal, joelhos agrupados |
| 3 | `hf_straddle` | Straddle Human Flag | `human_flag_progression_hold` | `hf_tuck` + `wall_hspu_chest_to_wall` 3×5 | Abertura straddle ativa + ombro inferior sem dor em depressão/elevação sob carga | `3x8s/lado @RIR 2` tronco e pernas alinhados no plano frontal (sem rotação) |
| 4 | `hf_full` | Full Human Flag | `human_flag_progression_hold` | `hf_straddle` | Controle bilateral simétrico (`≤ 15%` diferença esquerda/direita) | `3x6s/lado @RIR 1.5` pernas estendidas e unidas, corpo paralelo ao solo |

#### Ramo 8: L-Sit / V-Sit / Manna

| Tier | `node_slug` | Nome | `exercise_slug` | Pré-requisitos de Força | Pré-requisitos de Mobilidade / Tendão | Critério Objetivo de Domínio (`mastered`) |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `ls_tuck` | Tuck L-Sit | `l_sit_floor_parallettes` | `parallel_bar_dip` 3×8; `hollow_body_hold` 3×30s | `seated_pike_straddle_compression` 3×10 | `3x20s @RIR 2` depressão escapular total, quadril fora do chão |
| 2 | `ls_floor` | Floor L-Sit | `l_sit_floor_parallettes` | `ls_tuck` + `hanging_leg_raise_toes_to_bar` 3×8 | Mobilidade passiva de isquiotibiais (palmas no chão em pike) | `3x20s @RIR 2` no chão plano, pernas travadas a 90° |
| 3 | `vs_45` | V-Sit (45°+) | `v_sit_progression_hold` | `ls_floor` + `rto_support_hold` 3×30s | Extensão de ombro ativa + compressão pike avançada (peito nas coxas) | `3x12s @RIR 2` pernas ≥ 45° acima da horizontal, mãos apontando atrás ou lateral |
| 4 | `vs_high` | High V-Sit (75°+) | `v_sit_progression_hold` | `vs_45` | Mobilidade extrema de extensão de ombro (`german_hang_skin_the_cat` fundo) | `3x10s @RIR 2` pernas ≥ 75°, quadril projetado à frente das mãos |
| 5 | `mn_msh` | Middle Split Hold (MSH) | `manna_wall_slide_hold` | `vs_high` | Flexibilidade pancake completa + preparo tendíneo de tríceps/ombro posterior | `3x8s @RIR 1.5` quadril elevado na linha dos ombros, pernas em straddle paralelo |
| 6 | `mn_full` | Manna | `manna_wall_slide_hold` | `mn_msh` | Maturidade articular total de `shoulder` em hiperextensão sob carga | `3x5s @RIR 1.5` pernas paralelas ao chão acima da cabeça, braços estendidos |

#### Ramo 9 (Membros Inferiores): Pistol & Dragon Squat

| Tier | `node_slug` | Nome | `exercise_slug` | Pré-requisitos de Força | Pré-requisitos de Mobilidade / Tendão | Critério Objetivo de Domínio (`mastered`) |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `leg_bulgarian` | Bulgarian Split Squat | `bulgarian_split_squat` | — | Amplitude de flexão de joelho sem dor (`knee ≤ 1/10`) | `3x12 reps/lado @RIR 2` controle excêntrico `3s` |
| 2 | `leg_shrimp` | Shrimp Squat | `shrimp_squat` | `leg_bulgarian` | Estabilidade de tornozelo e quadril | `3x8 reps/lado @RIR 2` joelho traseiro toca o solo suavemente sem impulso |
| 2 | `leg_pistol_assist` | Assisted Pistol Squat | `pistol_squat` | `leg_bulgarian` | Dorsiflexão de tornozelo (joelho ≥ 10 cm à frente dos dedos) + `seated_pike_straddle_compression` | `3x8 reps/lado @RIR 2` assistência leve (argola/poste), calcanhar no chão |
| 3 | `leg_pistol_full` | Full Pistol Squat | `pistol_squat` | `leg_pistol_assist` | Dorsiflexão livre + força de flexor de quadril para perna livre estendida | `3x8 reps/lado @RIR 2` pausa 1s no fundo, zero colapso valgo de joelho |
| 4 | `leg_pistol_weighted` | Weighted Pistol Squat (+25% PC) | `pistol_squat` | `leg_pistol_full` + `nordic_hamstring_curl` 3×6 | Tolerância patelar comprovada sob carga unilateral | `3x5 reps/lado @RIR 2` com `+25%` PC (colete/kettlebell), controle total |
| 4 | `leg_dragon_elevated` | Elevated Dragon Squat | `dragon_squat` | `leg_pistol_full` + `leg_shrimp` | Rotação interna/externa de quadril + mobilidade torácica/lombar | `3x5 reps/lado @RIR 2` em caixa elevada, perna traseira cruzada sem tocar o solo |
| 5 | `leg_dragon_full` | Full Floor Dragon Squat | `dragon_squat` | `leg_dragon_elevated` | Estabilidade completa de joelho e tornozelo em flexão máxima | `3x3 reps/lado @RIR 1.5` no chão plano, descida e subida sem toque da perna livre |

---

## 3. Arquitetura de Periodização de Longo Prazo

### 3.1 Hierarquia Temporal (Macrociclo → Mesociclo → Microciclo)

```mermaid
flowchart LR
    M0["Macrociclo 32-48 semanas (1-2 Skills SA + 1 Meta Forca/Hipertrofia)"]
    B1["Bloco 1: Acumulo / Hipertrofia (6 sem)"]
    D1["Deload 1 (1 sem)"]
    B2["Bloco 2: Aquisicao de Skill + Base Forca (6 sem)"]
    D2["Deload 2 (1 sem)"]
    B3["Bloco 3: Forca / Intensificacao (5 sem)"]
    D3["Deload 3 (1 sem)"]
    B4["Bloco 4: Consolidacao / Peaking & PRs (4 sem)"]
    D4["Ressensibilizacao / Transicao (2 sem)"]

    M0 --> B1 --> D1 --> B2 --> D2 --> B3 --> D3 --> B4 --> D4
```

### 3.2 Regras do Macrociclo (6 a 12 Meses)

Na calistenia avançada, a principal causa de lesão e platô não é falta de esforço — é **conflito de objetivos simultâneos sobre os mesmos tendões**. O planejador impõe 3 guardrails no nível de Macrociclo:

1. **Teto de Prioridades Simultâneas:** Máximo de **2 skills `straight_arm` em foco** por macrociclo, preferencialmente **antagonistas** (ex.: `Planche` + `Front Lever`, nunca `Planche` + `Back Lever` + `Manna` no mesmo pico de intensidade, pois os três competem severamente pelo mesmo `distal_biceps` e `shoulder`).
2. **Sequenciamento de Fase (Phasic Potentiation):**
   - *Acúmulo/Hipertrofia* constrói área de secção transversa e capacidade de trabalho tendínea →
   - *Aquisição de Skill* converte essa base em padrões motores e alavancas limpas →
   - *Força/Intensificação* maximiza recrutamento neural e lastro (`+kg`) →
   - *Consolidação/Peaking* dissipa fadiga residual para testar novos PRs e desbloquear nós na Skill Tree →
   - *Deload/Ressensibilização* restaura sensibilidade hipertrófica e limpa microinflamação tendínea.
3. **Orçamento Tendíneo Anual:** Todo ciclo de 12–16 semanas com `straight_arm` pesado obriga ao menos 1 bloco de menor estresse articular ou transição (`deload_resensitization`), protegendo a longevidade de punhos, cotovelos e bíceps distal.

---

### 3.3 Especificação dos 5 Tipos de Mesociclo (Seed de `mesocycle_presets`)

Cada bloco de **4 a 8 semanas** reconfigura automaticamente as metas de volume, RIR e limiares de alerta do Motor de Desgaste:

| `mesocycle_type` | Nome | Duração Típica | Alvo de Volume (vs. Marcos) | RIR / RPE Alvo | Faixa Principal (Reps / Hold) | Proporção SA vs. BA | Modificador de Alerta no `FatigueEngine` | Critério de Saída / Próximo Bloco |
| :--- | :--- | :-: | :--- | :-: | :--- | :--- | :--- | :--- |
| `accumulation_hypertrophy` | Acúmulo / Hipertrofia | 5–7 sem | `MEV` (S1) → `MRV` (S5–6) | RIR `2.5–1.0` (RPE `7.5–9.0`) | `6–15 reps` / `15–30s` (alavanca moderada) | 20% SA / 80% BA | Teto `muscular` +10%; alerta precoce se `neural` > 75% do teto | Fadiga próxima ao `MRV` ou queda de prontidão → `deload_resensitization` |
| `strength_intensification` | Força / Intensificação | 4–6 sem | `MEV` a `MAV-baixo` (65–80% do pico) | RIR `2.0–0.5` (RPE `8.0–9.5`) | `1–6 reps` (`+kg`) / `5–10s` (alavanca alta) | 40% SA / 60% BA | Teto `neural` +10%; alerta rígido em `articular` se > 85% | Platô de carga/alavanca por 2 sessões ou SNC saturado → `consolidation_peaking` ou `deload_resensitization` |
| `skill_acquisition` | Aquisição de Skill | 4–6 sem | `MEV` a `MAV-médio` | RIR `3.0–2.0` (RPE `7.0–8.0`) | `4–10s` limpos / `2–5 reps` técnicas | 50% SA / 50% BA+Bal | Alerta de falha técnica se RIR < 1.5 em `straight_arm`/`balance` | Consistência técnica ≥ 85% das séries limpas → `strength_intensification` |
| `consolidation_peaking` | Consolidação / Peaking | 3–4 sem | `MEV` (queda gradual de 25–35% no volume) | RIR `1.5–0.0` (testes na S3–4) | `1–3RM` (`+kg`) / `Max Hold` de validação | 45% SA / 55% BA | Reduz teto `muscular` (-25%) para manter frescor neural | Testes de PR e desbloqueio na Skill Tree concluídos → `deload_resensitization` |
| `deload_resensitization` | Deload / Ressensibilização | 1–2 sem | `45–60%` do volume do bloco anterior (`< MEV`) | RIR `3.5–4.0` (RPE `6.0–6.5`) | Manter cargas/alavancas leves ou moderadas | Reduzir SA em 50–70% | Alerta imediato se qualquer série exceder RPE `7.5` | Prontidão ≥ 8/10 e dor articular ≤ 1/10 por 3 dias seguidos → novo bloco |

---

### 3.4 Microciclos Semanais e Gestão de Fadiga SA/BA

#### A. Regras de Arquitetura Intra-Sessão (Ordem Obrigatória de Estímulos)
O Montador de Rotinas valida a ordem dos exercícios usando o seguinte gradiente neural-técnico:
1. **`mobility_prehab` (Aquecimento específico):** 5–10 min (`wrist_prep_conditioning`, `scapular_pulls_and_pushes`) — nunca até fadiga.
2. **`balance` (SNC 100% fresco):** `freestanding_handstand`, `chest_to_wall_handstand`.
3. **`explosive` ou `straight_arm` prioritário:** `bar_muscle_up`, `tuck_planche_hold`, `adv_tuck_front_lever_hold`, `straddle_press_to_handstand`.
4. **`bent_arm` composto pesado / lastrado (`+kg`):** `weighted_pull_up`, `weighted_dip`, `wall_hspu_chest_to_wall`, `pistol_squat`.
5. **Acessórios de hipertrofia (`bent_arm` moderado):** `ring_push_up_rto`, `archer_ring_row`, `bulgarian_split_squat`, `nordic_hamstring_curl`.
6. **`core_compression` e `mobility_prehab` estrutural:** `hanging_leg_raise_toes_to_bar`, `seated_pike_straddle_compression`, `ring_face_pull_external_rot`, `german_hang_skin_the_cat` (em sessões sem conflito agudo de `distal_biceps`).

#### B. Espaçamento Semanal de Estresse Tendíneo (`straight_arm`)
- **Regra das 48h–72h:** Sessões com soma articular ≥ `6.0` pontos em `distal_biceps`, `wrist` ou `elbow` (ex.: 4–5 séries de `adv_tuck_planche_hold` ou `back_lever_progression_hold`) exigem **pelo menos 48h** (72h para iniciantes ou usuários com sensibilidade articular marcada) antes de nova carga pesada na mesma região.
- **Proteção Antagonista:** `Planche` (push) e `Back Lever` (pull) parecem antagonistas musculares, mas **sobrecarregam o mesmo tendão (`distal_biceps` 1.8–2.0)**. O planejador semanal evita colocá-los em dias consecutivos sem ajuste de volume.

---

### 3.5 Regras de Progressão Semana a Semana (4 Modelos Implementáveis)

#### Modelo 1: Dupla Progressão (Padrão para `bent_arm` e Lastrados `+kg`)
- Define-se uma faixa alvo (ex.: `3×6–10 reps @RIR 2`, descanso `180s`).
- **Semana N → N+1:** Mantém a carga (`+kg`) e adiciona `+1 rep` por série até atingir o teto da faixa em todas as séries com o RIR alvo (`3×10 @RIR 2`).
- **Salto de Carga:** Na sessão seguinte, aumenta `+2.5 kg` (para superiores) ou `+5.0 kg` (para inferiores) e retorna à base da faixa (`3×6 @RIR 2`).

#### Modelo 2: Tabela de Prilepin Adaptada para Isometrias (`straight_arm` e Alavancas)
Para habilidades isométricas, ir até a falha destrói a forma e dispara o custo tendíneo. O sistema prescreve séries submáximas com base no **Max Hold Limpo Atual** do atleta:

| Max Hold Limpo Atual | Duração por Série (`hold_seconds`) | Séries Recomendadas | Volume Total Alvo (s) | RIR Alvo | Ação de Progressão |
| :---: | :---: | :---: | :---: | :---: | :--- |
| `4 – 6s` | `3 – 4s` | `6 – 8` | `20 – 30s` | `2` | Usar elástico (`band_assistance`) ou regredir 1 alavanca para consolidar volume |
| `8 – 12s` | `5 – 8s` | `5 – 6` | `35 – 45s` | `2` | Aumentar `+1s` por série a cada 1–2 semanas mantendo linha limpa |
| `14 – 20s` | `10 – 14s` | `4 – 5` | `45 – 60s` | `2` | Ao bater `3×15s @RIR 2` limpo, iniciar transição para a próxima alavanca (ex.: `Tuck` → `Adv. Tuck`) |
| `> 20s` | `15 – 20s` | `3 – 4` | `50 – 70s` | `2.5` | Progressão já dominada para força máxima — avançar alavanca ou adicionar `reps` dinâmicas (ex.: `front_lever_raises`) |

#### Modelo 3: Onda de Carga (Step Loading / Wave Loading em Mesociclos de 5 Semanas)
Usada principalmente nos blocos `accumulation_hypertrophy` e `strength_intensification`:
- **Semana 1 (Introdução — MEV):** Volume no `MEV`, RIR `3.0` (calibração técnica e carga de entrada).
- **Semana 2 (Construção — MAV baixo):** `+1` série nos padrões prioritários ou `+2.5 kg` / `+1–2s`, RIR `2.5`.
- **Semana 3 (Sobrecarga — MAV alto):** `+1` série ou aumento de alavanca/carga, RIR `2.0`.
- **Semana 4 (Overreaching Funcional — próximo ao MRV):** Pico de volume/intensidade do bloco, RIR `1.0–1.5`.
- **Semana 5 (Deload):** Corte de `45–50%` nas séries, RIR `3.5–4.0`.

#### Modelo 4: Micro-progressão Neural / Alta Frequência Submáxima (`high_freq_skill`)
- Mantém RIR estritamente em `2.5–4.0` (zero falha), 4–6×/semana.
- Em vez de somar carga toda semana, progride-se **densidade técnica** (mesmo volume com melhor alinhamento e menor RPE percebido) e testa-se progressão de alavanca/tempo a cada 14 dias.

#### Regras de Deload: Planejado vs. Reativo
- **Deload de Volume (Padrão para Força/Skills):** Mantém ~85–90% da intensidade/alavanca, corta **45–50% do número de séries**. Preserva adaptações neurais enquanto limpa fadiga muscular e sistêmica.
- **Deload Articular/Tendíneo (Reativo quando `joint_discomfort >= 4/10` por 2 sessões):** Regrede a alavanca de `straight_arm` em **1–2 níveis** (ex.: `Adv. Tuck Planche` → `Planche Lean` leve), corta volume em 50% e substitui por `mobility_prehab` + `bent_arm` em amplitude controlada sem dor.

---

## 4. Templates de Rotinas por Perfil Individual

Para evidenciar na prática como a **individualidade de resposta (`responsiveness_style`)** altera o mesmo plano, todos os 4 templates abaixo atacam o **mesmo objetivo de mesociclo**:

> **Objetivo Comum dos 4 Templates:** Consolidar *Tuck/Adv. Tuck Planche* + *Adv. Tuck Front Lever* + evoluir *Weighted Pull-Up / Weighted Dip* + manter *Handstand* e *Pistol Squat*.

### 4.1 Matriz Comparativa: Como o Mesmo Objetivo Muda nos 4 Perfis

| Parâmetro Semanal | `low_vol_high_int` | `moderate_hybrid` | `high_vol_controlled` | `high_freq_skill` |
| :--- | :--- | :--- | :--- | :--- |
| **Split Nativo Demonstrado** | **Template 1: SA / BA (4×/sem)** | **Template 2: Upper / Lower (4×/sem)** | **Template 3: Push / Pull / Legs (6×/sem)** | **Template 4: Full Body (5×/sem)** |
| **Séries Efetivas / Padrão / Sem** | `6–10` (próximo ao MEV–MAV baixo) | `10–15` (zona MAV) | `16–22` (MAV alto–MRV) | `12–16` distribuídas (2–3 séries/dia) |
| **RIR / RPE Médio** | RIR `0.5–1.5` (RPE `8.5–9.5`) | RIR `1.5–2.5` (RPE `7.5–8.5`) | RIR `2.0–3.0` (RPE `7.0–8.0`) | RIR `2.5–4.0` (RPE `6.0–7.5`) |
| **Exposição `straight_arm` / Sem** | 2 sessões densas (alavanca alta) | 2–3 sessões moderadas | 2 sessões controladas + foco em BA | 4–5 micro-exposições limpas |
| **Descanso Típico** | `180–300s` (recuperação neural total) | `120–210s` | `90–150s` (densidade metabólica) | `120–180s` (qualidade técnica) |
| **Eixo Limitante Principal** | `neural` e `articular` (pico agudo) | Equilíbrio nos 3 eixos | `muscular` e `articular` (acúmulo) | `articular` (frequência em `wrist`/`elbow`) |
| **Frequência de Deload** | A cada 4 semanas | A cada 5–6 semanas | A cada 5 semanas | A cada 6–8 semanas (mini-deloads) |

---

### 4.2 Template 1 — Split `SA / BA` (Straight-Arm / Bent-Arm, 4×/sem)
**Perfil Nativo:** `low_vol_high_int` (Baixo Volume, Alta Intensidade)  
**Calendário Semanal:** Seg (`SA-1`) · Ter (`BA-1 + Legs`) · Qua (`Off / Mobilidade`) · Qui (`SA-2`) · Sex (`BA-2 + Legs`) · Sáb/Dom (`Off`)

#### Sessões SA-1 e SA-2 (Straight-Arm + Equilíbrio + Core — ~50 min)

| Ordem | `exercise_slug` | Séries × Meta | RIR | Descanso | Papel na Sessão |
| :-: | :--- | :--- | :-: | :-: | :--- |
| 1 | `wrist_prep_conditioning` | `2×12` | — | 45s | Pré-hab obrigatória de punhos |
| 2 | `freestanding_handstand` | `4×25–35s` | 2.0 | 120s | Equilíbrio com SNC fresco |
| 3 | `adv_tuck_planche_hold` (SA-1) / `tuck_planche_hold` (SA-2) | `4×8–12s` | 1.0 | 240s | Skill SA Push prioritária (alta alavanca) |
| 4 | `adv_tuck_front_lever_hold` (SA-1) / `front_lever_raises` (SA-2) | `4×8–12s` / `3×5` | 1.0 | 240s | Skill SA Pull antagonista |
| 5 | `l_sit_floor_parallettes` (SA-1) / `dragon_flag` (SA-2) | `3×15s` / `3×5` | 1.5 | 150s | Compressão / tensão corporal |

#### Sessões BA-1 e BA-2 (Bent-Arm Pesado + Pernas — ~55 min)

| Ordem | `exercise_slug` | Séries × Meta | RIR | Descanso | Papel na Sessão |
| :-: | :--- | :--- | :-: | :-: | :--- |
| 1 | `scapular_pulls_and_pushes` | `2×10` | — | 45s | Ativação escapular |
| 2 | `weighted_pull_up` (BA-1) / `weighted_dip` (BA-2) | `3×4–6 (+kg)` | 1.0 | 240s | Composto principal pesado (alterna ordem) |
| 3 | `weighted_dip` (BA-1) / `weighted_pull_up` (BA-2) | `3×4–6 (+kg)` | 1.0 | 240s | Composto antagonista pesado |
| 4 | `pseudo_planche_push_up` (BA-1) / `tuck_front_lever_row` (BA-2) | `2×6–8` | 1.0 | 180s | Transferência BA específica para skills |
| 5 | `pistol_squat` (BA-1) / `nordic_hamstring_curl` (BA-2) | `3×5–6 (+kg)` | 1.5 | 180s | Força de membros inferiores |
| 6 | `ring_face_pull_external_rot` | `2×12` | 2.5 | 90s | Saúde de ombro/escápula |

> **Como adaptar este Split `SA/BA` para os outros 3 perfis:**
> - **`moderate_hybrid`:** Subir compostos BA de `3` para `4` séries (`6–8 reps @RIR 2`), adicionar 1 exercício auxiliar (`ring_push_up_rto` / `archer_ring_row` `3×10 @RIR 2`), manter SA em `4×10s @RIR 2`.
> - **`high_vol_controlled`:** Usar `SA/BA` com `5` séries em SA com alavanca 1 nível abaixo (`tuck_planche_hold` / `tuck_front_lever_hold` `@RIR 2.5–3`) e nas sessões BA trabalhar `4×8–12 @RIR 2–3` em 4 exercícios superiores (`16–18` séries/sem).
> - **`high_freq_skill`:** Transformar em ciclo giratório `SA / BA / SA / BA / SA` (5×/sem) cortando o volume de cada sessão SA pela metade (`2–3 séries @RIR 3`) para maximizar prática técnica sem fadiga tendínea.

---

### 4.3 Template 2 — Split `Upper / Lower` (4×/sem)
**Perfil Nativo:** `moderate_hybrid` (Volume Moderado, Força + Hipertrofia + Skills)  
**Calendário Semanal:** Seg (`Upper A`) · Ter (`Lower A + Core`) · Qua (`Off`) · Qui (`Upper B`) · Sex (`Lower B + Handstand`) · Sáb/Dom (`Off`)

#### Upper A (Foco Planche + Pull Lastrado — ~60 min)

| Ordem | `exercise_slug` | Séries × Meta | RIR | Descanso | Eixo Dominante |
| :-: | :--- | :--- | :-: | :-: | :--- |
| 1 | `wrist_prep_conditioning` | `2×10` | — | 45s | Pré-hab |
| 2 | `tuck_planche_hold` | `4×12s` | 2.0 | 180s | `articular` + `neural` |
| 3 | `weighted_pull_up` | `4×6 (+kg)` | 2.0 | 180s | `muscular` + `neural` |
| 4 | `ring_dip_rto` | `3×8–10` | 2.0 | 150s | `muscular` + `articular` |
| 5 | `tuck_front_lever_row` | `3×8` | 2.0 | 150s | `muscular` |
| 6 | `ring_face_pull_external_rot` | `3×12` | 2.5 | 90s | Pré-hab / equilíbrio posterior |

#### Upper B (Foco Front Lever + Push Lastrado — ~60 min)

| Ordem | `exercise_slug` | Séries × Meta | RIR | Descanso | Eixo Dominante |
| :-: | :--- | :--- | :-: | :-: | :--- |
| 1 | `scapular_pulls_and_pushes` | `2×10` | — | 45s | Pré-hab |
| 2 | `adv_tuck_front_lever_hold` | `4×10s` | 2.0 | 180s | `articular` + `neural` |
| 3 | `weighted_dip` | `4×6 (+kg)` | 2.0 | 180s | `muscular` + `neural` |
| 4 | `wall_hspu_chest_to_wall` | `3×5–6` | 2.0 | 180s | `neural` + `muscular` |
| 5 | `archer_ring_row` | `3×8/lado` | 2.0 | 120s | `muscular` |
| 6 | `pseudo_planche_push_up` | `3×8` | 2.0 | 150s | `muscular` + `articular` |

#### Lower A & Lower B (Força Unilateral + Compressão + Equilíbrio — ~45 min)

| Ordem | Lower A (`exercise_slug`) | Lower B (`exercise_slug`) | Séries × Meta | RIR | Descanso |
| :-: | :--- | :--- | :--- | :-: | :-: |
| 1 | `chest_to_wall_handstand` | `freestanding_handstand` | `4×30s` | 2.5 | 90s |
| 2 | `pistol_squat` | `shrimp_squat` | `4×6–8/lado (+kg)` | 2.0 | 150s |
| 3 | `nordic_hamstring_curl` | `single_leg_rdl_weighted` | `3×6–8` / `4×10` | 2.0 | 150s |
| 4 | `bulgarian_split_squat` | `sissy_squat` | `3×10/lado` / `3×12` | 2.0 | 120s |
| 5 | `hanging_leg_raise_toes_to_bar` | `l_sit_floor_parallettes` | `3×10` / `4×15s` | 2.0 | 90s |
| 6 | `seated_pike_straddle_compression` | `german_hang_skin_the_cat` | `3×10` / `2×25s` | 3.0 | 90s |

> **Como adaptar este `Upper/Lower` para os outros 3 perfis:**
> - **`low_vol_high_int`:** Cortar os exercícios #5 e #6 de força em Upper A/B (`10` séries efetivas/sem por padrão), subir intensidade dos #2–#3 para RIR `1.0` e ampliar descanso para `240s`.
> - **`high_vol_controlled`:** Adicionar +1 série em #3, #4, #5 e #6 (levando a `16–18` séries/sem), manter RIR rigoroso em `2.5–3.0` e usar `planche_lean` / `tuck_front_lever_hold` para conter pico tendíneo.
> - **`high_freq_skill`:** Inserir micro-blocos de 10 min de `planche_lean` (2×15s @RIR 3) no Lower A e `tuck_front_lever_hold` (2×12s @RIR 3) no Lower B, transformando o estímulo de skill em 4×/sem mantendo o trabalho muscular em 2×/sem.

---

### 4.4 Template 3 — Split `Push / Pull / Legs (PPL)` (6×/sem ou 5× rotativo)
**Perfil Nativo:** `high_vol_controlled` (Alto Volume Hipertrófico com Esforço Controlado RIR `2.0–3.0`)  
**Calendário Semanal:** Seg (`Push 1`) · Ter (`Pull 1`) · Qua (`Legs 1`) · Qui (`Push 2`) · Sex (`Pull 2`) · Sáb (`Legs 2`) · Dom (`Off`)

> **Atenção do Motor de Desgaste:** Em PPL 6×/sem, o risco principal é acúmulo silencioso em `wrist` e `elbow`. Por isso, apenas **1 sessão de Push** e **1 sessão de Pull** recebem `straight_arm` de maior alavanca; a segunda sessão prioriza hipertrofia `bent_arm` de alto SFR.

#### Push 1 (Skill SA + Força) & Push 2 (Hipertrofia Controlada) — ~55 min

| Ordem | Push 1 (`exercise_slug` — Séries × Meta) | Push 2 (`exercise_slug` — Séries × Meta) | RIR | Descanso |
| :-: | :--- | :--- | :-: | :-: |
| 1 | `wrist_prep_conditioning` (`2×12`) | `wrist_prep_conditioning` (`2×12`) | — | 45s |
| 2 | `tuck_planche_hold` (`4×12s`) | `planche_lean` (`3×20s`, controle tendíneo) | 2.5 | 150s |
| 3 | `weighted_dip` (`4×8`) | `pike_push_up_elevated` (`4×10`) | 2.0–2.5 | 150s |
| 4 | `pseudo_planche_push_up` (`4×10`) | `ring_dip_rto` (`4×10`) | 2.5 | 120s |
| 5 | `ring_push_up_rto` (`3×12`) | `archer_push_up` (`4×8/lado`) | 2.5–3.0 | 90–120s |
| 6 | `l_sit_floor_parallettes` (`3×15s`) | `push_up_standard` (`3×15–20`, tempo `3-1-1-0`) | 2.5 | 90s |

#### Pull 1 (Skill SA + Força) & Pull 2 (Hipertrofia Controlada) — ~55 min

| Ordem | Pull 1 (`exercise_slug` — Séries × Meta) | Pull 2 (`exercise_slug` — Séries × Meta) | RIR | Descanso |
| :-: | :--- | :--- | :-: | :-: |
| 1 | `scapular_pulls_and_pushes` (`2×12`) | `scapular_pulls_and_pushes` (`2×12`) | — | 45s |
| 2 | `adv_tuck_front_lever_hold` (`4×10s`) | `tuck_front_lever_hold` (`3×15s`) | 2.5 | 150s |
| 3 | `weighted_pull_up` (`4×8`) | `chin_up_supinated` (`4×10`) | 2.0–2.5 | 150s |
| 4 | `tuck_front_lever_row` (`4×8–10`) | `archer_ring_row` (`4×10/lado`) | 2.5 | 120s |
| 5 | `australian_ring_row` (`4×12–15`) | `pull_up_pronated` (`3×10`, controle `2-1-1-0`) | 2.5–3.0 | 90–120s |
| 6 | `ring_face_pull_external_rot` (`3×15`) | `biceps_tendon_rto_eccentric_curl` (`2×8`, leve) | 3.0 | 90s |

#### Legs 1 & Legs 2 (+ Handstand / Core) — ~50 min

| Ordem | Legs 1 (`exercise_slug` — Séries × Meta) | Legs 2 (`exercise_slug` — Séries × Meta) | RIR | Descanso |
| :-: | :--- | :--- | :-: | :-: |
| 1 | `freestanding_handstand` (`4×25s`) | `chest_to_wall_handstand` (`4×35s`) | 2.5 | 90s |
| 2 | `pistol_squat` (`4×8/lado`) | `bulgarian_split_squat` (`4×12/lado`) | 2.0–2.5 | 120s |
| 3 | `nordic_hamstring_curl` (`4×6–8`) | `single_leg_rdl_weighted` (`4×12/lado`) | 2.5 | 120s |
| 4 | `sissy_squat` (`4×12`) | `shrimp_squat` (`4×8/lado`) | 2.5 | 90–120s |
| 5 | `hanging_leg_raise_toes_to_bar` (`4×10`) | `seated_pike_straddle_compression` (`4×12`) | 2.5 | 90s |

> **Como adaptar este `PPL` para os outros 3 perfis:**
> - **`low_vol_high_int`:** Rodar PPL em frequência reduzida (3–4×/sem rotativo: `P / Pu / L / Off`) cortando os exercícios #5 e #6 para ficar em `8–10` séries/semana por padrão a RIR `1.0`.
> - **`moderate_hybrid`:** Manter 5×/sem rotativo (ou 6× com `3` séries por exercício em vez de `4`), somando `12–15` séries/sem por padrão a RIR `2.0`.
> - **`high_freq_skill`:** PPL clássico não é a primeira escolha para `high_freq_skill` (frequência de apenas 2×/sem por skill); caso o usuário prefira PPL, adiciona-se um bloco diário de 10 min de `freestanding_handstand` + 2 séries técnicas de `tuck_planche_hold` / `tuck_front_lever_hold` alternadas no início das sessões de Legs.

---

### 4.5 Template 4 — Split `Full Body` (5×/sem Submáximo)
**Perfil Nativo:** `high_freq_skill` (Alta Frequência Neural / Skill-First, RIR `2.5–4.0`)  
**Calendário Semanal:** Seg (`FB-A`) · Ter (`FB-B`) · Qua (`FB-A`) · Qui (`Off / Mobilidade`) · Sex (`FB-B`) · Sáb (`FB-A`) · Dom (`Off`)

> **Princípio Fisiológico:** Cada sessão entrega **baixo dano muscular e baixíssima fadiga residual** (apenas `2–3` séries por padrão, sempre longe da falha), permitindo que o atleta acumule **4–5 exposições neurais limpas por semana** nas skills alvo sem disparar dor articular.

#### Full Body A (Seg / Qua / Sáb — ~45 min)

| Ordem | `exercise_slug` | Séries × Meta | RIR | Descanso | Foco |
| :-: | :--- | :--- | :-: | :-: | :--- |
| 1 | `wrist_prep_conditioning` | `2×10` | — | 45s | Preparação articular diária |
| 2 | `freestanding_handstand` | `4×25–30s` | 3.0 | 90s | Alta frequência de equilíbrio |
| 3 | `tuck_planche_hold` | `3×10s` | 3.0 | 150s | Exposição neural SA Push (limpa) |
| 4 | `adv_tuck_front_lever_hold` | `3×8s` | 3.0 | 150s | Exposição neural SA Pull (limpa) |
| 5 | `weighted_pull_up` | `2×5 (+kg)` | 2.5 | 180s | Manutenção/força BA Pull |
| 6 | `pistol_squat` | `2×6/lado` | 3.0 | 120s | Estímulo de pernas sem DOMS |

#### Full Body B (Ter / Sex — ~45 min)

| Ordem | `exercise_slug` | Séries × Meta | RIR | Descanso | Foco |
| :-: | :--- | :--- | :-: | :-: | :--- |
| 1 | `scapular_pulls_and_pushes` | `2×10` | — | 45s | Saúde escapular |
| 2 | `freestanding_handstand` | `4×25–30s` | 3.0 | 90s | Prática diária de equilíbrio |
| 3 | `planche_lean` (ou `tuck_planche_push_up` leve) | `3×15s` / `2×4` | 3.0 | 150s | Reforço técnico Push sem pico tendíneo |
| 4 | `front_lever_raises` (ou `tuck_front_lever_row`) | `3×4` / `3×6` | 3.0 | 150s | Reforço técnico Pull dinâmico |
| 5 | `weighted_dip` | `2×5 (+kg)` | 2.5 | 180s | Manutenção/força BA Push |
| 6 | `nordic_hamstring_curl` + `l_sit_floor_parallettes` | `2×5` + `2×15s` | 3.0 | 120s | Cadeia posterior + compressão |

> **Como adaptar este `Full Body` para os outros 3 perfis:**
> - **`low_vol_high_int`:** Reduzir para **Full Body 3×/sem** (Seg/Qua/Sex), elevando o esforço para RIR `1.0–1.5` e usando `3` séries por padrão (`9` séries/sem totais) com `48h` de descanso completo entre todas as sessões.
> - **`moderate_hybrid`:** Rodar **Full Body 3×/sem** (Seg/Qua/Sex) com `4` séries por padrão (`12` séries/sem) a RIR `2.0`, alternando ênfase Push/Pull entre os dias (A/B/C).
> - **`high_vol_controlled`:** Rodar **Full Body 4×/sem** (Seg/Ter/Qui/Sex — estilo *Full Body Heavy/Light*) com `4–5` séries por padrão a RIR `2.5–3.0`, trocando `adv_tuck_front_lever_hold` e `tuck_planche_hold` nos dias "Light" por `australian_ring_row` e `ring_push_up_rto` para acumular `16–20` séries semanais com menor carga tendínea.

---

### 4.6 Resumo Executivo de Escolha (Split × Perfil × Mesociclo)

| Objetivo / Fase Atual | Perfil Recomendado (se flexível) | Melhor Split | Guardrail Crítico do Motor de Desgaste |
| :--- | :--- | :--- | :--- |
| Romper platô de força (`+kg`, OAP, Straddle) | `low_vol_high_int` | `SA / BA` (4×) ou `Full Body` (3×) | Monitorar saturação `neural` (> 85% do teto) e exigir ≥ 48h entre sessões SA |
| Evolução equilibrada (força + físico + skills) | `moderate_hybrid` | `Upper / Lower` (4×) | Balancear volume entre `MEV` e `MAV` sem empilhar 3 skills SA simultâneas |
| Ganho de massa muscular / bloco de acúmulo | `high_vol_controlled` | `Push / Pull / Legs` (5–6×) | Proteger `wrist`/`elbow` limitando SA pesado a 1×/sem por padrão |
| Destravar Handstand, Muscle-Up ou alavanca técnica | `high_freq_skill` | `Full Body` (4–5×) | Bloquear séries abaixo de RIR `2.0` para evitar acúmulo articular por alta frequência |
