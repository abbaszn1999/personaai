-- What the hourly sync already knows about each store, so that it can ask the store only for what changed
-- since, instead of reading every product again.
create table if not exists public.catalog_sync_state (
  connection_id uuid primary key references public.store_connections (id) on delete cascade,
  -- 'full' reads the whole selection every time. 'quick' reads what changed, and everything once a day.
  -- 'compare' reads everything as 'full' does and only notes what 'quick' would have found.
  mode text not null default 'compare' check (mode in ('full', 'compare', 'quick')),
  -- Every change the store made before this moment has been looked at.
  checked_at timestamptz,
  -- When the whole selection was last read.
  full_read_at timestamptz,
  -- The settings everything was last checked against (see sourceConfigKey). Once they change, every
  -- product has to be looked at again, changed in the store or not.
  settings_key text,
  -- The selected categories as the store last showed them (see CatalogPager.categoriesKey). A product moved
  -- into or out of one is not a change to the product, so the store would not report it.
  categories_key text,
  -- Syncs of this store that failed in a row.
  failures integer not null default 0,
  -- How the quick check did against the full reads, while in 'compare'.
  comparison jsonb,
  updated_at timestamptz not null default now()
);

comment on table public.catalog_sync_state is
  'Per store: how the hourly sync reads it and how far it has read. See src/lib/catalog/reconcile.ts.';

alter table public.catalog_sync_state enable row level security;
revoke all on table public.catalog_sync_state from public, anon, authenticated;
grant select, insert, update, delete on table public.catalog_sync_state to service_role;

-- Products whose write to Google was given up on. The store does not know about that, so it never reports
-- them as changed; the next sync looks at them again whatever the store says.
create table if not exists public.catalog_sync_rechecks (
  connection_id uuid not null references public.store_connections (id) on delete cascade,
  external_id text not null,
  created_at timestamptz not null default now(),
  primary key (connection_id, external_id)
);

comment on table public.catalog_sync_rechecks is
  'Products the next sync has to look at again although the store reports no change. See src/lib/catalog/reconcile.ts.';

alter table public.catalog_sync_rechecks enable row level security;
revoke all on table public.catalog_sync_rechecks from public, anon, authenticated;
grant select, insert, update, delete on table public.catalog_sync_rechecks to service_role;
