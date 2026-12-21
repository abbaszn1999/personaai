# Plan: a smaller catalog copy in our database

**Status:** released to production on 20 December 2026 (section 9). Option C, one row per product, chosen on
18 December 2026 and built as one replacement of the current copy.
**Written:** 15 December 2026; section 9 on 19 and 20 December 2026

## 1. The question

Persona keeps its own copy of every published catalog in the database (table `acs_catalog_mirror`).
It stores one row per product **plus one row per size**, so the same product data is saved many times.
Should we make this copy smaller, how, and when?

## 2. What we have today

| Where | What it holds | Used for |
|---|---|---|
| Merchant's store | The original products | Source of everything |
| Google (AI Commerce Search) | Full products, one record per size | Shopper search and chat results |
| Our database | The copy in this plan | See the list below |

Our copy is used for:

- **Step 5:** the published products table, with its search, filters and totals.
- **Agent catalog summary:** what the agent knows about a store's range and stock. Built from the main product rows only.
- **Publishing:** finding old products and sizes to take out of stock after a publish, and finding published products that have no image so they can be removed.
- **Automatic repair:** the background worker compares the copy with Google and corrects it.

Shopper search does **not** read this copy. It goes to Google.

### Measured size (production, 15 December 2026)

| Item | Value |
|---|---|
| Total size | 2.3 GB: 1.4 GB rows, 0.8 GB indexes, 0.07 GB overflow storage |
| Rows, all 4 stores | 551,055 |
| Rows for Fashionista alone | 534,115, for 53,914 products |

### What repeats (sample of 1,000 Fashionista products)

| Same on every size | Can differ by size, so must be kept |
|---|---|
| Brand, categories, size chart name | SKU, size, title ending, stock |
| | Price (332 of the 1,000 products have more than one) |
| | Image (1.33 per product on average) |
| | Size chart row (about 4 per product) |

Products have 8 sizes on average. The largest has 250.

## 3. The options

| | A. Leave it | B. Remove repeated text | C. One row per product |
|---|---|---|---|
| What changes | Nothing | Still one row per size, but shared data is stored only on the main product | One row per product, with its sizes in a list inside it |
| Size for a Fashionista-size store | About 2.3 GB | About 1 GB (rough estimate) | About 0.2 to 0.35 GB (estimate) |
| Rows for that store | 534,115 | 534,115 | 53,914 |
| Risk | None new | Low | Higher |
| Step 5 screen | Same | Same | Lists products, with sizes inside |
| How it saves data | Same | Same: each size is saved on its own | New: sizes must be merged into one row |

The sizes for B and C are calculated, not measured. Measure both on persona-dev before choosing.

### A. Leave it

Today's 4 stores work with the fixes released on 15 December. The limit is growth: the current Micro
database is recommended only up to 10 GB, which is about 4 to 6 large stores. A bigger database moves
that limit but costs more each month.

### B. Remove the repeated text

- Size rows stop storing brand, categories and chart name. Step 5 reads them from the main product row.
- Publishing, stock updates, deletions and repair keep working one size at a time, as now.
- **Watch for:** Step 5 search uses a text field that repeats the product's details on every size. If that
  text is shortened, searching by brand or category must still find the sizes through their main product.
- It does not reduce the number of rows, so repairs and totals get only a little faster.

### C. One row per product

- About 10 times fewer rows, so saving, repairs and the agent summary get faster too.
- Saving, removing, repairing, totals, filters and paging all have to be rebuilt for the new shape.

## 4. What could go wrong with C

| Part | Risk | Level | How we would prevent it |
|---|---|---|---|
| Agent catalog summary | A mistake could make the agent tell shoppers that nothing is in stock | High | Build the summary from both copies and compare before switching |
| Publishing | Products go to Google in groups of 100 records. One product's sizes can fall into two groups saved at the same moment, and one save could erase the other's sizes | High | Merge sizes inside the database, locking the product's row. Test with many saves at once |
| Removing old sizes | An old size stays for sale, or a current size is marked out of stock at Google, which shoppers would see | High | Keep the publish stamp for every size, not only for the product. Compare the old and new removal lists |
| Stock updates | Changes arrive for one size at a time and can overlap | Medium | The same locked merge |
| Automatic repair | Google can list a product's sizes far apart, so they must be put back together | Medium | Collect by product before replacing anything |
| Step 5 | Totals, filters, paging and search by a size's SKU were built for one row per size | Medium | Rebuild and test each one in the browser |
| Disk space | Both copies exist during the change, so usage goes up first. Supabase disks do not shrink, though freed space is reused | Low | Check free space first |

## 5. What is not affected

With any option: the widget's design, try-on, size charts, billing, accounts, and the products stored in
Google, as long as the removal step above is correct.

