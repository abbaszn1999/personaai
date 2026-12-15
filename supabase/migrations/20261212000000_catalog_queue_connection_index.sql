-- The publish worker asks, after every batch, how many messages each publishing store still has
-- queued (catalog_queue_depth_for_connection), and "Start from scratch" deletes one store's
-- messages (catalog_queue_purge_connection). Both filter on message ->> 'connectionId', which
-- without an index reads every queued message in full (about 13 KB each, out of line), so the
-- check slowed with every store publishing at once: 0.76 s per store at 20,000 messages, after
-- every batch. Indexed, it reads only the store's own entries.
--
-- Built concurrently in production (no lock on the queue); `if not exists` keeps it replayable.
create index concurrently if not exists q_catalog_enrichment_connection_idx
  on pgmq.q_catalog_enrichment ((message ->> 'connectionId'));
