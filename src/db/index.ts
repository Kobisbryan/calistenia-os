import { sql } from 'drizzle-orm';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres, { type Sql } from 'postgres';
import * as schema from './schema';

export type Database = PostgresJsDatabase<typeof schema>;

let cachedClient: Sql | null = null;
let cachedDb: Database | null = null;

/**
 * Inicialização lazy da conexão Drizzle/PostgreSQL.
 * Retorna `null` quando `DATABASE_URL` não está definida, permitindo que builds
 * Next.js e execução local-first (LocalStorage/Dexie) rodem sem credenciais de banco.
 */
export function getDb(): Database | null {
  if (cachedDb) {
    return cachedDb;
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    return null;
  }

  cachedClient = postgres(databaseUrl, {
    prepare: false, // Compatível com Supavisor Transaction Pooler (Supabase)
    max: 10,
  });
  cachedDb = drizzle(cachedClient, { schema });
  return cachedDb;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

/**
 * Executa uma transação escopada ao `userId` autenticado, configurando
 * `request.jwt.claim.sub` localmente para políticas RLS no Supabase/Postgres.
 */
export async function withUserDb<T>(
  userId: string,
  fn: (tx: Parameters<Parameters<Database['transaction']>[0]>[0]) => Promise<T>,
): Promise<T> {
  const db = getDb();
  if (!db) {
    throw new Error('DATABASE_URL não configurada. Operação requer conexão PostgreSQL ativa.');
  }

  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('request.jwt.claim.sub', ${userId}, true)`);
    return fn(tx);
  });
}

export * from './schema';
