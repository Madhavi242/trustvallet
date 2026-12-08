import { Pool, type PoolClient, type QueryResultRow } from "pg";

// One connection pool per server process. In development, Next.js reloads
// modules often, so the pool is kept on globalThis to avoid opening a new
// pool on every reload.
const globalForDb = globalThis as unknown as { trustvaultPool?: Pool };

function createPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set");
  }
  return new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
}

export const pool = globalForDb.trustvaultPool ?? createPool();
if (process.env.NODE_ENV !== "production") globalForDb.trustvaultPool = pool;

/** Anything that can run a query: the pool, or a client inside a transaction. */
export type Queryable = Pick<PoolClient, "query">;

/** Runs one parameterised query and returns its rows. Never build SQL from strings. */
export async function query<T extends QueryResultRow>(
  text: string,
  params: unknown[] = [],
  db: Queryable = pool,
): Promise<T[]> {
  const result = await db.query<T>(text, params);
  return result.rows;
}

/**
 * Runs fn inside BEGIN/COMMIT. If fn throws, everything is rolled back,
 * so an action and its audit row are saved together or not at all.
 */
export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
