"use client";

import { useState, useEffect } from "react";
import { SessionGuard } from "@/app/_components/session";
import { ContentLoader } from "@/lib/page-loading";
import { fetchMasterDataCached } from "@/lib/master-data-client";
import { writeSwr } from "@/lib/swr-cache";
import SideNav from "@/app/mtc-user/dashboard/__components/SideNav";
import Header from "@/app/mtc-user/dashboard/__components/Header";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Warm-up while the user looks at the dashboard: dropdown data + the child list are fetched quietly in the
  // background, so Child Registration / Add / Edit open instantly (0 ms) instead of waiting on the server.
  useEffect(() => {
    const warm = () => {
      fetchMasterDataCached().catch(() => {});
      let mtcKey = "x";
      try { mtcKey = String(JSON.parse(sessionStorage.getItem("mtc_user") || "{}").mtcId ?? "x"); } catch {}
      fetch("/api/child-registration?view=active", { cache: "no-store", headers: { "x-no-loader": "1" } })
        .then((r) => (r.ok ? r.json() : null))
        .then((rows) => { if (rows) writeSwr(`child-list:${mtcKey}:active`, rows); })
        .catch(() => {});
    };
    const w = window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(warm, { timeout: 2500 });
    else setTimeout(warm, 800);
  }, []);

  return (
    <SessionGuard role="mtc">
    <div className="h-screen flex overflow-hidden bg-gray-100">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          onClick={() => setSidebarOpen(false)}
        >
          <div
            className="fixed inset-0 bg-gray-600 bg-opacity-75"
            aria-hidden="true"
          />
        </div>
      )}

      {/* Sidebar */}
      <div
        className={`
          fixed inset-y-0 left-0 z-50 w-64 bg-white shadow-lg transform 
          transition-transform duration-300 ease-in-out
          lg:translate-x-0 lg:static lg:inset-0
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        <SideNav setSidebarOpen={setSidebarOpen} />
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* FIXED → only pass setSidebarOpen */}
        <Header setSidebarOpen={setSidebarOpen} />

        <main className="relative flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 bg-gray-50">
          {children}
          <ContentLoader />
        </main>
      </div>
    </div>
    </SessionGuard>
  );
}
