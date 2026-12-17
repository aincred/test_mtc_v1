# MTC – Registration & Discharge audit (what was found, what changed, what was tested)

## Issues
| # | Issue | Root cause | Module | Severity | Fix | Verified |
|---|---|---|---|---|---|---|
| 1 | Registration page shows 2020 children | `GET /api/child-registration` = `WHERE discharge_date IS NULL` with no date bound. Children from 2020-2025 whose discharge was never entered in the old system are "open" forever. Test copy of your data: 513 such rows (2020:126, 2021:109, 2022:41, 2023:60, 2024:79, 2025:98) plus 96 from 2026 older than 120 days. | child-registration API + page | Critical | `view=active` (default, open and admitted within `ACTIVE_ADMISSION_DAYS`, default 120) / `view=stale` (older open records) / `view=all`. Page has two buttons: Current Admissions / Old Open Records. Nothing hidden or deleted. | SQL run on test copy |
| 2 | Discharge page lists already-discharged and old children | Discharge page reuses the same open-records query (issue 1). Also had a hardcoded fallback `mtcId: "bundu"` when no browser session. | discharge page | Critical | Same view split; MTC no longer taken from the browser | code review + SQL |
| 3 | Any MTC could see other MTCs' children | `mtcId` came from the URL/sessionStorage; when missing the API returned ALL centres. `pending-discharge` had no MTC filter at all. | child-registration, pending-discharge, discharged-patients | Critical (privacy) | `lib/auth-scope.ts`: MTC comes from the signed-in session; admin/state/district may pass `?mtcId=`; no session = 401 | code review only |
| 4 | Child could be discharged twice / overwritten / by another MTC | `UPDATE ... WHERE registration_id = $14` only | discharge-child PUT | High | `AND discharge_date IS NULL`, own-MTC check, discharge date >= admission date; returns 409/404/400 with a clear message | 10 parallel attempts: 1 success; wrong-centre, repeat and pre-admission attempts updated 0 rows |
| 5 | Slow SAAMAR server could hang the discharge request | `fetch` without timeout | discharge-child PUT | Medium | 8 s timeout | not run |
| 6 | Double-click registration returned a generic 500 | unique violation on SAM no. not handled; `mtc_id` taken from the browser | child-registration POST | Medium | 23505 -> 409 "already registered"; `mtc_id` forced from session for MTC users | code review only |
| 7 | Discharge history unbounded | no LIMIT | discharged-patients | Medium | limit/offset (default 500) + X-Total-Count; all years remain available | code review |
| 8 | Stale list responses / races | no abort on refetch | both pages | Low | AbortController per fetch | not run in browser |
| 9 | Connection exhaustion, DB hit on every session poll | see earlier delivery (pool, session cache) | lib/db.ts, lib/session.ts | High | done earlier | not load-tested |

## Not done / still open
- Daily weight, micronutrient, follow-up, bed occupancy, MPR/dashboard and compensation modules were NOT audited. `compensation/records` still uses `discharge_date IS NULL` without the window.
- Dashboard counts were not changed; check that they use the same definition as "Current Admissions".
- No readmission handling was added: the schema has one row per admission (re-registering uses a new row and a new SAM no.), so history is preserved, but nothing links the episodes.
- The app was NOT built or run (no node_modules / no network here): only TypeScript syntax checks of changed files and SQL tests on a copy of your data. No HTTP-level concurrency test was executed.
- The 609 old open records need a real outcome from each MTC (or a decision from you); I did not close or change them.

## Deploy
1. Back up: `pg_dump -Fc -t public.mtc_child_master yourdb > backup.dump`
2. Run `db_migration_002_lifecycle.sql` (two indexes, no data change); run the review query at the end of it.
3. Deploy the code; optional env `ACTIVE_ADMISSION_DAYS` (default 120).
4. Smoke test: log in as an MTC user -> Child Registration shows only your centre, only recent open admissions; Old Open Records tab shows the rest; discharge one child; try discharging it again (expect "already discharged").
## Rollback
Redeploy the previous build. Indexes can stay, or `DROP INDEX CONCURRENTLY ix_child_open_by_mtc, ix_child_discharged_by_mtc;`. No data was modified.

## Addendum: bed occupancy (`mtc_bed_occupancy`, `/api/bed-occupancy`)
- Table = one hand-entered row per MTC per day. It is NOT derived from admissions/discharges, so it can disagree with them.
- Found in your sample: `mtc_code` is stored both as `JH/WSB/CBS` and `JH/RNC/BUN/` (trailing slash) and `mtc_name` is empty on 3 rows -> the same centre can get split or duplicate rows.
- API trusted the browser: any user could read or write any MTC's rows; percentage, year, month and day were client-supplied; no check that utilized <= sanctioned or that the date is not in the future.
- Fixed: MTC taken from the login (admin/state/district may pass `mtcCode`); code matched ignoring a trailing "/"; server validates and derives percentage/year/month/day; one-statement update-or-insert (tested on a temp table with mixed code formats: no duplicate rows). Dates are limited to today (IST) or earlier.
- New helper: `GET /api/bed-occupancy?suggestDate=YYYY-MM-DD` returns how many children were in the MTC that day from admissions/discharges. It is not wired into the entry form yet.
- Not changed: `/api/mtc-beds` still falls back to 10 sanctioned beds when a centre is missing from `mtc_bed_capacity` (Chas, for example, shows 20), and the state/district bed reports were not audited.

