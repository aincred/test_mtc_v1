-- =====================================================================================
-- db_migration_004_mtc_centers.sql   —  public.mtc_centers (106 MTC centres, mtc_id 1..104, 107, 108)
-- Safety  : NON-DESTRUCTIVE. Inserts missing centres; for existing mtc_id only code/name/district are refreshed.
--           created_at of existing rows is never touched. No row is deleted.
-- Run     : in ONE session. Back up first:  pg_dump -Fc -t public.mtc_centers yourdb > mtc_centers_backup.dump
-- Note    : mtc_id 105 and 106 are not in the supplied list and are left untouched.
--           mtc_id 107 keeps the code exactly as supplied ('jh/rnc/rim/', lower-case).
-- =====================================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.mtc_centers (
  mtc_id     integer PRIMARY KEY,
  mtc_code   varchar(50)  NOT NULL,
  mtc_name   varchar(150) NOT NULL,
  created_at timestamp    NOT NULL DEFAULT now(),
  district   varchar(100) NOT NULL
);

INSERT INTO public.mtc_centers (mtc_id, mtc_code, mtc_name, district, created_at)
SELECT v.mtc_id, v.mtc_code, v.mtc_name, v.district, TIMESTAMP '2026-07-01 13:57:56.775846'
FROM (VALUES
  (1, 'JH/BOK/BOK/', 'CHAS', 'BOKARO'),
  (2, 'JH/BOK/GOM/', 'GOMIA', 'BOKARO'),
  (3, 'JH/BOK/NAW/', 'PETERWAR', 'BOKARO'),
  (4, 'JH/BOK/FUS/', 'FUSARO', 'BOKARO'),
  (5, 'JH/CHT/CHT/', 'CHATRA', 'CHATRA'),
  (6, 'JH/CHT/PRT/', 'HUNTERGUNJ', 'CHATRA'),
  (7, 'JH/CHT/SIM/', 'SIMARIA', 'CHATRA'),
  (8, 'JH/CHT/TAN/', 'TANDWA', 'CHATRA'),
  (9, 'JH/GRD/DMR/', 'DUMRI', 'GIRIDIH'),
  (10, 'JH/GRD/GRD/', 'GIRIDIH', 'GIRIDIH'),
  (11, 'JH/GRD/RJD/', 'RAJDHANWAR', 'GIRIDIH'),
  (12, 'JH/GRD/JAM/', 'JAMUA', 'GIRIDIH'),
  (13, 'JH/DNB/GOV/', 'GOVINDPUR', 'DHANBAD'),
  (14, 'JH/DNB/TOP/', 'TOPCHANCH', 'DHANBAD'),
  (15, 'JH/DNB/TUN/', 'TUNDI', 'DHANBAD'),
  (16, 'JH/RAM/GOL/', 'GOLA', 'RAMGARH'),
  (17, 'JH/RAM/MDU/', 'MANDU', 'RAMGARH'),
  (18, 'JH/RAM/BHN/', 'RAMGARH', 'RAMGARH'),
  (19, 'JH/HZB/BGW/', 'BARKAGAON', 'HAZARIBAGH'),
  (20, 'JH/HZB/KER/', 'BERHI', 'HAZARIBAGH'),
  (21, 'JH/HZB/HZB/', 'HAZARIBAG', 'HAZARIBAGH'),
  (22, 'JH/HZB/VNP/', 'BISHNUGARH', 'HAZARIBAGH'),
  (23, 'JH/KOD/DOM/', 'DOMCHANCH', 'KODERMA'),
  (24, 'JH/KOD/KOD/', 'KODERMA', 'KODERMA'),
  (25, 'JH/KOD/STG/', 'SATGAWA', 'KODERMA'),
  (26, 'JH/RNC/BUN/', 'BUNDU', 'RANCHI'),
  (27, 'JH/RNC/DRD/', 'DORANDA', 'RANCHI'),
  (28, 'JH/RNC/MAN/', 'MANDAR', 'RANCHI'),
  (29, 'JH/RNC/LPG/', 'BERO', 'RANCHI'),
  (30, 'JH/GUM/GUM/', 'GUMLA', 'GUMLA'),
  (31, 'JH/GUM/RAI/', 'RAIDIH', 'GUMLA'),
  (32, 'JH/GUM/BNP/', 'BISUNPUR', 'GUMLA'),
  (33, 'JH/GUM/SSI/', 'SISAI', 'GUMLA'),
  (34, 'JH/KHT/KHT/', 'KHUNTI', 'KHUNTI'),
  (35, 'JH/KHT/TOR/', 'TORPA', 'KHUNTI'),
  (36, 'JH/KHT/KRR/', 'KARRA', 'KHUNTI'),
  (37, 'JH/KHT/MUR/', 'MURHU', 'KHUNTI'),
  (38, 'JH/LOH/BND/', 'BHANDRA', 'LOHARDAGA'),
  (39, 'JH/LOH/KURU/', 'KURU', 'LOHARDAGA'),
  (40, 'JH/LOH/KIS/', 'KISKO', 'LOHARDAGA'),
  (41, 'JH/SIM/KOL/', 'KOLEBIRA', 'SIMDEGA'),
  (42, 'JH/SIM/SIM/', 'SIMDEGA', 'SIMDEGA'),
  (43, 'JH/SIM/BAN/', 'BANO', 'SIMDEGA'),
  (44, 'JH/SIM/THT/', 'THETAITANGAR', 'SIMDEGA'),
  (45, 'JH/SIM/KRD/', 'KURDEG', 'SIMDEGA'),
  (46, 'JH/PAL/BRM/', 'BISRAMPUR', 'PALAMU'),
  (47, 'JH/PAL/CHP/', 'CHAINPUR', 'PALAMU'),
  (48, 'JH/PAL/HUS/', 'HUSAINABAD', 'PALAMU'),
  (49, 'JH/PAL/PAL/', 'PALAMU', 'PALAMU'),
  (50, 'JH/GAR/GAR/', 'GARHWA', 'GARHWA'),
  (51, 'JH/GAR/MAJ/', 'MANJHIAON', 'GARHWA'),
  (52, 'JH/GAR/BHD/', 'BHANDARIA', 'GARHWA'),
  (53, 'JH/GAR/NGR/', 'NAGAR UNTARI', 'GARHWA'),
  (54, 'JH/LAT/BRD/', 'GARU', 'LATEHAR'),
  (55, 'JH/LAT/CHD/', 'CHANDWA', 'LATEHAR'),
  (56, 'JH/LAT/LAT/', 'LATEHAR', 'LATEHAR'),
  (57, 'JH/LAT/MAH/', 'MAHUADAR', 'LATEHAR'),
  (58, 'JH/DEO/KRN/', 'KARRON', 'DEOGHAR'),
  (59, 'JH/DEO/PAL/', 'PALJORI', 'DEOGHAR'),
  (60, 'JH/DEO/MAD/', 'MADHUPUR', 'DEOGHAR'),
  (61, 'JH/DEO/DEO/', 'DEOGHAR', 'DEOGHAR'),
  (62, 'JH/DEO/JAS/', 'JASIDIH', 'DEOGHAR'),
  (63, 'JH/DUM/DUM/', 'DUMKA', 'DUMKA'),
  (64, 'JH/DUM/JAR/', 'JARMUNDI', 'DUMKA'),
  (65, 'JH/DUM/RNS/', 'RANESWAR', 'DUMKA'),
  (66, 'JH/GOD/MHG/', 'MAHAGAMA', 'GODDA'),
  (67, 'JH/GOD/PGM/', 'PATHARGAMA', 'GODDA'),
  (68, 'JH/GOD/POR/', 'PORAIYAHAT', 'GODDA'),
  (69, 'JH/GOD/SNP/', 'SUNDERPAHARI', 'GODDA'),
  (70, 'JH/GOD/BOA/', 'BOARIJOR', 'GODDA'),
  (71, 'JH/JAM/JAM/', 'JAMTARA', 'JAMTARA'),
  (72, 'JH/JAM/NAL/', 'NALA', 'JAMTARA'),
  (73, 'JH/JAM/NRP/', 'NARAYANPUR', 'JAMTARA'),
  (74, 'JH/PKR/LIT/', 'LITTEPARA', 'PAKUR'),
  (75, 'JH/PKR/PKR/', 'PAKUR', 'PAKUR'),
  (76, 'JH/PKR/MSP/', 'MAHESHPUR', 'PAKUR'),
  (77, 'JH/SHB/BAR/', 'BARHET', 'SAHIBGANJ'),
  (78, 'JH/SHB/RJM/', 'RAJMAHAL', 'SAHIBGANJ'),
  (79, 'JH/SHB/SHB/', 'SAHIBGANJ', 'SAHIBGANJ'),
  (80, 'JH/SHB/BRW/', 'BARHARWA', 'SAHIBGANJ'),
  (81, 'JH/ESB/BAH/', 'BAHRAGORA', 'EAST SINGHBHUM'),
  (82, 'JH/ESB/GHT/', 'GHATSILA', 'EAST SINGHBHUM'),
  (83, 'JH/ESB/PKS/', 'PKS TATA', 'EAST SINGHBHUM'),
  (84, 'JH/ESB/PTK/', 'POTKA', 'EAST SINGHBHUM'),
  (85, 'JH/ESB/MUS/', 'MUSABANI', 'SERAIKELA'),
  (86, 'JH/SRK/CDL/', 'CHANDIL', 'SERAIKELA'),
  (87, 'JH/SRK/RAJ/', 'RAJNAGAR', 'SERAIKELA'),
  (88, 'JH/SRK/SRK/', 'SARAIKELA', 'SERAIKELA'),
  (89, 'JH/SRK/NIM/', 'NIMDIH', 'SERAIKELA'),
  (90, 'JH/WSB/CBS/', 'CHAIBASA', 'WEST SINGHBHUM'),
  (91, 'JH/WSB/CKP/', 'CHAKRADHARPUR', 'WEST SINGHBHUM'),
  (92, 'JH/WSB/JGP/', 'JAGANNATHPUR', 'WEST SINGHBHUM'),
  (93, 'JH/WSB/MJG/', 'KUMARDUNGI', 'WEST SINGHBHUM'),
  (94, 'JH/WSB/MNP/', 'MANOHARPUR', 'WEST SINGHBHUM'),
  (95, 'JH/DNB/BAL/', 'DHANBAD SADAR', 'DHANBAD'),
  (96, 'JH/DNB/PMC/', 'PMCH', 'DHANBAD'),
  (97, 'JH/GAR/DHU/', 'DHURKI', 'GARHWA'),
  (98, 'JH/PKR/IYA/', 'PAKURIA', 'PAKUR'),
  (99, 'JH/GRD/BIR/', 'BAGODAR', 'GIRIDIH'),
  (100, 'JH/GRD/GND/', 'GANDEY', 'GIRIDIH'),
  (101, 'JH/PAL/PNK/', 'PANKI', 'PALAMU'),
  (102, 'JH/RAM/PAT/', 'PATRATU', 'RAMGARH'),
  (103, 'JH/DUM/KAT/', 'KATHIKUND', 'DUMKA'),
  (104, 'JH/RNC/RIMS/', 'RIMS', 'RANCHI'),
  (107, 'jh/rnc/rim/', 'UP REFERRAL RIMS', 'RANCHI'),
  (108, 'JH/GOD/GOD/', 'GODDA SADAR', 'GODDA')
) AS v(mtc_id, mtc_code, mtc_name, district)
ON CONFLICT (mtc_id) DO UPDATE
   SET mtc_code = EXCLUDED.mtc_code,
       mtc_name = EXCLUDED.mtc_name,
       district = EXCLUDED.district;

-- keep the id sequence ahead of the highest mtc_id (no-op when mtc_id is not serial)
SELECT setval(pg_get_serial_sequence('public.mtc_centers','mtc_id'),
              (SELECT MAX(mtc_id) FROM public.mtc_centers))
 WHERE pg_get_serial_sequence('public.mtc_centers','mtc_id') IS NOT NULL;

-- VERIFY (read-only): expect 106 supplied centres present
SELECT COUNT(*) AS centres_loaded FROM public.mtc_centers WHERE mtc_id IN (SELECT generate_series(1,104) UNION SELECT 107 UNION SELECT 108);
SELECT district, COUNT(*) AS centres FROM public.mtc_centers GROUP BY district ORDER BY district;

COMMIT;
