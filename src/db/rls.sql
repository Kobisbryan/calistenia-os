-- ============================================================================
-- Calistenia OS — Row Level Security (RLS) e Índices Parciais (Supabase / PG16)
-- Alinhado com 03-arquitetura-dados-tecnica.md (Seções 2.3 e 2.5)
-- Usa (SELECT auth.uid()) para initPlan caching no planejador PostgreSQL.
-- ============================================================================

-- 1. Habilitar RLS nas 15 tabelas de domínio
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_exercise_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.macrocycles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mesocycles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.microcycles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.template_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.set_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.readiness_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_nodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_prerequisites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_skill_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calibration_snapshots ENABLE ROW LEVEL SECURITY;

-- 2. Perfil do atleta (id = auth.uid())
DROP POLICY IF EXISTS "profile_owner_all" ON public.user_profiles;
CREATE POLICY "profile_owner_all" ON public.user_profiles
  FOR ALL TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));

-- 3. Exercícios híbridos: leitura global (user_id IS NULL) + próprios; escrita apenas nos próprios
DROP POLICY IF EXISTS "exercises_select_global_or_own" ON public.exercises;
CREATE POLICY "exercises_select_global_or_own" ON public.exercises
  FOR SELECT TO authenticated
  USING (user_id IS NULL OR user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "exercises_insert_own" ON public.exercises;
CREATE POLICY "exercises_insert_own" ON public.exercises
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "exercises_update_own" ON public.exercises;
CREATE POLICY "exercises_update_own" ON public.exercises
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "exercises_delete_own" ON public.exercises;
CREATE POLICY "exercises_delete_own" ON public.exercises
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- 4. Catálogo global da Skill Tree: somente leitura para usuários autenticados
DROP POLICY IF EXISTS "skill_nodes_read_all" ON public.skill_nodes;
CREATE POLICY "skill_nodes_read_all" ON public.skill_nodes
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "skill_prereqs_read_all" ON public.skill_prerequisites;
CREATE POLICY "skill_prereqs_read_all" ON public.skill_prerequisites
  FOR SELECT TO authenticated
  USING (true);

-- 5. Tabelas privadas isoladas por user_id = (SELECT auth.uid())
DROP POLICY IF EXISTS "owner_isolation_user_exercise_overrides" ON public.user_exercise_overrides;
CREATE POLICY "owner_isolation_user_exercise_overrides" ON public.user_exercise_overrides
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "owner_isolation_macrocycles" ON public.macrocycles;
CREATE POLICY "owner_isolation_macrocycles" ON public.macrocycles
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "owner_isolation_mesocycles" ON public.mesocycles;
CREATE POLICY "owner_isolation_mesocycles" ON public.mesocycles
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "owner_isolation_microcycles" ON public.microcycles;
CREATE POLICY "owner_isolation_microcycles" ON public.microcycles
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "owner_isolation_workout_templates" ON public.workout_templates;
CREATE POLICY "owner_isolation_workout_templates" ON public.workout_templates
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "owner_isolation_template_exercises" ON public.template_exercises;
CREATE POLICY "owner_isolation_template_exercises" ON public.template_exercises
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "owner_isolation_workout_sessions" ON public.workout_sessions;
CREATE POLICY "owner_isolation_workout_sessions" ON public.workout_sessions
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "owner_isolation_set_logs" ON public.set_logs;
CREATE POLICY "owner_isolation_set_logs" ON public.set_logs
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "owner_isolation_readiness_logs" ON public.readiness_logs;
CREATE POLICY "owner_isolation_readiness_logs" ON public.readiness_logs
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "owner_isolation_user_skill_progress" ON public.user_skill_progress;
CREATE POLICY "owner_isolation_user_skill_progress" ON public.user_skill_progress
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "owner_isolation_calibration_snapshots" ON public.calibration_snapshots;
CREATE POLICY "owner_isolation_calibration_snapshots" ON public.calibration_snapshots
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

-- 6. Índices Parciais de Performance e Idempotência (idempotentes com IF NOT EXISTS)
CREATE UNIQUE INDEX IF NOT EXISTS uq_exercises_global_slug
  ON public.exercises (slug)
  WHERE user_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_exercises_user_slug
  ON public.exercises (user_id, slug)
  WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_templates_user_meso
  ON public.workout_templates (user_id, mesocycle_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_sessions_user_started
  ON public.workout_sessions (user_id, started_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_set_logs_user_exercise_time
  ON public.set_logs (user_id, exercise_id, completed_at DESC)
  WHERE deleted_at IS NULL AND is_warmup = false;

CREATE INDEX IF NOT EXISTS idx_set_logs_user_completed
  ON public.set_logs (user_id, completed_at DESC)
  WHERE deleted_at IS NULL AND is_warmup = false;

CREATE INDEX IF NOT EXISTS idx_readiness_user_date
  ON public.readiness_logs (user_id, log_date DESC)
  WHERE deleted_at IS NULL;