## Addendum: follow-up (`mtc_child_follow_up`, `/api/follow-up/[id]`)
- Sample rows show test data: 4 visits on one day, weights of 45-56 kg, mobile numbers "45" and "56". The API accepted anything.
- Any logged-in (or not logged-in) caller could read or add follow-ups for any child id. Now: login required, MTC users limited to their own children, admin/state/district read-only access to all.
- New server checks: visit 1-4, valid date not in the future, weight 1-30 kg, height 30-130 cm, MUAC 5-25 cm, 10-digit mobile. Existing rows are not changed (the old test rows stay as they are).
- Not changed: no rule that visits must be in order or after the discharge date (not stated in the code, so not invented).

## Addendum: "one MTC (e.g. TOPCHANCHI) sees every centre's children"
**Root cause.** Only `child-registration` (list), `pending-discharge`, `discharged-patients`, `discharge-child`, `follow-up` and `bed-occupancy` read the centre from the login session. These MTC-facing routes still trusted the browser (`?mtcId=`) or had no centre check at all, so a request without that parameter returned every centre's rows, and any child id could be read or written:
`child-records`, `child-registration/[id]` (GET/PUT/DELETE), `child/[id]`, `daily-weights`, `micronutrients`, `compensation`, `compensation/records`, `maternal-nutrition`, `equipment`, `staff`, `staff/[id]`, `children`, `reports/monthly`, `reports/sahiya-referral`.
The screenshot (2308 records, no Current/Old tabs) is also from a build older than this one, before the session-scoped list route.

**Fix (code only, no data or schema change).**
- `lib/auth-scope.ts`: new shared guards `guardChildRead`, `guardChildWrite`, `mtcIdentity`, `toId`, `unauthorized`. A not-found child in another centre returns 404 (no probing).
- MTC users are pinned to their own centre on all routes above; `?mtcId=` is honoured only for admin/state/district. State/district are read-only; only admin may write across centres.
- Edit save (`PUT child-registration/[id]`) can no longer move a child to another centre (`mtc_id = COALESCE(mtc_id, $1)`); sam_no and registration_id are untouched.
- Deleting a registration is now admin-only (both DELETE handlers).
- Signed in but no resolvable MTC -> HTTP 403 `code: MTC_NOT_REGISTERED` with the message "Your MTC is not registered. Please contact the administrator..."; not signed in -> 401 `UNAUTHENTICATED`. (The pages still need to show `error` from the response; they currently show their own text.)
- `compensation/records` now uses the same active-admission window as the registration list.
- Staff create ignores a browser-sent `mtcId` for MTC users.

**Still open / not done**
- Not built: this zip has no package.json/node_modules and there was no network, so `next build`, ESLint and tsc type-check were NOT run. Only per-file TypeScript syntax checks passed (16 files). Run `npm run build` in your real project before deploying.
- No HTTP/DB tests were run; behaviour is verified by code review only.
- `mtc-proxy` has SAAMAR credentials hard-coded and no login check: move to env vars and require a session.
- `admissions-dashboard` SQL still contains the placeholder table `YOUR_ACTUAL_TABLE_NAME` (fails at runtime if called).
- Pages call `/api/discharge/list`, `/api/follow-up/list`, `/api/reports/follow-ups` which do not exist in this tree.
- `next-sam-number`, `register-child`, `dashboard`, `mtc-dashboard/overview`, `mtc-beds`, `master-data`, `mtc-centers`, `mtcs` and the state/district report routes were not changed. Admin/state/district report routes have no session check.
- Edit-child dropdown investigation from the earlier master prompt (master-data limits, district->block->anganwadi) was not performed.

## Deploy / rollback
Deploy code only (no migration). Test: log in as TOPCHANCHI -> Child Registration, Child Records, Compensation, Maternal Nutrition, Staff show only that centre; open `/api/child-records?mtcId=<other id>` -> still only your centre; open `/api/child-registration/<other centre's id>` -> 404. Rollback: redeploy the previous build.


---
## v5_2 - latency pass (all APIs) + block-wise anganwadi

| Change | Where | Effect |
|---|---|---|
| master-data: 12 sequential queries -> 1 query + memory cache + Cache-Control | app/api/master-data | 3-4 s -> one round trip cold, ms when cached |
| Anganwadi loaded per block (and ICDS) instead of the full table | app/api/anganwadis (new), add-child + edit-child pages | smaller payload; dropdown shows only that block's centres |
| `information_schema` look-ups cached 1 h (mtc-generation-report did 7 per request, /api/mtcs did 2) | lib/db.ts | removes 2-7 round trips per report call |
| Pool kept warm (min 5, idle 10 min, pre-opened) | lib/db.ts | no SSL handshake on most requests |
| 30 s server cache on read-only dashboard / report GETs (per user/cookie, 200s only) | lib/api-cache.ts + 30 route files | repeat loads in ms. Set `API_CACHE_TTL_SEC=0` to disable |
| overview: 3 queries now run in parallel | mtc-dashboard/overview | ~3x faster cold |
| Slow-query log (`[slow-query 842ms] ...`, threshold `SLOW_QUERY_MS`, default 300) | lib/db.ts | shows what is still slow |
| New indexes | db_indexes.sql (bottom) | run once |

Not measured against your real database. If an API is still above 1 s after this, the slow-query log names the SQL.
