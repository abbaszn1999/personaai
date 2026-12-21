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
  have found. Nothing it finds is written.
- `quick` (the default for every store since 21 December): changes only, with the full reads above.

Switching needs no deploy; it applies from the next hour:

```sql
update catalog_sync_state set mode = 'quick' where connection_id = '<store id>';
-- back to the old behaviour
update catalog_sync_state set mode = 'full' where connection_id = '<store id>';
```

A store without a row is in `quick`.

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

A missed product is not necessarily one a shopper would notice. On 17 December MoustacheGroup showed
32 missed: all of them had joined new collections that were not selected ("Men Blazer w27" and the like),
which changes nothing in Google. Look at what a missed product's collections were before deciding.

The log has one line per round: `[sync compare] <store>: everything read in 12.3 s, 4 changed; changes asked
for in 0.8 s, 4 found, 0 missed`, or `[sync compare] <store>: everything read, as the quick sync would have
(<why>)`. Both are in the `store-sync` runs of the `persona-jobs` workflow on Render.

## Side by side in production

### What was released on 18 December 2026

Commit `5153c5f`, at 10:50 UTC, after the two tables were added to the production database:

- the tables `catalog_sync_state` and `catalog_sync_rechecks`;
- every store in `compare`: the full read still does all the writing, so nothing a store sends to Google
  changed. Each hour only adds the quick check's second or two, and a row of notes;
- a failed hourly sync is tried again 5 minutes later, then 15 (see Failures);
- a store's short hiccups are asked again up to four times instead of failing the hour;
- a product whose write to Google was given up on is noted in `catalog_sync_rechecks` for the next sync.

On Render: `persona-jobs` version `5153c5f` (`wfv-dcigv73l550s738tu3b0`) and `personaai` deploy
`dep-dcigv8cipgvc73934ucg`. Neither deploys on its own.

| Store | Id | Platform | Products | Selected categories | Old code | New code |
|---|---|---|---|---|---|---|
| Fashionista | `d8bc2a24-00e6-4bbd-a05c-757fdc5eaa31` | Shopify | 53,914 | 162, by rules | 658 s | 603 s |
| MoustacheGroup | `dab4cb95-d31a-4f56-8e8e-499ccf6d7d96` | Shopify | 2,679 | 293 by rules, 3 by hand | 86 s | 84 s |
| My Store | `4bced84a-2d14-40cb-addc-81dcede2daad` | Shopify | 45 | 1, by hand | 2 s | 2 s |
| dimgrey-wolf-212016.hostingersite.com | `5c33e1cd-fc11-4351-bd2b-f8c86c934ef6` | WooCommerce | 619 | 22 | 63 s | 70 s |

Old and new code: how long the hourly sync took at 10:00 and at 11:00 UTC that day. The 11:00 hour was each
store's `first`: no failures, its collections read. Comparing began the hour after.

No store switches to `quick` before the review below and the owner's yes.

### 21 December: the review

By then each store has about 70 hours of notes. They include a weekend, so check in step 4 that they also
hold a normal working day of each store; if they do not, the review waits for one.

All of it is read-only. The queries run on the production database (Supabase project "Autommerce Persona AI":
its SQL editor, or the `supabase` MCP server). The logs are those of the Render workflow `persona-jobs`:
search for `[sync compare]` or for a store's id.

**1. Each store ran every hour.**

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

`since_last_check` under about 75 minutes (Fashionista spends 10 of them reading), `failures` 0, and `rounds`
close to the hours since `notes_since`. A store that falls short: look at its `store-sync` runs on Render
first, since that is not a matter of the quick check.

**2. The quick check kept up.** In the `compared` hours, `found` plus `later` equals `changed`; `missed`,
`extra` and `different` are 0 or explained in step 3; `quick_failed` is 0 or close to it (each one logs
`[sync compare] quick check failed` with its reason).

**3. Every missed, extra or different product is understood.** The last 50 of them:

```sql
select c.store_name, e ->> 'kind' as kind, e ->> 'at' as hour, e ->> 'id' as product_id,
       e ->> 'title' as title, e ->> 'updatedAt' as store_dated_it, e ->> 'writtenBefore' as written_before
from catalog_sync_state s
join store_connections c on c.id = s.connection_id
cross join jsonb_array_elements(coalesce(s.comparison -> 'examples', '[]')) e
order by c.store_name, hour desc;
```

To look into one, read it from its store as it is now. The development database holds a copy of the stores'
connections, so a script run with `.env.local` can do it, read-only: `createCatalogPager(connection)
.fetchByIds([productId])` gives the product with `sourceCategoryIds`, every collection it is in, and
`listShopifyCollectionStates` when each of those was last edited. Set them against the store's selected
categories:

