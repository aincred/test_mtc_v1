"use client";

import Link from "next/link";
import { ExternalLink, Mail, MapPin, Phone } from "lucide-react";
import { HELP_LINKS, NAV, POLICY_LINKS, RELATED_LINKS, SITE, type Text } from "@/lib/site-config";
import { useSite } from "@/lib/site-i18n";

const linkClass = "inline-block py-1 text-slate-300 hover:text-amber-300 hover:underline underline-offset-4";

function Column({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="mb-4 inline-block border-b-4 border-amber-500 pb-1 text-base font-bold text-white">{title}</h2>
      {children}
    </div>
  );
}

function Links({ items }: { items: { label: Text; href: string }[] }) {
  const { t } = useSite();
  return (
    <ul className="space-y-1">
      {items.map((i) => (
        <li key={i.href}>
          {i.href.startsWith("http") ? (
            <a href={i.href} target="_blank" rel="noopener noreferrer" className={linkClass}>
              {t(i.label)} <ExternalLink aria-hidden="true" className="inline h-3 w-3" />
              <span className="sr-only">{t({ en: "(opens in a new window)", hi: "(नई विंडो में खुलता है)" })}</span>
            </a>
          ) : (
            <Link href={i.href} className={linkClass}>{t(i.label)}</Link>
          )}
        </li>
      ))}
    </ul>
  );
}

export default function Footer() {
  const { t, lang } = useSite();
  const quick = NAV.flatMap((n) => n.children ?? [{ label: n.label, href: n.href! }]);
  const social = Object.entries(SITE.social).filter(([, url]) => url);
  const updated = new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", { dateStyle: "long", timeZone: "UTC" }).format(new Date(SITE.lastUpdated));

  return (
    <footer className="site-chrome w-full border-t-4 border-amber-500 text-sm">
      <div className="grid gap-8 bg-slate-900 px-4 py-10 text-slate-300 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 lg:px-8">
        <Column title={t({ en: "Contact", hi: "संपर्क" })}>
          <address className="space-y-3 not-italic">
            <p className="flex gap-2"><MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>{t({ en: "National Health Mission, GVI Campus, Namkum, Ranchi, Jharkhand", hi: "राष्ट्रीय स्वास्थ्य मिशन, जीवीआई परिसर, नामकुम, राँची, झारखण्ड" })}</span></p>
            <p className="flex gap-2"><Phone aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>
                <a className={linkClass} href={`tel:${SITE.phone.replace(/[^\d]/g, "")}`}>{SITE.phone}</a><br />{SITE.phoneAlt}
              </span></p>
            <p className="flex gap-2"><Mail aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span className="break-all">{SITE.email.replace("@", "[at]").replace(".com", "[dot]com")}</span></p>
          </address>
          {social.length > 0 && <div className="mt-4"><Links items={social.map(([name, href]) => ({ label: { en: name, hi: name }, href }))} /></div>}
        </Column>
        <Column title={t({ en: "Quick Links", hi: "त्वरित लिंक" })}><Links items={quick} /></Column>
        <Column title={t({ en: "Policies", hi: "नीतियाँ" })}><Links items={POLICY_LINKS} /></Column>
        <Column title={t({ en: "Help", hi: "सहायता" })}><Links items={HELP_LINKS} /></Column>
        <Column title={t({ en: "Related Links", hi: "संबंधित लिंक" })}><Links items={RELATED_LINKS} /></Column>
        <Column title={t({ en: "Find Us", hi: "हमें खोजें" })}>
          <iframe src={SITE.mapSrc} title={t({ en: "Map showing the Jharkhand Rural Health Mission Society", hi: "झारखण्ड ग्रामीण स्वास्थ्य मिशन सोसाइटी का मानचित्र" })} loading="lazy" allowFullScreen referrerPolicy="no-referrer-when-downgrade" className="h-48 w-full rounded-lg border-2 border-slate-700" />
        </Column>
      </div>

      {/* Mirrors header tier 1: ownership bar */}
      <div className="flex flex-col gap-2 bg-slate-950 px-4 py-4 text-center text-xs text-slate-300 md:flex-row md:justify-between md:text-left sm:text-sm lg:px-8">
        <div className="space-y-1">
          <p>{t({ en: "Website content owned by the National Health Mission, Government of Jharkhand.", hi: "वेबसाइट की सामग्री का स्वामित्व राष्ट्रीय स्वास्थ्य मिशन, झारखण्ड सरकार के पास है।" })}</p>
          <p>© {SITE.lastUpdated.slice(0, 4)} {t({ en: "National Health Mission. All rights reserved.", hi: "राष्ट्रीय स्वास्थ्य मिशन। सर्वाधिकार सुरक्षित।" })}</p>
        </div>
        <div className="space-y-1 md:text-right">
          <p>{t({ en: "Last Updated On", hi: "अंतिम अद्यतन" })}: <time dateTime={SITE.lastUpdated}>{updated}</time></p>
          <p>{t({ en: "Designed and developed by", hi: "रूपांकन एवं विकास" })} <span className="font-semibold text-white">DreamWork</span></p>
          {SITE.visitorCount !== null && <p>{t({ en: "Total Visits", hi: "कुल आगंतुक" })}: {SITE.visitorCount.toLocaleString("en-IN")}</p>}
        </div>
      </div>
    </footer>
  );
}
