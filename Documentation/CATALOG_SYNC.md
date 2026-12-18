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

Measured on 17 December: the 2,669-product store edits its selected collections in about five hours of a
working day, so it gets about six full reads a day instead of 24. Fashionista had not edited one in seven
days.

## Modes, per store

`catalog_sync_state.mode`, one row per store:

- `full`: everything, every hour. The old behaviour.
- `compare` (the default for every store): everything, every hour, and alongside it the quick check only
  takes notes of what it would have found. Nothing it finds is written.
- `quick`: changes only, with the full reads above.

Switching needs no deploy; it applies from the next hour:

```sql
update catalog_sync_state set mode = 'quick' where connection_id = '<store id>';
-- back to the old behaviour
update catalog_sync_state set mode = 'full' where connection_id = '<store id>';
```

A store without a row is in `compare`.

## The side-by-side notes

`catalog_sync_state.comparison`, while in `compare`. Per round, what the full read found to write against what
the quick check found:

| Field | |
|---|---|
| `firstRoundAt`, `lastRoundAt` | When the notes began, and the latest hour noted |
| `rounds` | Hours noted |
| `readAll` | Of those, the hours the quick sync would have read everything too, by why: nothing is compared then |
| `changed` | Products the full reads found to write |
| `found` | Of those, the ones the quick check found the same hour |
| `later` | Changed while the round was running; the next check has to list them, or they count as missed |
| `missed` | Would have waited for the daily full read |
| `extra` | The quick check wanted to write a product the full read found unchanged |
| `different` | Both would have written it, but not the same |
| `quickFailed` | Hours the quick check could not answer |
| `quickMs`, `fullMs` | Time spent by each, in total |
| `examples` | The last 50 missed, extra or different products |

A missed product is not necessarily one a shopper would notice. On 17 December the 2,669-product store showed
32 missed: all of them had joined new collections that were not selected ("Men Blazer w27" and the like),
which changes nothing in Google. Look at what a missed product's collections were before deciding.

The log has one line per round: `[sync compare] <store>: everything read in 12.3 s, 4 changed; changes asked
for in 0.8 s, 4 found, 0 missed`, or `[sync compare] <store>: everything read, as the quick sync would have
(<why>)`. Both are in the `store-sync` runs of the `persona-jobs` workflow on Render.

## Side by side in production

Released on 18 December 2026. What changed in production then:

- the two tables `catalog_sync_state` and `catalog_sync_rechecks`;
- every store is in `compare`: the full read still does all the writing, so nothing a store sends to Google
  changed. Each hour only adds the quick check's second or two, and a row of notes;
- a failed hourly sync is tried again 5 minutes later, then 15 (see Failures);
- a store's short hiccups are asked again up to four times instead of failing the hour;
- a product whose write to Google was given up on is noted in `catalog_sync_rechecks` for the next sync.

No store switches to `quick` before the review below, and the owner's yes.

### Reviewing it

After two or three days, read-only on the production database:

```sql
select c.store_name, c.platform, s.mode, s.failures,
       date_trunc('minute', now() - s.checked_at) as since_last_check,
       s.comparison ->> 'firstRoundAt' as notes_since,
       r.rounds, r.rounds - r.read_all as compared, s.comparison -> 'readAll' as read_all,
       (s.comparison ->> 'quickFailed')::int as quick_failed,
       (s.comparison ->> 'changed')::int as changed,
       (s.comparison ->> 'found')::int as found,
       (s.comparison ->> 'later')::int as later,
       (s.comparison ->> 'missed')::int as missed,
       (s.comparison ->> 'extra')::int as extra,
       (s.comparison ->> 'different')::int as different,
       round((s.comparison ->> 'quickMs')::numeric / 1000
             / nullif(r.rounds - r.read_all - (s.comparison ->> 'quickFailed')::int, 0), 1) as quick_s,
       round((s.comparison ->> 'fullMs')::numeric / 1000 / nullif(r.rounds - r.read_all, 0), 1) as full_s
from catalog_sync_state s
join store_connections c on c.id = s.connection_id
cross join lateral (
  select (s.comparison ->> 'rounds')::int as rounds,
         coalesce((select sum(value::int) from jsonb_each_text(s.comparison -> 'readAll')), 0)::int as read_all
) r
order by c.store_name;
```

