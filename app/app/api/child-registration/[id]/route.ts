


import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { resolveScope, guardChildRead, guardChildWrite } from '@/lib/auth-scope';

export const dynamic = 'force-dynamic';

interface MtcChildRow {
  registration_id: number;
  sam_no: string | null;
  mtc_id: number | null;
  is_samar_registered: boolean | null;
  samar_uuid: string | null;
  admission_type_id: number | null;
  referred_by_id: number | null;
  referred_by_name: string | null;
  referred_by_mobile: string | null;
  child_full_name: string | null;
  mother_name: string | null;
  father_name: string | null;
  guardian_name: string | null;
  relationship_id: number | null;
  mobile_number: string | null;
  parent_aadhaar_number: string | null;
  bpl_number: string | null;
  caste_id: number | null;
  bank_name: string | null;
  account_holder: string | null;
  account_number: string | null;
  ifsc_code: string | null;
  full_address: string | null;
  district_id: number | null;
  block_id: number | null;
  village: string | null;
  icds_project_id: number | null;
  anganwadi_id: number | null;
  icds_project_name?: string | null;
  anganwadi_name?: string | null;
  dob: string | number | Date | null;
  age_years: number | null;
  age_months: number | null;
  sex_id: number | null;
  admission_date: string | number | Date | null;
  admission_time: string | null;
  admission_weight_kg: string | number | null;
  length_height_cm: string | number | null;
  muac_cm: string | number | null;
  z_score_sd: string | number | null;
  odema_id: number | null;
  breast_feeding_id: number | null;
  complementary_feeding: boolean | null;
  appetite_test_id: number | null;
  medical_complications: string[] | null;
}

const parseNum = (val: unknown, isFloat = false) => {
  if (val === null || val === undefined || val === "") return null;
  const parsed = isFloat ? parseFloat(String(val)) : parseInt(String(val), 10);
  return isNaN(parsed) ? null : parsed;
};

