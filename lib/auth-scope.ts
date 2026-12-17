// lib/auth-scope.ts
// Server-side data scoping. The MTC is taken from the signed-in session, never from a
// query-string / sessionStorage value sent by the browser.
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { cookieName, getSessionUserKey, type SessionRole } from '@/lib/session';

export type Scope =
  | { kind: 'mtc'; mtcId: number }
  | { kind: 'privileged'; role: Exclude<SessionRole, 'mtc'> } // admin / state / district: may pass ?mtcId=
  | { kind: 'none'; reason?: 'unassigned' }; // 'unassigned' = signed in, but no MTC centre resolves for this user

const mtcIdCache = new Map<string, { id: number | null; exp: number }>();

async function mtcIdForUser(userKey: string): Promise<number | null> {
  const hit = mtcIdCache.get(userKey);
  if (hit && hit.exp > Date.now()) return hit.id;
  // Same join the login route uses to resolve the centre.
  const r = await query<{ mtc_id: number | null }>(
    `SELECT c.mtc_id
       FROM mtc_users u
       LEFT JOIN mtc_centers c ON TRIM(UPPER(u.mtc_name)) = TRIM(UPPER(c.mtc_name))
      WHERE u.id = $1
      LIMIT 1`,
    [Number(userKey)]
  );
  const id = r.rows[0]?.mtc_id ?? null;
  if (mtcIdCache.size > 5000) mtcIdCache.clear();
  mtcIdCache.set(userKey, { id, exp: Date.now() + 5 * 60_000 });
  return id;
}

export async function resolveScope(): Promise<Scope> {
  const jar = await cookies();
  const mtcKey = await getSessionUserKey('mtc', jar.get(cookieName('mtc'))?.value);
  if (mtcKey) {
    const id = await mtcIdForUser(mtcKey);
    return id ? { kind: 'mtc', mtcId: Number(id) } : { kind: 'none', reason: 'unassigned' };
  }
  for (const role of ['admin', 'state', 'district'] as const) {
    if (await getSessionUserKey(role, jar.get(cookieName(role))?.value)) return { kind: 'privileged', role };
  }
  return { kind: 'none' };
}

/** MTC to filter by: forced for MTC users, optional (?mtcId=) for admin/state/district. */
export function effectiveMtcId(scope: Scope, requested: string | null): number | null {
  if (scope.kind === 'mtc') return scope.mtcId;
  if (scope.kind === 'privileged' && requested && /^\d+$/.test(requested)) return parseInt(requested, 10);
  return null;
}

/** Open admissions older than this are "stale" (never closed in the old system). Env-configurable. */
export const ACTIVE_WINDOW_DAYS = Math.max(30, Number(process.env.ACTIVE_ADMISSION_DAYS ?? 120));


// ---------------------------------------------------------------------------------------------
// Shared guards used by every MTC-facing route. The browser never decides which centre's data is
// returned: MTC users are pinned to their own centre; admin/state/district may read everything
// (reads only) and admin may write.
// ---------------------------------------------------------------------------------------------

export const MTC_NOT_REGISTERED_MSG =
  'Your MTC is not registered. Please contact the administrator to register or assign your MTC before continuing.';

export const unauthorized = (scope?: Scope) =>
  scope && scope.kind === 'none' && scope.reason === 'unassigned'
    ? NextResponse.json({ error: MTC_NOT_REGISTERED_MSG, code: 'MTC_NOT_REGISTERED' }, { status: 403, headers: { 'Cache-Control': 'private, no-store' } })
    : NextResponse.json({ error: 'Please sign in again.', code: 'UNAUTHENTICATED' }, { status: 401, headers: { 'Cache-Control': 'private, no-store' } });

/** Returns null when the caller may READ this child, otherwise the error response to send. */
export async function guardChildRead(scope: Scope, registrationId: number | null): Promise<NextResponse | null> {
  if (scope.kind === 'none') return unauthorized(scope);
  if (registrationId === null || !Number.isFinite(registrationId)) {
    return NextResponse.json({ error: 'Invalid registration ID' }, { status: 400 });
  }
  if (scope.kind === 'privileged') return null;
  const r = await query(`SELECT 1 FROM mtc_child_master WHERE registration_id = $1 AND mtc_id = $2`, [registrationId, scope.mtcId]);
  // 404 (not 403) so a user cannot probe which ids exist in other centres.
  return r.rows.length ? null : NextResponse.json({ error: 'Child record not found' }, { status: 404 });
}

/** Returns null when the caller may WRITE to this child (own centre, or admin). */
export async function guardChildWrite(scope: Scope, registrationId: number | null): Promise<NextResponse | null> {
  if (scope.kind === 'privileged' && scope.role !== 'admin') {
    return NextResponse.json({ error: 'Read-only access' }, { status: 403 });
  }
  return guardChildRead(scope, registrationId);
}

/** Code and name of the signed-in MTC's centre. */
export async function mtcIdentity(mtcId: number): Promise<{ code: string | null; name: string | null } | null> {
  const r = await query<{ mtc_code: string | null; mtc_name: string | null }>(
    `SELECT mtc_code, mtc_name FROM mtc_centers WHERE mtc_id = $1 LIMIT 1`, [mtcId]);
  return r.rows[0] ? { code: r.rows[0].mtc_code, name: r.rows[0].mtc_name } : null;
}

export const toId = (v: unknown): number | null => {
  const n = parseInt(String(v ?? ''), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
};
