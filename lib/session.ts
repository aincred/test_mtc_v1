// lib/session.ts
// Server-side, single-session-per-account store.
// One row per (role, user_key): logging in again replaces the previous session,
// so the old browser/tab is kicked out. Logout / returning to the login page deletes it.
import { randomBytes } from 'crypto';
import { query } from '@/lib/db';

export type SessionRole = 'admin' | 'state' | 'district' | 'mtc';
export const SESSION_ROLES: SessionRole[] = ['admin', 'state', 'district', 'mtc'];

// Hard cap so a forgotten session cannot live forever (12h).
const MAX_AGE_HOURS = 12;

export const cookieName = (role: SessionRole) => `mtc_sid_${role}`;

export const isRole = (v: unknown): v is SessionRole =>
  typeof v === 'string' && (SESSION_ROLES as string[]).includes(v);

// Browser-session cookie (no maxAge/expires): it is dropped when the browser closes.
export const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
};

let tableReady: Promise<unknown> | null = null;
function ensureTable() {
  if (!tableReady) {
    tableReady = query(`
      CREATE TABLE IF NOT EXISTS mtc_sessions (
        session_id TEXT PRIMARY KEY,
        role       TEXT NOT NULL,
        user_key   TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (role, user_key)
      )
    `).catch((e) => {
      tableReady = null;
      throw e;
    });
  }
  return tableReady;
}

/** Creates the one-and-only session for this account (replacing any older one). */
export async function createSession(role: SessionRole, userKey: unknown) {
  await ensureTable();
  const sid = randomBytes(32).toString('hex');
  await query(
    `INSERT INTO mtc_sessions (session_id, role, user_key, created_at)
     VALUES ($1, $2, $3, NOW())
     ON CONFLICT (role, user_key)
     DO UPDATE SET session_id = EXCLUDED.session_id, created_at = NOW()`,
    [sid, role, String(userKey)]
  );
  return sid;
}

// In-memory cache of validated sessions (per Node process). Avoids a DB hit on every
// 15s poll / focus event. A newer login elsewhere is noticed within CACHE_TTL_MS.
const CACHE_TTL_MS = 20_000;
const CACHE_MAX = 50_000;
const okCache = new Map<string, number>(); // `${role}:${sid}` -> expiry ms

export async function isSessionValid(role: SessionRole, sid: string | undefined) {
  if (!sid) return false;
  const key = `${role}:${sid}`;
  const hit = okCache.get(key);
  if (hit && hit > Date.now()) return true;
  okCache.delete(key);
  await ensureTable();
  const r = await query(
    `SELECT 1 FROM mtc_sessions
     WHERE session_id = $1 AND role = $2
       AND created_at > NOW() - INTERVAL '${MAX_AGE_HOURS} hours'`,
    [sid, role]
  );
  const valid = r.rows.length > 0;
  if (valid) {
    if (okCache.size >= CACHE_MAX) okCache.clear();
    okCache.set(key, Date.now() + CACHE_TTL_MS);
  }
  return valid;
}

export async function destroySession(role: SessionRole, sid: string | undefined) {
  if (!sid) return;
  okCache.delete(`${role}:${sid}`);
  await ensureTable();
  await query(`DELETE FROM mtc_sessions WHERE session_id = $1 AND role = $2`, [sid, role]);
}

/** Returns the account key (user id) behind a valid session, or null. Never trusts client input. */
const keyCache = new Map<string, { k: string; exp: number }>();
export async function getSessionUserKey(role: SessionRole, sid: string | undefined): Promise<string | null> {
  if (!sid) return null;
  const ck = `${role}:${sid}`;
  const hit = keyCache.get(ck);
  if (hit && hit.exp > Date.now()) return hit.k;
  keyCache.delete(ck);
  await ensureTable();
  const r = await query<{ user_key: string }>(
    `SELECT user_key FROM mtc_sessions
     WHERE session_id = $1 AND role = $2
       AND created_at > NOW() - INTERVAL '${MAX_AGE_HOURS} hours'`,
    [sid, role]
  );
  if (!r.rows.length) return null;
  if (keyCache.size >= CACHE_MAX) keyCache.clear();
  keyCache.set(ck, { k: r.rows[0].user_key, exp: Date.now() + CACHE_TTL_MS });
  return r.rows[0].user_key;
}
