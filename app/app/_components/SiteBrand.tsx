"use client";
// Emblem, title and partner logos. Used by both Header and Footer so they stay identical.

import Image from "next/image";
import Link from "next/link";
import { SITE } from "@/lib/site-config";
import { useSite } from "@/lib/site-i18n";

export default function SiteBrand({ heading = false }: { heading?: boolean }) {
  const { t } = useSite();
  const Title = heading ? "h1" : "p";
  return (
    <div className="site-brand flex flex-col items-center justify-center gap-6 bg-white px-4 py-5 lg:flex-row lg:gap-10 lg:px-8">
      <Link href="/" className="flex flex-col items-center gap-4 rounded-md text-center sm:flex-row">
        <Image src={SITE.emblem} alt={t({ en: "Emblem of the Government of Jharkhand", hi: "झारखण्ड सरकार का प्रतीक चिह्न" })} width={75} height={75} className="shrink-0" />
        <span className="flex flex-col items-center">
          <Title className="text-xl font-extrabold uppercase leading-tight tracking-tight text-slate-800 md:text-2xl">
            {t({ en: "Malnutrition Treatment Center", hi: "कुपोषण उपचार केंद्र" })}
          </Title>
          <span className="mt-1 text-xs font-semibold text-amber-700 md:text-sm">
            {t({ en: "Standing Quality, Building a Malnutrition-Free Jharkhand", hi: "गुणवत्ता के साथ, कुपोषण मुक्त झारखण्ड का निर्माण" })}
          </span>
        </span>
      </Link>
      <div className="flex items-center justify-center gap-8">
        <span aria-hidden="true" className="hidden h-12 w-px bg-slate-200 lg:block" />
        <Image src="/logos/ww.png" alt="Swasth Jharkhand Sukhi Jharkhand" width={134} height={65} className="h-12 w-auto md:h-[65px]" />
        <span aria-hidden="true" className="h-12 w-px bg-slate-200" />
        <Image src="/logos/channels4_profile.png" alt="UNICEF" width={65} height={65} className="h-12 w-12 md:h-[65px] md:w-[65px]" />
      </div>
    </div>
  );
}
