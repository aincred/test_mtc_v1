
import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { resolveScope, guardChildRead, toId } from '@/lib/auth-scope';

export async function GET(
  request: Request, 
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const scope = await resolveScope();
    const denied = await guardChildRead(scope, toId(id));
    if (denied) return denied;
    const sqlText = `
      SELECT 
        c.registration_id AS "id",
        c.sam_no AS "SamNo",
        c.child_full_name AS "ChildName",
        c.mother_name AS "MotherName", 
        c.father_name AS "FatherName", 
        c.guardian_name AS "GuardianName",
        
        -- Sex and Demographics
        c.sex_id AS "SexId",
        CASE 
          WHEN c.sex_id = 1 THEN 'Male'
          WHEN c.sex_id = 2 THEN 'Female'
          ELSE 'Other/Unknown' 
        END AS "Sex",
        TO_CHAR(c.dob, 'YYYY-MM-DD') AS "DateOfBirth",
        c.age_years AS "AgeYears",
        c.age_months AS "AgeMonths",
        
        -- Contact & Location
        c.mobile_number AS "MobileNumber",
        c.full_address AS "FullAddress",
        c.village AS "Village",

        -- Medical & Admission Details
        TO_CHAR(c.admission_date, 'YYYY-MM-DD') AS "AdmissionDate",
        c.admission_weight_kg AS "AdmissionWeight",
        c.length_height_cm AS "AdmissionHeight",
        c.muac_cm AS "AdmissionMuac",
        c.z_score_sd AS "ZScore",
        c.admission_hemoglobin AS "AdmissionHemoglobin",
        
        -- SAAMAR and Targets
        c.is_samar_registered AS "isSamarRegistered",
        c.samar_uuid AS "samarUuid",
        ROUND((c.admission_weight_kg * 1.15), 2) AS "TargetWeight",
        
        -- Get the text label for edema instead of just the ID
        COALESCE(o.odema_name, 'No') AS "AdmissionEdema"
      FROM mtc_child_master c
      LEFT JOIN mtc_admission_odema o ON c.odema_id = o.odema_id
      WHERE c.registration_id = $1
    `;
    
    const result = await query(sqlText, [id]);

    if (result.rows.length === 0) {
      return NextResponse.json({ success: false, message: 'Child not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: result.rows[0] }, { status: 200 });

  } catch (error) {
    console.error('Fetch Child Error:', error);
    return NextResponse.json({ success: false, error: 'Database error' }, { status: 500 });
  }
}