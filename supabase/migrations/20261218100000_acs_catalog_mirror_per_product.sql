-- acs_catalog_mirror becomes one row per product, with its sizes inside it, instead of one row per
-- document: 534,115 rows and 2.4 GB for a store of 53,914 products before, about a tenth after.
-- Same name, same answers: every document keeps what it kept (record, availability, brand key, search
-- text, path-config document, publish stamp, write time). Released 20 December 2026; the way back is
-- supabase/way-back/20261218100000_acs_catalog_mirror_per_document.sql.
--
-- Converted in place, in this one transaction: the new shape is built under a working name from the
-- current rows, compared with them document by document, and only then takes the name. Writes wait
-- while it runs. The way back is supabase/way-back/20261218100000_acs_catalog_mirror_per_document.sql.

lock table public.acs_catalog_mirror in share row exclusive mode;

-- What one row per product relies on. Anything else stops the conversion before it changes anything.
do $$
declare
  misfits bigint;
begin
  select count(*) into misfits
  from public.acs_catalog_mirror
  where product_type not in ('PRIMARY', 'VARIANT')
     or (product_type = 'PRIMARY' and acs_id <> primary_id)
     or (product_type = 'VARIANT' and (acs_id = primary_id or split_part(acs_id, '::', 1) <> primary_id))
     or left(acs_id, 37) <> connection_id::text || '_';
  if misfits > 0 then
    raise exception 'acs_catalog_mirror: % document(s) do not fit one row per product; nothing was changed', misfits;
  end if;
end;
$$;

create table public.acs_catalog_mirror_by_product (
  connection_id uuid not null references public.store_connections(id) on delete cascade,
  -- The product's own document id. Its sizes' ids are this id, "::" and the size's own id.
  primary_id text not null,
  -- The product's own document (PRIMARY). All null while only some of its sizes are known.
  record jsonb,
  availability text,
  brand_key text,
  haystack text,
  document jsonb,
  publish_id text,
  written_at timestamptz,
  -- Its sizes (VARIANT documents) by document id, each {"r": record, "a": availability, "k": brand key,
  -- "h": search text, "p": publish id, "w": written at}.
  sizes jsonb not null default '{}'::jsonb,
  -- Kept by acs_catalog_mirror_derive() from the columns above, for the reads that look for few rows.
  first_written_at timestamptz,
  last_written_at timestamptz,
  sizes_count integer not null default 0,
  sizes_in_stock integer not null default 0,
  sizes_out_of_stock integer not null default 0,
  brand_keys text[] not null default '{}',
  -- Every document carries the product's own brand key, so counting it needs no opening of `sizes`.
  brand_uniform boolean not null default false,
  has_image boolean not null default false,
  -- The lowest and highest publish stamp among the in-stock documents ('' for none): a product whose
  -- in-stock documents all carry the latest publish has both equal to it.
  stamp_low text,
  stamp_high text
);

create or replace function public.acs_catalog_mirror_derive()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  first_size timestamptz;
  last_size timestamptz;
  sizes_other_brand boolean;
  sizes_with_image boolean;
  low_size text;
  high_size text;
  size_brands text[];
  own_in_stock boolean;
begin
  own_in_stock := new.record is not null and new.availability = 'IN_STOCK';
  select min((size.value ->> 'w')::timestamptz),
         max((size.value ->> 'w')::timestamptz),
         count(*),
         count(*) filter (where size.value ->> 'a' = 'IN_STOCK'),
         count(*) filter (where size.value ->> 'a' = 'OUT_OF_STOCK'),
         coalesce(bool_or(size.value ->> 'k' is distinct from new.brand_key), false),
         coalesce(bool_or(coalesce(size.value -> 'r' ->> 'imageUrl', '') <> ''), false),
         min(coalesce(size.value ->> 'p', '')) filter (where size.value ->> 'a' = 'IN_STOCK'),
         max(coalesce(size.value ->> 'p', '')) filter (where size.value ->> 'a' = 'IN_STOCK'),
         array_agg(distinct size.value ->> 'k') filter (where size.value ->> 'k' is not null)
    into first_size, last_size, new.sizes_count, new.sizes_in_stock, new.sizes_out_of_stock,
         sizes_other_brand, sizes_with_image, low_size, high_size, size_brands
    from pg_catalog.jsonb_each(new.sizes) as size;

  new.first_written_at := least(first_size, new.written_at);
  new.last_written_at := greatest(last_size, new.written_at);
  new.brand_keys := (
    select coalesce(array_agg(distinct key order by key), '{}')
    from pg_catalog.unnest(coalesce(size_brands, '{}') || case when new.record is not null then array[new.brand_key] else '{}' end) as key
    where key is not null
  );
  new.brand_uniform := new.record is not null and new.brand_key is not null and not sizes_other_brand;
  new.has_image := coalesce(new.record ->> 'imageUrl', '') <> '' or sizes_with_image;
  new.stamp_low := case
    when own_in_stock and low_size is not null then least(coalesce(new.publish_id, ''), low_size)
    when own_in_stock then coalesce(new.publish_id, '')
    else low_size
  end;
  new.stamp_high := case
    when own_in_stock and high_size is not null then greatest(coalesce(new.publish_id, ''), high_size)
    when own_in_stock then coalesce(new.publish_id, '')
    else high_size
  end;
  return new;
