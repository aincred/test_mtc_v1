import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { resolveScope, mtcIdentity, unauthorized } from '@/lib/auth-scope';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const scope = await resolveScope();
    if (scope.kind === 'none') return unauthorized(scope);
    const { searchParams } = new URL(request.url);
    let mtcCode = searchParams.get('mtcCode');
    let mtcName = searchParams.get('mtcName');
    if (scope.kind === 'mtc') {
      const me = await mtcIdentity(scope.mtcId);
      if (!me) return NextResponse.json({ success: false, error: 'MTC not found' }, { status: 404 });
      mtcCode = me.code; mtcName = me.name;
    }
    if (!mtcCode && !mtcName) {
      return NextResponse.json({ success: false, error: 'MTC Code or Name is required' }, { status: 400 });
    }
    const result = await query(
      `SELECT equipment_data, last_updated, mtc_name, mtc_code
         FROM mtc_equipment_status
        WHERE TRIM(UPPER(mtc_code)) = TRIM(UPPER($1)) OR TRIM(UPPER(mtc_name)) = TRIM(UPPER($2))`,
      [mtcCode || '', mtcName || '']);
    if (result.rows.length === 0) {
      return NextResponse.json({ success: true, message: 'No saved data found for this MTC center. Ready for initial entry.', data: null }, { status: 200 });
    }
    return NextResponse.json({
      success: true, data: result.rows[0].equipment_data, mtcName: result.rows[0].mtc_name,
      mtcCode: result.rows[0].mtc_code, lastUpdated: result.rows[0].last_updated,
    }, { status: 200, headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Equipment GET Error:', error);
    return NextResponse.json({ success: false, error: 'Database fetch failed' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const scope = await resolveScope();
    if (scope.kind === 'none') return unauthorized(scope);
    if (scope.kind === 'privileged' && scope.role !== 'admin') {
      return NextResponse.json({ success: false, error: 'Read-only access' }, { status: 403 });
    }
    const body = await request.json();
    let { mtcCode, mtcName } = body;
    const { equipmentData } = body;
    if (scope.kind === 'mtc') {
      const me = await mtcIdentity(scope.mtcId);
      if (!me?.code) return NextResponse.json({ success: false, error: 'MTC not found' }, { status: 404 });
      mtcCode = me.code; mtcName = me.name;      // the browser cannot save into another centre
    }
    if (!mtcCode || !equipmentData) {
      return NextResponse.json({ success: false, error: 'Missing MTC Code or Equipment Data' }, { status: 400 });
    }
    const result = await query(
      `INSERT INTO mtc_equipment_status (mtc_code, mtc_name, equipment_data, last_updated)
       VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
       ON CONFLICT (mtc_code) DO UPDATE SET
         mtc_name = EXCLUDED.mtc_name, equipment_data = EXCLUDED.equipment_data, last_updated = CURRENT_TIMESTAMP
       RETURNING last_updated;`,
      [mtcCode, mtcName || '', JSON.stringify(equipmentData)]);
    return NextResponse.json({
      success: true, message: `Equipment status saved successfully for ${mtcName || mtcCode}`,
      lastUpdated: result.rows[0].last_updated,
    }, { status: 200 });
  } catch (error) {
    console.error('Equipment POST Error:', error);
    return NextResponse.json({ success: false, error: 'Database save failed' }, { status: 500 });
  }
}
