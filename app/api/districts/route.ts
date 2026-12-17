import { cachedGet } from '@/lib/api-cache';
import { NextResponse } from "next/server";
import { query } from "@/lib/db"; // Ensure this points to your PostgreSQL pool connection

async function GET_impl() {
  try {
    const result = await query(
      "SELECT district_id, district_name FROM public.mtc_district ORDER BY district_id ASC"
    );

    return NextResponse.json(
      { success: true, data: result.rows },
      { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } }
    );
  } catch (error: any) {
    console.error("Database query error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch districts" },
      { status: 500 }
    );
  }
}

// Short server-side cache (30 s) for this read-only report. See lib/api-cache.ts
export const GET = cachedGet(GET_impl, 30);
