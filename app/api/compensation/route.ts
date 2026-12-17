import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { resolveScope, effectiveMtcId, guardChildWrite, unauthorized, toId } from '@/lib/auth-scope';

export const dynamic = 'force-dynamic';

interface ChildDropdownRow {
  registration_id: string | number; sam_no: string | null; child_full_name: string | null; guardian_name: string | null;
}

export async function GET(request: Request) {
  try {
    const scope = await resolveScope();
    if (scope.kind === 'none') return unauthorized(scope);
    const mtcId = effectiveMtcId(scope, new URL(request.url).searchParams.get('mtcId'));
    const result = mtcId === null
      ? await query<ChildDropdownRow>(`SELECT registration_id, sam_no, child_full_name, guardian_name FROM mtc_child_master ORDER BY registration_id DESC`)
      : await query<ChildDropdownRow>(`SELECT registration_id, sam_no, child_full_name, guardian_name FROM mtc_child_master WHERE mtc_id = $1 ORDER BY registration_id DESC`, [mtcId]);
    return NextResponse.json(result.rows.map(row => ({
      id: row.registration_id.toString(),
      samNumber: row.sam_no || 'N/A',
      childName: row.child_full_name || 'Unknown',
      parentName: row.guardian_name || 'Unknown',
    })), { status: 200, headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Fetch Children Error:', error);
    return NextResponse.json({ error: 'Failed to fetch children' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const scope = await resolveScope();
    const data = await request.json();
    const denied = await guardChildWrite(scope, toId(data.childId));
    if (denied) return denied;
    await query(
      `INSERT INTO mtc_compensation_records (registration_id, no_of_days, daily_rate, total_amount)
       VALUES ($1, $2, $3, $4) RETURNING compensation_id;`,
      [toId(data.childId), data.noOfDays, data.dailyRate, data.totalAmount]);
    return NextResponse.json({ success: true, message: 'Payment saved successfully' }, { status: 201 });
  } catch (error) {
    console.error('Save Compensation Error:', error);
    return NextResponse.json({ error: 'Failed to save compensation record' }, { status: 500 });
  }
}
