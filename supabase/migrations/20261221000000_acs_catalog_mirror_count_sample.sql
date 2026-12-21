-- Step 5's search total, cheaper for common words.
--
-- A search matching more than 500 products is estimated from a sample of about 1,000 of the store's
-- products. The sample was picked by a hash of each product's id, which read every product of the store
-- to keep one in every N: 10,776 pages (84 MB) for a store of 54,000 products, on every search and every
-- page of it. With several merchants searching at once, those reads queued past the 8-second limit, and
-- a page whose total failed failed with it.
--
-- The same sample is now found through an index on that hash: 1,024 buckets, of which the sample takes
-- as many as hold about 1,000 products. Only the sampled products are read.

create index if not exists acs_catalog_mirror_sample_idx on public.acs_catalog_mirror
  (connection_id, (hashtext(primary_id) & 1023));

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

  -- Many products match: estimated from about 1,000 of the store's products, the hash buckets of their ids
  -- that hold that many, so that the sample spreads over the whole store and is read through its index.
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
     where p.connection_id = $1 and (hashtext(p.primary_id) & 1023) < $6',
    documents
  )
  into counted, sampled
  using p_connection_id, p_type, p_availability, p_brand_keys, p_pattern,
        least(1024, ceil(1000 * 1024.0 / greatest(store_products, 1))::integer);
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

revoke all on function public.acs_catalog_mirror_count(uuid, text, text, text[], text, integer) from public, anon, authenticated;
grant execute on function public.acs_catalog_mirror_count(uuid, text, text, text[], text, integer) to service_role;

analyze public.acs_catalog_mirror;