const formatDate = (dateVal: string | number | Date | null) => {
  if (!dateVal) return "";
  try {
    return new Date(dateVal).toISOString().split('T')[0];
  } catch {
    return "";
  }
};
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const registrationId = parseNum(id);

    if (!registrationId) {
      return NextResponse.json({ error: 'Invalid registration ID' }, { status: 400 });
    }

    const denied = await guardChildRead(await resolveScope(), registrationId);
    if (denied) return denied;
    // One round trip: the child row + the NAMES of its saved ICDS project / anganwadi centre, so the edit page can
    // always show the saved centre even when the block/ICDS-filtered dropdown list does not contain it.
    const sqlText = `SELECT m.*,
        (SELECT a.awd_name  FROM mtc_anganwadi    a WHERE a.awd_id  = m.anganwadi_id)     AS anganwadi_name,
        (SELECT i.icds_name FROM mtc_icds_project i WHERE i.icds_id = m.icds_project_id) AS icds_project_name
      FROM mtc_child_master m WHERE m.registration_id = $1`;
    const result = await query<MtcChildRow>(sqlText, [registrationId]);

    if (result.rows.length === 0) {
      return NextResponse.json({ error: 'Patient not found' }, { status: 404 });
    }

    const row = result.rows[0];
    const patientData = {
      samNumber: row.sam_no,
      mtcId: row.mtc_id,
      isSamarRegistered: row.is_samar_registered,
      samarUuid: row.samar_uuid,
      admissionType: row.admission_type_id?.toString(),
      referredBy: row.referred_by_id?.toString(),
      referredByName: row.referred_by_name,
      referredByMobile: row.referred_by_mobile,
      childName: row.child_full_name,
      motherName: row.mother_name,
      fatherName: row.father_name,
      parentName: row.guardian_name,
      relationship: row.relationship_id?.toString(),
      mobileNumber: row.mobile_number,
      aadhaarNumber: row.parent_aadhaar_number,
      bplNumber: row.bpl_number,
      caste: row.caste_id?.toString(),
      bankName: row.bank_name,
      accountHolderName: row.account_holder,
      accountNumber: row.account_number,
      ifscCode: row.ifsc_code,
      address: row.full_address,
      district: row.district_id?.toString(),
      block: row.block_id?.toString(),
      village: row.village,
      icdsProject: row.icds_project_id?.toString(),
      anganwadiCenter: row.anganwadi_id?.toString(),
      anganwadiName: row.anganwadi_name ?? null,
      icdsProjectName: row.icds_project_name ?? null,
      dateOfBirth: formatDate(row.dob),
      ageYears: row.age_years,
      ageMonths: row.age_months,
      sex: row.sex_id?.toString(),
      admissionDate: formatDate(row.admission_date),
      admissionTime: row.admission_time,
      admissionWeight: row.admission_weight_kg,
      admissionHeight: row.length_height_cm,
      admissionMuac: row.muac_cm,
      zScore: row.z_score_sd,
      admissionOdema: row.odema_id?.toString(),
      breastFeeding: row.breast_feeding_id?.toString(),
      complementaryFeeding: row.complementary_feeding ? "1" : "2",
      appetiteTest: row.appetite_test_id?.toString(),
      medicalComplications: row.medical_complications || []
    };

    return NextResponse.json(patientData, { status: 200 });

  } catch (error) {
    console.error('Fetch Single Patient Error:', error);
    return NextResponse.json({ error: 'Failed to fetch patient data' }, { status: 500 });
  }
}
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const registrationId = parseNum(id);

    if (!registrationId) {
      return NextResponse.json({ error: 'Invalid registration ID' }, { status: 400 });
    }

    const denied = await guardChildWrite(await resolveScope(), registrationId);
    if (denied) return denied;
    const data = await request.json();
    const isCompFeeding = data.complementaryFeeding === "1";

    const sqlText = `
      UPDATE mtc_child_master SET
        mtc_id = COALESCE(mtc_id, $1), is_samar_registered = $2, samar_uuid = $3, admission_type_id = $4, referred_by_id = $5, 
        referred_by_name = $6, referred_by_mobile = $7, admission_date = $8, admission_time = $9, 
        child_full_name = $10, mother_name = $11, father_name = $12, dob = $13, age_years = $14, age_months = $15,
        sex_id = $16, guardian_name = $17, relationship_id = $18, mobile_number = $19, parent_aadhaar_number = $20, 
        bpl_number = $21, caste_id = $22, bank_name = $23, account_holder = $24, account_number = $25, ifsc_code = $26, 
        full_address = $27, district_id = $28, block_id = $29, village = $30, icds_project_id = $31, anganwadi_id = $32, 
        admission_weight_kg = $33, length_height_cm = $34, muac_cm = $35, z_score_sd = $36, odema_id = $37, 
        breast_feeding_id = $38, complementary_feeding = $39, appetite_test_id = $40, medical_complications = $41,
        updated_at = CURRENT_TIMESTAMP
      WHERE registration_id = $42
      RETURNING registration_id;
    `;

    const values = [
      parseNum(data.mtcId), 
      data.isSamarRegistered || false, 
      data.samarUuid || null,           
      parseNum(data.admissionType), 
      parseNum(data.referredBy), 
      data.referredByName || null, 
      data.referredByMobile || null,
      data.admissionDate || null, 
      data.admissionTime || null, 
      data.childName || null, 
      data.motherName || null,
      data.fatherName || null,
      data.dateOfBirth || null, 
      parseNum(data.ageYears), 
      parseNum(data.ageMonths), 
      parseNum(data.sex), 
      data.parentName || null, 
      parseNum(data.relationship), 
      data.mobileNumber || null, 
      data.aadhaarNumber || null, 
      data.bplNumber || null, 
      parseNum(data.caste), 
      data.bankName || null, 
      data.accountHolderName || null, 
      data.accountNumber || null, 
      data.ifscCode || null, 
      data.address || null, 
      parseNum(data.district), 
      parseNum(data.block), 
      data.village || null, 
      parseNum(data.icdsProject), 
      parseNum(data.anganwadiCenter), 
      parseNum(data.admissionWeight, true), 
      parseNum(data.admissionHeight, true), 
      parseNum(data.admissionMuac, true), 
      parseNum(data.zScore, true), 
      parseNum(data.admissionOdema), 
      parseNum(data.breastFeeding), 
      isCompFeeding, 
      parseNum(data.appetiteTest), 
      Array.isArray(data.medicalComplications) ? data.medicalComplications : [], 
      registrationId // $42
    ];

    const result = await query(sqlText, values);
    
    if (result.rowCount === 0) {
      return NextResponse.json({ error: 'Patient record not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, id: result.rows[0].registration_id }, { status: 200 });
    
  } catch (error) {
    console.error('Update Registration DB Error:', error);
    return NextResponse.json({ error: 'Failed to update patient record' }, { status: 500 });
  }
}
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const registrationId = parseNum(id);

    if (!registrationId) {
      return NextResponse.json({ error: 'Invalid registration ID' }, { status: 400 });
    }

    // Deleting a patient record is admin-only; MTC users cannot remove registrations.
    const sc = await resolveScope();
    if (sc.kind !== 'privileged' || sc.role !== 'admin') {
      return NextResponse.json({ error: 'Not permitted' }, { status: sc.kind === 'none' ? 401 : 403 });
    }
    const sqlText = `DELETE FROM mtc_child_master WHERE registration_id = $1 RETURNING registration_id`;
    const result = await query(sqlText, [registrationId]);

    if (result.rowCount === 0) {
      return NextResponse.json({ error: 'Record not found' }, { status: 404 });
    }
    
    return NextResponse.json({ success: true, message: 'Record deleted successfully' }, { status: 200 });

  } catch (error) {
    console.error('Delete Record Error:', error);
    return NextResponse.json({ error: 'Failed to delete record' }, { status: 500 });
  }
}