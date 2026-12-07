# Calistenia // OS

Plataforma web/PWA de treinamento de calistenia focada em **força, hipertrofia e habilidades (skills)**, construída sobre **individualidade de resposta ao treino** e **análise explícita de desgaste em 3 eixos**.

🌐 **Site publicado:** https://kobisbryan.github.io/calistenia-os/

## Pilares da Plataforma

- **Motor de Desgaste em 3 Eixos (`src/domain/fatigue-engine/`):** modela separadamente fadiga **Muscular**, **Articular/Tendínea** (7 regiões: `wrist`, `elbow`, `distal_biceps`, `shoulder`, `scapula`, `lower_back`, `knee`, diferenciando *Straight-Arm* de *Bent-Arm*) e **Neural (SNC)**, com curva não-linear de RPE/RIR e cálculo de **SFR (Stimulus-to-Fatigue Ratio)**.
- **Individualidade (`Training Fingerprint`):** 4 perfis de responsividade (`low_vol_high_int`, `moderate_hybrid`, `high_vol_controlled`, `high_freq_skill`), marcos `MEV / MAV / MRV`, mapa de sensibilidade articular (`0.85×–1.50×`) e Modo Avançado para customização por exercício.
- **Montador de Rotinas (`/builder`):** telemetria ao vivo durante a montagem do treino, 13 regras de alerta em tempo real e 10 ações **QuickFix de 1 clique com Desfazer**.
- **Modo Treino ao Vivo (`/workout`):** check-in pré-treino (`R_pre` 0–100 em 4 zonas com auto-regulação), logger mobile-first de uma mão, `RestTimerBar`, timer isométrico fullscreen hands-free com Web Audio + `Wake Lock` e resumo pós-treino.
- **Árvore de Habilidades (`/skills`), Periodização (`/periodization`) & Analytics (`/analytics`):** 60 exercícios pré-calibrados, 9 ramos / 51 nós da Skill Tree (`@xyflow/react`), Macro/Mesociclos com `DeloadScore`, gráficos `Recharts` e calibração assistida entre blocos.

## Desenvolvimento Local

```bash
npm install
npm run typecheck
npm test
npm run dev
```

## Arquitetura & Documentação

A especificação completa do domínio, catálogo seed, schema PostgreSQL/Drizzle (+ `src/db/rls.sql` para Supabase) e Design System está em [`docs/`](./docs/).
