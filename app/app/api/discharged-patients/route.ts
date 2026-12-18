import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { resolveScope, effectiveMtcId } from '@/lib/auth-scope';

export const dynamic = 'force-dynamic';

// Discharge history (all years stay available). Paginated: ?limit=&offset= (default 500).
export async function GET(request: Request) {
  try {
    const scope = await resolveScope();
    if (scope.kind === 'none') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const mtcId = effectiveMtcId(scope, searchParams.get('mtcId'));
    const limit = Math.min(Math.max(parseInt(searchParams.get('limit') ?? '500', 10) || 500, 1), 2000);
    const offset = Math.max(parseInt(searchParams.get('offset') ?? '0', 10) || 0, 0);

    const where = ['discharge_date IS NOT NULL'];
    const values: number[] = [];
    if (mtcId !== null) { values.push(mtcId); where.push(`mtc_id = $${values.length}`); }
    const w = where.join(' AND ');
    const n = values.length;

    const [rows, total] = await Promise.all([
      query(
        `SELECT registration_id, sam_no, child_full_name, TO_CHAR(discharge_date, 'YYYY-MM-DD') AS discharge_date
           FROM mtc_child_master WHERE ${w}
          ORDER BY discharge_date DESC, registration_id DESC
          LIMIT $${n + 1} OFFSET $${n + 2}`,
        [...values, limit, offset]
      ),
      query<{ n: string }>(`SELECT COUNT(*) AS n FROM mtc_child_master WHERE ${w}`, values),
    ]);
    return NextResponse.json(rows.rows, {
      status: 200,
      headers: { 'Cache-Control': 'private, no-store', 'X-Total-Count': String(total.rows[0].n) },
    });
  } catch (error) {
    console.error('Fetch Discharged Patients Error:', error);
    return NextResponse.json({ error: 'Failed to fetch discharged patients' }, { status: 500 });
  }
}