None of these options fixes Google's search quota, try-on capacity or the shared rate limits.

## 6. How we would build it (B or C)

Replaced on 18 December 2026. The owner chose to build the whole replacement on persona-dev, prove it
there against the current copy, and release it in one go, with no period in production where both copies
are kept. Section 9 is what was done. The first plan was:

1. Build the new copy on persona-dev and measure its real size.
2. Fill it from the existing copy. No full re-read from Google and no republishing by merchants.
3. Write to both copies, while the app still reads the old one.
4. Compare every product and size: stock, price, totals, agent summary and the removal list.
5. Load test with several merchants publishing and browsing at once.
6. Release to production, still reading the old copy, and repeat the comparison on real stores.
7. Switch reading to the new copy only when there are no differences.
8. Keep the old copy up to date so we can switch back. Delete it only after approval.

Each production step needs separate approval.

## 7. Recommendation

- **10 or more large stores expected soon:** C.
- **Fewer than that:** B.
- **No large stores expected for now:** A is safe. Decide before the third large store joins, so there is time to build and compare.

No option can be promised to be free of problems. The comparison and the way back are what keep
mistakes away from shoppers.

## 8. Decisions needed

Answered on 18 December 2026: build C (questions 1 and 3). Step 5 keeps one line per document, so
question 2 does not arise, and there is no side-by-side period, so question 4 does not either.

1. How many stores of Fashionista's size do we expect in the next 3 months?
2. Is it fine for Step 5 to list products with their sizes inside, instead of one line per size? (Only for C.)
3. Do we prefer building this, or paying for a larger database for longer?
4. How long should both copies run side by side before we switch?

## 9. The replacement: one copy, one row per product

Decided by the owner on 18 December 2026: no side-by-side period and no second copy kept in step. The
current table keeps its name and is converted in place, the old shape is deleted at release, and from then
on every store, existing and new, uses the new shape for everything. Built and proven on persona-dev on 18
and 19 December 2026, and released to production on 20 December 2026 (see "The release" below).

### What changes

`acs_catalog_mirror` keeps one row per product instead of one per document. The product's own document is
in its columns (`record`, `availability`, `brand_key`, `haystack`, `document`, `publish_id`, `written_at`);
its sizes are in `sizes`, each with its record, availability, brand key, search text, publish stamp and
write time. Every document keeps exactly what it kept as a row of its own.

A trigger keeps on each row what the reads that look for few products need: the oldest and newest write,
the sizes in and out of stock, the brand keys, whether any document has an image, and the lowest and
highest publish stamp among the in-stock documents. Each read has its own index.

