-- Non-destructive. No rows are changed or deleted. Run each statement separately (CONCURRENTLY).
-- Back up first:  pg_dump -Fc -t public.mtc_child_master yourdb > mtc_child_master_backup.dump

-- Open admissions per MTC (registration list, discharge list, pending discharge)
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_child_open_by_mtc
  ON public.mtc_child_master (mtc_id, admission_date DESC, registration_id DESC)
  WHERE discharge_date IS NULL;

-- Discharge history per MTC
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_child_discharged_by_mtc
  ON public.mtc_child_master (mtc_id, discharge_date DESC, registration_id DESC)
  WHERE discharge_date IS NOT NULL;

-- Optional safety net (run only after checking there are no violations; shown by the query below):
--   SELECT registration_id, sam_no, admission_date, discharge_date FROM public.mtc_child_master
--    WHERE discharge_date < admission_date;
-- ALTER TABLE public.mtc_child_master
--   ADD CONSTRAINT chk_discharge_after_admission CHECK (discharge_date IS NULL OR discharge_date >= admission_date) NOT VALID;
-- ALTER TABLE public.mtc_child_master VALIDATE CONSTRAINT chk_discharge_after_admission;

-- Review list: open admissions older than the active window (default 120 days = ACTIVE_ADMISSION_DAYS).
-- These are the "2020 children" that showed up as active. They are NOT modified; each MTC should
-- discharge them with the real outcome, or an admin can review the list first:
SELECT mtc_id, EXTRACT(YEAR FROM admission_date)::int AS year, COUNT(*) AS open_records
  FROM public.mtc_child_master
 WHERE discharge_date IS NULL AND admission_date < CURRENT_DATE - 120
 GROUP BY 1, 2 ORDER BY 1, 2;
