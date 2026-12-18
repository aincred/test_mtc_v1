

import { cachedGet } from '@/lib/api-cache';
import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { resolveScope, effectiveMtcId, unauthorized } from '@/lib/auth-scope';

export const dynamic = 'force-dynamic';

async function GET_impl(request: Request) {
  try {
    const scope = await resolveScope();
    if (scope.kind === 'none') return unauthorized(scope);
    const { searchParams } = new URL(request.url);
    const year = searchParams.get('year');
    const month = searchParams.get('month');
    const mtcId = effectiveMtcId(scope, searchParams.get('mtcId'));

    if (!year || !month) {
      return NextResponse.json({ error: 'Year and Month are required' }, { status: 400 });
    }
    const startDate = `${year}-${month.padStart(2, '0')}-01`;
    const sqlText = `
      WITH monthly_data AS (
        SELECT 
          sex_id, caste_id, bpl_number, z_score_sd, muac_cm, odema_id,
          referred_by_id, total_stay_days, outcome_indicator_id,
          admission_type_id
        FROM mtc_child_master
        WHERE DATE_TRUNC('month', admission_date) = DATE_TRUNC('month', $1::DATE)
        ${mtcId !== null ? 'AND mtc_id = $2' : ''} 
      )
      SELECT 
        -- A. Admissions
        COUNT(*)::INTEGER AS total_admissions,
        COALESCE(SUM(CASE WHEN sex_id = 1 THEN 1 ELSE 0 END), 0)::INTEGER AS total_male,
        COALESCE(SUM(CASE WHEN sex_id = 2 THEN 1 ELSE 0 END), 0)::INTEGER AS total_female,
        COALESCE(SUM(CASE WHEN caste_id IN (1, 2) THEN 1 ELSE 0 END), 0)::INTEGER AS sc_st_count,
        COALESCE(SUM(CASE WHEN bpl_number IS NOT NULL AND bpl_number != '' THEN 1 ELSE 0 END), 0)::INTEGER AS bpl_count,
        
        -- A.1 Admission Criteria
        COALESCE(SUM(CASE WHEN z_score_sd < -3 THEN 1 ELSE 0 END), 0)::INTEGER AS criteria_zscore,
        COALESCE(SUM(CASE WHEN muac_cm < 11.5 THEN 1 ELSE 0 END), 0)::INTEGER AS criteria_muac,
        COALESCE(SUM(CASE WHEN odema_id > 1 THEN 1 ELSE 0 END), 0)::INTEGER AS criteria_edema,
        
        -- A.2 Referral By
        COALESCE(SUM(CASE WHEN referred_by_id = 6 THEN 1 ELSE 0 END), 0)::INTEGER AS ref_frontline, 
        COALESCE(SUM(CASE WHEN referred_by_id = 1 THEN 1 ELSE 0 END), 0)::INTEGER AS ref_self,
        COALESCE(SUM(CASE WHEN referred_by_id = 2 THEN 1 ELSE 0 END), 0)::INTEGER AS ref_ward,
        
        -- A.3 Duration of Stay
        COALESCE(SUM(CASE WHEN total_stay_days < 7 THEN 1 ELSE 0 END), 0)::INTEGER AS stay_under_7,
        COALESCE(SUM(CASE WHEN total_stay_days >= 7 AND total_stay_days <= 15 THEN 1 ELSE 0 END), 0)::INTEGER AS stay_7_to_15,
        COALESCE(SUM(CASE WHEN total_stay_days > 15 THEN 1 ELSE 0 END), 0)::INTEGER AS stay_over_15,
        
        -- B. Monthly Output
        COALESCE(SUM(CASE WHEN outcome_indicator_id = 1 THEN 1 ELSE 0 END), 0)::INTEGER AS out_cured,
        COALESCE(SUM(CASE WHEN outcome_indicator_id = 2 THEN 1 ELSE 0 END), 0)::INTEGER AS out_defaulter,
        COALESCE(SUM(CASE WHEN outcome_indicator_id = 4 THEN 1 ELSE 0 END), 0)::INTEGER AS out_non_responder,
        COALESCE(SUM(CASE WHEN outcome_indicator_id = 5 THEN 1 ELSE 0 END), 0)::INTEGER AS out_death,
        
        -- Relapse
        COALESCE(SUM(CASE WHEN admission_type_id = 3 THEN 1 ELSE 0 END), 0)::INTEGER AS relapse_cases

      FROM monthly_data;
    `;

    const params = mtcId !== null ? [startDate, mtcId] : [startDate];
    const result = await query(sqlText, params);

    return NextResponse.json({ success: true, data: result.rows[0] }, { status: 200 });

  } catch (error) {
    console.error('Report Generation Error:', error);
    return NextResponse.json({ error: 'Failed to generate report' }, { status: 500 });
  }
}

// Short server-side cache (30 s) for this read-only report. See lib/api-cache.ts
export const GET = cachedGet(GET_impl, 30);