end;
$$;

revoke all on function public.acs_catalog_mirror_derive() from public, anon, authenticated;

create trigger acs_catalog_mirror_derive
  before insert or update on public.acs_catalog_mirror_by_product
  for each row execute function public.acs_catalog_mirror_derive();

-- Each product's documents are read together through the old shape's own index, in product order, so
-- that gathering them needs no sort and no hash table. Either would spill every document to temporary
-- files, and a small disk fills up: on 20 December 2026 this ran production's disk full and was undone.
set local enable_sort = off;
set local enable_hashagg = off;

insert into public.acs_catalog_mirror_by_product
  (connection_id, primary_id, record, availability, brand_key, haystack, document, publish_id, written_at, sizes)
select m.connection_id,
       m.primary_id,
       (array_agg(m.record) filter (where m.product_type = 'PRIMARY'))[1],
       (array_agg(m.availability) filter (where m.product_type = 'PRIMARY'))[1],
       (array_agg(m.brand_key) filter (where m.product_type = 'PRIMARY'))[1],
       (array_agg(m.haystack) filter (where m.product_type = 'PRIMARY'))[1],
       (array_agg(m.document) filter (where m.product_type = 'PRIMARY'))[1],
       (array_agg(m.publish_id) filter (where m.product_type = 'PRIMARY'))[1],
       (array_agg(m.written_at) filter (where m.product_type = 'PRIMARY'))[1],
       coalesce(
         jsonb_object_agg(
           m.acs_id,
           jsonb_build_object('r', m.record, 'a', m.availability, 'k', m.brand_key, 'h', m.haystack,
                              'p', m.publish_id, 'w', m.written_at)
         ) filter (where m.product_type = 'VARIANT'),
         '{}'::jsonb
       )
from public.acs_catalog_mirror m
group by m.connection_id, m.primary_id;

set local enable_sort = on;
set local enable_hashagg = on;

-- Every document, read back out of the new shape, against the rows it was built from. Each document is
-- reduced to a fingerprint of all its fields, and each side to the number of its documents and two sums
-- of their fingerprints, which match only when the two sides hold the same documents. One pass over each
-- side, with nothing kept on disk.
do $$
declare
  old_side record;
  new_side record;
begin
  select count(*) as documents,
         sum(('x' || substr(fingerprint, 1, 15))::bit(60)::bigint::numeric) as low,
         sum(('x' || substr(fingerprint, 16, 15))::bit(60)::bigint::numeric) as high
    into old_side
  from (
    select md5(row(acs_id, connection_id, primary_id, product_type, availability, brand_key, haystack, record,
                   document, publish_id, written_at)::text) as fingerprint
    from public.acs_catalog_mirror
  ) old_documents;

  select count(*) as documents,
         sum(('x' || substr(fingerprint, 1, 15))::bit(60)::bigint::numeric) as low,
         sum(('x' || substr(fingerprint, 16, 15))::bit(60)::bigint::numeric) as high
    into new_side
  from (
    select md5(row(p.primary_id, p.connection_id, p.primary_id, 'PRIMARY'::text, p.availability, p.brand_key,
                   p.haystack, p.record, p.document, p.publish_id, p.written_at)::text) as fingerprint
    from public.acs_catalog_mirror_by_product p
    where p.record is not null
    union all
    select md5(row(size.key, p.connection_id, p.primary_id, 'VARIANT'::text, size.value ->> 'a', size.value ->> 'k',
                   size.value ->> 'h', size.value -> 'r', null::jsonb, size.value ->> 'p',
                   (size.value ->> 'w')::timestamptz)::text)
    from public.acs_catalog_mirror_by_product p
    cross join lateral jsonb_each(p.sizes) as size
  ) new_documents;

  if old_side.documents <> new_side.documents or old_side.low <> new_side.low or old_side.high <> new_side.high then
    raise exception 'acs_catalog_mirror: the % old and % new documents differ after conversion; nothing was changed',
      old_side.documents, new_side.documents;
  end if;
