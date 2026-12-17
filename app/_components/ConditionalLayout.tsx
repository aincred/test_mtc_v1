"use client";

import { usePathname } from "next/navigation";
import Header from "@/app/_components/Header";
import Footer from "@/app/_components/Footer";
import { PageLoadingProvider } from "@/lib/page-loading";
import { SitePrefsProvider } from "@/lib/site-i18n";

export default function ConditionalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  // 👇 Add all dashboard routes that should NOT use main site layout
  const hideLayout =
    pathname.startsWith("/admin") ||
    pathname.startsWith("/mtc-user") ||
    pathname.startsWith("/state-user") ||
    pathname.startsWith("/district-user");

  return (
    <PageLoadingProvider>
      <SitePrefsProvider active={!hideLayout}>
        {!hideLayout && <Header />}
        <main id="main-content" tabIndex={-1} className="p-0">{children}</main>
        {!hideLayout && <Footer />}
      </SitePrefsProvider>
    </PageLoadingProvider>
  );
}
