-- Links ICDS projects to blocks so "ICDS Project" lists only the chosen block's projects.
-- Non-destructive: adds a column and fills it only where the project name matches the block name.
BEGIN;

ALTER TABLE public.mtc_icds_project ADD COLUMN IF NOT EXISTS block_id integer;

UPDATE public.mtc_icds_project i
   SET block_id = b.block_id
  FROM public.mtc_block b
 WHERE i.block_id IS NULL
   AND lower(btrim(i.icds_name)) = lower(btrim(b.block_name));

COMMIT;

CREATE INDEX IF NOT EXISTS ix_mtc_icds_project_block_id ON public.mtc_icds_project (block_id);

-- Projects still without a block: set each one by hand.
--   UPDATE public.mtc_icds_project SET block_id = <block_id> WHERE icds_id = <icds_id>;
SELECT icds_id, icds_name FROM public.mtc_icds_project WHERE block_id IS NULL ORDER BY icds_name;