Database functions read and write documents inside those rows: `acs_catalog_mirror_write` (a publish's
imports and a repair walk's pages), `_set_availability`, `_delete`, `_prune` (the end of a walk), `_page`
and `_count` (Step 5), `_present` (the image clean-up), `_imageless`, and `list_stale_mirror_ids` (after a
publish). `acs_catalog_mirror_totals` and `acs_catalog_mirror_state` keep their meaning.

Two smaller changes:

- A Step 5 search with no three letters or digits in a row (`xl`, `a_b`, `50%`) reads only its own store's
  products. The search index cannot help such a search: through it, every product of every store was
  checked. The old copy often timed out on these searches.
- Only the server's own role can reach the table. The two public roles had privileges they never used:
  row security already hid every row from them.

Migration: `supabase/migrations/20261218100000_acs_catalog_mirror_per_product.sql`. Code:
`src/lib/catalog/acs/mirror.ts`.

### What does not change

`mirror.ts` keeps every function and gives the same answers, so none of its callers changes: publishing,
the hourly sync and webhooks (`client.ts`), Step 5 (`stage-five-listing.ts` and its route; the screen looks
the same), the chat agent's catalog summary (`path-config/rebuild.ts`), the clean-up after a publish
(`catalog-reads.ts`), the image clean-up (`acs/sync.ts`), the repair job, start from scratch and
disconnecting a store. Google's catalog is not touched and no store republishes.

### Results on persona-dev

- **Conversion**: the 550,981 documents of the 4 stores became 56,615 rows in 105 seconds, with 15 MB of
  temporary files and 359 MB of write-ahead log (the first version took 283 seconds and several GB of
  temporary files; see "The release"). It runs in one transaction, which first checks that every
  document fits one row per product. Before the swap, it compares every document of the new shape with
  the row it came from, through a fingerprint of all its fields.
  Dev ran it without its last step, which marks every store for re-check: dev runs no repair job, and
  nothing on dev may read Google.
- **Size**: 286 MB (89 MB of rows, 152 MB of compressed overflow, 45 MB of indexes, 37 MB of them Step 5's
  search). The same documents take 2,462 MB in the old shape in production: 8.6 times more.
- **Same answers.** main's code on the old shape against the new code on the new shape, on every reader:
  every Step 5 filter (type, stock, brand type), searches with the stores' own words and awkward ones,
  page sizes, every page by cursor and jumps by offset; the documents of the chat summary and the summary
  built from them; the clean-up list after a publish; which documents are held; the image-less list.

  | Store | Checks | Different |
  |---|---|---|
  | My Store, every page | 492 | 0 |
  | WooCommerce test store, every page | 2,124 | 0 |
  | MoustacheGroup, every page | 5,047 | 0 |
  | Fashionista, first pages of every filter and search | 806 | 2, where only the new code answered |
  | Writes, on a temporary test store | 1,023 | 0 |

  The two on Fashionista are made-up publish ids that make all 534,115 documents stale. The old code
  timed out there, and the new code listed them all; a direct comparison with the old table confirmed the
  list.

  The writes covered:
  - imports split across batches, and a size written before its product;
  - stock taken away and given back;
  - a new price and publish;
  - deleting a size, and deleting a product;
  - a repair walk with a write landing while it ran, and its prune;
  - start from scratch (`wipeSetupTables` and its proof).
- **Step 5's totals**: checked against the lines the pages list, for 166 searches and brand filters over
  the 4 stores. 145 are exact, and all of them are right: every brand filter on its own, and every search
  matching up to 500 products. The other 21 are estimates for common words, from a sample of about 1,000 products;
  they are between 9.3% under and 10% over. The old copy's totals for these were estimates that grew page
  by page: for MoustacheGroup's global brands it showed 1,001, against 6,028.
- **Writes** on a temporary store holding real Fashionista products: the one with the most sizes (250) and
  1,000 others (8.8 sizes each). Every write went through the database functions production uses, in the
  same batch sizes; stock changes and deletes went through `mirror.ts` itself. The totals were right after
  each step, no write failed, and deleting the store left nothing behind. Time in the database:

  | Write | Calls | Average | Slowest |
  |---|---|---|---|
  | A publish's batch of 100 documents | 202 | 23 ms | 0.25 s |
  | A repair walk's chunk of 500 documents | 18 | 112 ms | 0.19 s |
  | A document out of stock, one at a time | 500 | 10 ms | 0.35 s |
  | A document deleted, one at a time | 750 | 4.5 ms | 0.09 s |
  | The prune at the end of a walk | 1 | 19 ms | |
- **Saves at the same moment**, on a temporary store. The test ran four rounds:
  - 20 writes at once to the same 10 products;
  - writes, stock changes, deletes and a repair walk, all at once;
  - 20 writes listing the products in random orders;
  - the end of a walk while writes landed on the same products, 5 times.

  No size was lost and every change landed. A fresh write always won over a walk's older copy, nothing
  failed, and the totals always equalled a recount of the rows. The first run found that the end of a
  walk could deadlock with writes landing at that moment: 3 of 11 calls failed. The data stayed right,
  but each failure would have cost a store a needless re-check against Google. The end of a walk now
  locks products in the order writes do, and the 5 rounds ran without a single failure.
- **Reads**, on Fashionista, measured from a laptop. Old shape and main's code against new shape and new
  code:

  | Read | Old | New |
  |---|---|---|
  | Step 5, first page | 0.33 s | 0.29 s |
  | Step 5, 20 pages by cursor | 4.1 s | 3.6 s |
  | Step 5, page at offset 10,000 | 0.22 s | 0.19 s |
  | Step 5, last page by offset | timed out | 1.5 s |
  | Step 5, search "dress" | 0.26 s | 0.38 s |
  | Step 5, out of stock / variants in stock | 0.08 / 0.17 s | 0.09 / 0.16 s |
  | Step 5, global brands / no brand | 0.27 / 0.16 s | 0.43 / 0.45 s |
  | Chat summary's documents, whole store | 27 s | 20 s |
  | Clean-up list after a publish | 0.19 s | 0.21 s |
  | Image-less list | 148 s | 0.24 s |

  A brand filter or a common word takes up to 0.3 seconds longer than before, because its total is now
  counted exactly or properly estimated.
- **Known limit**: a search with no three letters or digits in a row that matches few products reads its
  whole store. Step 5 then takes about 4 seconds for Fashionista and 0.1 seconds for MoustacheGroup. The old
  copy timed out on these.
- **The way back**, tested on 18 December 2026, and again in its final form on 20 December 2026: 178
  seconds, 400 MB of temporary files and 1 GB of write-ahead log. The converted table was turned back into one row per
  document with the way-back file. It was identical, row for row, to the original rows kept aside, and so
  were its totals. The release migration then converted it again. All of this ran in one transaction of
  653 seconds, and it committed. Every reader then answered on all 4 stores, with no problems.

### The release, 20 December 2026

- **22:53 UTC, first attempt, undone.** The conversion filled production's disk with temporary files
  ("No space left on device" at 22:58), so the database rolled it back. Its comparison of every document,
  old against new, and the grouping of each product's documents both spilled to disk. Production's disk is
  much smaller than persona-dev's, where the same run had fitted. Nothing changed: the old copy, its
  totals and its trust were as before, and no other error was logged. Nothing had been pushed or deployed.
- **The fix**, proven on persona-dev the same evening. The products are now gathered in the order the old
  index already keeps them, and the comparison sums a fingerprint of every document on each side. Both
  run in one pass with nothing on disk: 15 MB of temporary files instead of several GB.
- **23:21 UTC, the conversion.** It committed in 266 seconds without one temporary file. It produced
  551,217 documents in 56,656 rows, with the totals equal to them. The copy went from 2,462 MB to 286 MB,
  and the whole database from 2,767 MB to 590 MB.
- **23:26 to 23:28 UTC, the code**: main at `bb8ab8e`, a `persona-jobs` version and a `personaai` deploy.
- **The re-check**: the repair job began at 23:31 UTC, on the new code, and logged `[mirror repair] 4 of 4
  store mirror(s) reconciled with ACS` at 23:41, after 601 seconds. The totals did not change (551,217
  documents): the copy already matched Google.

Lesson: a migration's temporary files and write-ahead log are measured on persona-dev
(`pg_stat_database.temp_bytes`, `pg_current_wal_lsn()`) before it runs in production, against production's
free disk. Supabase does not let the `postgres` role cap them (`temp_file_limit`). The way back would need
about 2.5 GB for its rows and its log.

### Releasing it (each step with the owner's yes)

How it was done on 20 December 2026, and how the way back is run.

At a quiet hour, with no publish running. Until then the code waits on its own branch, not on main. Main
can be deployed for other reasons, and this code against today's table would skip its writes to the copy
while the copy is still trusted.

1. **Convert production.** A request through the Supabase API is cut off after about a minute, and the
   conversion takes about 5 minutes (266 seconds on 20 December), so it runs as a one-off pg_cron job inside
   the database. The job
   runs the migration file in one transaction and records it in the migration history. Production records
   each migration under the time it was applied, as `apply_migration` does, with the file as its statement:

   ```sql
   select cron.schedule(
     'acs-catalog-mirror-per-product',
     to_char(now() at time zone 'GMT' + interval '2 minutes', 'FMMI FMHH24 FMDD FMMM') || ' *',
     $job$
   begin;
   set local statement_timeout = 0;
   -- here, the whole of supabase/migrations/20261218100000_acs_catalog_mirror_per_product.sql
   insert into supabase_migrations.schema_migrations (version, name, statements)
   values (to_char(now() at time zone 'UTC', 'YYYYMMDDHH24MISS'), 'acs_catalog_mirror_per_product',
           array[$migration$ -- here, the same file again $migration$]);
   commit;
   $job$
   );
   ```

   To check the job, run `select status, return_message from cron.job_run_details where jobid = <its id>;`.
   It shows `succeeded` and `COMMIT`, or the error, in which case nothing changed. Then remove the job with
   `select cron.unschedule(<its id>);`.

   The migration's last step marks every store's copy for re-check against Google, in the same
   transaction. From the moment it commits, no copy is trusted: Step 5 still lists it, marked as
   updating, and the chat summary, the clean-up after a publish and the image clean-up read Google instead,
   until the repair job has re-checked the store.

   While the job runs, Step 5 keeps reading the old shape, except in its last part (the swap and the new
   indexes), when it may say "busy, try again". A write to the copy waits, and fails after 8 seconds; the
   re-check covers it.
2. **Release the code** straight after: the branch merged into main, a `persona-jobs` version and a
   `personaai` deploy. Until both are live, the old code meets the new table: Step 5 reads the store from
   Google instead, so it is slow or says "busy, try again", and the old code's writes to the copy fail;
   the re-check covers them.
3. **The re-check runs by itself.** Once the new code is live and a store has been quiet for 10 minutes,
   the repair job walks Google once for it and makes its copy match exactly, every store in turn.
4. **Check**:
   - every store's `complete_at` is set again;
   - Step 5 opens with its pages and totals;
   - the chat summary is rebuilt (`persona_path_configs`);
   - the logs show `[mirror repair] N of N store mirror(s) reconciled with ACS`, and no errors.

**The way back**: `supabase/way-back/20261218100000_acs_catalog_mirror_per_document.sql`, run the same way.
It turns the table back into one row per document, with its old indexes, totals triggers and functions,
and marks every store for re-check in the same transaction. Then deploy the previous code, and the repair
job re-checks every store as in step 3. The file is kept outside `supabase/migrations`, so nothing applies
it by accident.
