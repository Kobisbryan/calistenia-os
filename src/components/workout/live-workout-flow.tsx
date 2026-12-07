'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  computeSessionFatigue,
  computeSetFatigue,
  evaluateSkillGraph,
  toFatigueSummarySnapshot,
  type AutoRegulationProposal,
  type DetailedSessionFatigueSummary,
  type EffectiveExercise,
  type JointDiscomfortMap,
  type SetLogForSkillEval,
  type SkillNodeProgressInput,
  type WorkoutTemplateDefinition,
} from '@/domain';
import { SKILL_NODES_BY_ID, SKILL_NODES_SEED } from '@/db/seeds';
import { audioTimerEngine } from '@/lib/offline/audio-timer-engine';
import { useAppStore } from '@/lib/store/app-store';
import { ActiveSessionLogger } from './active-session-logger';
import { IsometricTimerOverlay } from './isometric-timer-overlay';
import { PostWorkoutSummary } from './post-workout-summary';
import { PreWorkoutCheckin } from './pre-workout-checkin';
import { RestTimerBar } from './rest-timer-bar';
import {
  blocksToFatigueSetInputs,
  buildWorkingBlocksFromTemplate,
  createLocalId,
  formatLastSessionSummary,
  formatSetCompact,
  getBandKg,
  getLastSessionSetsForExercise,
  getMaxJointPain,
  type ActiveRestTimerState,
  type IsoTimerTarget,
  type PreCheckinState,
  type SkillCelebrationItem,
  type WorkingExerciseBlock,
  type WorkingSetDraft,
  type WorkoutPhase,
} from './types';

export interface LiveWorkoutFlowProps {
  initialTemplateId?: string | null;
}

