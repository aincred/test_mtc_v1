// lib/awd-block.ts — keeps anganwadi_id / block_id / district_id consistent on child registration.
//
// mtc_anganwadi.block_id is the source of truth: every anganwadi centre belongs to exactly one block.
//   * block missing in the payload        -> block (and district, if missing) is taken from the anganwadi
//   * block present but different         -> rejected (the centre does not belong to the chosen block)
//   * anganwadi table has no block_id yet -> nothing is changed (old behaviour)
import { query } from '@/lib/db';
import { geoSchema } from '@/lib/geo-schema';

export type AwdResolution =
  | { ok: true; blockId: number | null; districtId: number | null }
  | { ok: false; error: string };

export async function resolveAwdBlock(
  anganwadiId: number | null,
  blockId: number | null,
  districtId: number | null
): Promise<AwdResolution> {
  if (anganwadiId === null) return { ok: true, blockId, districtId };

  const s = await geoSchema();
  if (!s.awdBlock) return { ok: true, blockId, districtId };

  const res = await query<{ block_id: number | null }>(
    `SELECT ${s.awdBlock} AS block_id FROM mtc_anganwadi WHERE awd_id = $1`,
    [anganwadiId]
  );
  if (res.rows.length === 0) return { ok: false, error: 'Selected anganwadi centre does not exist.' };

  // pg returns bigint / numeric / text columns as strings, so compare as numbers.
  const raw: unknown = res.rows[0].block_id;
  const awdBlock = raw === null || raw === undefined || raw === "" ? null : Number(raw);
  if (awdBlock === null) return { ok: true, blockId, districtId }; // not mapped yet

  if (blockId !== null && blockId !== awdBlock) {
    return { ok: false, error: 'Selected anganwadi centre does not belong to the selected block.' };
  }

  let district = districtId;
  if (district === null) {
    const b = await query<{ district_id: number | null }>(
      `SELECT district_id FROM mtc_block WHERE block_id = $1`,
      [awdBlock]
    );
    district = b.rows[0]?.district_id ?? null;
  }
  return { ok: true, blockId: awdBlock, districtId: district };
}
