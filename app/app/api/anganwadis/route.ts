// app/api/anganwadis/route.ts
// Anganwadi centres for ONE block (listed by block; icdsId is used only when no blockId is sent).
//   GET /api/anganwadis?blockId=12            -> { filterBy:'block', items:[{id,name}] }
//   GET /api/anganwadis?blockId=12&icdsId=5   -> narrowed to that ICDS project
// The full anganwadi table is no longer sent with /api/master-data (it was the biggest part of that payload).
import { NextResponse } from 'next/server';
import { cachedQuery } from '@/lib/db';
import { geoSchema } from '@/lib/geo-schema';

export const dynamic = 'force-dynamic';

const TTL_MS = 10 * 60_000;
const toInt = (v: string | null) => (v && /^\d+$/.test(v) ? parseInt(v, 10) : null);

export async function GET(request: Request) {
  try {
    const sp = new URL(request.url).searchParams;
    const blockId = toInt(sp.get('blockId'));
    const icdsId = toInt(sp.get('icdsId'));
    if (blockId === null && icdsId === null) {
      return NextResponse.json({ error: 'blockId is required' }, { status: 400 });
    }

    const s = await geoSchema();
    const where: string[] = [];
    const params: number[] = [];
    let filterBy: 'block' | 'icds' | 'none' = 'none';
    const add = (v: number) => { params.push(v); return `$${params.length}`; };

    if (blockId !== null) {
      if (s.awdBlock) {                                   // anganwadi has its own block column
        where.push(`a.${s.awdBlock} = ${add(blockId)}`);
        filterBy = 'block';
      } else if (s.awdIcds && s.icdsBlock) {              // anganwadi -> ICDS project -> block
        where.push(`a.${s.awdIcds} IN (SELECT i.icds_id FROM mtc_icds_project i WHERE i.${s.icdsBlock} = ${add(blockId)})`);
        filterBy = 'block';
      }
    }
    // The block decides the list; an ICDS project only narrows it when no block was given.
    if (blockId === null && icdsId !== null && s.awdIcds) {
      where.push(`a.${s.awdIcds} = ${add(icdsId)}`);
      if (filterBy === 'none') filterBy = 'icds';
    }

    // Only parent link available is district-level ICDS and no ICDS chosen yet: don't dump the whole table.
    if (filterBy === 'none' && s.awdIcds) {
      return NextResponse.json({ filterBy: 'icds', needsIcds: true, items: [] }, { headers: { 'Cache-Control': 'private, max-age=60' } });
    }

    const res = await cachedQuery<{ id: number; name: string }>(
      `SELECT a.awd_id AS id, a.awd_name AS name
         FROM mtc_anganwadi a
        ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
        ORDER BY a.awd_name ASC`,
      params,
      TTL_MS
    );
    return NextResponse.json(
      { filterBy, items: res.rows },
      { headers: { 'Cache-Control': 'private, max-age=300, stale-while-revalidate=3600' } }
    );
  } catch (error) {
    console.error('Anganwadi Fetch Error:', error);
    return NextResponse.json({ error: 'Failed to fetch anganwadi centres' }, { status: 500 });
  }
}