export function LiveWorkoutFlow({ initialTemplateId }: LiveWorkoutFlowProps) {
  const {
    isHydrated,
    profile,
    effectiveExercises,
    templates,
    activeMesocycle,
    sessions,
    setLogs,
    readinessLogs,
    skillProgress,
    startSession,
    logSet,
    updateSetLog,
    deleteSetLog,
    completeSession,
    abandonSession,
    logReadiness,
    updateSkillProgress,
    toggleOutdoorContrast,
  } = useAppStore();

  const exercisesById = useMemo(() => {
    const map = new Map<string, EffectiveExercise>();
    for (const ex of effectiveExercises) {
      map.set(ex.id, ex);
    }
    return map;
  }, [effectiveExercises]);

  const defaultTemplateId = useMemo(() => {
    if (initialTemplateId && templates.some((t) => t.id === initialTemplateId)) {
      return initialTemplateId;
    }
    const todayDow = new Date().getDay();
    const todayTemplate = templates.find((t) => t.dayOfWeek === todayDow);
    return todayTemplate?.id ?? templates[0]?.id ?? '';
  }, [initialTemplateId, templates]);

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(defaultTemplateId);

  useEffect(() => {
    if (!selectedTemplateId && defaultTemplateId) {
      setSelectedTemplateId(defaultTemplateId);
    }
  }, [selectedTemplateId, defaultTemplateId]);

  // Estado principal do fluxo
  const [phase, setPhase] = useState<WorkoutPhase>('checkin');
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [activeSessionTitle, setActiveSessionTitle] = useState<string>('');
  const [sessionStartMs, setSessionStartMs] = useState<number>(Date.now());
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  const [preCheckin, setPreCheckin] = useState<PreCheckinState>({
    sleepScore: 7,
    energyScore: 8,
    jointDiscomfort: {},
    skipped: false,
  });

  const [plannedSummary, setPlannedSummary] = useState<DetailedSessionFatigueSummary | null>(null);
  const [blocks, setBlocks] = useState<WorkingExerciseBlock[]>([]);

  // Timers e áudio
  const [muted, setMuted] = useState<boolean>(() => audioTimerEngine.isMuted());
  const [restTimer, setRestTimer] = useState<ActiveRestTimerState | null>(null);
  const [isoTimerTarget, setIsoTimerTarget] = useState<IsoTimerTarget | null>(null);
  const restCounterRef = useRef<number>(1);

  // Celebração pós-treino
  const [celebratedSkills, setCelebratedSkills] = useState<SkillCelebrationItem[]>([]);
  const [progressedFocusSkills, setProgressedFocusSkills] = useState<SkillCelebrationItem[]>([]);

  // Sessão em andamento detectada no store (para retomar)
  const inProgressSession = useMemo(
    () => sessions.find((s) => s.status === 'in_progress' && !s.deletedAt) ?? null,
    [sessions],
  );

  const inProgressSetCount = useMemo(() => {
    if (!inProgressSession) return 0;
    return setLogs.filter((l) => l.sessionId === inProgressSession.id && !l.deletedAt).length;
  }, [inProgressSession, setLogs]);

  // Cronômetro monotônico da duração da sessão
  useEffect(() => {
    if (phase !== 'active') return;
    const updateClock = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - sessionStartMs) / 1000)));
    };
    updateClock();
    const id = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(id);
  }, [phase, sessionStartMs]);

  // Telemetria ao vivo dos 3 eixos (apenas séries concluídas)
  const liveSummary = useMemo<DetailedSessionFatigueSummary>(() => {
    const completedInputs = blocksToFatigueSetInputs(blocks, true);
    return computeSessionFatigue({
      sessionId: activeSessionId ?? undefined,
      mesocycleFocus: activeMesocycle?.focus,
      sets: completedInputs,
      athlete: profile,
    });
  }, [blocks, activeSessionId, activeMesocycle?.focus, profile]);

  const completedSetsCount = useMemo(
    () => blocks.reduce((acc, blk) => acc + blk.sets.filter((s) => s.completed).length, 0),
    [blocks],
  );

  const handleToggleMute = useCallback(() => {
    const nextMuted = audioTimerEngine.toggleMuted();
    setMuted(nextMuted);
  }, []);

  // === Iniciar nova sessão (Fase A -> Fase B) ===
  const handleStartWorkout = useCallback(
    (params: {
      template: WorkoutTemplateDefinition;
      checkin: PreCheckinState;
      proposal: AutoRegulationProposal;
      applyAutoReg: boolean;
    }) => {
      void audioTimerEngine.unlockAudio();

      const { template, checkin, proposal, applyAutoReg } = params;

      // Calcula resumo planejado original para comparação no pós-treino
      const originalBlocks = buildWorkingBlocksFromTemplate({
        template,
        exercisesById,
        allExercises: effectiveExercises,
        sessions,
        setLogs,
      });
      const planned = computeSessionFatigue({
        templateId: template.id,
        scheduledDayOfWeek: template.dayOfWeek ?? undefined,
        mesocycleFocus: activeMesocycle?.focus,
        sets: blocksToFatigueSetInputs(originalBlocks, false),
        athlete: profile,
      });

      // Constrói blocos finais (com auto-regulação se aceita)
      const nextBlocks = buildWorkingBlocksFromTemplate({
        template,
        exercisesById,
        allExercises: effectiveExercises,
        sessions,
        setLogs,
        autoRegProposal: proposal,
        applyAutoReg,
      });

      const currentMicrocycle =
        activeMesocycle?.microcycles?.[activeMesocycle.microcycles.length - 1] ?? null;

      const titleSuffix =
        applyAutoReg && proposal.status === 'red'
          ? ' (Recuperação / Pré-hab)'
          : applyAutoReg && proposal.status !== 'green'
            ? ` (Auto-reg ${proposal.recommendedVolumeDeltaPct}%)`
            : '';

      const createdSession = startSession({
        templateId: template.id,
        microcycleId: currentMicrocycle?.id ?? null,
        title: `${template.name}${titleSuffix}`,
        bodyweightAtSessionKg: profile.bodyweightKg,
      });

      // Persiste check-in pré-treino no store
      logReadiness({
        sessionId: createdSession.id,
        timing: 'pre_workout',
        sleepScore: checkin.sleepScore,
        energyScore: checkin.energyScore,
        motivationScore: checkin.energyScore,
        jointDiscomfortScores: checkin.jointDiscomfort,
        autoRegulationApplied:
          proposal.status !== 'green'
            ? {
                accepted: applyAutoReg,
                zone: proposal.status,
                volumeDeltaPct: applyAutoReg ? proposal.recommendedVolumeDeltaPct : 0,
                rirDelta: applyAutoReg ? proposal.recommendedRirDelta : 0,
                reason: proposal.suggestedModifications[0] ?? `Zona ${proposal.status}`,
              }
            : null,
        notes: checkin.skipped ? 'Check-in pulado pelo atleta' : null,
      });

      setActiveSessionId(createdSession.id);
      setActiveSessionTitle(createdSession.title);
      setSessionStartMs(Date.parse(createdSession.startedAt) || Date.now());
      setElapsedSeconds(0);
      setPreCheckin(checkin);
      setPlannedSummary(planned);
      setBlocks(nextBlocks);
      setRestTimer(null);
      setIsoTimerTarget(null);
      setCelebratedSkills([]);
      setProgressedFocusSkills([]);
      setPhase('active');
    },
    [
      exercisesById,
      effectiveExercises,
      sessions,
      setLogs,
      activeMesocycle,
      profile,
      startSession,
      logReadiness,
    ],
  );

  // === Retomar sessão em andamento do store ===
  const handleResumeInProgress = useCallback(() => {
    if (!inProgressSession) return;
    void audioTimerEngine.unlockAudio();

    const sessionLoggedSets = setLogs
      .filter((l) => l.sessionId === inProgressSession.id && !l.deletedAt)
      .sort((a, b) => a.setOrder - b.setOrder);

    const matchedTemplate = inProgressSession.templateId
      ? templates.find((t) => t.id === inProgressSession.templateId) ?? null
      : null;

    let restoredBlocks: WorkingExerciseBlock[] = [];

    if (matchedTemplate) {
      restoredBlocks = buildWorkingBlocksFromTemplate({
        template: matchedTemplate,
        exercisesById,
        allExercises: effectiveExercises,
        sessions,
        setLogs,
      });
    }

    // Mescla os logs já salvos nos blocos correspondentes
    const logsByExercise = new Map<string, typeof sessionLoggedSets>();
    for (const log of sessionLoggedSets) {
      const list = logsByExercise.get(log.exerciseId) ?? [];
      list.push(log);
      logsByExercise.set(log.exerciseId, list);
    }

    const handledExerciseIds = new Set<string>();

    restoredBlocks = restoredBlocks.map((blk) => {
      const savedForEx = logsByExercise.get(blk.exercise.id);
      if (!savedForEx || savedForEx.length === 0) return blk;
      handledExerciseIds.add(blk.exercise.id);

      const mergedSets: WorkingSetDraft[] = savedForEx.map((log, idx) => ({
        localId: createLocalId(`resumed_${log.id.slice(0, 6)}`),
        loggedSetId: log.id,
        setNumber: idx + 1,
        isWarmup: log.isWarmup,
        reps: log.reps ?? null,
        holdSeconds: log.holdSeconds ?? null,
        tempo: log.tempo ?? null,
        addedWeightKg: log.addedWeightKg,
        bandAssistance: log.bandAssistance ?? 'none',
        bandAssistanceKg: log.bandAssistanceKg ?? getBandKg(log.bandAssistance),
        leverageLevel: log.leverageLevel ?? null,
        leverageFactor: log.leverageFactor ?? 1.0,
        rir: log.rir ?? (log.rpe != null ? Math.max(0, 10 - log.rpe) : 2.0),
        formQuality: log.formQuality,
        completed: true,
        notes: log.notes ?? null,
        previousReferenceLabel: blk.sets[idx]?.previousReferenceLabel ?? null,
      }));

      // Mantém séries restantes planejadas ainda não feitas
      if (blk.sets.length > mergedSets.length) {
        const remaining = blk.sets.slice(mergedSets.length).map((s, rIdx) => ({
          ...s,
          setNumber: mergedSets.length + rIdx + 1,
        }));
        mergedSets.push(...remaining);
      }

      return { ...blk, sets: mergedSets };
    });

    // Inclui exercícios avulsos já registrados que não estavam no template
    for (const [exerciseId, exLogs] of logsByExercise.entries()) {
      if (handledExerciseIds.has(exerciseId)) continue;
      const exercise = exercisesById.get(exerciseId);
      if (!exercise) continue;

      restoredBlocks.push({
        blockId: createLocalId(`extra_${exerciseId.slice(0, 6)}`),
        exercise,
        restSeconds: exercise.recommendedRestMinSeconds || exercise.defaultRestSeconds || 120,
        targetDescription: `${exLogs.length} séries registradas`,
        lastSessionSummary: formatLastSessionSummary(
          getLastSessionSetsForExercise(exercise.id, sessions, setLogs, inProgressSession.id),
        ),
        autoRegNote: null,
        sets: exLogs.map((log, idx) => ({
          localId: createLocalId(`resumed_ex_${idx}`),
          loggedSetId: log.id,
          setNumber: idx + 1,
          isWarmup: log.isWarmup,
          reps: log.reps ?? null,
          holdSeconds: log.holdSeconds ?? null,
          tempo: log.tempo ?? null,
          addedWeightKg: log.addedWeightKg,
          bandAssistance: log.bandAssistance ?? 'none',
          bandAssistanceKg: log.bandAssistanceKg ?? 0,
          leverageLevel: log.leverageLevel ?? null,
          leverageFactor: log.leverageFactor ?? 1.0,
          rir: log.rir ?? 2.0,
          formQuality: log.formQuality,
          completed: true,
          notes: log.notes ?? null,
          previousReferenceLabel: null,
        })),
      });
    }

    const preReadiness = readinessLogs.find(
      (r) => r.sessionId === inProgressSession.id && r.timing === 'pre_workout' && !r.deletedAt,
    );

    setActiveSessionId(inProgressSession.id);
    setActiveSessionTitle(inProgressSession.title);
    setSessionStartMs(Date.parse(inProgressSession.startedAt) || Date.now());
    setPreCheckin({
      sleepScore: preReadiness?.sleepScore ?? 7,
      energyScore: preReadiness?.energyScore ?? 7,
      jointDiscomfort: preReadiness?.jointDiscomfortScores ?? {},
      skipped: !preReadiness,
    });
    setPlannedSummary(
      computeSessionFatigue({
        sessionId: inProgressSession.id,
        mesocycleFocus: activeMesocycle?.focus,
        sets: blocksToFatigueSetInputs(restoredBlocks, false),
        athlete: profile,
      }),
    );
    setBlocks(restoredBlocks);
    setPhase('active');
  }, [
    inProgressSession,
    setLogs,
    templates,
    exercisesById,
    effectiveExercises,
    sessions,
    readinessLogs,
    activeMesocycle?.focus,
    profile,
  ]);

  const handleAbandonInProgress = useCallback(() => {
    if (!inProgressSession) return;
    abandonSession(inProgressSession.id);
  }, [inProgressSession, abandonSession]);

  // === Ações de edição de séries durante o treino ===
  const handleUpdateSet = useCallback(
    (blockId: string, setLocalId: string, patch: Partial<WorkingSetDraft>) => {
      setBlocks((prev) =>
        prev.map((blk) => {
          if (blk.blockId !== blockId) return blk;
          return {
            ...blk,
            sets: blk.sets.map((s) => {
              if (s.localId !== setLocalId) return s;
              const updated: WorkingSetDraft = { ...s, ...patch };

              // Se a série já estava salva no store, recalcula custo e atualiza em tempo real
              if (updated.completed && updated.loggedSetId) {
                const fatigue = computeSetFatigue(
                  {
                    exercise: blk.exercise,
                    isWarmup: updated.isWarmup,
                    reps: updated.reps,
                    holdSeconds: updated.holdSeconds,
                    tempo: updated.tempo,
                    addedWeightKg: updated.addedWeightKg,
                    bandAssistance: updated.bandAssistance,
                    bandAssistanceKg: updated.bandAssistanceKg,
                    leverageLevel: updated.leverageLevel,
                    leverageFactor: updated.leverageFactor,
                    formQuality: updated.formQuality,
                    rir: updated.rir,
                  },
                  profile,
                  { mesocycleFocus: activeMesocycle?.focus },
                );

                updateSetLog(updated.loggedSetId, {
                  isWarmup: updated.isWarmup,
                  reps: updated.reps,
                  holdSeconds: updated.holdSeconds,
                  tempo: updated.tempo,
                  addedWeightKg: updated.addedWeightKg,
                  bandAssistance: updated.bandAssistance,
                  bandAssistanceKg: updated.bandAssistanceKg,
                  leverageLevel: updated.leverageLevel,
                  leverageFactor: updated.leverageFactor,
                  formQuality: updated.formQuality,
                  rir: fatigue.normalizedRir,
                  rpe: fatigue.normalizedRpe,
                  computedMuscularCost: fatigue.muscularCost,
                  computedNeuralCost: fatigue.neuralCost,
                  computedArticularCost: fatigue.articularTotalCost,
                  computedArticularPeak: fatigue.articularPeakValue,
                  computedJointCosts: fatigue.articularCosts,
                  computedStimulus: fatigue.stimulusScore,
                });
              }

              return updated;
            }),
          };
        }),
      );
    },
    [profile, activeMesocycle?.focus, updateSetLog],
  );

  const handleToggleCompleteSet = useCallback(
    (blockId: string, setLocalId: string) => {
      if (!activeSessionId) return;
      void audioTimerEngine.unlockAudio();

      const targetBlock = blocks.find((b) => b.blockId === blockId);
      const targetSet = targetBlock?.sets.find((s) => s.localId === setLocalId);
      if (!targetBlock || !targetSet) return;

      if (!targetSet.completed) {
        // Marcar como concluída -> calcular desgaste via FatigueEngine + persistir + disparar RestTimerBar
        const fatigue = computeSetFatigue(
          {
            exercise: targetBlock.exercise,
            templateExerciseId: targetBlock.templateExerciseId,
            isWarmup: targetSet.isWarmup,
            reps: targetSet.reps,
            holdSeconds: targetSet.holdSeconds,
            tempo: targetSet.tempo,
            addedWeightKg: targetSet.addedWeightKg,
            bandAssistance: targetSet.bandAssistance,
            bandAssistanceKg: targetSet.bandAssistanceKg,
            leverageLevel: targetSet.leverageLevel,
            leverageFactor: targetSet.leverageFactor,
            formQuality: targetSet.formQuality,
            rir: targetSet.rir,
          },
          profile,
          { mesocycleFocus: activeMesocycle?.focus },
        );

        const savedLog = logSet({
          sessionId: activeSessionId,
          exerciseId: targetBlock.exercise.id,
          exerciseSlug: targetBlock.exercise.slug,
          isWarmup: targetSet.isWarmup,
          reps: targetSet.reps,
          holdSeconds: targetSet.holdSeconds,
          tempo: targetSet.tempo,
          addedWeightKg: targetSet.addedWeightKg,
          bandAssistance: targetSet.bandAssistance,
          bandAssistanceKg: targetSet.bandAssistanceKg,
          leverageLevel: targetSet.leverageLevel,
          leverageFactor: targetSet.leverageFactor,
          formQuality: targetSet.formQuality,
          rir: fatigue.normalizedRir,
          rpe: fatigue.normalizedRpe,
          computedMuscularCost: fatigue.muscularCost,
          computedNeuralCost: fatigue.neuralCost,
          computedArticularCost: fatigue.articularTotalCost,
          computedArticularPeak: fatigue.articularPeakValue,
          computedJointCosts: fatigue.articularCosts,
          computedStimulus: fatigue.stimulusScore,
          notes: targetSet.notes,
        });

        setBlocks((prev) =>
          prev.map((blk) =>
            blk.blockId !== blockId
              ? blk
              : {
                  ...blk,
                  sets: blk.sets.map((s) =>
                    s.localId === setLocalId
                      ? { ...s, completed: true, loggedSetId: savedLog.id }
                      : s,
                  ),
                },
          ),
        );

        // Dispara RestTimerBar automaticamente com o descanso recomendado do exercício
        const restDuration =
          targetBlock.exercise.recommendedRestMinSeconds || targetBlock.restSeconds || 120;
        restCounterRef.current += 1;
        setRestTimer({
          id: restCounterRef.current,
          exerciseName: targetBlock.exercise.name,
          durationSeconds: restDuration,
        });
      } else {
        // Desmarcar série -> soft-delete no store
        if (targetSet.loggedSetId) {
          deleteSetLog(targetSet.loggedSetId);
        }
        setBlocks((prev) =>
          prev.map((blk) =>
            blk.blockId !== blockId
              ? blk
              : {
                  ...blk,
                  sets: blk.sets.map((s) =>
                    s.localId === setLocalId
                      ? { ...s, completed: false, loggedSetId: null }
                      : s,
                  ),
                },
          ),
        );
      }
    },
    [activeSessionId, blocks, profile, activeMesocycle?.focus, logSet, deleteSetLog],
  );

  const handleAddSet = useCallback((blockId: string) => {
    setBlocks((prev) =>
      prev.map((blk) => {
        if (blk.blockId !== blockId) return blk;
        const last = blk.sets[blk.sets.length - 1];
        const isIso = blk.exercise.metricType === 'hold_seconds';
        const nextSet: WorkingSetDraft = {
          localId: createLocalId(`extra_set_${blk.sets.length + 1}`),
          loggedSetId: null,
          setNumber: blk.sets.length + 1,
          isWarmup: false,
          reps: last ? last.reps : isIso ? null : 8,
          holdSeconds: last ? last.holdSeconds : isIso ? 12 : null,
          tempo: last?.tempo ?? null,
          addedWeightKg: last?.addedWeightKg ?? 0,
          bandAssistance: last?.bandAssistance ?? 'none',
          bandAssistanceKg: last?.bandAssistanceKg ?? 0,
          leverageLevel: last?.leverageLevel ?? blk.exercise.leverageOptions?.[0] ?? null,
          leverageFactor: last?.leverageFactor ?? 1.0,
          rir: last?.rir ?? 2.0,
          formQuality: 'clean',
          completed: false,
          notes: null,
          previousReferenceLabel: null,
        };
        return { ...blk, sets: [...blk.sets, nextSet] };
      }),
    );
  }, []);

  const handleRemoveSet = useCallback(
    (blockId: string, setLocalId: string) => {
      const targetBlock = blocks.find((b) => b.blockId === blockId);
      const targetSet = targetBlock?.sets.find((s) => s.localId === setLocalId);
      if (targetSet?.loggedSetId) {
        deleteSetLog(targetSet.loggedSetId);
      }

      setBlocks((prev) =>
        prev.map((blk) => {
          if (blk.blockId !== blockId) return blk;
          const remaining = blk.sets
            .filter((s) => s.localId !== setLocalId)
            .map((s, idx) => ({ ...s, setNumber: idx + 1 }));
          return { ...blk, sets: remaining };
        }),
      );
    },
    [blocks, deleteSetLog],
  );

  const handleAddExerciseToSession = useCallback(
    (exercise: EffectiveExercise) => {
      const lastSets = getLastSessionSetsForExercise(exercise.id, sessions, setLogs, activeSessionId);
      const isIso = exercise.metricType === 'hold_seconds';
      const isHybrid = exercise.metricType === 'hybrid';
      const restSeconds =
        exercise.recommendedRestMinSeconds || exercise.defaultRestSeconds || 120;

      const defaultSets: WorkingSetDraft[] = [1, 2, 3].map((num, idx) => {
        const prev = lastSets[idx] ?? lastSets[lastSets.length - 1] ?? null;
        return {
          localId: createLocalId(`adhoc_${exercise.id.slice(0, 6)}_${num}`),
          loggedSetId: null,
          setNumber: num,
          isWarmup: false,
          reps: isIso ? null : (prev?.reps ?? 8),
          holdSeconds: isIso || isHybrid ? (prev?.holdSeconds ?? 12) : null,
          tempo: prev?.tempo ?? null,
          addedWeightKg: prev?.addedWeightKg ?? 0,
          bandAssistance: prev?.bandAssistance ?? 'none',
          bandAssistanceKg: prev?.bandAssistanceKg ?? 0,
          leverageLevel: prev?.leverageLevel ?? exercise.leverageOptions?.[0] ?? null,
          leverageFactor: prev?.leverageFactor ?? 1.0,
          rir: prev?.rir ?? 2.0,
          formQuality: 'clean',
          completed: false,
          notes: null,
          previousReferenceLabel: lastSets[idx] ? formatSetCompact(lastSets[idx]) : null,
        };
      });

      const newBlock: WorkingExerciseBlock = {
        blockId: createLocalId(`blk_adhoc_${exercise.id.slice(0, 6)}`),
        exercise,
        restSeconds,
        targetDescription: isIso ? '3×12s @RIR 2.0' : '3×8 reps @RIR 2.0',
        lastSessionSummary: formatLastSessionSummary(lastSets),
        autoRegNote: 'Adicionado durante a sessão',
        sets: defaultSets,
      };

      setBlocks((prev) => [...prev, newBlock]);
    },
    [sessions, setLogs, activeSessionId],
  );

  // === Timer Isométrico ===
  const handleOpenIsoTimer = useCallback((block: WorkingExerciseBlock, set: WorkingSetDraft) => {
    void audioTimerEngine.unlockAudio();
    setIsoTimerTarget({
      blockId: block.blockId,
      setLocalId: set.localId,
      exerciseName: block.exercise.name,
      setNumber: set.setNumber,
      totalSets: block.sets.length,
      targetHoldSeconds: Math.max(5, set.holdSeconds ?? 12),
    });
  }, []);

  const handleCompleteIsoHold = useCallback(
    (secondsHeld: number) => {
      if (!isoTimerTarget) return;
      handleUpdateSet(isoTimerTarget.blockId, isoTimerTarget.setLocalId, {
        holdSeconds: secondsHeld,
      });
      setIsoTimerTarget(null);
    },
    [isoTimerTarget, handleUpdateSet],
  );

  const handleStartManualRest = useCallback((exerciseName: string, durationSeconds: number) => {
    void audioTimerEngine.unlockAudio();
    restCounterRef.current += 1;
    setRestTimer({
      id: restCounterRef.current,
      exerciseName,
      durationSeconds,
    });
  }, []);

  // === Finalizar Sessão & Rodar Avaliador da Skill Tree ===
  const handleSubmitPostFeedback = useCallback(
    (payload: {
      sessionSrpe: number;
      technicalQualityScore: number;
      postJointDiscomfort: JointDiscomfortMap;
      notes: string;
    }) => {
      if (!activeSessionId) return;

      const snapshot = toFatigueSummarySnapshot(liveSummary);

      completeSession(activeSessionId, {
        sessionSrpe: payload.sessionSrpe,
        technicalQualityScore: payload.technicalQualityScore,
        notes: payload.notes.trim() || null,
        fatigueSummarySnapshot: snapshot,
      });

      logReadiness({
        sessionId: activeSessionId,
        timing: 'post_workout',
        sleepScore: preCheckin.sleepScore,
        energyScore: Math.max(1, preCheckin.energyScore - 1),
        motivationScore: preCheckin.energyScore,
        jointDiscomfortScores: payload.postJointDiscomfort,
        notes: payload.notes.trim() || null,
      });

      // Preparar histórico completo de SetLogForSkillEval (incluindo sessão recém-concluída)
      const maxPostPainThisSession = getMaxJointPain(payload.postJointDiscomfort);
      const sessionMetaById = new Map<
        string,
        { techQuality: number | null; bwKg: number; maxPostPain: number | null }
      >();

      for (const s of sessions) {
        if (s.deletedAt) continue;
        const postLog = readinessLogs.find(
          (r) => r.sessionId === s.id && r.timing === 'post_workout' && !r.deletedAt,
        );
        sessionMetaById.set(s.id, {
          techQuality: s.technicalQualityScore ?? null,
          bwKg: s.bodyweightAtSessionKg ?? profile.bodyweightKg,
          maxPostPain: postLog ? getMaxJointPain(postLog.jointDiscomfortScores) : null,
        });
      }

      sessionMetaById.set(activeSessionId, {
        techQuality: payload.technicalQualityScore,
        bwKg: profile.bodyweightKg,
        maxPostPain: maxPostPainThisSession,
      });

      const evalLogs: SetLogForSkillEval[] = setLogs
        .filter((l) => !l.deletedAt)
        .map((l) => {
          const meta = sessionMetaById.get(l.sessionId);
          const ex = exercisesById.get(l.exerciseId);
          return {
            id: l.id,
            sessionId: l.sessionId,
            exerciseId: l.exerciseId,
            exerciseSlug: l.exerciseSlug ?? ex?.slug,
            completedAtIso: l.completedAt,
            isWarmup: l.isWarmup,
            reps: l.reps ?? null,
            holdSeconds: l.holdSeconds ?? null,
            addedWeightKg: l.addedWeightKg,
            bandAssistanceKg: l.bandAssistanceKg ?? getBandKg(l.bandAssistance),
            leverageLevel: l.leverageLevel ?? null,
            leverageFactor: l.leverageFactor ?? 1.0,
            formQuality: l.formQuality,
            rir: l.rir ?? null,
            sessionTechnicalQuality: meta?.techQuality ?? null,
            postSessionMaxJointDiscomfort: meta?.maxPostPain ?? null,
            bodyweightAtSessionKg: meta?.bwKg ?? profile.bodyweightKg,
          };
        });

      const currentProgressMap: Record<string, SkillNodeProgressInput> = {};
      for (const [nodeId, rec] of Object.entries(skillProgress)) {
        currentProgressMap[nodeId] = {
          status: rec.status,
          isPriorityFocus: rec.isPriorityFocus,
          manualOverrideMastered: rec.manualOverrideMastered,
        };
      }

      const evaluations = evaluateSkillGraph(SKILL_NODES_SEED, evalLogs, currentProgressMap);

      const celebrated: SkillCelebrationItem[] = [];
      const focusProgress: SkillCelebrationItem[] = [];

      for (const evaluation of evaluations) {
        const node = SKILL_NODES_BY_ID[evaluation.skillNodeId];
        if (!node) continue;

        const existing = skillProgress[node.id];

        if (evaluation.newlyMastered || evaluation.newlyAvailable) {
          celebrated.push({ node, evaluation });
        }

        if (
          existing &&
          (evaluation.computedStatus !== existing.status ||
            evaluation.progressPct > existing.progressPct)
        ) {
          updateSkillProgress(node.id, {
            status: evaluation.computedStatus,
            progressPct: Math.max(existing.progressPct, evaluation.progressPct),
            unlockedAt:
              evaluation.computedStatus === 'mastered'
                ? existing.unlockedAt ?? new Date().toISOString()
                : existing.unlockedAt,
            bestEvidenceSnapshot: evaluation.bestEvidence ?? existing.bestEvidenceSnapshot,
          });
        }

        if (existing?.isPriorityFocus && evaluation.computedStatus !== 'mastered') {
          focusProgress.push({ node, evaluation });
        }
      }

      setCelebratedSkills(celebrated);
      setProgressedFocusSkills(focusProgress);
      setRestTimer(null);
      setIsoTimerTarget(null);
      setPhase('completed');
    },
    [
      activeSessionId,
      liveSummary,
      completeSession,
      logReadiness,
      preCheckin,
      sessions,
      readinessLogs,
      profile.bodyweightKg,
      setLogs,
      exercisesById,
      skillProgress,
      updateSkillProgress,
    ],
  );

  const handleAbandonActive = useCallback(() => {
    if (activeSessionId) {
      abandonSession(activeSessionId);
    }
    setActiveSessionId(null);
    setRestTimer(null);
    setIsoTimerTarget(null);
    setBlocks([]);
    setPhase('checkin');
  }, [activeSessionId, abandonSession]);

  const handleResetToNewWorkout = useCallback(() => {
    setActiveSessionId(null);
    setBlocks([]);
    setRestTimer(null);
    setIsoTimerTarget(null);
    setCelebratedSkills([]);
    setProgressedFocusSkills([]);
    setPhase('checkin');
  }, []);

  if (!isHydrated) {
    return (
      <div className="mx-auto flex max-w-4xl flex-col gap-4 py-8">
        <div className="h-10 w-64 animate-pulse rounded-xl bg-[var(--bg-surface-2)]" />
        <div className="h-44 w-full animate-pulse rounded-xl bg-[var(--bg-surface-1)]" />
        <div className="h-72 w-full animate-pulse rounded-xl bg-[var(--bg-surface-1)]" />
      </div>
    );
  }

  return (
    <div className="w-full px-3 py-4 sm:px-6 sm:py-6">
      {phase === 'checkin' && (
        <PreWorkoutCheckin
          templates={templates}
          selectedTemplateId={selectedTemplateId}
          onSelectTemplate={setSelectedTemplateId}
          inProgressSession={inProgressSession}
          inProgressSetCount={inProgressSetCount}
          onResumeInProgress={handleResumeInProgress}
          onAbandonInProgress={handleAbandonInProgress}
          exercisesById={exercisesById}
          allExercises={effectiveExercises}
          sessions={sessions}
          setLogs={setLogs}
          athlete={profile}
          mesocycleFocus={activeMesocycle?.focus}
          onStartWorkout={handleStartWorkout}
        />
      )}

      {phase === 'active' && (
        <ActiveSessionLogger
          sessionTitle={activeSessionTitle}
          elapsedSeconds={elapsedSeconds}
          blocks={blocks}
          liveSummary={liveSummary}
          preferredEffortScale={profile.preferredRpeScale ?? 'rir'}
          outdoorContrast={Boolean(profile.outdoorContrast)}
          onToggleOutdoorContrast={() => toggleOutdoorContrast()}
          muted={muted}
          onToggleMute={handleToggleMute}
          allExercises={effectiveExercises}
          hasRestTimerActive={Boolean(restTimer)}
          onUpdateSet={handleUpdateSet}
          onToggleCompleteSet={handleToggleCompleteSet}
          onAddSet={handleAddSet}
          onRemoveSet={handleRemoveSet}
          onAddExerciseToSession={handleAddExerciseToSession}
          onOpenIsoTimer={handleOpenIsoTimer}
          onStartManualRest={handleStartManualRest}
          onFinishSession={() => {
            setRestTimer(null);
            setPhase('post_feedback');
          }}
          onAbandonSession={handleAbandonActive}
        />
      )}

      {(phase === 'post_feedback' || phase === 'completed') && (
        <PostWorkoutSummary
          phase={phase}
          sessionTitle={activeSessionTitle}
          elapsedSeconds={elapsedSeconds}
          completedSetsCount={completedSetsCount}
          plannedSummary={plannedSummary}
          actualSummary={liveSummary}
          initialJointDiscomfort={preCheckin.jointDiscomfort}
          onSubmitFeedback={handleSubmitPostFeedback}
          onBackToWorkout={() => setPhase('active')}
          celebratedSkills={celebratedSkills}
          progressedFocusSkills={progressedFocusSkills}
          onStartNewWorkout={handleResetToNewWorkout}
        />
      )}

      {/* Barra persistente de Descanso (apenas durante treino ativo) */}
      {phase === 'active' && (
        <RestTimerBar
          timerState={restTimer}
          muted={muted}
          onToggleMute={handleToggleMute}
          onDismiss={() => setRestTimer(null)}
        />
      )}

      {/* Modal Fullscreen Hands-Free para Isométricos */}
      <IsometricTimerOverlay
        target={isoTimerTarget}
        muted={muted}
        onToggleMute={handleToggleMute}
        onClose={() => setIsoTimerTarget(null)}
        onCompleteHold={handleCompleteIsoHold}
      />
    </div>
  );
}