For each store:

1. **It ran every hour.** `since_last_check` under about 75 minutes (a 54,000-product store spends 12 of them
   reading), `failures` 0, and `rounds` close to the hours since `notes_since`. If not, look at that store's
   `store-sync` runs on Render before anything else.
2. **The quick check kept up.** `found` plus `later` equals `changed`; `missed`, `extra` and `different` are 0
   or explained in step 3; `quick_failed` is 0 or close to it.
3. **Every missed, extra or different product is understood.** The last 50 of them:

   ```sql
   select c.store_name, e ->> 'kind' as kind, e ->> 'at' as hour, e ->> 'id' as product_id,
          e ->> 'title' as title, e ->> 'updatedAt' as store_dated_it, e ->> 'writtenBefore' as written_before
   from catalog_sync_state s
   join store_connections c on c.id = s.connection_id
   cross join jsonb_array_elements(coalesce(s.comparison -> 'examples', '[]')) e
   order by c.store_name, hour desc;
   ```

   - `missed`: the full read wrote it and the quick check did not see it, so something about it changed that
     the store does not count as an edit of the product (`store_dated_it` is older than `hour`). Open it in
     the store's admin and find what. Joining or leaving collections that are not selected changes nothing a
     shopper sees: the 17 December case. Moving into or out of a selected one means the categories check
     missed it, and the store does not switch until that is understood.
   - `extra`: a wasted write, not a wrong one. Many of them mean the two reads see the same product
     differently.
   - `different`: the quick sync would have sent this product to Google wrong until its next full read. None
     may be left unexplained.

   A store's selected categories (`smart`: filled by rules, `custom`: by hand):

   ```sql
   select m.key as category_id, cat.value ->> 'name' as name, cat.value ->> 'collectionType' as filled
   from store_connections s
   cross join jsonb_each(s.persona_category_map) m
   left join lateral jsonb_array_elements(s.categories) cat on cat.value ->> 'id' = m.key
   where s.id = '<store id>' and m.value ->> 'status' = 'mapped'
   order by name;
   ```

4. **How often it would have read everything anyway.** `read_all`, by why. `first` once. `categories changed`
   about six times a day for a store that edits its collections every working day (MoustacheGroup, 17
   December), none for one that does not. `settings changed` when the merchant changed settings or published.
   Many `categories unread` or `failed` hours mean trouble reaching the store.
5. **The gain.** `quick_s` against `full_s` is what an hour costs each way. On dev, 17 and 18 December: 0.5 to
   1.5 seconds against 2 seconds to 12 minutes.

A store is ready for `quick` with at least 48 compared hours, every missed product explained and harmless,
`different` at 0, and `extra` at 0 or explained. Switch one store first, the largest (its hour goes from 12
minutes to seconds), and watch it for a day before the rest.

### After switching

Each hour the store's run logs a `[jobs] sync:` line whose `read` is `changes`, or `everything` with its `why`.
On the database, the last check stays under about 75 minutes old and the last full read under 25 hours:

```sql
select c.store_name, s.mode, s.failures,
       date_trunc('minute', now() - s.checked_at) as since_last_check,
       date_trunc('minute', now() - s.full_read_at) as since_full_read
from catalog_sync_state s join store_connections c on c.id = s.connection_id
order by c.store_name;
```

Going back is one line, from the next hour: `mode = 'full'`, or `mode = 'compare'` to keep taking notes, which
carry on from their totals. To start a store's notes over after a fix:
`update catalog_sync_state set comparison = null where connection_id = '<store id>';`

Every store back to the old way at once, including any without a row yet:

```sql
insert into catalog_sync_state (connection_id, mode)
select id, 'full' from store_connections
on conflict (connection_id) do update set mode = 'full';
```

## Failures

A failed sync is noted (`failures`) and tried again within minutes (`SYNC_RETRY_SECONDS` in
`src/lib/jobs/run.ts`); the next one reads everything. The quick check failing in `compare` loses only that
round's notes. Short store hiccups (Shopify's "Internal error", a 502, a dropped connection) are asked again
up to four times, a few seconds apart, before they count as a failure.
