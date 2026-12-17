import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { resolveScope, effectiveMtcId, guardChildWrite, unauthorized, toId, ACTIVE_WINDOW_DAYS } from '@/lib/auth-scope';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const scope = await resolveScope();
    if (scope.kind === 'none') return unauthorized(scope);
    const mtcId = effectiveMtcId(scope, new URL(request.url).searchParams.get('mtcId'));
    const values: number[] = [ACTIVE_WINDOW_DAYS];
    let where = `discharge_date IS NULL AND admission_date >= CURRENT_DATE - $1::int`;
    if (mtcId !== null) { values.push(mtcId); where += ` AND mtc_id = $2`; }
    const result = await query(
      `SELECT registration_id AS id, child_full_name AS "childName", sam_no AS "samNumber", guardian_name AS "parentName"
         FROM mtc_child_master WHERE ${where} ORDER BY admission_date DESC`, values);
    return NextResponse.json(result.rows, { status: 200, headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Fetch Active Children Error:', error);
    return NextResponse.json({ error: 'Failed to fetch patients' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const scope = await resolveScope();
    const data = await request.json();
    const denied = await guardChildWrite(scope, toId(data.childId));
    if (denied) return denied;
    const result = await query(
      `INSERT INTO mtc_compensation (registration_id, no_of_days, daily_rate, total_amount)
       VALUES ($1, $2, $3, $4) RETURNING compensation_id;`,
      [toId(data.childId), data.noOfDays, data.dailyRate, data.totalAmount]);
    return NextResponse.json({ success: true, id: result.rows[0].compensation_id }, { status: 201 });
  } catch (error) {
    console.error('Save Compensation Payment Error:', error);
    return NextResponse.json({ error: 'Failed to save payment' }, { status: 500 });
  }
}