```sql
select m.key as category_id, cat.value ->> 'name' as name, cat.value ->> 'collectionType' as filled
from store_connections s
cross join jsonb_each(s.persona_category_map) m
left join lateral jsonb_array_elements(s.categories) cat on cat.value ->> 'id' = m.key
where s.id = '<store id>' and m.value ->> 'status' = 'mapped'
order by name;
```

(`smart`: filled by rules, `custom`: by hand.)

- `missed`: the full read wrote it and the quick check did not see it, so something about it changed that
  the store does not count as an edit of the product (`store_dated_it` is older than `hour`). Find what:
  - it joined or left a collection that is not selected, one made, edited or deleted shortly before `hour`.
    Shoppers saw no change: the 17 December case, harmless;
  - it was put into a collection filled by hand while another product was taken out, so the count stayed the
    same: the known blind spot, which the daily full read covers. Harmless if rare;
  - anything else, above all a move into or out of a selected collection: a real gap. The store does not
    switch until it is understood.
- `extra`: a wasted write, not a wrong one. Many of them mean the two reads see the same product differently.
- `different`: the quick sync would have sent this product to Google wrong until its next full read. None
  may be left unexplained.

**4. How often it would have read everything anyway.** `read_all`, by why:

- `first`: once, on 18 December;
- `categories changed`: a selected collection was edited. About six times per working day for MoustacheGroup
  (measured 17 December), none for Fashionista. The log lines `... as the quick sync would have (categories
  changed)` show on which days and hours, which is how to see the working days in the notes;
- `settings changed`: the merchant changed settings or published;
- `failed`: the hour after a failed one;
- `categories unread`: the store did not answer about its collections (`[catalog reconcile] could not read the
  selected categories` in the log).

Each of these is a full read in `quick` too: they lower the gain and cost nothing else. Many `categories
unread` or `failed` hours mean trouble reaching the store.

**5. Nothing waits to be looked at again.**

```sql
select connection_id, count(*) as products, min(created_at) as oldest
from catalog_sync_rechecks group by connection_id;
```

Every full read clears what it found there, so in `compare` this is empty or under about an hour old.

**6. The gain.** `quick_s` against `full_s` is what an hour costs each way. On dev, 17 and 18 December: 0.5 to
1.5 seconds against 2 seconds to 12 minutes.

### Deciding

What a miss would cost in `quick`: a product changed in a way the quick check cannot see, and whose webhook
also failed, stays out of date in Google until the next full read, at most a day later. Webhooks remain the
main way changes arrive; the hourly sync is the net under them.

| The notes show | Then |
|---|---|
| Every hour ran; `missed`, `extra` and `different` are 0 | Ready |
| The only missed products are harmless ones (step 3) | Ready |
| A missed product the check should have seen, or a `different` not explained | Not ready: find why, fix it, release, start that store's notes over, and give it two or three more days |
| Many `extra`, or many `quick_failed` | Not ready: the examples and the logs say why |
| Missing hours, or `failures` | Look at the Render runs first: not a matter of the quick check |

A ready store also has at least 48 compared hours, a working day among them.

### Switching, with the owner's yes

One store first: Fashionista, where an hour drops from ten minutes to a second or two.

```sql
update catalog_sync_state set mode = 'quick' where connection_id = 'd8bc2a24-00e6-4bbd-a05c-757fdc5eaa31';
```

It applies from the store's next hour. Through the day after:

- each hour logs `[jobs] sync: {"connectionId":"d8bc2a24-…","read":"changes",…,"seconds":1.2}`, with
  `reported` for everything the store listed as changed and `enqueued` for what of it was written. An hour
  with a reason to read everything has `"read":"everything"` and its `why`;
- on the database, `since_last_check` stays under about 75 minutes, `since_full_read` under 25 hours, and
  `failures` at 0:

  ```sql
  select c.store_name, s.mode, s.failures,
         date_trunc('minute', now() - s.checked_at) as since_last_check,
         date_trunc('minute', now() - s.full_read_at) as since_full_read
  from catalog_sync_state s join store_connections c on c.id = s.connection_id
  order by c.store_name;
  ```

After a good day, the other three:

```sql
update catalog_sync_state set mode = 'quick'
where connection_id in ('dab4cb95-d31a-4f56-8e8e-499ccf6d7d96', '4bced84a-2d14-40cb-addc-81dcede2daad',
                        '5c33e1cd-fc11-4351-bd2b-f8c86c934ef6');
```

A store connected later has no row yet, so it starts in `compare` and gets its own few days of notes and
review.

### Going back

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
