// lib/geo-schema.ts — detects how district / block / ICDS project / anganwadi are linked in YOUR database
// (cached 1 h), so filtering works whichever parent columns the tables have.
import { columnsOf } from '@/lib/db';

export type GeoSchema = {
  icdsBlock: string | null;      // mtc_icds_project.<block_id>
  icdsDistrict: string | null;   // mtc_icds_project.<district_id>
  awdBlock: string | null;       // mtc_anganwadi.<block_id>
  awdIcds: string | null;        // mtc_anganwadi.<icds_id | icds_project_id>
  awdDistrict: string | null;    // mtc_anganwadi.<district_id>
};

const pick = (s: Set<string>, ...names: string[]) => names.find((n) => s.has(n)) ?? null;

export async function geoSchema(): Promise<GeoSchema> {
  const [icds, awd] = await Promise.all([columnsOf('mtc_icds_project'), columnsOf('mtc_anganwadi')]);
  return {
    icdsBlock: pick(icds, 'block_id'),
    icdsDistrict: pick(icds, 'district_id'),
    awdBlock: pick(awd, 'block_id'),
    awdIcds: pick(awd, 'icds_id', 'icds_project_id'),
    awdDistrict: pick(awd, 'district_id'),
  };
}
