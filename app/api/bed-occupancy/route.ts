import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { resolveScope, ACTIVE_WINDOW_DAYS } from '@/lib/auth-scope';

export const dynamic = 'force-dynamic';

// mtc_bed_occupancy = one manually entered row per MTC per day (unique: mtc_code + record_date).
// The MTC centre is decided by the server from the login (MTC users) - never from the request body.
// Codes are matched ignoring a trailing "/" because the table holds both "JH/WSB/CBS" and "JH/RNC/BUN/".

type Centre = { mtc_id: number; mtc_code: string; mtc_name: string };

async function resolveCentre(scope: Awaited<ReturnType<typeof resolveScope>>, requestedCode: string | null): Promise<Centre | null> {
  if (scope.kind === 'mtc') {
    const r = await query<Centre>(`SELECT mtc_id, mtc_code, mtc_name FROM mtc_centers WHERE mtc_id = $1 LIMIT 1`, [scope.mtcId]);
    return r.rows[0] ?? null;
  }
  if (scope.kind === 'privileged' && requestedCode) {
    const r = await query<Centre>(
      `SELECT mtc_id, mtc_code, mtc_name FROM mtc_centers WHERE UPPER(RTRIM(mtc_code, '/')) = UPPER(RTRIM($1, '/')) LIMIT 1`,
      [requestedCode]
    );
    return r.rows[0] ?? null;
  }
  return null;
}

export async function GET(request: Request) {
  try {
    const scope = await resolveScope();
    if (scope.kind === 'none') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const centre = await resolveCentre(scope, searchParams.get('mtcCode'));
    if (!centre) return NextResponse.json({ error: 'MTC not found' }, { status: 404 });

    // Helper for the entry form: how many children were actually in the MTC on a date,
    // computed from admissions/discharges (open records older than the active window are ignored).
    const suggestDate = searchParams.get('suggestDate');
    if (suggestDate) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(suggestDate)) return NextResponse.json({ error: 'Invalid date' }, { status: 400 });
      const r = await query<{ n: string }>(
        `SELECT COUNT(*) AS n FROM mtc_child_master
          WHERE mtc_id = $1
            AND admission_date <= $2::date
            AND admission_date >= $2::date - $3::int
            AND (discharge_date IS NULL OR discharge_date > $2::date)`,
        [centre.mtc_id, suggestDate, ACTIVE_WINDOW_DAYS]
      );
      return NextResponse.json({ date: suggestDate, suggestedUtilizedBeds: Number(r.rows[0].n) });
    }

    const year = parseInt(searchParams.get('year') ?? '', 10);
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      return NextResponse.json({ error: 'A valid year is required' }, { status: 400 });
    }

    const result = await query(
      `SELECT occupancy_id AS id,
              COALESCE(NULLIF(mtc_name, ''), $3) AS "mtcName",
              TO_CHAR(record_date, 'YYYY-MM-DD') AS date,
              record_year AS year, record_month AS month, record_day AS day,
              bed_sanctioned AS "bedSanctioned", utilized_bed AS "utilizedBed",
              bed_occupancy_percentage AS "bedOccupancyPercentage", created_at AS "createdAt"
         FROM mtc_bed_occupancy
        WHERE record_year = $1 AND UPPER(RTRIM(mtc_code, '/')) = UPPER(RTRIM($2, '/'))
        ORDER BY record_date ASC`,
      [year, centre.mtc_code, centre.mtc_name]
    );
    return NextResponse.json(result.rows, { status: 200, headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Fetch Bed Occupancy Error:', error);
    return NextResponse.json({ error: 'Failed to fetch records' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const scope = await resolveScope();
    if (scope.kind === 'none') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const data = await request.json();
    const centre = await resolveCentre(scope, typeof data.mtcCode === 'string' ? data.mtcCode : null);
    if (!centre) return NextResponse.json({ error: 'MTC not found' }, { status: 404 });

    // Validate on the server; year/month/day and the percentage are derived, not trusted.
    const date = String(data.date ?? '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
      return NextResponse.json({ error: 'Invalid date' }, { status: 400 });
    }
    const [y, m, d] = date.split('-').map(Number);
    const sanctioned = Number(data.bedSanctioned);
    const utilized = Number(data.utilizedBed);
    if (!Number.isInteger(sanctioned) || sanctioned < 1 || sanctioned > 200) {
      return NextResponse.json({ error: 'Sanctioned beds must be a whole number between 1 and 200' }, { status: 400 });
    }
    if (!Number.isInteger(utilized) || utilized < 0 || utilized > sanctioned) {
      return NextResponse.json({ error: 'Utilized beds must be a whole number from 0 up to the sanctioned beds' }, { status: 400 });
    }
    const future = await query<{ f: boolean }>(`SELECT $1::date > (NOW() AT TIME ZONE 'Asia/Kolkata')::date AS f`, [date]);
    if (future.rows[0].f) return NextResponse.json({ error: 'Date cannot be in the future' }, { status: 400 });

    const pct = Math.round((utilized / sanctioned) * 10000) / 100;

    // Update the existing day (matching the code with or without trailing "/"), else insert - one statement.
    const result = await query<{ occupancy_id: number }>(
      `WITH upd AS (
         UPDATE mtc_bed_occupancy
            SET mtc_name = $2::text, bed_sanctioned = $6::int, utilized_bed = $7::int, bed_occupancy_percentage = $8::numeric
          WHERE UPPER(RTRIM(mtc_code, '/')) = UPPER(RTRIM($1::text, '/')) AND record_date = $3::date
          RETURNING occupancy_id
       ), ins AS (
         INSERT INTO mtc_bed_occupancy
           (mtc_code, mtc_name, record_date, record_year, record_month, record_day,
            bed_sanctioned, utilized_bed, bed_occupancy_percentage)
         SELECT $1::text, $2::text, $3::date, $4::int, $5::int, $9::int, $6::int, $7::int, $8::numeric
          WHERE NOT EXISTS (SELECT 1 FROM upd)
         ON CONFLICT (mtc_code, record_date) DO UPDATE
           SET bed_sanctioned = EXCLUDED.bed_sanctioned, utilized_bed = EXCLUDED.utilized_bed,
               bed_occupancy_percentage = EXCLUDED.bed_occupancy_percentage
         RETURNING occupancy_id
       )
       SELECT occupancy_id FROM upd UNION ALL SELECT occupancy_id FROM ins`,
      [centre.mtc_code, centre.mtc_name, date, y, m, sanctioned, utilized, pct, d]
    );
    return NextResponse.json({ success: true, message: 'Record saved successfully', id: result.rows[0].occupancy_id }, { status: 201 });
  } catch (error) {
    console.error('Save Bed Occupancy Error:', error);
    return NextResponse.json({ error: 'Failed to save record' }, { status: 500 });
  }
}
