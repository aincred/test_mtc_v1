-- Run once on PostgreSQL (CONCURRENTLY = no table lock; run each line separately outside a transaction).
-- Login lookups
CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS ix_mtc_users_login      ON public.mtc_users (login_id);
CREATE INDEX        CONCURRENTLY IF NOT EXISTS ix_mtc_district_login   ON public.mtc_district_user (login_id);
CREATE INDEX        CONCURRENTLY IF NOT EXISTS ix_mtc_state_user_uname ON public.mtc_state_user (UPPER(TRIM(username)));
CREATE INDEX        CONCURRENTLY IF NOT EXISTS ix_mtc_admin_uname      ON public.mtc_admin_user (username);
CREATE INDEX        CONCURRENTLY IF NOT EXISTS ix_mtc_centers_name_norm ON public.mtc_centers (TRIM(UPPER(mtc_name)));
-- Session table (PK on session_id already exists)
CREATE INDEX        CONCURRENTLY IF NOT EXISTS ix_mtc_sessions_created ON public.mtc_sessions (created_at);
-- District / anganwadi / MTC-wise reports on child master
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_child_mtc_adm    ON public.mtc_child_master (mtc_id, admission_date);
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_child_mtc_dis    ON public.mtc_child_master (mtc_id, discharge_date);
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_child_district   ON public.mtc_child_master (district_id, admission_date);
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_child_anganwadi  ON public.mtc_child_master (anganwadi_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_child_block      ON public.mtc_child_master (block_id);
ANALYZE public.mtc_child_master;
-- Housekeeping: purge expired sessions (schedule hourly)
-- DELETE FROM public.mtc_sessions WHERE created_at < NOW() - INTERVAL '12 hours';

-- =====================================================================================
-- v5_2 latency indexes  (run once; every statement is IF NOT EXISTS and safe to re-run.
--  If one line errors because a column/table name differs in your DB, just skip that line.)
-- =====================================================================================
-- SAM-number generator:  WHERE sam_no LIKE 'CODE%' ORDER BY registration_id DESC LIMIT 1
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_child_samno_prefix  ON public.mtc_child_master (sam_no text_pattern_ops);
-- Dashboards / reports filter on admission + discharge dates and outcome
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_child_adm_date      ON public.mtc_child_master (admission_date);
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_child_dis_date      ON public.mtc_child_master (discharge_date);
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_child_outcome       ON public.mtc_child_master (outcome_indicator_id, discharge_date);
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_child_mtc_open      ON public.mtc_child_master (mtc_id, admission_date DESC) WHERE discharge_date IS NULL;
-- Bed occupancy lookups use UPPER(RTRIM(mtc_code,'/')) + year / date
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_bedocc_code_year    ON public.mtc_bed_occupancy (UPPER(RTRIM(mtc_code, '/')), record_year);
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_bedocc_date         ON public.mtc_bed_occupancy (record_date);
-- Centre / bed-capacity joins use UPPER(...) on names and district
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_centers_district_up ON public.mtc_centers (UPPER(district));
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_bedcap_name_up      ON public.mtc_bed_capacity (UPPER(TRIM(district)), UPPER(TRIM(mtc_name)));
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_daily_weights_child ON public.mtc_daily_weights (child_id);

-- Block-wise anganwadi / ICDS dropdowns: index whichever parent columns exist (auto-detected)
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT table_name, column_name FROM information_schema.columns
     WHERE table_schema = 'public'
       AND ((table_name = 'mtc_anganwadi'    AND column_name IN ('block_id','icds_id','icds_project_id','district_id'))
         OR (table_name = 'mtc_icds_project' AND column_name IN ('block_id','district_id'))
         OR (table_name = 'mtc_block'        AND column_name = 'district_id'))
  LOOP
    EXECUTE format('CREATE INDEX IF NOT EXISTS ix_%s_%s ON public.%I (%I)', r.table_name, r.column_name, r.table_name, r.column_name);
  END LOOP;
END $$;

ANALYZE public.mtc_child_master;
ANALYZE public.mtc_bed_occupancy;