end;
$$;

-- The swap. Its indexes and totals triggers go with the old shape.
drop table public.acs_catalog_mirror;
alter table public.acs_catalog_mirror_by_product rename to acs_catalog_mirror;
alter table public.acs_catalog_mirror
  rename constraint acs_catalog_mirror_by_product_connection_id_fkey to acs_catalog_mirror_connection_id_fkey;
alter table public.acs_catalog_mirror add constraint acs_catalog_mirror_pkey primary key (connection_id, primary_id);

alter table public.acs_catalog_mirror enable row level security;
-- Only the server reaches the copy (with the secret key). The public roles had privileges they never
-- used: row security, with no policy, already hid every row from them.
revoke all on table public.acs_catalog_mirror from public, anon, authenticated;
grant all on table public.acs_catalog_mirror to service_role;

-- The end of a walk drops what was written before it began; a row left with nothing is deleted.
create index acs_catalog_mirror_first_written_idx on public.acs_catalog_mirror (connection_id, first_written_at);
-- After a publish: the products holding an in-stock document that carries another publish's stamp.
create index acs_catalog_mirror_stamp_low_idx on public.acs_catalog_mirror (connection_id, stamp_low);
create index acs_catalog_mirror_stamp_high_idx on public.acs_catalog_mirror (connection_id, stamp_high);
-- Step 5's "Out of stock" filter, and the image clean-up: few products each.
create index acs_catalog_mirror_out_of_stock_idx on public.acs_catalog_mirror (connection_id, primary_id)
  where (record is not null and availability = 'OUT_OF_STOCK') or sizes_out_of_stock > 0;
create index acs_catalog_mirror_imageless_idx on public.acs_catalog_mirror (connection_id, primary_id)
  where not has_image;
-- Step 5's brand filter.
create index acs_catalog_mirror_brand_keys_idx on public.acs_catalog_mirror using gin (brand_keys);

-- Step 5's search, over every document's search text at once. A newline joins them, which no search
-- contains, so a match is always inside one document's text.
create or replace function public.acs_catalog_mirror_search_text(p_haystack text, p_sizes jsonb)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select concat_ws(E'\n', p_haystack, (select string_agg(size.value ->> 'h', E'\n') from pg_catalog.jsonb_each(p_sizes) as size));
$$;

create index acs_catalog_mirror_search_idx on public.acs_catalog_mirror
  using gin (public.acs_catalog_mirror_search_text(haystack, sizes) extensions.gin_trgm_ops);

-- Documents per type and availability, counted as before: a product's own record as PRIMARY, each size
-- as VARIANT. Once per statement.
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
      select connection_id, product_type, availability, sum(n) as change
      from (
        select r.connection_id, 'PRIMARY' as product_type, r.availability, 1 as n
        from new_rows r where r.record is not null
        union all
        select r.connection_id, 'VARIANT', size.value ->> 'a', 1
        from new_rows r cross join lateral pg_catalog.jsonb_each(r.sizes) as size
      ) documents
      group by 1, 2, 3 order by 1, 2, 3;
  elsif tg_op = 'DELETE' then
    open deltas for
      select connection_id, product_type, availability, -sum(n) as change
      from (
        select r.connection_id, 'PRIMARY' as product_type, r.availability, 1 as n
        from old_rows r where r.record is not null
        union all
        select r.connection_id, 'VARIANT', size.value ->> 'a', 1
        from old_rows r cross join lateral pg_catalog.jsonb_each(r.sizes) as size
      ) documents
      group by 1, 2, 3 order by 1, 2, 3;
  else
    open deltas for
      select connection_id, product_type, availability, sum(n) as change
      from (
        select r.connection_id, 'PRIMARY' as product_type, r.availability, 1 as n
        from new_rows r where r.record is not null
        union all
        select r.connection_id, 'VARIANT', size.value ->> 'a', 1
        from new_rows r cross join lateral pg_catalog.jsonb_each(r.sizes) as size
        union all
        select r.connection_id, 'PRIMARY', r.availability, -1
        from old_rows r where r.record is not null
        union all
        select r.connection_id, 'VARIANT', size.value ->> 'a', -1
        from old_rows r cross join lateral pg_catalog.jsonb_each(r.sizes) as size
      ) documents
      group by 1, 2, 3 having sum(n) <> 0 order by 1, 2, 3;
  end if;

  loop
    fetch deltas into delta;
    exit when not found;
    -- One lock per store, as before, so two writes never wait on each other's totals.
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
  'Documents in acs_catalog_mirror (each product''s own and each of its sizes) per store, type and availability, maintained by its triggers.';

