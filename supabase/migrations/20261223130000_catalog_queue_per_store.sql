-- Each store's products taken off the publishing queue on their own, so a store publishes at its own
-- Google project's speed instead of waiting behind another store's whole catalog. One shared queue
-- still holds every store's work; these read it one store at a time. See
-- Documentation/Scalability/ACS_PER_STORE_PROJECTS.md.

create index if not exists q_catalog_enrichment_connection_idx
  on pgmq.q_catalog_enrichment ((message ->> 'connectionId'), msg_id);

-- Claims up to qty of one store's waiting messages, oldest first, the way pgmq.read claims from the
-- whole queue: hidden from every other reader for visibility_seconds, read count up by one.
create or replace function public.catalog_queue_read_for_connection(
  p_connection_id uuid,
  qty integer,
  visibility_seconds integer
)
returns table (msg_id bigint, read_ct integer, message jsonb)
language sql
security definer
set search_path = public, pgmq, extensions
as $$
  with picked as (
    select q.msg_id
    from pgmq.q_catalog_enrichment q
    where q.message ->> 'connectionId' = p_connection_id::text
      and q.vt <= clock_timestamp()
    order by q.msg_id
    limit qty
    for update skip locked
  )
  update pgmq.q_catalog_enrichment q
  set vt = clock_timestamp() + make_interval(secs => visibility_seconds),
      read_ct = q.read_ct + 1
  from picked
  where q.msg_id = picked.msg_id
  returning q.msg_id, q.read_ct, q.message;
$$;

-- The stores with messages waiting to be claimed now, and how many each.
create or replace function public.catalog_queue_waiting_connections()
returns table (connection_id text, waiting bigint)
language sql
stable
security definer
set search_path = public, pgmq, extensions
as $$
  select q.message ->> 'connectionId', count(*)
  from pgmq.q_catalog_enrichment q
  where q.vt <= clock_timestamp()
  group by 1;
$$;

revoke all on function public.catalog_queue_read_for_connection(uuid, integer, integer) from public, anon, authenticated;
revoke all on function public.catalog_queue_waiting_connections() from public, anon, authenticated;
grant execute on function public.catalog_queue_read_for_connection(uuid, integer, integer) to service_role;
grant execute on function public.catalog_queue_waiting_connections() to service_role;
