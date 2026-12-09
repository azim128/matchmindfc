import "server-only";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

// node-postgres + Vercel Fluid compute, per Neon's guidance for Next.js on Vercel.
// DATABASE_URL is the pooled (-pooler) connection string written by `neon deploy`.

type DB = NodePgDatabase<typeof schema>;

const globalForDb = globalThis as unknown as { __mmPool?: Pool; __mmDb?: DB };

function createPool() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Run `neon deploy` (or `neon env pull`).");
  const pool = new Pool({
    connectionString: url.replace("sslmode=require", "sslmode=verify-full"),
    max: 5,
  });
  pool.on("error", (err) => console.error("[pg pool]", err.message));
  attachDatabasePool(pool);
  return pool;
}

export function getDb(): DB {
  if (!globalForDb.__mmDb) {
    globalForDb.__mmPool = createPool();
    globalForDb.__mmDb = drizzle(globalForDb.__mmPool, { schema });
  }
  return globalForDb.__mmDb;
}

/** Lazy proxy so importing `db` at module scope doesn't need env vars at build time. */
export const db = new Proxy({} as DB, {
  get(_t, prop) {
    const real = getDb() as unknown as Record<string | symbol, unknown>;
    const v = real[prop];
    return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(real) : v;
  },
});

export { schema };
