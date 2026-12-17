"use client";
// lib/page-loading.tsx
//
// One loader for EVERY page. No per-page code needed.
//
//   * <PageLoadingProvider> (mounted once in ConditionalLayout) watches navigation and every GET /api/* request.
//   * After a navigation (or a click on an internal link) the loader shows immediately and stays up until
//     every API request the page started - including follow-up requests that depend on earlier ones, such as
//     "child data -> anganwadi list" - has fully arrived.
//   * <ContentLoader/> (put inside each dashboard <main className="relative">) covers just the page area, so the
//     sidebar and header stay usable. Pages without one get a thin top bar + a small floating "Loading..." pill.
//
// Opt a request out of the loader (background refresh, polling):  fetch(url, { headers: { "x-no-loader": "1" } })
// Only GET requests are tracked, so form submits (POST/PUT/DELETE) never trigger the page loader.

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Loader2 } from "lucide-react";

const SETTLE_MS = 200;        // quiet time (no request running) before we call the page "loaded"
const CLICK_GRACE_MS = 1200;  // after a link click, wait this long for the route to actually change
const MAX_MS = 20_000;        // safety net: never keep the loader up longer than this

type Ctx = { busy: boolean; registerArea: () => () => void };
const LoadingCtx = createContext<Ctx>({ busy: false, registerArea: () => () => {} });

/** Only same-origin GET /api/* calls count (not session pings, not requests that opt out). */
function isTracked(input: RequestInfo | URL, init?: RequestInit): boolean {
  try {
    const req = typeof Request !== "undefined" && input instanceof Request ? input : null;
    const method = (init?.method || req?.method || "GET").toUpperCase();
    if (method !== "GET") return false;
    const headers = new Headers(init?.headers || req?.headers || undefined);
    if (headers.has("x-no-loader")) return false;
    const raw = typeof input === "string" ? input : input instanceof URL ? input.href : req!.url;
    const url = new URL(raw, window.location.origin);
    if (url.origin !== window.location.origin) return false;
    if (!url.pathname.startsWith("/api/")) return false;
    if (url.pathname.startsWith("/api/auth/session")) return false;
    return true;
  } catch {
    return false;
  }
}

// The fetch wrapper is installed when this module is first loaded (before any page effect runs), so even the
// very first page's requests are counted. The provider plugs its counters in through `tracker`.
type Tracker = { isBusy: () => boolean; begin: () => () => void };
let tracker: Tracker | null = null;

if (typeof window !== "undefined") {
  const w = window as unknown as { __mtcOrigFetch?: typeof fetch; __mtcFetchPatched?: boolean };
  if (!w.__mtcFetchPatched) {
    w.__mtcFetchPatched = true;
    const orig = window.fetch.bind(window);
    w.__mtcOrigFetch = orig;
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      if (!tracker || !tracker.isBusy() || !isTracked(input, init)) return orig(input, init);
      const done = tracker.begin();
      return orig(input, init).then(
        (res) => {
          // Wait for the whole body (on a clone, so the page's own res.json() is untouched).
          res.clone().arrayBuffer().then(done, done);
          return res;
        },
        (err) => {
          done();
          throw err;
        }
      );
    };
  }
}

export function PageLoadingProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [busy, setBusy] = useState(true); // true on first paint so the very first load is covered too
  const [areas, setAreas] = useState(0);
  const [mounted, setMounted] = useState(false);

  const busyRef = useRef(true);
  const pendingRef = useRef(0);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const maxTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setBusyBoth = useCallback((v: boolean) => {
    busyRef.current = v;
    setBusy(v);
  }, []);

  const clearSettle = () => {
    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = null;
  };

  const finishSoon = useCallback((ms: number) => {
    clearSettle();
    settleTimer.current = setTimeout(() => {
      if (pendingRef.current > 0) return; // a request is running again; its completion will call finishSoon
      if (maxTimer.current) clearTimeout(maxTimer.current);
      maxTimer.current = null;
      setBusyBoth(false);
    }, ms);
  }, [setBusyBoth]);

  const start = useCallback((settleMs: number) => {
    clearSettle();
    setBusyBoth(true);
    if (maxTimer.current) clearTimeout(maxTimer.current);
    maxTimer.current = setTimeout(() => {
      pendingRef.current = 0;
      setBusyBoth(false);
    }, MAX_MS);
    if (pendingRef.current === 0) finishSoon(settleMs);
  }, [finishSoon, setBusyBoth]);

  // 1) Every route change starts the loader.
  useEffect(() => {
    setMounted(true);
    start(SETTLE_MS);
  }, [pathname, start]);

  // 2) Clicking an internal link shows it instantly, before the route has even changed.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      start(CLICK_GRACE_MS);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [start]);

  // 3) Count the page's data requests until their bodies have fully arrived.
  //    Assigned during render (not in an effect) so it is ready before the first page's effects fire.
  tracker = {
    isBusy: () => busyRef.current,
    begin: () => {
      pendingRef.current++;
      clearSettle();
      let ended = false;
      return () => {
        if (ended) return;
        ended = true;
        pendingRef.current = Math.max(0, pendingRef.current - 1);
        if (pendingRef.current === 0) finishSoon(SETTLE_MS);
      };
    },
  };
  useEffect(() => () => {
    tracker = null;
    clearSettle();
    if (maxTimer.current) clearTimeout(maxTimer.current);
  }, []);

  const registerArea = useCallback(() => {
    setAreas((n) => n + 1);
    return () => setAreas((n) => Math.max(0, n - 1));
  }, []);

  return (
    <LoadingCtx.Provider value={{ busy, registerArea }}>
      {/* Thin progress bar: every page */}
      {busy && (
        <div className="fixed left-0 top-0 z-[10000] h-1 w-full overflow-hidden bg-indigo-100" role="progressbar" aria-label="Loading">
          <div className="h-full w-1/3 animate-[mtc-loading-bar_1.1s_ease-in-out_infinite] bg-indigo-600" />
        </div>
      )}
      {/* Pages that have no ContentLoader (login, landing pages...) get a small floating pill instead */}
      {busy && mounted && areas === 0 && (
        <div className="pointer-events-none fixed left-1/2 top-4 z-[10000] flex -translate-x-1/2 items-center gap-2 rounded-full border border-indigo-100 bg-white px-4 py-2 text-sm font-medium text-indigo-700 shadow-lg">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading...
        </div>
      )}
      {children}
      <style>{`@keyframes mtc-loading-bar{0%{transform:translateX(-100%)}100%{transform:translateX(300%)}}`}</style>
    </LoadingCtx.Provider>
  );
}

/** Put inside a `relative` <main>: covers the page area while its data loads. */
export function ContentLoader() {
  const { busy, registerArea } = useContext(LoadingCtx);
  useEffect(() => registerArea(), [registerArea]);
  if (!busy) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="absolute inset-0 z-30 flex items-start justify-center bg-gray-50/80 pt-32 backdrop-blur-[2px]"
    >
      <div className="flex flex-col items-center gap-3 rounded-2xl bg-white px-8 py-6 shadow-lg ring-1 ring-gray-100">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        <p className="text-sm font-medium text-gray-600">Loading, please wait...</p>
      </div>
    </div>
  );
}

export const usePageLoading = () => useContext(LoadingCtx).busy;