-- Counted afresh from the new rows: the same numbers as before, with nothing written meanwhile.
delete from public.acs_catalog_mirror_totals;
insert into public.acs_catalog_mirror_totals (connection_id, product_type, availability, total)
select connection_id, product_type, availability, count(*)
from (
  select connection_id, 'PRIMARY' as product_type, availability from public.acs_catalog_mirror where record is not null
  union all
  select p.connection_id, 'VARIANT', size.value ->> 'a'
  from public.acs_catalog_mirror p cross join lateral jsonb_each(p.sizes) as size
) documents
group by 1, 2, 3;

-- Writes documents as ACS now holds them: a product's own record into its row's columns, its sizes into
-- `sizes`. p_docs: [{"c": store, "i": document id, "pi": product id, "t": "PRIMARY" or "VARIANT",
-- "a": availability, "k": brand key, "h": search text, "r": record, "d": path-config document,
-- "p": publish id, "w": written at}].
--
-- With p_keep_since, a document already written at or after it is left as it is: how a walk that began
-- then keeps from overwriting what was written while it ran. Products are written in id order, so two
-- writes that share products lock them in the same order.
create or replace function public.acs_catalog_mirror_write(p_docs jsonb, p_keep_since timestamptz default null)
returns void
language sql
security definer
set search_path = public
as $$
  with docs as (
    select (doc ->> 'c')::uuid as connection_id, doc ->> 'i' as acs_id, doc ->> 'pi' as primary_id,
           doc ->> 't' = 'PRIMARY' as own, doc, ord
    from jsonb_array_elements(p_docs) with ordinality as listed(doc, ord)
  ),
  products as (
    select connection_id, primary_id,
           -- The same document twice in one call: the later one, as an upsert of both would leave.
           (array_agg(doc order by ord desc) filter (where own))[1] as mine,
           coalesce(
             jsonb_object_agg(
               acs_id,
               jsonb_build_object('r', doc -> 'r', 'a', doc -> 'a', 'k', doc -> 'k', 'h', doc -> 'h',
                                  'p', doc -> 'p', 'w', doc -> 'w')
               order by ord
             ) filter (where not own),
             '{}'::jsonb
           ) as sizes
    from docs
    group by connection_id, primary_id
  )
  insert into acs_catalog_mirror as product
    (connection_id, primary_id, record, availability, brand_key, haystack, document, publish_id, written_at, sizes)
  select connection_id, primary_id, nullif(mine -> 'r', 'null'::jsonb), mine ->> 'a', mine ->> 'k', mine ->> 'h',
         nullif(mine -> 'd', 'null'::jsonb), mine ->> 'p', (mine ->> 'w')::timestamptz, sizes
  from products
  order by connection_id, primary_id
  on conflict (connection_id, primary_id) do update set
    record = case when excluded.written_at is not null
                   and (p_keep_since is null or product.written_at is null or product.written_at < p_keep_since)
                  then excluded.record else product.record end,
    availability = case when excluded.written_at is not null
                         and (p_keep_since is null or product.written_at is null or product.written_at < p_keep_since)
                        then excluded.availability else product.availability end,
    brand_key = case when excluded.written_at is not null
                      and (p_keep_since is null or product.written_at is null or product.written_at < p_keep_since)
                     then excluded.brand_key else product.brand_key end,
    haystack = case when excluded.written_at is not null
                     and (p_keep_since is null or product.written_at is null or product.written_at < p_keep_since)
                    then excluded.haystack else product.haystack end,
    document = case when excluded.written_at is not null
                     and (p_keep_since is null or product.written_at is null or product.written_at < p_keep_since)
                    then excluded.document else product.document end,
    publish_id = case when excluded.written_at is not null
                       and (p_keep_since is null or product.written_at is null or product.written_at < p_keep_since)
                      then excluded.publish_id else product.publish_id end,
    written_at = case when excluded.written_at is not null
                       and (p_keep_since is null or product.written_at is null or product.written_at < p_keep_since)
                      then excluded.written_at else product.written_at end,
    sizes = product.sizes || coalesce((
      select jsonb_object_agg(size.key, size.value)
      from jsonb_each(excluded.sizes) as size
      where p_keep_since is null
         or product.sizes -> size.key is null
         or (product.sizes -> size.key ->> 'w')::timestamptz < p_keep_since
    ), '{}'::jsonb);
