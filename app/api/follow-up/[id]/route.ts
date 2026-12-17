import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { resolveScope } from '@/lib/auth-scope';

// A child's follow-up data belongs to the MTC that treated the child.
// MTC users can only read/write their own centre's children; admin/state/district may read any.
async function loadChild(id: string, scope: Awaited<ReturnType<typeof resolveScope>>) {
  if (!/^\d+$/.test(id)) return null;
  const r = await query(
    `SELECT registration_id, sam_no, child_full_name, discharge_date, mtc_id
       FROM mtc_child_master
      WHERE registration_id = $1
        AND ($2::int IS NULL OR mtc_id = $2::int)`,
    [id, scope.kind === 'mtc' ? scope.mtcId : null]
  );
  return r.rows[0] ?? null;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const scope = await resolveScope();
    if (scope.kind === 'none') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;

    const child = await loadChild(id, scope);
    if (!child) return NextResponse.json({ error: 'Child not found' }, { status: 404 });

    const followUpResult = await query(
      `SELECT visit_number, actual_date, weight_kg, height_cm, muac_cm, followed_by_name
         FROM mtc_child_follow_up
        WHERE registration_id = $1
        ORDER BY visit_number ASC`,
      [id]
    );
    const { mtc_id: _omit, ...childOut } = child as Record<string, unknown>;
    return NextResponse.json({ child: childOut, visits: followUpResult.rows }, { status: 200, headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Fetch Follow-up Error:', error);
    return NextResponse.json({ error: 'Database error' }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const scope = await resolveScope();
    if (scope.kind === 'none') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;

    const child = await loadChild(id, scope);
    if (!child) return NextResponse.json({ error: 'Child not found' }, { status: 404 });

    const data = await request.json();

    // Sanity limits for children under 5 years (the old data contains entries like 45 kg / 56 kg).
    const visit = Number(data.visitNumber);
    const weight = Number(data.weight);
    const height = Number(data.height);
    const muac = data.muac === '' || data.muac == null ? null : Number(data.muac);
    const date = String(data.actualDate ?? '');
    if (!Number.isInteger(visit) || visit < 1 || visit > 4) return NextResponse.json({ error: 'Visit number must be 1 to 4.' }, { status: 400 });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return NextResponse.json({ error: 'Invalid visit date.' }, { status: 400 });
    if (!(weight >= 1 && weight <= 30)) return NextResponse.json({ error: 'Weight must be between 1 and 30 kg.' }, { status: 400 });
    if (!(height >= 30 && height <= 130)) return NextResponse.json({ error: 'Height must be between 30 and 130 cm.' }, { status: 400 });
    if (muac !== null && !(muac >= 5 && muac <= 25)) return NextResponse.json({ error: 'MUAC must be between 5 and 25 cm.' }, { status: 400 });
    const mobile = String(data.mobile ?? '').trim();
    if (!/^\d{10}$/.test(mobile)) return NextResponse.json({ error: 'Mobile number must be 10 digits.' }, { status: 400 });
    const future = await query<{ f: boolean }>(`SELECT $1::date > (NOW() AT TIME ZONE 'Asia/Kolkata')::date AS f`, [date]);
    if (future.rows[0].f) return NextResponse.json({ error: 'Visit date cannot be in the future.' }, { status: 400 });

    await query(
      `INSERT INTO mtc_child_follow_up (
         registration_id, visit_number, actual_date, weight_kg,
         height_cm, muac_cm, designation_id, followed_by_name, mobile_number
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [id, visit, date, weight, height, muac, data.designation, String(data.followedBy ?? '').trim(), mobile]
    );
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error: unknown) {
    console.error('Save Follow-up Error:', error);
    if (error && typeof error === 'object' && 'code' in error && (error as Record<string, unknown>).code === '23505') {
      return NextResponse.json({ error: 'This visit number already exists.' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Failed to save visit' }, { status: 500 });
  }
}
