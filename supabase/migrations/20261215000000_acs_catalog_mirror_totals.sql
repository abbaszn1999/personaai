-- Step 5 shows how many documents a store has per type and availability, and takes its page totals
-- from them. Counting them read the whole store on every page (534,000 rows for 54,000 products) and
-- was the first thing to time out with several large stores. They are now kept as rows are written:
-- every write to the mirror adjusts its store's totals in the same transaction, so they are exact.
create table if not exists public.acs_catalog_mirror_totals (
  connection_id uuid not null references public.store_connections(id) on delete cascade,
  product_type text not null,
  availability text not null,
  total bigint not null default 0,
  primary key (connection_id, product_type, availability)
);

comment on table public.acs_catalog_mirror_totals is
  'Rows of acs_catalog_mirror per store, type and availability, maintained by its triggers.';

alter table public.acs_catalog_mirror_totals enable row level security;
revoke all on table public.acs_catalog_mirror_totals from public, anon, authenticated;
grant select on table public.acs_catalog_mirror_totals to service_role;

-- Once per statement, not per row: a 500-row upsert adjusts a handful of totals. Rewriting a row
-- without changing its type or availability (most of a publish or a repair) adjusts none.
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
    -- An upsert fires the insert and the update trigger in turn; one lock per store keeps two
    -- upserts from each holding a total the other waits for.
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
    -- Nothing to lower means the store itself is being deleted and its totals already are.
    if not found and delta.change > 0 then
      insert into public.acs_catalog_mirror_totals (connection_id, product_type, availability, total)
      values (delta.connection_id, delta.product_type, delta.availability, delta.change);
    end if;
  end loop;
  close deltas;
  return null;
end;
$$;

revoke all on function public.acs_catalog_mirror_track_totals() from public, anon, authenticated;

-- No write may land between the first count and the triggers that keep it.
lock table public.acs_catalog_mirror in share row exclusive mode;

create or replace trigger acs_catalog_mirror_totals_insert
  after insert on public.acs_catalog_mirror
  referencing new table as new_rows
  for each statement execute function public.acs_catalog_mirror_track_totals();

create or replace trigger acs_catalog_mirror_totals_update
  after update on public.acs_catalog_mirror
  referencing old table as old_rows new table as new_rows
  for each statement execute function public.acs_catalog_mirror_track_totals();

create or replace trigger acs_catalog_mirror_totals_delete
  after delete on public.acs_catalog_mirror
  referencing old table as old_rows
  for each statement execute function public.acs_catalog_mirror_track_totals();

delete from public.acs_catalog_mirror_totals;
insert into public.acs_catalog_mirror_totals (connection_id, product_type, availability, total)
select connection_id, product_type, availability, count(*)
from public.acs_catalog_mirror
group by 1, 2, 3;

-- Same answer as before, read from the totals.
create or replace function public.acs_catalog_mirror_counts(p_connection_id uuid)
returns table (product_type text, availability text, total bigint)
language sql
stable
security definer
set search_path = public
as $$
  select product_type, availability, total
  from public.acs_catalog_mirror_totals
  where connection_id = p_connection_id and total > 0;
$$;
