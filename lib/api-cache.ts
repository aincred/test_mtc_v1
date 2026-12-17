// lib/api-cache.ts — short server-side cache for READ-ONLY dashboard/report GET routes.
//
//   async function GET_impl(request: Request) { ... }
//   export const GET = cachedGet(GET_impl, 30);      // 30 s
//
// * Key = full URL + the caller's cookies, so one user's data is never served to another user/role.
// * Only HTTP 200 responses are cached.  Concurrent identical requests share one execution.
// * Set API_CACHE_TTL_SEC=0 in the environment to switch it off completely.
import { NextResponse } from "next/server";

type Entry = { at: number; status: number; body: string; headers: [string, string][] };
const g = globalThis as unknown as { __mtcApiCache?: Map<string, Entry>; __mtcApiInflight?: Map<string, Promise<Entry>> };
const store = (g.__mtcApiCache ??= new Map());
const running = (g.__mtcApiInflight ??= new Map());
const MAX_ENTRIES = 400;

const build = (e: Entry, state: "HIT" | "MISS", ageMs: number) => {
  const h = new Headers(e.headers);
  h.set("X-Cache", state);
  h.set("Cache-Control", "private, max-age=0, must-revalidate");
  if (state === "HIT") h.set("Age", String(Math.floor(ageMs / 1000)));
  return new NextResponse(e.body, { status: e.status, headers: h });
};

export function cachedGet<A extends unknown[]>(
  handler: (request: Request, ...rest: A) => Promise<Response> | Response,
  ttlSec = 30
) {
  return async (request: Request, ...rest: A): Promise<Response> => {
    const ttlMs = Number(process.env.API_CACHE_TTL_SEC ?? ttlSec) * 1000;
    if (!(ttlMs > 0)) return handler(request, ...rest);

    const key = request.url + "|" + (request.headers.get("cookie") ?? "");
    const hit = store.get(key);
    if (hit && Date.now() - hit.at < ttlMs) return build(hit, "HIT", Date.now() - hit.at);

    let p = running.get(key);
    if (!p) {
      p = (async () => {
        const res = await handler(request, ...rest);
        const entry: Entry = {
          at: Date.now(),
          status: res.status,
          body: await res.clone().text(),
          headers: [...res.headers.entries()].filter(([k]) => k.toLowerCase() === "content-type"),
        };
        if (res.status === 200) {
          if (store.size >= MAX_ENTRIES) store.clear();
          store.set(key, entry);
        }
        return entry;
      })().finally(() => running.delete(key));
      running.set(key, p);
    }
    return build(await p, "MISS", 0);
  };
}
