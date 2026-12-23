-- The way back from supabase/migrations/20261218100000_acs_catalog_mirror_per_product.sql: turns
-- acs_catalog_mirror back into one row per document, as it was before, in place and in one transaction,
-- with its indexes, totals triggers and functions as they were. Nothing applies this on its own: it is
-- run by hand, together with a deploy of the code from before (main before bb8ab8e).
--
-- How to run it. It takes minutes, longer than the Supabase API lets a request run, so it runs inside
-- the database as a one-off pg_cron job, at a quiet hour with no publish running:
--
--   select cron.schedule('acs-catalog-mirror-way-back',
--     to_char(now() at time zone 'GMT' + interval '2 minutes', 'FMMI FMHH24 FMDD FMMM') || ' *',
--     $job$ begin; set local statement_timeout = 0; <this whole file> commit; $job$);
--
-- Then `select status, return_message from cron.job_run_details where jobid = <its id>;` shows
-- `succeeded` and `COMMIT`, or the error, in which case nothing changed; remove the job with
-- `select cron.unschedule(<its id>);`. Measure its temporary files and write-ahead log on persona-dev
-- first, against production's free disk: about 2.5 GB is needed (the forward migration once filled
-- production's disk this way, 20 December 2026).
--
-- Every document keeps everything the old shape held, so the old rows come back exactly; the re-check
-- against ACS at the end then brings them up to date with anything written meanwhile.

lock table public.acs_catalog_mirror in share row exclusive mode;

create table public.acs_catalog_mirror_by_document (
  connection_id uuid not null references public.store_connections(id) on delete cascade,
  acs_id text not null,
  primary_id text not null,
  product_type text not null,
  availability text not null,
  brand_key text not null default '',
  haystack text not null default '',
  record jsonb not null,
  written_at timestamptz not null default now(),
  document jsonb,
  publish_id text
);

insert into public.acs_catalog_mirror_by_document
  (connection_id, acs_id, primary_id, product_type, availability, brand_key, haystack, record, written_at, document, publish_id)
select p.connection_id, p.primary_id, p.primary_id, 'PRIMARY', p.availability, p.brand_key, p.haystack, p.record,
       p.written_at, p.document, p.publish_id
from public.acs_catalog_mirror p
where p.record is not null
union all
select p.connection_id, size.key, p.primary_id, 'VARIANT', size.value ->> 'a', size.value ->> 'k', size.value ->> 'h',
       size.value -> 'r', (size.value ->> 'w')::timestamptz, null, size.value ->> 'p'
from public.acs_catalog_mirror p
cross join lateral jsonb_each(p.sizes) as size;

drop table public.acs_catalog_mirror;
alter table public.acs_catalog_mirror_by_document rename to acs_catalog_mirror;
alter table public.acs_catalog_mirror
  rename constraint acs_catalog_mirror_by_document_connection_id_fkey to acs_catalog_mirror_connection_id_fkey;
alter table public.acs_catalog_mirror add constraint acs_catalog_mirror_pkey primary key (connection_id, acs_id);
alter table public.acs_catalog_mirror enable row level security;
revoke all on table public.acs_catalog_mirror from public, anon, authenticated;
grant all on table public.acs_catalog_mirror to service_role;

create index acs_catalog_mirror_order_idx on public.acs_catalog_mirror (connection_id, primary_id, product_type, acs_id);
create index acs_catalog_mirror_publish_idx on public.acs_catalog_mirror (connection_id, publish_id);
create index acs_catalog_mirror_type_availability_idx on public.acs_catalog_mirror (connection_id, product_type, availability, acs_id);
create index acs_catalog_mirror_written_idx on public.acs_catalog_mirror (connection_id, written_at);
create index acs_catalog_mirror_haystack_trgm_idx on public.acs_catalog_mirror using gin (haystack extensions.gin_trgm_ops);
create index acs_catalog_mirror_availability_idx on public.acs_catalog_mirror (connection_id, availability);
create index acs_catalog_mirror_brand_idx on public.acs_catalog_mirror (connection_id, brand_key);

