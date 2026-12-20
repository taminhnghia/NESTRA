import { drizzle } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import { Pool } from 'pg';
import * as schema from './schema.ts';

// Strictly structured SQL_* environment variables (no DATABASE_URL, no eager startup probe).
export const pool = new Pool({
  host: process.env.SQL_HOST,
  port: Number(process.env.SQL_PORT || 5432),
  user: process.env.SQL_USER,
  password: process.env.SQL_PASSWORD,
  database: process.env.SQL_DB_NAME,
  ssl: false,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});

export const db = drizzle(pool, { schema });

export type DbClient = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Executes a callback inside a PostgreSQL transaction with transaction-local
 * Row-Level Security (RLS) session variables set via parameterized set_config().
 */
export async function withRlsContext<T>(
  ctx: { userUid: string; organizationId: string },
  fn: (tx: DbClient) => Promise<T>
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.current_user_uid', ${ctx.userUid}, true)`);
    await tx.execute(sql`SELECT set_config('app.current_org_id', ${ctx.organizationId}, true)`);
    return fn(tx);
  });
}

export * from './schema.ts';
