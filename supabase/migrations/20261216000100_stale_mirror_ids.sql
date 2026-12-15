-- The in-stock documents of one store that a publish did not write: what is taken out of stock after it.
--
-- Asked as "not this publish", the query read every row of the store to find the few that are left
-- over, and on a store of 54,000 products it hit the statement timeout; the app then fell back to
-- listing the whole shared Google catalog. Asked as "before, after or without", it goes straight to
-- those rows through (connection_id, publish_id). Returned as one array a call, which the API's limit on
-- rows does not cut short.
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
-- The planner cannot know how few rows are left over and would rather read the whole table.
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
