
import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { resolveScope, unauthorized, type Scope } from '@/lib/auth-scope';

// Staff row must belong to the caller's centre (admin may touch any; state/district read only).
async function staffAllowed(scope: Scope, id: string, write: boolean): Promise<NextResponse | null> {
  if (scope.kind === 'none') return unauthorized(scope);
  const sid = parseInt(id, 10);
  if (!Number.isFinite(sid)) return NextResponse.json({ error: 'Invalid staff id' }, { status: 400 });
  if (scope.kind === 'privileged') {
    return write && scope.role !== 'admin' ? NextResponse.json({ error: 'Read-only access' }, { status: 403 }) : null;
  }
  const r = await query(`SELECT 1 FROM mtc_staff WHERE id = $1 AND mtc_id = $2`, [sid, scope.mtcId]);
  return r.rows.length ? null : NextResponse.json({ error: 'Staff member not found' }, { status: 404 });
}

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const denied = await staffAllowed(await resolveScope(), id, false);
    if (denied) return denied;
    const sqlText = `SELECT * FROM mtc_staff WHERE id = $1`;
    const result = await query(sqlText, [id]);

    if (result.rows.length === 0) {
      return NextResponse.json({ error: 'Staff member not found' }, { status: 404 });
    }

    const row = result.rows[0];
    
    const staffData = {
      id: row.id,
      mtcId: row.mtc_id,
      districtName: row.district_name,
      mtcName: row.mtc_name,
      name: row.name,
      designationId: row.designation_id,
      mobile: row.mobile_number,
      email: row.email_id,
      joiningDate: row.joining_date ? new Date(String(row.joining_date)).toISOString().split('T')[0] : "",
      fsamTraining: row.fsam_training_received,
      fsamTrainingDate: row.fsam_training_date ? new Date(String(row.fsam_training_date)).toISOString().split('T')[0] : "",
      refresherTraining: row.refresher_training_received,
      refresherTrainingDate: row.refresher_training_date ? new Date(String(row.refresher_training_date)).toISOString().split('T')[0] : "",
      status: row.status
    };

    return NextResponse.json(staffData, { status: 200 });

  } catch (error) {
    console.error('Fetch Single Staff Error:', error);
    return NextResponse.json({ error: 'Database error' }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const denied = await staffAllowed(await resolveScope(), id, true);
    if (denied) return denied;
    const data = await request.json();

    const sqlText = `
      UPDATE mtc_staff SET
        district_name = $1, mtc_name = $2, name = $3, designation_id = $4, 
        mobile_number = $5, email_id = $6, joining_date = $7, fsam_training_received = $8, 
        fsam_training_date = $9, refresher_training_received = $10, refresher_training_date = $11, 
        status = $12, updated_at = CURRENT_TIMESTAMP
      WHERE id = $13
      RETURNING id;
    `;

    const values = [
      data.districtName, data.mtcName, data.name, data.designationId, 
      data.mobile, data.email, data.joiningDate || null, data.fsamTraining, 
      data.fsamTrainingDate || null, data.refresherTraining, data.refresherTrainingDate || null, 
      data.status, id
    ];

    const result = await query(sqlText, values);

    if (result.rowCount === 0) {
      return NextResponse.json({ error: 'Record not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true }, { status: 200 });

  } catch (error) {
    console.error('Update Staff Error:', error);
    return NextResponse.json({ error: 'Database error' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const denied = await staffAllowed(await resolveScope(), id, true);
    if (denied) return denied;
    const sqlText = `DELETE FROM mtc_staff WHERE id = $1 RETURNING id`;
    const result = await query(sqlText, [id]);

    if (result.rowCount === 0) {
      return NextResponse.json({ error: 'Record not found' }, { status: 404 });
    }
    
    return NextResponse.json({ success: true }, { status: 200 });

  } catch (error) {
    console.error('Delete Staff Error:', error);
    return NextResponse.json({ error: 'Database error' }, { status: 500 });
  }
}