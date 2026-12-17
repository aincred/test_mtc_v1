import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { resolveScope, guardChildRead, guardChildWrite, toId } from '@/lib/auth-scope';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const scope = await resolveScope();
    const data = await request.json();
    const { childId, routineTreatments, labTests } = data;
    if (!childId) return NextResponse.json({ error: 'Child ID is required' }, { status: 400 });
    const denied = await guardChildWrite(scope, toId(childId));
    if (denied) return denied;

    const result = await query(`
      INSERT INTO mtc_micronutrients (child_id, routine_data, lab_data, updated_at)
      VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
      ON CONFLICT (child_id) DO UPDATE SET
        routine_data = EXCLUDED.routine_data, lab_data = EXCLUDED.lab_data, updated_at = CURRENT_TIMESTAMP
      RETURNING id;`,
      [toId(childId), JSON.stringify(routineTreatments), JSON.stringify(labTests)]);
    return NextResponse.json({ success: true, message: 'Data saved successfully', id: result.rows[0].id }, { status: 200 });
  } catch (error) {
    console.error('Save Micronutrients Error:', error);
    return NextResponse.json({ error: 'Failed to save data' }, { status: 500 });
  }
}

export async function GET(request: Request) {
  try {
    const scope = await resolveScope();
    const { searchParams } = new URL(request.url);
    const childId = searchParams.get('childId');
    if (!childId) return NextResponse.json({ error: 'Child ID parameter is required' }, { status: 400 });
    const denied = await guardChildRead(scope, toId(childId));
    if (denied) return denied;
    const result = await query(
      `SELECT child_id, routine_data, lab_data FROM mtc_micronutrients WHERE child_id = $1`, [toId(childId)]);
    return NextResponse.json({ success: true, data: result.rows[0] ?? null }, { status: 200, headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Fetch Micronutrients Error:', error);
    return NextResponse.json({ error: 'Failed to fetch data' }, { status: 500 });
  }
}
