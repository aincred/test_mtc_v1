import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { resolveScope, effectiveMtcId, ACTIVE_WINDOW_DAYS } from '@/lib/auth-scope';

export const dynamic = 'force-dynamic';

// Children eligible for discharge = open admissions (discharge_date IS NULL) of the
// caller's MTC. ?view=active (default) | stale | all, same meaning as /api/child-registration.
export async function GET(request: Request) {
  try {
    const scope = await resolveScope();
    if (scope.kind === 'none') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const mtcId = effectiveMtcId(scope, searchParams.get('mtcId'));
    const v = searchParams.get('view');
    const view = v === 'stale' || v === 'all' ? v : 'active';

    const where = ['discharge_date IS NULL'];
    const values: number[] = [];
    if (mtcId !== null) { values.push(mtcId); where.push(`mtc_id = $${values.length}`); }
    values.push(ACTIVE_WINDOW_DAYS);
    if (view === 'active') where.push(`admission_date >= CURRENT_DATE - $${values.length}::int`);
    if (view === 'stale') where.push(`admission_date < CURRENT_DATE - $${values.length}::int`);

    const result = await query(
      `SELECT registration_id, sam_no, child_full_name, guardian_name, dob,
              admission_weight_kg, length_height_cm, admission_date
         FROM mtc_child_master
        WHERE ${where.join(' AND ')}
        ORDER BY admission_date DESC, registration_id DESC`,
      values
    );
    return NextResponse.json(result.rows, { status: 200, headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Database Error:', error);
    return NextResponse.json({ error: 'Failed to fetch pending discharges' }, { status: 500 });
  }
}
