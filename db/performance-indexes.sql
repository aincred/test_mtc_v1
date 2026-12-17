-- db/performance-indexes.sql
-- Run once on the PostgreSQL database (safe to run again). These make the child list, the anganwadi/ICDS
-- dropdowns and the edit page lookups stay fast when the tables are large or the server is busy.

-- 1) Child registration list: "open admissions of one MTC, newest first" is answered straight from the index.
--    (CONCURRENTLY = no table lock; it cannot run inside a transaction block / DO block, so run it on its own.)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_child_master_open_by_mtc
  ON mtc_child_master (mtc_id, admission_date DESC, registration_id DESC)
  WHERE discharge_date IS NULL;

-- 2) Dropdown tables: created only for the columns that actually exist in your database.
DO $$
DECLARE c text;
BEGIN
  FOREACH c IN ARRAY ARRAY['block_id', 'icds_id', 'icds_project_id', 'district_id'] LOOP
    IF EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = 'mtc_anganwadi' AND column_name = c) THEN
      EXECUTE format('CREATE INDEX IF NOT EXISTS idx_mtc_anganwadi_%1$s ON mtc_anganwadi (%1$I, awd_name)', c);
    END IF;
  END LOOP;
  FOREACH c IN ARRAY ARRAY['block_id', 'district_id'] LOOP
    IF EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = 'mtc_icds_project' AND column_name = c) THEN
      EXECUTE format('CREATE INDEX IF NOT EXISTS idx_mtc_icds_project_%1$s ON mtc_icds_project (%1$I)', c);
    END IF;
  END LOOP;
END $$;

ANALYZE mtc_child_master;
ANALYZE mtc_anganwadi;
ANALYZE mtc_icds_project;