$$;

-- After an availability patch of one document, a product's own or one of its sizes.
create or replace function public.acs_catalog_mirror_set_availability(
  p_connection_id uuid,
  p_acs_id text,
  p_availability text,
  p_written_at timestamptz
)
returns void
language sql
security definer
set search_path = public
as $$
  update acs_catalog_mirror set
    availability = case when primary_id = p_acs_id and record is not null then p_availability else availability end,
    written_at = case when primary_id = p_acs_id and record is not null then p_written_at else written_at end,
    sizes = case when sizes ? p_acs_id
                 then jsonb_set(sizes, array[p_acs_id], (sizes -> p_acs_id) || jsonb_build_object('a', p_availability, 'w', p_written_at))
                 else sizes end
  where connection_id = p_connection_id and primary_id = split_part(p_acs_id, '::', 1)
    and ((primary_id = p_acs_id and record is not null) or sizes ? p_acs_id);
$$;

-- After a delete of one document. A product left with nothing is deleted.
create or replace function public.acs_catalog_mirror_delete(p_connection_id uuid, p_acs_id text)
returns void
language sql
security definer
set search_path = public
as $$
  update acs_catalog_mirror set
    record = case when primary_id = p_acs_id then null else record end,
    availability = case when primary_id = p_acs_id then null else availability end,
    brand_key = case when primary_id = p_acs_id then null else brand_key end,
    haystack = case when primary_id = p_acs_id then null else haystack end,
    document = case when primary_id = p_acs_id then null else document end,
    publish_id = case when primary_id = p_acs_id then null else publish_id end,
    written_at = case when primary_id = p_acs_id then null else written_at end,
    sizes = sizes - p_acs_id
  where connection_id = p_connection_id and primary_id = split_part(p_acs_id, '::', 1)
    and ((primary_id = p_acs_id and record is not null) or sizes ? p_acs_id);

  delete from acs_catalog_mirror
  where connection_id = p_connection_id and primary_id = split_part(p_acs_id, '::', 1)
    and first_written_at is null;
$$;

-- The end of a walk that began at p_before: drops every document written before it, which the walk did
-- not see and nothing wrote since. Its products are locked in id order first, the order writes lock them
-- in, so a prune and a write that share products never wait on each other in a circle (a deadlock, which
-- the database would end by failing one of them).
create or replace function public.acs_catalog_mirror_prune(p_connection_id uuid, p_before timestamptz)
returns void
language sql
security definer
set search_path = public
as $$
  with locked as materialized (
    select primary_id
    from acs_catalog_mirror
    where connection_id = p_connection_id and first_written_at < p_before
    order by primary_id
    for update
  )
  update acs_catalog_mirror as product set
    record = case when product.written_at < p_before then null else product.record end,
    availability = case when product.written_at < p_before then null else product.availability end,
    brand_key = case when product.written_at < p_before then null else product.brand_key end,
    haystack = case when product.written_at < p_before then null else product.haystack end,
    document = case when product.written_at < p_before then null else product.document end,
    publish_id = case when product.written_at < p_before then null else product.publish_id end,
    written_at = case when product.written_at < p_before then null else product.written_at end,
    sizes = coalesce((
      select jsonb_object_agg(size.key, size.value)
      from jsonb_each(product.sizes) as size
      where (size.value ->> 'w')::timestamptz >= p_before
    ), '{}'::jsonb)
  from locked
  where product.connection_id = p_connection_id and product.primary_id = locked.primary_id
    and product.first_written_at < p_before;

  delete from acs_catalog_mirror where connection_id = p_connection_id and first_written_at is null;
$$;

-- One Step 5 page: the documents of one store in the order the table lists them (each product, then its
-- sizes by id), filtered document by document, starting after a cursor or at an offset. Built per call
-- so that each filter reaches the index made for it.
create or replace function public.acs_catalog_mirror_page(
  p_connection_id uuid,
  p_type text,
  p_availability text,
  p_brand_keys text[],
  p_pattern text,
  p_after_primary text,
  p_after_type text,
  p_after_id text,
  p_offset integer,
  p_limit integer
)
returns table (acs_id text, primary_id text, product_type text, record jsonb, availability text)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  products text := 'p.connection_id = $1';
  documents text := 'true';
