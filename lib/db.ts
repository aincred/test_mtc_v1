// lib/db.ts  — PostgreSQL pool + latency helpers
//
// Latency features (all automatic, no route changes needed):
//   * warm pool      : connections are opened at start-up and kept for 10 min idle, so requests never pay the
//                      SSL handshake (usually 200-600 ms on a remote DB).
//   * schema cache   : `information_schema.columns` look-ups (used by some report routes on EVERY request)
//                      are cached for 1 hour.
//   * cachedQuery()  : opt-in TTL cache with in-flight de-duplication for read-only lookups.
//   * slow-query log : any query slower than SLOW_QUERY_MS (default 300) is logged so you can see the
//                      real bottlenecks:  [slow-query 842ms] SELECT ...
import { Pool, type QueryResult, type QueryResultRow } from "pg";

const g = globalThis as unknown as {
  __mtcPool?: Pool;
  __mtcQCache?: Map<string, { at: number; res: QueryResult<any> }>;
  __mtcQInflight?: Map<string, Promise<QueryResult<any>>>;
};

const POOL_MIN = Number(process.env.PG_POOL_MIN ?? 5);
const SLOW_QUERY_MS = Number(process.env.SLOW_QUERY_MS ?? 300);

const isNew = !g.__mtcPool;
const pool =
  g.__mtcPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
    max: Number(process.env.PG_POOL_MAX ?? 20),   // keep below Postgres max_connections / instances
    min: POOL_MIN,
    idleTimeoutMillis: 10 * 60_000,               // keep connections warm (was 30 s => handshake on most requests)
    connectionTimeoutMillis: 5_000,               // fail fast instead of hanging
    statement_timeout: 15_000,                    // kill runaway report queries
    keepAlive: true,
    keepAliveInitialDelayMillis: 10_000,
  });
g.__mtcPool = pool;
pool.on("error", (e) => console.error("PG pool error:", e.message));

// Open the minimum number of connections right away (parallel) so the first requests are fast.
if (isNew && process.env.DATABASE_URL) {
  Promise.all(Array.from({ length: POOL_MIN }, () => pool.query("SELECT 1"))).catch(() => { /* retried on demand */ });
}

const qcache = (g.__mtcQCache ??= new Map());
const inflight = (g.__mtcQInflight ??= new Map());
const QCACHE_MAX = 500;
const SCHEMA_TTL_MS = 60 * 60_000;

async function timed<T extends QueryResultRow>(text: string, params?: unknown[]): Promise<QueryResult<T>> {
  const t0 = Date.now();
  try {
    return await pool.query<T>(text, params as any[]);
  } finally {
    const ms = Date.now() - t0;
    if (ms >= SLOW_QUERY_MS) {
      console.warn(`[slow-query ${ms}ms] ${text.replace(/\s+/g, " ").trim().slice(0, 140)}`);
    }
  }
}

/** Cached read. Same SQL + params within `ttlMs` => served from memory; concurrent identical calls share one DB hit. */
export function cachedQuery<T extends QueryResultRow = Record<string, unknown>>(
  text: string,
  params: unknown[] | undefined,
  ttlMs: number
): Promise<QueryResult<T>> {
  const key = text + "|" + JSON.stringify(params ?? []);
  const hit = qcache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return Promise.resolve(hit.res as QueryResult<T>);

  const running = inflight.get(key);
  if (running) return running as Promise<QueryResult<T>>;

  const p = timed<T>(text, params)
    .then((res) => {
      if (qcache.size >= QCACHE_MAX) qcache.clear();
      qcache.set(key, { at: Date.now(), res });
      return res;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

export const query = <T extends QueryResultRow = Record<string, unknown>>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> =>
  // Column look-ups never change at runtime: cache them for an hour instead of hitting the DB every request.
  text.includes("information_schema.columns")
    ? cachedQuery<T>(text, params, SCHEMA_TTL_MS)
    : timed<T>(text, params);

/** Column names of a table (cached 1 h). */
export async function columnsOf(table: string, schema = "public"): Promise<Set<string>> {
  const r = await cachedQuery<{ column_name: string }>(
    `SELECT column_name FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2`,
    [schema, table],
    SCHEMA_TTL_MS
  );
  return new Set(r.rows.map((x) => x.column_name));
}
