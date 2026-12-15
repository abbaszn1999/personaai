-- Step 5's search box matches `haystack ILIKE '%term%'`. Without an index that reads all of a
-- store's rows (534,000 for a 54,000-product store) and every search timed out after 8 s, even with
-- one merchant searching. A trigram index answers substring matches directly.
create extension if not exists pg_trgm with schema extensions;

-- Built concurrently in production (no write lock); `if not exists` keeps this replayable.
create index concurrently if not exists acs_catalog_mirror_haystack_trgm_idx
  on public.acs_catalog_mirror using gin (haystack extensions.gin_trgm_ops);
