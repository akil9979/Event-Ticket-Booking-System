import { Pool, type PoolClient } from "pg";
import { getDatabaseUrl } from "../config/env.js";

let pool: Pool | undefined;

export function getPool(): Pool {
  if (!pool) {
    const isTest = process.env.NODE_ENV === "test";
    pool = new Pool({
      connectionString: getDatabaseUrl(),
      ssl: { rejectUnauthorized: true },
      ...(isTest
        ? {}
        : {
            max: 10,
            idleTimeoutMillis: 300_000,
            keepAlive: true,
            keepAliveInitialDelayMillis: 10_000,
          }),
    });

    pool.on("error", (error) => {
      console.error("Unexpected database pool error", error);
    });
  }

  return pool;
}

export async function withTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();

  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function closePool(): Promise<void> {
  if (!pool) {
    return;
  }

  const activePool = pool;
  pool = undefined;
  await activePool.end();
}
