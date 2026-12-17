// app/api/master-data/route.ts
//
// PERFORMANCE NOTES
// Before: 12 queries run one-after-another (each = 1 network round trip to Postgres over SSL) => 3-4 s.
// Now:
//   1. ONE query (12 JSON sub-selects) => 1 round trip, 1 pooled connection (no 53300 risk).
//   2. In-memory cache (stale-while-revalidate) => warm requests answer in a few ms.
//   3. Concurrent cold requests share one in-flight DB call.
//   4. Browser/CDN Cache-Control so repeat page visits skip the server entirely.
// Response shape is unchanged: { admissionTypes, referredBy, castes, districts, sexes, relationships,
//   odemas, breastFeeding, appetiteTests, blocks[{id,name,districtId}], icdsProjects, anganwadis }.

import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { geoSchema } from '@/lib/geo-schema';

export const dynamic = 'force-dynamic';

const FRESH_MS = 10 * 60 * 1000;        // serve straight from memory for 10 min
const STALE_MS = 6 * 60 * 60 * 1000;    // after that, serve stale instantly + refresh in background (up to 6 h)

type MasterData = Record<string, unknown>;

// Helper: build `SELECT COALESCE(json_agg(t ORDER BY ...), '[]')` for one lookup table.
const lookup = (idCol: string, nameCol: string, table: string, orderBy: string, extra = '') =>
  `(SELECT COALESCE(json_agg(t ORDER BY t.${orderBy}), '[]'::json)
      FROM (SELECT ${idCol} AS id, ${nameCol} AS name${extra} FROM ${table}) t)`;

const buildMasterSql = (icdsExtra: string) => `
  SELECT
    ${lookup('admission_type_id', 'admission_type_name', 'mtc_admission_type', 'id')} AS "admissionTypes",
    ${lookup('referred_by_id', 'referred_by_name', 'mtc_referred_by', 'id')} AS "referredBy",
    ${lookup('caste_id', 'caste_name', 'mtc_caste', 'id')} AS "castes",
    ${lookup('district_id', 'district_name', 'mtc_district', 'name')} AS "districts",
    ${lookup('sex_id', 'sex_name', 'mtc_sex', 'id')} AS "sexes",
    ${lookup('relationship_id', 'relationship_name', 'mtc_relationship_with_child', 'id')} AS "relationships",
    ${lookup('odema_id', 'odema_name', 'mtc_admission_odema', 'id')} AS "odemas",
    ${lookup('breast_feeding_id', 'breast_feeding_name', 'mtc_breast_feeding', 'id')} AS "breastFeeding",
    ${lookup('appetite_test_id', 'appetite_test_name', 'mtc_appetite_test', 'id')} AS "appetiteTests",
    ${lookup('block_id', 'block_name', 'mtc_block', 'name', ', district_id AS "districtId"')} AS "blocks",
    ${lookup('icds_id', 'icds_name', 'mtc_icds_project', 'name', icdsExtra)} AS "icdsProjects",
    '[]'::json AS "anganwadis"   -- loaded per block via /api/anganwadis?blockId=...
`;

// Survive Next.js dev hot-reloads
const g = globalThis as unknown as {
  __masterCache?: { data: MasterData; at: number };
  __masterInflight?: Promise<MasterData> | null;
};

async function loadFromDb(): Promise<MasterData> {
  // ICDS projects carry blockId / districtId (when those columns exist) so the form can filter them
  const geo = await geoSchema();
  const icdsExtra =
    (geo.icdsBlock ? `, ${geo.icdsBlock} AS "blockId"` : '') +
    (geo.icdsDistrict ? `, ${geo.icdsDistrict} AS "districtId"` : '');
  const res = await query<MasterData>(buildMasterSql(icdsExtra));
  const data = res.rows[0];
  g.__masterCache = { data, at: Date.now() };
  return data;
}

// De-duplicates simultaneous loads (e.g. 20 users open the page at once => 1 DB call)
function refresh(): Promise<MasterData> {
  if (!g.__masterInflight) {
    g.__masterInflight = loadFromDb().finally(() => {
      g.__masterInflight = null;
    });
  }
  return g.__masterInflight;
}

async function getMasterData(): Promise<MasterData> {
  const c = g.__masterCache;
  if (c) {
    const age = Date.now() - c.at;
    if (age < FRESH_MS) return c.data;
    if (age < STALE_MS) {
      refresh().catch((e) => console.error('Master data background refresh failed:', e));
      return c.data; // stale but instant
    }
  }
  return refresh();
}

// Warm the cache when the server process starts so even the first user is fast.
if (!g.__masterCache) {
  refresh().catch(() => { /* first real request will retry */ });
}

export async function GET(request: Request) {
  try {
    // /api/master-data?refresh=1 forces a reload (use after editing master tables)
    if (new URL(request.url).searchParams.get('refresh') === '1') {
      g.__masterCache = undefined;
    }
    const data = await getMasterData();
    return NextResponse.json(data, {
      headers: {
        // browser keeps it 5 min, then may reuse for 1 h while revalidating in background
        'Cache-Control': 'private, max-age=300, stale-while-revalidate=3600',
      },
    });
  } catch (error) {
    console.error('Master Data Fetch Error:', error);
    return NextResponse.json({ error: 'Failed to fetch master data' }, { status: 500 });
  }
}
