# The hourly catalog sync

What keeps Google's copy of a store's products right when a store notification (webhook) was lost. Code:
`src/lib/catalog/reconcile.ts`. It runs every hour as the `store-sync` job, one store at a time.

## Two ways to read a store

**Everything.** Every product in the selected categories is read from the store and compared with what was
last written (`catalog_source_hashes`). Only the products that differ are written. This is how every store was
read until December 2026: about 10 minutes and some 1,200 store requests for a store of 54,000 products,
every hour, even when nothing changed.

**Changes.** The store is asked which products changed since the last check (half an hour of overlap, since
a store's search can lag behind its products), and only those are read and compared the same way. Seconds
instead of minutes. Two more questions go with it:

- products whose write to Google was given up on (`catalog_sync_rechecks`), which the store knows nothing
  about, are read again;
- the selected categories themselves are checked (below).

Everything is read instead, even in the quick mode, when:

| Why (`why` in the log) | |
|---|---|
| `daily` | Once every 24 hours, for whatever the store does not count as a change |
| `settings changed` | The merchant's settings, the published version or the selection changed: every product is written differently |
| `categories changed` | A selected collection was edited (below) |
| `categories unread` | The store did not answer about its collections |
| `failed` | The last sync of the store failed: what it did not look at is still due |
| `first` | Nothing is known yet |
| `state unreadable` | The `catalog_sync_state` row could not be read (also before its migration) |
| `off` | The store is set to `full` or `compare` |

## Categories

Moving a product into or out of a collection is not an edit of the product in Shopify, so a store does not
list it among its changes. Each check therefore also asks Shopify, in one or two cheap questions, when each
selected collection was last edited and, for collections filled by hand, how many products they hold. If
that differs from the last check, everything is read.

A collection filled by rules changes its products when its rules are edited, which updates its date, or when a
product is edited to meet other rules, which the product reports itself. Its count is left out on purpose: it
moves with every product that sells out under a stock rule, and would make every check a full read.

What stays blind until the daily read: in a collection filled by hand, one product taken out and another
added between two checks with the collection's date unchanged; and collections that are not selected, which
change nothing a shopper sees but are part of what the full read compares, so it rewrites those products.

WooCommerce has nothing to watch here: filing a product under another category is an edit of the product.

Measured on 17 December: MoustacheGroup (2,669 products then) edits its selected collections in about five hours of a
working day, so it gets about six full reads a day instead of 24. Fashionista had not edited one in seven
days.

## Every store reads only what changed, since 21 December 2026

After 72 hours side by side on every store, from 18 December 11:03 UTC to 21 December 11:00 UTC:

| Store | Hours compared | Changed | Found | Missed, extra, different | Quick check | Full read |
|---|---|---|---|---|---|---|
| MoustacheGroup | 62 (9 more read everything: categories changed) | 1,294 | 1,281, and 13 the next hour | 0 | 1.1 s | 82 s |
| Fashionista | 71 | 0 | 0 | 0 | 0.3 s | 633 s |
| dimgrey-wolf-212016.hostingersite.com | 71 | 0 | 0 | 0 | 0.4 s | 64 s |
| My Store | 71 | 0 | 0 | 0 | 0.2 s | 1.6 s |

No quick check failed, no store's sync failed, and nothing waited in `catalog_sync_rechecks`. Every store was
switched to `quick` on 21 December by `supabase/migrations/20261221100000_catalog_sync_quick.sql`, which also
makes `quick` the default for a store connected later (in the table and in `loadCatalogSyncState`). Going back
is in "Going back" below.

Also since 21 December: each store syncs on its own minute of the hour, taken from its id
(`storeSyncMinute` in `src/lib/jobs/schedule.ts`), and a store's sync waits for the next hour while the store
publishes.

## Modes, per store

`catalog_sync_state.mode`, one row per store:

- `full`: everything, every hour. The old behaviour.
- `compare`: everything, every hour, and alongside it the quick check only takes notes of what it would
  have found (in `catalog_sync_state.comparison`, and a `[sync compare]` line in the log each hour). Nothing
  it finds is written. This is how the quick mode was reviewed before 21 December.
- `quick` (the default for every store since 21 December): changes only, with the full reads above.

Switching needs no deploy; it applies from the next hour:

```sql
update catalog_sync_state set mode = 'quick' where connection_id = '<store id>';
-- back to the old behaviour
update catalog_sync_state set mode = 'full' where connection_id = '<store id>';
```

A store without a row is in `quick`.

## Going back

- One store, from its next hour: `update catalog_sync_state set mode = 'full' where connection_id = '<store
  id>';`. With `'compare'` instead it keeps taking notes, which carry on from their totals.
- Every store at once, including any without a row yet:

  ```sql
  insert into catalog_sync_state (connection_id, mode)
  select id, 'full' from store_connections
  on conflict (connection_id) do update set mode = 'full';
  ```

- The code itself: `git revert 5153c5f`, push to main, then a new `persona-jobs` version and a `personaai`
  deploy, both started by hand. The two tables can stay.
- A store's notes start over, after a fix: `update catalog_sync_state set comparison = null where
  connection_id = '<store id>';`

## Failures

A failed sync is noted (`failures`) and tried again within minutes (`SYNC_RETRY_SECONDS` in
`src/lib/jobs/run.ts`); the next one reads everything. The quick check failing in `compare` loses only that
round's notes. Short store hiccups (Shopify's "Internal error", a 502, a dropped connection) are asked again
up to four times, a few seconds apart, before they count as a failure.
