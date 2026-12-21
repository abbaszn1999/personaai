-- Nightly upkeep: tables that only ever grew.
--
-- - cron.job_run_details: a row for every run of every scheduled job, kept since August 2026. The
--   catalog jobs run every minute, so by 21 December it held 528,000 rows (92 MB), 492,000 of them older
--   than a week. A week is kept, for looking into a job that went wrong.
-- - public.live_sessions: one row per widget visit, the heartbeat's. Analytics counts visits from them
--   over up to 90 days and compares with the 90 before, so 200 days are kept. About 300,000 rows a month
--   at 10 large stores.
-- - pgmq.a_catalog_enrichment: queue messages the publish gave up on, kept since August. 30 days are kept;
--   a product given up on is also noted for the next sync (catalog_sync_rechecks), which does not need them.

create or replace function public.run_nightly_upkeep()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from cron.job_run_details where end_time < now() - interval '7 days';
  delete from public.live_sessions where last_seen_at < now() - interval '200 days';
  delete from pgmq.a_catalog_enrichment where archived_at < now() - interval '30 days';
end;
$$;

revoke all on function public.run_nightly_upkeep() from public, anon, authenticated;

select cron.unschedule('nightly-upkeep') where exists (select 1 from cron.job where jobname = 'nightly-upkeep');

-- 03:17 UTC, a quiet hour, off the minute other jobs start on.
select cron.schedule('nightly-upkeep', '17 3 * * *', $$select public.run_nightly_upkeep()$$);
