-- Every store's hourly sync reads only what changed (and everything once a day), after 72 hours side by side
-- with the full read on all 4 stores: nothing missed, nothing extra, nothing different, including 1,294
-- changes on MoustacheGroup (Documentation/Scalability/CATALOG_SYNC.md, the 21 December review).
--
-- Way back, every store: update public.catalog_sync_state set mode = 'full';
-- and alter table public.catalog_sync_state alter column mode set default 'compare';

alter table public.catalog_sync_state alter column mode set default 'quick';

update public.catalog_sync_state set mode = 'quick', updated_at = now() where mode = 'compare';