drop function if exists public.acs_catalog_mirror_write(jsonb, timestamptz);
drop function if exists public.acs_catalog_mirror_set_availability(uuid, text, text, timestamptz);
drop function if exists public.acs_catalog_mirror_delete(uuid, text);
drop function if exists public.acs_catalog_mirror_prune(uuid, timestamptz);
drop function if exists public.acs_catalog_mirror_page(uuid, text, text, text[], text, text, text, text, integer, integer);
drop function if exists public.acs_catalog_mirror_count(uuid, text, text, text[], text, integer);
drop function if exists public.acs_catalog_mirror_present(uuid, text[]);
drop function if exists public.acs_catalog_mirror_imageless(uuid);
drop function if exists public.acs_catalog_mirror_search_text(text, jsonb);
drop function if exists public.acs_catalog_mirror_derive();

-- As in 20261215000000_acs_catalog_mirror_totals.sql.
create or replace function public.acs_catalog_mirror_track_totals()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  deltas refcursor;
  delta record;
  locked uuid;
begin
  if tg_op = 'INSERT' then
    open deltas for
      select connection_id, product_type, availability, count(*) as change
      from new_rows group by 1, 2, 3 order by 1, 2, 3;
  elsif tg_op = 'DELETE' then
    open deltas for
      select connection_id, product_type, availability, -count(*) as change
      from old_rows group by 1, 2, 3 order by 1, 2, 3;
  else
    open deltas for
      select connection_id, product_type, availability, sum(one) as change
      from (
        select connection_id, product_type, availability, 1 as one from new_rows
        union all
        select connection_id, product_type, availability, -1 from old_rows
      ) rows
      group by 1, 2, 3 having sum(one) <> 0 order by 1, 2, 3;
  end if;

  loop
    fetch deltas into delta;
    exit when not found;
    if locked is distinct from delta.connection_id then
      locked := delta.connection_id;
      perform pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended('acs_catalog_mirror_totals:' || locked::text, 0)
      );
    end if;
    update public.acs_catalog_mirror_totals as totals
      set total = totals.total + delta.change
      where totals.connection_id = delta.connection_id
        and totals.product_type = delta.product_type
        and totals.availability = delta.availability;
    if not found and delta.change > 0 then
      insert into public.acs_catalog_mirror_totals (connection_id, product_type, availability, total)
      values (delta.connection_id, delta.product_type, delta.availability, delta.change);
    end if;
  end loop;
  close deltas;
  return null;
end;
$$;

create trigger acs_catalog_mirror_totals_insert
  after insert on public.acs_catalog_mirror
  referencing new table as new_rows
  for each statement execute function public.acs_catalog_mirror_track_totals();

create trigger acs_catalog_mirror_totals_update
  after update on public.acs_catalog_mirror
  referencing old table as old_rows new table as new_rows
  for each statement execute function public.acs_catalog_mirror_track_totals();

create trigger acs_catalog_mirror_totals_delete
  after delete on public.acs_catalog_mirror
  referencing old table as old_rows
  for each statement execute function public.acs_catalog_mirror_track_totals();

comment on table public.acs_catalog_mirror_totals is
  'Rows of acs_catalog_mirror per store, type and availability, maintained by its triggers.';

delete from public.acs_catalog_mirror_totals;
insert into public.acs_catalog_mirror_totals (connection_id, product_type, availability, total)
select connection_id, product_type, availability, count(*)
from public.acs_catalog_mirror
group by 1, 2, 3;

-- As in 20261216000100_stale_mirror_ids.sql.
create or replace function public.list_stale_mirror_ids(
  p_connection_id uuid,
  p_publish_id text,
  p_after text default '',
  p_limit integer default 20000
)
returns text[]
language sql
stable
security definer
set search_path = public
set enable_seqscan = off
as $$
  with stale as materialized (
    select acs_id, availability from public.acs_catalog_mirror
      where connection_id = p_connection_id and publish_id is null
    union all
    select acs_id, availability from public.acs_catalog_mirror
      where connection_id = p_connection_id and publish_id < p_publish_id
    union all
    select acs_id, availability from public.acs_catalog_mirror
      where connection_id = p_connection_id and publish_id > p_publish_id
  )
  select coalesce(array_agg(acs_id order by acs_id), '{}') from (
    select acs_id from stale
    where availability = 'IN_STOCK' and acs_id > p_after
    order by acs_id
    limit p_limit
  ) page;
$$;

revoke all on function public.list_stale_mirror_ids(uuid, text, text, integer) from public, anon, authenticated;
grant execute on function public.list_stale_mirror_ids(uuid, text, text, integer) to service_role;

-- As in the migration: every store's copy is re-checked against ACS before anything trusts it again,
-- since the code for the other shape may still be running.
update public.acs_catalog_mirror_state set complete_at = null, updated_at = now();

analyze public.acs_catalog_mirror;
