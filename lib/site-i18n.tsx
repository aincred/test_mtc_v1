"use client";
// lib/site-i18n.tsx - language, text size and contrast for the public site.

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { Text } from "./site-config";

export type Lang = "en" | "hi";
type Prefs = { lang: Lang; size: number; contrast: boolean };
type Ctx = Prefs & { set: (p: Partial<Prefs>) => void; t: (text: Text) => string };

const KEY = "mtc-site-prefs";
const DEFAULTS: Prefs = { lang: "en", size: 100, contrast: false };
const SiteCtx = createContext<Ctx>({ ...DEFAULTS, set: () => {}, t: (x) => x.en });

/** `active` is false on dashboards, which have no controls, so no preference is applied there. */
export function SitePrefsProvider({ children, active = true }: { children: React.ReactNode; active?: boolean }) {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "null");
      if (saved) setPrefs({ ...DEFAULTS, ...saved });
    } catch {}
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = active ? prefs.lang : "en";
    root.style.fontSize = active ? `${prefs.size}%` : "";
    root.classList.toggle("hc", active && prefs.contrast);
  }, [prefs, active]);

  const set = useCallback((p: Partial<Prefs>) => {
    setPrefs((old) => {
      const next = { ...old, ...p };
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  }, []);

  const t = useCallback((x: Text) => x[prefs.lang], [prefs.lang]);

  return <SiteCtx.Provider value={{ ...prefs, set, t }}>{children}</SiteCtx.Provider>;
}

export const useSite = () => useContext(SiteCtx);