begin
  -- Products that cannot hold a matching document are left without opening their sizes.
  if p_type = 'PRIMARY' then
    products := products || ' and p.record is not null';
    documents := documents || ' and d.product_type = $2';
  elsif p_type = 'VARIANT' then
    products := products || ' and p.sizes_count > 0';
    documents := documents || ' and d.product_type = $2';
  end if;
  if p_availability = 'OUT_OF_STOCK' then
    products := products || ' and ((p.record is not null and p.availability = ''OUT_OF_STOCK'') or p.sizes_out_of_stock > 0)';
  elsif p_availability = 'IN_STOCK' then
    products := products || ' and ((p.record is not null and p.availability = ''IN_STOCK'') or p.sizes_in_stock > 0)';
  end if;
  if p_availability is not null then
    documents := documents || ' and d.availability = $3';
  end if;
  if p_brand_keys is not null then
    products := products || ' and p.brand_keys && $4';
    documents := documents || ' and d.brand_key = any($4)';
  end if;
  if p_pattern is not null then
    -- Without three letters or digits in a row the pattern gives the trigram index nothing to look up,
    -- and the index would hand every product of every store over to be checked. Such a search reads
    -- this store's products instead: the same condition, written so that the index is not used.
    products := products || case when p_pattern ~ '[[:alnum:]]{3}'
      then ' and acs_catalog_mirror_search_text(p.haystack, p.sizes) ilike $5'
      else ' and (acs_catalog_mirror_search_text(p.haystack, p.sizes) || '''') ilike $5' end;
    documents := documents || ' and d.haystack ilike $5';
  end if;
  if p_after_primary is not null then
    products := products || ' and p.primary_id >= $6';
    documents := documents || ' and (p.primary_id, d.product_type, d.acs_id) > ($6, $7, $8)';
  end if;

  return query execute format(
    'select d.acs_id, p.primary_id, d.product_type, d.record, d.availability
     from acs_catalog_mirror p
     cross join lateral (
       select p.primary_id as acs_id, ''PRIMARY''::text as product_type, p.record, p.availability, p.brand_key, p.haystack
       where p.record is not null
       union all
       select size.key, ''VARIANT'', size.value -> ''r'', size.value ->> ''a'', size.value ->> ''k'', size.value ->> ''h''
       from jsonb_each(p.sizes) as size
     ) d
     where %s and %s
     order by p.primary_id, d.product_type, d.acs_id
     offset $9 limit $10',
    products, documents
  )
  using p_connection_id, p_type, p_availability, p_brand_keys, p_pattern, p_after_primary, p_after_type,
        p_after_id, p_offset, p_limit;
end;
$$;

-- How many documents a Step 5 search or brand filter matches: {"count": n, "exact": true or false}.
-- Exact for a brand filter, and for a search matching up to p_exact_up_to products; past that an
-- estimate from a sample of the store, as the old copy's search total was an estimate too.
create or replace function public.acs_catalog_mirror_count(
  p_connection_id uuid,
  p_type text,
  p_availability text,
  p_brand_keys text[],
  p_pattern text,
  p_exact_up_to integer
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  products text := 'p.connection_id = $1';
  documents text := 'true';
  matched bigint;
  counted bigint;
  sampled bigint;
  store_products bigint;
begin
  if p_type = 'PRIMARY' then
    products := products || ' and p.record is not null';
    documents := documents || ' and d.product_type = $2';
  elsif p_type = 'VARIANT' then
    products := products || ' and p.sizes_count > 0';
    documents := documents || ' and d.product_type = $2';
  end if;
  if p_availability = 'OUT_OF_STOCK' then
    products := products || ' and ((p.record is not null and p.availability = ''OUT_OF_STOCK'') or p.sizes_out_of_stock > 0)';
  elsif p_availability = 'IN_STOCK' then
    products := products || ' and ((p.record is not null and p.availability = ''IN_STOCK'') or p.sizes_in_stock > 0)';
  end if;
  if p_availability is not null then
    documents := documents || ' and d.availability = $3';
  end if;
  if p_brand_keys is not null then
    products := products || ' and p.brand_keys && $4';
    documents := documents || ' and d.brand_key = any($4)';
  end if;

  if p_pattern is null then
    -- A brand filter: products whose every document carries the product's brand are counted from their
    -- columns; the rest document by document.
    execute format(
      'select coalesce(sum(
         case when p.brand_uniform and p.brand_key = any($4) then
           (case when ($2 is null or $2 = ''PRIMARY'') and ($3 is null or p.availability = $3) then 1 else 0 end)
           + (case when $2 is null or $2 = ''VARIANT'' then
                case when $3 = ''IN_STOCK'' then p.sizes_in_stock
                     when $3 = ''OUT_OF_STOCK'' then p.sizes_out_of_stock
                     else p.sizes_count end
              else 0 end)
         else (
           select count(*)
           from (
             select p.primary_id as acs_id, ''PRIMARY''::text as product_type, p.availability, p.brand_key
             where p.record is not null
             union all
             select size.key, ''VARIANT'', size.value ->> ''a'', size.value ->> ''k''
             from jsonb_each(p.sizes) as size
           ) d
           where %s
         ) end
       ), 0)
       from acs_catalog_mirror p
       where %s',
      documents, products
    )
    into counted
    using p_connection_id, p_type, p_availability, p_brand_keys;
    return jsonb_build_object('count', counted, 'exact', true);
  end if;

  -- As in acs_catalog_mirror_page: a pattern the trigram index cannot use reads this store's products.
  products := products || case when p_pattern ~ '[[:alnum:]]{3}'
    then ' and acs_catalog_mirror_search_text(p.haystack, p.sizes) ilike $5'
    else ' and (acs_catalog_mirror_search_text(p.haystack, p.sizes) || '''') ilike $5' end;
  documents := documents || ' and d.haystack ilike $5';
  -- One pass over at most one product more than is counted exactly, each with its matching documents. A
  -- search whose words are too short for the index reads the whole store here, so it reads it only once.
  execute format(
    'select count(*), coalesce(sum(m.documents), 0)
     from (
       select (
         select count(*)
         from (
           select p.primary_id as acs_id, ''PRIMARY''::text as product_type, p.availability, p.brand_key, p.haystack
           where p.record is not null
           union all
           select size.key, ''VARIANT'', size.value ->> ''a'', size.value ->> ''k'', size.value ->> ''h''
           from jsonb_each(p.sizes) as size
         ) d
         where %s
       ) as documents
       from acs_catalog_mirror p
       where %s
       limit $6 + 1
     ) m',
    documents, products
  )
  into matched, counted
  using p_connection_id, p_type, p_availability, p_brand_keys, p_pattern, p_exact_up_to;
  if matched <= p_exact_up_to then
    return jsonb_build_object('count', counted, 'exact', true);
  end if;

  -- Many products match: estimated from about 1,000 of the store's products, every so many by a hash of
  -- their id so that the sample spreads over the whole store, counting their matching documents.
  select count(*) into store_products from acs_catalog_mirror c where c.connection_id = p_connection_id;
  execute format(
    'select coalesce(sum((
       select count(*)
       from (
         select p.primary_id as acs_id, ''PRIMARY''::text as product_type, p.availability, p.brand_key, p.haystack
         where p.record is not null
         union all
         select size.key, ''VARIANT'', size.value ->> ''a'', size.value ->> ''k'', size.value ->> ''h''
         from jsonb_each(p.sizes) as size
       ) d
       where %s
     )), 0), count(*)
     from acs_catalog_mirror p
     where p.connection_id = $1 and (hashtext(p.primary_id) & 2147483647) %% $6 = 0',
    documents
  )
  into counted, sampled
  using p_connection_id, p_type, p_availability, p_brand_keys, p_pattern, greatest(store_products / 1000, 1);
  -- Never more than the store holds of this type and availability.
  select coalesce(sum(t.total), 0) into matched
  from acs_catalog_mirror_totals t
  where t.connection_id = p_connection_id
    and (p_type is null or t.product_type = p_type)
    and (p_availability is null or t.availability = p_availability);
  return jsonb_build_object(
    'count', least(round(counted::numeric / greatest(sampled, 1) * store_products), matched),
    'exact', false
  );
