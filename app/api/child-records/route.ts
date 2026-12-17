import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { resolveScope, effectiveMtcId, unauthorized } from '@/lib/auth-scope';

export const dynamic = 'force-dynamic';

interface ChildRow {
  id: number | string; recordNo: number | string; samNumber: string | null; childName: string | null;
  parentName: string | null; mobileNumber: string | null; sex: number | string | null;
  admissionDate: string | number | Date | null; admissionWeight: number | string | null;
  admissionHeight: number | string | null; zScore: number | string | null; village: string | null;
  dischargeDate: string | number | Date | null; admissionType: number | string | null;
}

const iso = (v: string | number | Date | null) => (v ? new Date(v).toISOString().split('T')[0] : null);

export async function GET(request: Request) {
  try {
    const scope = await resolveScope();
    if (scope.kind === 'none') return unauthorized(scope);
    const { searchParams } = new URL(request.url);
    // MTC users: always their own centre (the ?mtcId= sent by the browser is ignored).
    const mtcId = effectiveMtcId(scope, searchParams.get('mtcId'));

    const params: number[] = [];
    let where = '';
    if (mtcId !== null) { params.push(mtcId); where = 'WHERE mtc_id = $1'; }

    const result = await query<ChildRow>(`
      SELECT registration_id AS "id", registration_id AS "recordNo", sam_no AS "samNumber",
             child_full_name AS "childName", guardian_name AS "parentName", mobile_number AS "mobileNumber",
             sex_id AS "sex", admission_date AS "admissionDate", admission_weight_kg AS "admissionWeight",
             length_height_cm AS "admissionHeight", z_score_sd AS "zScore", village AS "village",
             discharge_date AS "dischargeDate", admission_type_id AS "admissionType"
        FROM mtc_child_master ${where}
       ORDER BY admission_date DESC, registration_id DESC`, params);

    return NextResponse.json(
      result.rows.map(r => ({ ...r, admissionDate: iso(r.admissionDate), dischargeDate: iso(r.dischargeDate) })),
      { status: 200, headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Fetch Child Records Error:', error);
    return NextResponse.json({ error: 'Failed to fetch child records' }, { status: 500 });
  }
}
