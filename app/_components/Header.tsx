"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Contrast, LockKeyhole, Menu, X } from "lucide-react";
import { LOGIN_ROLES, NAV, type NavItem } from "@/lib/site-config";
import { useSite } from "@/lib/site-i18n";
import SiteBrand from "./SiteBrand";

/** Button + list of links. Closes on Escape, outside click, focus leaving and navigation. */
function Dropdown({ label, items, buttonClass, align = "left" }: {
  label: React.ReactNode;
  items: { label: string; href: string }[];
  buttonClass: string;
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  return (
    <div
      ref={box}
      className="relative"
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) { setOpen(false); box.current?.querySelector("button")?.focus(); }
      }}
      onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false); }}
    >
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={buttonClass}>
        {label}
        <ChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul className={`absolute top-full z-50 w-max min-w-[220px] max-w-[calc(100vw-2rem)] rounded-b-lg border-t-4 border-amber-500 bg-white p-1 shadow-xl left-0 ${align === "right" ? "sm:left-auto sm:right-0" : ""}`}>
          {items.map((i) => (
            <li key={i.href}>
              <Link href={i.href} onClick={() => setOpen(false)} className="block rounded-md px-4 py-3 text-sm font-medium text-slate-800 hover:bg-amber-50 hover:text-amber-900">
                {i.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function Header() {
  const { t, lang, size, contrast, set } = useSite();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => setMobileOpen(false), [pathname]);

  const isCurrent = (item: NavItem) =>
    item.href ? pathname === item.href : !!item.children?.some((c) => c.href === pathname);

  const tool = "min-w-8 px-2.5 py-1 font-medium hover:bg-white/10 hover:text-white aria-pressed:bg-amber-400 aria-pressed:text-slate-950";
  const group = "flex overflow-hidden rounded-md border border-white/20";
  const navClass = (active: boolean) =>
    `flex h-14 items-center gap-2 border-b-4 px-4 font-medium tracking-wide text-indigo-50 hover:bg-white/10 xl:px-7 ${active ? "border-amber-400 bg-white/10" : "border-transparent"}`;

  return (
    <>
      <header className="site-chrome w-full">
        <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-[60] focus:rounded focus:bg-white focus:px-4 focus:py-2 focus:text-slate-900">
          {t({ en: "Skip to main content", hi: "मुख्य सामग्री पर जाएँ" })}
        </a>

        {/* Tier 1: identity, accessibility, language, login */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950 px-4 py-1.5 text-xs text-slate-300 sm:text-sm lg:px-8">
          <p className="font-medium">
            <span lang="hi">झारखण्ड सरकार</span> <span aria-hidden="true" className="mx-1 text-slate-600">|</span> <span lang="en">Government of Jharkhand</span>
          </p>
          <div className="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-end sm:gap-3">
            <div role="group" aria-label={t({ en: "Text size", hi: "अक्षर का आकार" })} className={group}>
              <button type="button" className={tool} aria-label={t({ en: "Decrease text size", hi: "अक्षर छोटे करें" })} onClick={() => set({ size: Math.max(90, size - 10) })}>A-</button>
              <button type="button" className={`${tool} border-x border-white/20`} aria-label={t({ en: "Normal text size", hi: "सामान्य अक्षर आकार" })} onClick={() => set({ size: 100 })}>A</button>
              <button type="button" className={tool} aria-label={t({ en: "Increase text size", hi: "अक्षर बड़े करें" })} onClick={() => set({ size: Math.min(130, size + 10) })}>A+</button>
            </div>
            <div className={group}>
              <button type="button" className={tool} aria-pressed={contrast} aria-label={t({ en: "High contrast", hi: "उच्च कंट्रास्ट" })} onClick={() => set({ contrast: !contrast })}>
                <Contrast aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
            <div role="group" aria-label="Language / भाषा" className={group}>
              <button type="button" lang="en" className={tool} aria-pressed={lang === "en"} onClick={() => set({ lang: "en" })}>English</button>
              <button type="button" lang="hi" className={`${tool} border-l border-white/20`} aria-pressed={lang === "hi"} onClick={() => set({ lang: "hi" })}>हिन्दी</button>
            </div>
            <Dropdown
              align="right"
              buttonClass="flex h-8 items-center gap-2 rounded-md bg-gradient-to-r from-amber-400 to-orange-500 px-3 text-xs font-bold text-slate-950"
              label={<><LockKeyhole aria-hidden="true" className="h-3.5 w-3.5" />{t({ en: "LOGIN", hi: "लॉगिन" })}</>}
              items={LOGIN_ROLES.map((r) => ({ label: t(r.label), href: r.href }))}
            />
          </div>
        </div>

        {/* Tier 2: branding */}
        <SiteBrand heading />
      </header>

      {/* Tier 3: kept outside <header> so that it stays at the top while scrolling */}
      <nav aria-label={t({ en: "Main", hi: "मुख्य" })} className="site-chrome sticky top-0 z-40 bg-gradient-to-r from-indigo-950 via-violet-900 to-indigo-950 px-4 shadow-lg lg:px-8">
        <ul className="hidden flex-wrap lg:flex">
          {NAV.map((item) => (
            <li key={item.label.en}>
              {item.children ? (
                <Dropdown buttonClass={navClass(isCurrent(item))} label={t(item.label)} items={item.children.map((c) => ({ label: t(c.label), href: c.href }))} />
              ) : (
                <Link href={item.href!} aria-current={isCurrent(item) ? "page" : undefined} className={navClass(isCurrent(item))}>{t(item.label)}</Link>
              )}
            </li>
          ))}
        </ul>

        <div className="lg:hidden" onKeyDown={(e) => e.key === "Escape" && setMobileOpen(false)}>
          <button type="button" aria-expanded={mobileOpen} aria-controls="mobile-menu" onClick={() => setMobileOpen((v) => !v)} className="flex h-14 w-full items-center justify-between text-sm font-semibold uppercase tracking-widest text-indigo-50">
            {t({ en: "Menu", hi: "मेनू" })}
            {mobileOpen ? <X aria-hidden="true" className="h-6 w-6" /> : <Menu aria-hidden="true" className="h-6 w-6" />}
          </button>
          {mobileOpen && (
            <ul id="mobile-menu" className="max-h-[70vh] overflow-y-auto pb-3">
              {NAV.flatMap((item) => item.children ?? [{ label: item.label, href: item.href! }]).map((l) => (
                <li key={l.href}>
                  <Link href={l.href} onClick={() => setMobileOpen(false)} aria-current={pathname === l.href ? "page" : undefined} className="block border-t border-white/10 px-2 py-3 font-medium text-indigo-50 aria-[current=page]:text-amber-300">
                    {t(l.label)}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </nav>
    </>
  );
}
