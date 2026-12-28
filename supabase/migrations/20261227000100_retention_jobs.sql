-- Retention jobs (pg_cron).
--
-- audit_logs, token_rotations and attendance are the only tables that grow
-- without bound. At ~1k users the audit log alone adds 150-400 MB/year, which
-- is what would eventually hit the project DB quota.
--
-- Windows (change the interval literals below and re-run this file to apply):
--   audit_logs       180 days
--   token_rotations   30 days  (only used to audit QR rotation)
--   attendance       730 days  (2 school years)
--
-- Jobs run as the job owner (postgres), so they bypass RLS.
-- pg_cron is preloaded on this project (cron.database_name = postgres).

begin;

create extension if not exists pg_cron;

-- Make re-runs safe: drop our previous copies of the jobs first.
select cron.unschedule(jobid)
from cron.job
where jobname in (
  'attend_purge_audit_logs',
  'attend_purge_token_rotations',
  'attend_purge_attendance'
);

select cron.schedule(
  'attend_purge_audit_logs',
  '15 3 * * *',
  $$delete from public.audit_logs where created_at < now() - interval '180 days'$$
);

select cron.schedule(
  'attend_purge_token_rotations',
  '25 3 * * *',
  $$delete from public.token_rotations where rotated_at < now() - interval '30 days'$$
);

select cron.schedule(
  'attend_purge_attendance',
  '35 3 * * *',
  $$delete from public.attendance where scanned_at < now() - interval '730 days'$$
);

commit;
