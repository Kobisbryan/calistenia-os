import Dexie, { type Table } from 'dexie';
import type {
  AthleteProfileContext,
  ExerciseDefinition,
  JointStressProfile,
  ReadinessLogRecord,
  SetLogRecord,
  SkillNodeDefinition,
  WorkoutSessionRecord,
  WorkoutTemplateDefinition,
} from '@/domain/types';

export interface SyncMutationRecord {
  localId?: number; // auto-increment para ordem estrita FIFO
  clientMutationId: string; // UUID idempotente enviado ao servidor
  entityType: 'workout_session' | 'set_log' | 'readiness_log';
  entityId: string;
  operation: 'upsert' | 'delete';
  payload: Record<string, unknown>;
  baseVersion: number;
  createdAt: string;
  status: 'pending' | 'in_flight' | 'failed_retryable' | 'failed_permanent';
  retryCount: number;
  nextRetryAt: string | null;
  lastError: string | null;
}

export interface OfflineExerciseOverrideRecord {
  id: string;
  exerciseId: string;
  muscularStressFactor?: number | null;
  neuralStressFactor?: number | null;
  jointStressProfile?: Partial<JointStressProfile> | null;
  defaultRestSeconds?: number | null;
  personalNotes?: string | null;
  updatedAt: string;
}

export interface SyncMetaRecord {
  key: string;
  value: string;
}

export class CalisthenicsOfflineDB extends Dexie {
  userProfile!: Table<AthleteProfileContext & { id: string }, string>;
  exercises!: Table<ExerciseDefinition, string>;
  exerciseOverrides!: Table<OfflineExerciseOverrideRecord, string>;
  workoutTemplates!: Table<WorkoutTemplateDefinition, string>;
  workoutSessions!: Table<WorkoutSessionRecord, string>;
  setLogs!: Table<SetLogRecord, string>;
  readinessLogs!: Table<ReadinessLogRecord, string>;
  skillNodes!: Table<SkillNodeDefinition, string>;
  syncOutbox!: Table<SyncMutationRecord, number>;
  syncMeta!: Table<SyncMetaRecord, string>;

  constructor(name = 'calisthenics_pwa_v1') {
    super(name);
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

let cachedOfflineDb: CalisthenicsOfflineDB | null = null;

/**
 * Inicialização lazy e SSR-safe do IndexedDB via Dexie.js.
 * Retorna `null` no servidor (onde `indexedDB` não existe).
 */
export function getOfflineDb(): CalisthenicsOfflineDB | null {
  if (typeof indexedDB === 'undefined') {
    return null;
  }
  if (!cachedOfflineDb) {
    cachedOfflineDb = new CalisthenicsOfflineDB();
  }
  return cachedOfflineDb;
}

export const offlineDb = typeof indexedDB !== 'undefined' ? getOfflineDb() : null;
