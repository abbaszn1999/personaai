-- The mirror of a large store (550,000 documents for 54,000 products) is too big to scan inside a
-- statement timeout. Without these, the summary counts, the path config's in-stock read and the
-- reconcile's touched/prune steps all scanned the whole table and were cancelled, so the mirror was
-- never trusted and every reader walked ACS instead, into its rate limit.
--
-- Built concurrently in production (no write lock); `if not exists` keeps this replayable.

-- Summary counts (group by type, availability) as an index-only scan, and the path config's
-- in-stock PRIMARY read in acs_id order.
create index concurrently if not exists acs_catalog_mirror_type_availability_idx
  on public.acs_catalog_mirror (connection_id, product_type, availability, acs_id);

-- Reconcile: rows written since the walk began (touched) and before it (prune).
create index concurrently if not exists acs_catalog_mirror_written_idx
  on public.acs_catalog_mirror (connection_id, written_at);
