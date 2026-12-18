import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { resolveScope, guardChildRead, guardChildWrite, effectiveMtcId, unauthorized, toId } from '@/lib/auth-scope';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const scope = await resolveScope();
    const data = await request.json();
    const { childId, minimumWeight, targetWeight, weightEntries } = data;
    if (!childId) return NextResponse.json({ error: 'Child ID is required' }, { status: 400 });
    const denied = await guardChildWrite(scope, toId(childId));
    if (denied) return denied;

    const result = await query(`
      INSERT INTO mtc_daily_weights (child_id, minimum_weight, target_weight, weights_data, updated_at)
      VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
      ON CONFLICT (child_id) DO UPDATE SET
        minimum_weight = EXCLUDED.minimum_weight, target_weight = EXCLUDED.target_weight,
        weights_data = EXCLUDED.weights_data, updated_at = CURRENT_TIMESTAMP
      RETURNING id;`,
      [toId(childId), minimumWeight || null, targetWeight || null, JSON.stringify(weightEntries)]);
    return NextResponse.json({ success: true, id: result.rows[0].id }, { status: 200 });
  } catch (error) {
    console.error('Save Weights Error:', error);
    return NextResponse.json({ error: 'Failed to save weight data' }, { status: 500 });
  }
}

export async function GET(request: Request) {
  try {
    const scope = await resolveScope();
    if (scope.kind === 'none') return unauthorized(scope);
    const { searchParams } = new URL(request.url);
    const childId = searchParams.get('childId');
    const noStore = { 'Cache-Control': 'private, no-store' };

    if (childId) {
      const denied = await guardChildRead(scope, toId(childId));
      if (denied) return denied;
      const result = await query(
        `SELECT child_id, minimum_weight, target_weight, weights_data FROM mtc_daily_weights WHERE child_id = $1`,
        [toId(childId)]);
      return NextResponse.json({ success: true, data: result.rows[0] ?? null }, { status: 200, headers: noStore });
    }

    // List: only weights of children that belong to the caller's centre.
    const mtcId = effectiveMtcId(scope, searchParams.get('mtcId'));
    const result = mtcId === null
      ? await query(`SELECT child_id, weights_data FROM mtc_daily_weights`)
      : await query(
          `SELECT w.child_id, w.weights_data
             FROM mtc_daily_weights w
             JOIN mtc_child_master c ON c.registration_id = w.child_id
            WHERE c.mtc_id = $1`, [mtcId]);
    return NextResponse.json({ success: true, data: result.rows }, { status: 200, headers: noStore });
  } catch (error) {
    console.error('Fetch Weights Error:', error);
    return NextResponse.json({ error: 'Failed to fetch weight data' }, { status: 500 });
  }
}