end;
$$;

-- Which of these documents the store's copy holds. Returned as one array, which the API's limit on rows
-- does not cut short.
create or replace function public.acs_catalog_mirror_present(p_connection_id uuid, p_ids text[])
returns text[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(array_agg(id order by id), '{}')
  from unnest(p_ids) as id
  where exists (
    select 1 from acs_catalog_mirror p
    where p.connection_id = p_connection_id
      and p.primary_id = split_part(id, '::', 1)
      and ((id = p.primary_id and p.record is not null) or p.sizes ? id)
  );
$$;

-- Every document of the store's products that have no image on any document, each product's own first.
create or replace function public.acs_catalog_mirror_imageless(p_connection_id uuid)
returns text[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(array_agg(d.acs_id order by p.primary_id, d.product_type, d.acs_id), '{}')
  from acs_catalog_mirror p
  cross join lateral (
    select p.primary_id as acs_id, 'PRIMARY'::text as product_type where p.record is not null
    union all
    select size.key, 'VARIANT' from jsonb_each(p.sizes) as size
  ) d
  where p.connection_id = p_connection_id and not p.has_image;
$$;

-- The in-stock documents of one store that a publish did not write: what is taken out of stock after it.
-- Same answer as before: a document with no stamp is stale too. Found through the products whose lowest
-- or highest in-stock stamp is not this publish's.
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
-- The planner cannot know how few products are left over and would rather read the whole store.
set enable_seqscan = off
as $$
  select coalesce(array_agg(page.acs_id order by page.acs_id), '{}')
  from (
    select d.acs_id
    from acs_catalog_mirror p
    cross join lateral (
      select p.primary_id as acs_id
      where p.record is not null and p.availability = 'IN_STOCK' and coalesce(p.publish_id, '') <> p_publish_id
      union all
      select size.key
      from jsonb_each(p.sizes) as size
      where size.value ->> 'a' = 'IN_STOCK' and coalesce(size.value ->> 'p', '') <> p_publish_id
    ) d
    where p.connection_id = p_connection_id
      and (p.stamp_low < p_publish_id or p.stamp_high > p_publish_id)
      and d.acs_id > p_after
    order by d.acs_id
    limit p_limit
  ) page;
$$;

revoke all on function public.acs_catalog_mirror_search_text(text, jsonb) from public, anon, authenticated;
revoke all on function public.acs_catalog_mirror_write(jsonb, timestamptz) from public, anon, authenticated;
revoke all on function public.acs_catalog_mirror_set_availability(uuid, text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.acs_catalog_mirror_delete(uuid, text) from public, anon, authenticated;
revoke all on function public.acs_catalog_mirror_prune(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.acs_catalog_mirror_page(uuid, text, text, text[], text, text, text, text, integer, integer) from public, anon, authenticated;
revoke all on function public.acs_catalog_mirror_count(uuid, text, text, text[], text, integer) from public, anon, authenticated;
revoke all on function public.acs_catalog_mirror_present(uuid, text[]) from public, anon, authenticated;
revoke all on function public.acs_catalog_mirror_imageless(uuid) from public, anon, authenticated;
revoke all on function public.list_stale_mirror_ids(uuid, text, text, integer) from public, anon, authenticated;
grant execute on function public.acs_catalog_mirror_search_text(text, jsonb) to service_role;
grant execute on function public.acs_catalog_mirror_write(jsonb, timestamptz) to service_role;
grant execute on function public.acs_catalog_mirror_set_availability(uuid, text, text, timestamptz) to service_role;
grant execute on function public.acs_catalog_mirror_delete(uuid, text) to service_role;
grant execute on function public.acs_catalog_mirror_prune(uuid, timestamptz) to service_role;
grant execute on function public.acs_catalog_mirror_page(uuid, text, text, text[], text, text, text, text, integer, integer) to service_role;
grant execute on function public.acs_catalog_mirror_count(uuid, text, text, text[], text, integer) to service_role;
grant execute on function public.acs_catalog_mirror_present(uuid, text[]) to service_role;
grant execute on function public.acs_catalog_mirror_imageless(uuid) to service_role;
grant execute on function public.list_stale_mirror_ids(uuid, text, text, integer) to service_role;

-- Every store's copy is re-checked against ACS before anything trusts it again. Until the code for this
-- shape is live, the code from before meets it, and its writes to the copy fail; a copy still trusted
-- would then be read without them (after a publish, it would list freshly published documents as stale).
-- Untrusted, a copy is shown in Step 5 as updating, the readers that act on it (the agent's summary, the
-- clean-ups) turn to ACS, and the repair job brings it up to date once the new code runs it.
update public.acs_catalog_mirror_state set complete_at = null, updated_at = now();

analyze public.acs_catalog_mirror;
