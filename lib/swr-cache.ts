// lib/swr-cache.ts — "stale-while-revalidate" for list pages.
//
//   const cached = readSwr<Row[]>(key);        // instant (0 ms): last data this tab saw, or null
//   ...show it immediately, then fetch fresh data and call writeSwr(key, fresh)
//
// Kept in memory (survives client-side navigation) and in sessionStorage (survives a refresh).
// sessionStorage is per tab and is wiped on logout (see endSession in app/_components/session.tsx).
// Keys MUST include whatever scopes the data (e.g. the MTC id) so one user's list is never shown to another.

const PREFIX = "mtc_swr:";
const MAX_BYTES = 1_500_000; // don't try to persist very large payloads (sessionStorage quota ~5 MB)
const MAX_AGE_MS = 6 * 60 * 60 * 1000; // never show data older than 6 h, even briefly

type Entry<T> = { at: number; data: T };
const mem = new Map<string, Entry<unknown>>();

export function readSwr<T>(key: string): T | null {
  const m = mem.get(key) as Entry<T> | undefined;
  if (m && Date.now() - m.at < MAX_AGE_MS) return m.data;
  try {
    const raw = sessionStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const e = JSON.parse(raw) as Entry<T>;
    if (Date.now() - e.at >= MAX_AGE_MS) return null;
    mem.set(key, e);
    return e.data;
  } catch {
    return null;
  }
}

export function writeSwr<T>(key: string, data: T): void {
  const e: Entry<T> = { at: Date.now(), data };
  mem.set(key, e);
  try {
    const raw = JSON.stringify(e);
    if (raw.length <= MAX_BYTES) sessionStorage.setItem(PREFIX + key, raw);
  } catch {
    /* quota or private mode: memory copy is enough */
  }
}

export function clearSwr(prefix = ""): void {
  for (const k of [...mem.keys()]) if (k.startsWith(prefix)) mem.delete(k);
  try {
    Object.keys(sessionStorage)
      .filter((k) => k.startsWith(PREFIX + prefix))
      .forEach((k) => sessionStorage.removeItem(k));
  } catch {
    /* ignore */
  }
}
