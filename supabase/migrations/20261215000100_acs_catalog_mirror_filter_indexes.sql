-- Step 5's stock and brand filters read rows in table order until a page is full. When few rows
-- match, that is the whole store: "Out of stock" took 8.9 s and "no brand" 7.3 s on a store with
-- 534,000 rows, at the 8 s statement timeout. These find the few directly. Both columns repeat, so
-- the indexes stay small (about 12 MB for that store).
--
-- Built concurrently in production (no write lock); `if not exists` keeps this replayable.
create index concurrently if not exists acs_catalog_mirror_availability_idx
  on public.acs_catalog_mirror (connection_id, availability);

create index concurrently if not exists acs_catalog_mirror_brand_idx
  on public.acs_catalog_mirror (connection_id, brand_key);
