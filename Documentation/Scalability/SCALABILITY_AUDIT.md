# Persona scalability audit

First audit 12 December 2026, re-tested with 10 large stores on 14 December and again on 21 December, status brought up to date on 22 December 2026. This file holds the whole report and every issue found: the sprint's P0, P1 and P2 items, and the issues found along the way. The other files in this folder describe the work in detail:

| File | What it covers | Audit item |
|---|---|---|
| [OPEN_ITEMS.md](OPEN_ITEMS.md) | Everything still open: requests, settings and code, with why each matters | All open items |
| [ACS_PER_STORE_PROJECTS.md](ACS_PER_STORE_PROJECTS.md) | The plan for one Google search project per store: Google set-up, database, code, settings, jobs and the move of the live stores | The shared Google search quota |
| [BACKGROUND_JOBS.md](BACKGROUND_JOBS.md) | Background jobs on Render Workflows: how they run, and how to go back | P0, the background worker as its own service |
| [RATE_LIMITS.md](RATE_LIMITS.md) | Every rate limit, and how all servers count them together through Redis | P0, Redis for the rate limiter |
| [CATALOG_SYNC.md](CATALOG_SYNC.md) | The hourly catalog sync: how it reads stores, its modes, and how to go back | P1, the hourly sync |

New documents about this work go in this folder too.

## Where things stand on 25 December 2026

**Released to production**

- 15 December: the first six fixes in the [sprint table](#the-scalability-sprint): Step 5 search and paging, the publish queue, the mirror kept trusted, one lane per merchant, and no catalog walk after a slow page.
- 17 December: background jobs run on Render Workflows, each on its own machine, no longer inside the web servers.
- 17 December: the rate limits are counted together on all servers, through Redis.
- 20 December: the catalog copy keeps one row per product, with its sizes inside: 2,462 MB down to 286 MB, and the whole database from 2,767 MB to 590 MB The way back, with how to run it, is `supabase/way-back/20261218100000_acs_catalog_mirror_per_document.sql`. Lesson from its first attempt, which filled production's disk with temporary files: a heavy migration's temporary files and write-ahead log are measured on persona-dev first, against production's free disk.
- 20 December: the production database moved from Micro to Small: 2 GB of memory instead of 1 GB, 512 MB of shared buffers instead of 256 MB, 90 connections instead of 60, and $14.83 a month instead of $9.68. Its disk is 8 GB, 1.9 GB of it used.
- 21 December: Step 5's search total reads only its sample of the store through an index, is kept for a minute between pages, and never fails the page: with 16 merchants searching "dress" at once on the 10-store data, none failed (42 of 48 before).
- 21 December: every store's hourly sync reads only what changed (and everything once a day), after the side-by-side review ([CATALOG_SYNC.md](CATALOG_SYNC.md)). New stores start that way.
- 21 December: six of the [issues found along the way](#other-issues-found-during-the-sprint) are fixed: 1 (made-up shopper tokens), 2 (the sync during a publish), 3 (a missing publish id), 4 (deleted products staying in Google), 6 (the test that failed on its own) and 7 (every store syncing at once).
- 21 December: the widget's store lookup is kept for 15 seconds on each server, and a nightly job (`run_nightly_upkeep`, 03:17 UTC) keeps a week of scheduled-job history, 200 days of widget visits and 30 days of the queue's archive.
- 22 December: try-on takes 96 renders at once per server instead of 6, and a render waits up to 60 s for a place instead of 30 (`render-gate.ts`). Garment photos are sent as the store serves them up to 4,096 px (Google bills them the same as small ones), Shopify garments are fetched ready-sized, no store is asked for AVIF, and downloads are limited to 24 at a time per store: a render now costs the server 0.05 s of processor instead of up to 4.75 s. See [Try-on capacity](#try-on-capacity-22-december).
- 24 December: a product deleted in the store, or one leaving the selected categories, now has its sizes taken out of stock in Google too, not only its own record. The sizes were looked up with a search, which answers with products, never sizes, so the chat's in-stock search kept finding such a product. The few products it affected before, all at Moustache, no longer reach its shoppers since its move to its own project, which holds only its current products.
- 24 December: one Google search project per store is released. New store projects are prepared on "My Billing Account 2". See [ACS_PER_STORE_PROJECTS.md](ACS_PER_STORE_PROJECTS.md).
- 24 December: the two real clients moved to their own Google projects: Moustache at 12:44 UTC and Fashionista at 16:58 UTC. Each was filled while the shared project kept serving, with product counts checked before the switch; no downtime, and nothing for the merchant to do. Each store project asked Google for 1,000 searches a minute, and one more project is ready for the next new store. A switch from the admin panel now also rebuilds the store's catalog copy and chat summary from the project it reads.
- 25 December: the live site no longer relies on the old shared Google project at all, which is dev's only now. My Store and the WooCommerce store, which were not clients, are deleted from it; no setting names the old project, the live login has no access to it, and a new store that finds the stock empty waits for its own project instead of falling back.
- 25 December: the two accounts that owned those stores, both the owner's own, are deleted the way the admin page does it. Since deleting a store or an account removes its rows but never its stored files, a daily clean-up in the upkeep job now removes files whose store, shopper or merchant no longer exists; on its first run that was 32 files (20 catalog caches of deleted stores, 12 photos of deleted shoppers).

Also fixed along the way, outside the table, and live in production since 18 December at the latest:

- A mirror write that times out is retried in smaller pieces before the store's mirror is untrusted.
- After a large publish, the query for the products it left over no longer times out and falls back to listing the whole shared Google catalog.
- A publish waiting behind another store's is no longer started over, and all job machines share one Google import allowance.
- Sign-in, sign-up and login-code limits are counted on all servers too. A caller can no longer claim a new internet address on every request to dodge the limits per address, and asking for a login code again too soon no longer uses up one of the five an hour.
- A failed store sync is tried again after 5 and then 15 minutes, a store's short hiccups are asked again instead of failing the hour, and a product whose write to Google was given up on is noted for the next sync.

**Still open:** everything left, with why each item matters, is in [OPEN_ITEMS.md](OPEN_ITEMS.md).

**Decided**

- 21 December: the faster sync review. Every store switched to it the same day.
- 21 December: the 22 shopper accounts and 23 avatar photos that persona-dev copied from production on 12 December stay, for testing the official stores.
- 23 December: every store gets its own Google search project, with nothing shared between stores; shared "pool" projects were rejected. On 24 December the owner confirmed the defaults: 1 ready project kept in stock, 1,000 searches a minute asked of Google for each new store, and a leaving store's project emptied and reused. See [ACS_PER_STORE_PROJECTS.md](ACS_PER_STORE_PROJECTS.md).
- 24 December: only the two real clients, Moustache and Fashionista, move to their own projects for now. My Store (the owner's own Shopify store), the WooCommerce store and dev stay on the shared project until the owner decides, and Google's increase form for "My Billing Account 2" waits until everything is done.
- 25 December: My Store and the WooCommerce store are deleted from the live site, as they are not clients. The old shared project is kept for dev only and may be deleted later, so the live site must have no fallback to it.
- 25 December: dev keeps only the WordPress store, Fashionista and My Store, with their 3 accounts and 10 shoppers. The Moustache copy (its account, store, 12 shoppers and its 14,515 records in the old project) and the abbaszn1999 account are removed from dev. This replaces the 21 December decision to keep all 22 copied shopper accounts.

## Summary of the first audit, 14 December

*As written then. Where things stand now is at the top of this file; what is still open is in [OPEN_ITEMS.md](OPEN_ITEMS.md).*

Persona is ready for about 3 to 5 large stores today, not 100. The 12 December code fixes work: Step 5 search now answers in 0.2 s instead of timing out, and publish-queue checks no longer slow down as the queue grows. The full re-test on 14 December, with 10 Fashionista-size stores, found the next limit: the Micro database. Its 1 GB of memory cannot hold 10 large catalogs, so with 5 merchants working at once the Step 5 table already takes 16 s, and at 40 merchants requests time out. The shopper widget's own code held up; its first limits are Google's search quota and the try-on cap per server.

| Area | Score | Handles today | Breaks first |
|---|---|---|---|
| Merchant side (sign-up, branding, setup Tabs 1 to 6, publish, tester) | 4 / 10 | 3 to 5 large stores, a few merchants at a time | 10 large stores: Step 5 takes 16 s with 5 merchants at once; at 40 merchants, 6% of requests fail |
| Shopper widget (open, sign-in, profiles, chat, avatar, try-on) | 6 / 10 | About 100 shoppers at once per server with no errors | 150 shoppers: Google's 300 searches a minute and 6 try-ons at once per server; one server is full at about 600 |

**Supabase.** The move to Pro was a one-time plan change, not a per-customer cost. What grows with every customer is the database: each large store adds about 1.5 GB of catalog mirror. Production is a Micro database (1 GB RAM) holding 2.4 GB today, and Supabase recommends Micro only up to 10 GB, so it reaches that line at about 5 to 6 large stores. Two more limits come with growth: Micro's disk speed drops to a low baseline once its daily burst is used up, and disk autoscaling adds 50% at most 4 times a day and can never shrink, so several large stores joining on one day can fill the disk faster than it grows ([Supabase compute and disk](https://supabase.com/docs/guides/platform/compute-and-disk)).

**The six things to do next:**

1. Done on 15 December: the four 12 December fixes are released to production, with both database indexes.
2. Stop a slow Step 5 page from starting a full catalog walk. Today a timed-out read makes the app re-read the store's whole catalog and rewrite 534,000 rows, which adds load exactly when the database is struggling.
3. Store each store's product counts when its catalog is written, and page Step 5 by position instead of by offset. Counting 534,000 rows on every page and reading deep pages are what time out first.
4. Raise try-on capacity and add Redis for rate limits before traffic spreads over several servers.
5. Ask Google to raise the ACS quotas and move the Gemini account to Tier 3. The searches quota caused every chat error in the widget test.
6. After the code work above, move the production database from Micro to Small (about $15 a month) and to Medium (about $60) before 5 large stores. This is the limit the 10-store test hit first.

## Re-test at 10 stores, 21 December

The 14 December re-test, repeated after the smaller catalog copy, the Step 5 and repair fixes, and the move
to the Small database. Same method, scripts and loads; nothing touched production.

- **Data:** Fashionista plus 9 copies on persona-dev: 5.36 million catalog documents in 541,841 product
  rows, a 2.8 GB catalog copy and a 3.4 GB database (14 December: 15 GB and 14 GB). persona-dev was moved
  to Small for the test, the same size as production.
- **Server:** a temporary Render server in Frankfurt (1 CPU, 2 GB) running production's code, with Google,
  the AI models, Shopify and email faked at their real speeds and ACS's 300 searches a minute enforced.

| Area | 14 December | 21 December | Handles today | Breaks first |
|---|---|---|---|---|
| Merchant side | 4 / 10 | 6 / 10 | 10 large stores with 20 merchants at once: every step under 2 s except size charts and the sizing tester | Step 5 search for a common word: its total times out from 5 merchants (6 of 15); at 40 merchants, size charts take 43 s and the tester 33 s |
| Shopper widget | 6 / 10 | 6 / 10 | About 100 shoppers at once per server with no errors | Unchanged: Google's 300 searches a minute and 6 try-ons at once per server |

**Merchant steps**, typical time on 14 and 21 December:

| Step | 5 merchants | 10 merchants | 20 merchants | 40 merchants |
|---|---|---|---|---|
| Tab 5 product table | 16.7 s → 0.4 s | 20.6 s → 0.9 s | 24.0 s → 1.5 s | 64 s, 10 of 78 failed → 4.5 s |
| Tab 5 filter | 16.4 s → 0.3 s | 27.9 s → 0.5 s | 26.3 s → 2.0 s | 39.3 s → 5.0 s |
| Tab 5 search | 8.8 s → 7.2 s, 6 of 15 failed | 20.9 s → 8.4 s, 20 of 26 failed | 11.5 s → 9.2 s, 38 of 40 failed | 39.7 s → 10.8 s, 35 of 40 failed |
| Tab 1 Persona mapping | 1.3 s → 0.4 s | 8.4 s → 0.7 s | 13.7 s → 1.3 s | 14.4 s → 2.6 s |
| Tab 2 item page | 0.5 s → 0.5 s | 1.6 s → 0.9 s | 5.6 s → 2.1 s | 35 s → 5.8 s |
| Tab 4 size charts | 5.7 s → 3.5 s | 14.6 s → 5.9 s | 21.8 s → 16.6 s | 74 s, 18 of 39 failed → 43 s |
| Sizing tester options | 2.8 s → 2.4 s | 22.8 s → 4.3 s | 12.9 s → 10.4 s | 64 s, 10 of 39 failed → 33 s |
| Usage report | 1.6 s → 0.3 s | 8 of 10 failed → 0.4 s | 6 of 20 failed → 1.4 s | 6 of 39 failed → 3.2 s |
| **All requests failed** | **0 of 265 → 6 of 395** | **9 of 270 → 20 of 686** | **6 of 540 → 38 of 1,060** | **61 of 1,054 → 35 of 1,080** |

Every failure on 21 December was a Step 5 search. Merchants got through 1.5 to 2.5 times as many clicks in
the same time. The 30 merchants signing up at once all succeeded, as before; registering still takes about
10 s, password hashing on one CPU.

**Catalog work at 10 stores:**

| Test | 14 December | 21 December |
|---|---|---|
| Step 5 first page, 16 merchants | 8.5 s | 0.22 s |
| Step 5 page 800, 16 merchants | 47 of 48 failed | 1.3 s, none failed |
| Step 5 search "dress", 16 merchants | 7 of 48 failed | 42 of 48 failed |
| Agent summary rebuild, 10 stores at once | 8 of 10 failed | 64 s each, none failed |
| Publish writes, one store alone | 244 documents a second (36 minutes) | 492 a second (18 minutes) |
| Publish writes, 9 stores at once | 189 a second | 2,642 a second, none failed |
| Database memory free, lowest | 0 MB | 813 MB |

**Shoppers:** the same as on 14 December at every load (50 shoppers: no errors; 150: 43 of 374 chats hit
Google's search quota and 72 of 120 try-ons were refused as busy; 600: one server full). The database stayed
between 13% and 31% busy.

What the re-test found:

1. **The database is no longer the limit at 10 stores.** Ten catalogs fit in memory, and nothing that reads
   a whole catalog fails any more.
2. **Step 5 search for a common word is the new first limit.** Its page is fast (12 ms), but its total
   counts the matching products and then a 1,000-product sample: about 1.5 s of database work each time, so
   5 merchants searching at once already reach the 8-second limit. The old copy guessed the total cheaply.
   The fix is a cheaper total (count products only, a smaller sample) kept for a minute between pages.
3. **Size charts (Tab 4) and the sizing tester options** slow down the most with load: 43 s and 33 s at 40
   merchants.
4. **The widget's limits are unchanged and outside the code:** Google's search quota (P0) and try-on capacity
   (P1).

## Re-test at 10 stores, 14 December

The re-test ran every merchant and shopper step against 10 large stores, with the 12 December fixes in place. Nothing touched production.

- **Data:** Fashionista plus 9 copies on persona-dev, each 53,914 products and 534,115 ACS documents: 5.38 million catalog rows, a 15 GB mirror, a 14 GB database. persona-dev is a Micro database, the same size as production.
- **Server:** the app ran on a temporary Render server in Frankfurt, next to the database, the same size as one production server (1 CPU, 2 GB), with caches on as in production.
- **Outside services:** Google (ACS, Gemini), OpenAI images, Shopify and email were faked at their real speeds, and ACS's 300 searches a minute was enforced. No real provider was called.
- **Disk state:** copying the stores used up the database's daily disk burst, so every result is at Micro's baseline disk speed. Production reaches the same state after a few large publishes in one day.

| Step | How it was tested | Result |
|---|---|---|
| Sign-up, email code, login, onboarding | 30 new merchants at the same moment | All 30 succeeded; 12 s to register and 8 s to log in, password hashing on one CPU |
| Branding | Brand colour saved in every merchant session | 0.3 s typical up to 40 merchants |
| Column mapping, Tab 1 | Mapping options, store columns, Persona mapping, audiences, preview | Under 1.3 s at 5 merchants; Persona mapping 8 to 14 s from 10 merchants |
| Tabs 2 and 3 | Item pages, filters, brand list, scan status | Under 1.6 s at 5 merchants |
| Tab 4 | Size charts | 5.7 s at 5 merchants; half failed at 40 |
| Tab 5 | Product table, search, filters, resolution summary | 16 s for the table at 5 merchants |
| Tab 6 publish | Database writes measured directly; Google import faked | 36 minutes of writes per large store alone; 12% of writes failed with 7 stores at once |
| Sizing tester | Options and fit search | 0.6 to 2.8 s at 5 merchants |
| Analytics | Summary and usage report | Usage report failed 8 times in 10 at 10 merchants |
| Widget | Open, sign-in (returning, email code, guest), profiles, chat, avatar, try-on, cart, sign-out | No errors up to 50 shoppers; quota errors from 150 |

Not covered: real Google imports and real AI calls (faked at their speeds), the Shopify catalog scan, autoscaling across several servers, and 100 stores (10 were built).

### Merchant results

The merchant side works at 5 merchants with no errors, but every step that reads a whole catalog is slow from the start and grows with each merchant. The server itself was never the limit: it used at most 0.43 of its CPU and 1 GB of memory. Every slowdown and failure was a database timeout.

| Step (typical time) | 5 merchants | 10 merchants | 20 merchants | 40 merchants |
|---|---|---|---|---|
| Dashboard, plan, billing | 0.3 to 0.5 s | 0.4 to 0.6 s | 0.6 to 2.5 s | 2.4 to 10 s |
| Tab 1 Persona mapping | 1.3 s | 8.4 s | 13.7 s | 14.4 s |
| Tab 2 item page | 0.5 s | 1.6 s | 5.6 s | 35 s |
| Tab 4 size charts | 5.7 s | 14.6 s | 21.8 s | 74 s, 18 of 39 failed |
| Tab 5 product table | 16.7 s | 20.6 s | 24.0 s | 64 s, 10 of 78 timed out |
| Tab 5 search | 8.8 s | 20.9 s | 11.5 s | 39.7 s |
| Sizing tester options | 2.8 s | 22.8 s | 12.9 s | 64 s, 10 of 39 timed out |
| Usage report | 1.6 s | 8 of 10 failed | 6 of 20 failed | 6 of 39 failed |
| **All requests failed** | **0 of 265** | **9 of 270** | **6 of 540** | **61 of 1,054** |

Each merchant paused 1.5 to 4.5 s between clicks. The 9 test merchant accounts were shared by all sessions, so at 40 merchants about 4 sessions worked on each store at once.

### Catalog work at 10 stores

The fixes hold for one merchant at a time: Step 5 search went from an 8 s timeout to 0.2 s, and the queue check no longer grows with the queue. Anything that runs for several stores at once now fails, because 10 catalogs do not fit in the database's memory.

| Test | Alone | Several at once | 12 December, 3 stores |
|---|---|---|---|
| Step 5 search "dress" | 0.19 s | 8.2 s at 4 merchants; 7 of 48 failed at 16 | 8.2 s, every search failed |
| Step 5 in-stock page | 0.19 s | 16 s for the slowest at 4 merchants | 1.8 s |
| Step 5 page 800 | 4.3 s | 10 of 12 failed at 4 merchants; 47 of 48 at 16 | 1.8 s |
| Agent summary rebuild | 30 s | 8 of 10 failed with 10 stores at once | 23 s |
| Sizing resolve, every record | 14 s | 42 s each for 10 stores, none failed | 13 s |
| Publish writes | 244 documents a second (36 minutes per large store) | 147 a second shared by 7 stores; 87 of 700 batches failed | 681 a second |
| Queue "finished" check | 0.16 to 0.25 s at 5,000 to 20,000 messages | Flat as the queue grows | 0.21 s rising to 0.76 s |

Publish writes slowed from 681 to 244 documents a second for one store. Two causes: the new search index is updated on every write, and the disk was at its baseline speed. During the 7-store publish the database's free memory reached zero.

### Widget results

One server ran every shopper step with no errors at 50 shoppers. From 150 shoppers, errors come from two fixed limits, not from the code. Shoppers were split 5 returning, 3 new by email code and 2 guests in every 10. Each opened the widget, signed in, created or switched a profile, chatted, made an avatar, tried items on, and signed out.

| Shoppers at once | Requests a second | Widget opens | Chat reply | Chat errors | Try-on refused as busy | Server CPU |
|---|---|---|---|---|---|---|
| 50 | 6.4 | 0.3 s | 6.1 s | 0 of 139 | 0 of 43 | 0.27 of 1 |
| 150 | 17.9 | 0.5 s | 6.4 s | 37 of 384 | 63 of 120 | 0.55 of 1 |
| 300 | 31.9 | 3.6 s | 7.2 s | 192 of 676 | 172 of 231 | 0.77 of 1 |
| 600 | 33.6 | 8.4 s | 10 s | 304 of 838 | 120 of 176 | Full; 71 gateway errors |

- **Chat errors** are Google's search quota: 1,344 searches were refused at 300 a minute, shared by every store.
- **Try-on** allows 6 renders at once per server. At 150 shoppers half the try-ons were refused, and those that ran took 30 s.
- **Sign-in, profiles, heartbeats and sign-out** had no failures up to 150 shoppers; the first came at 300.
- **Avatars** took 9 to 13 s at every load, none refused.
- **Database CPU** stayed between 6% and 21%: the widget is not what loads the database.

Production runs 2 to 4 servers, so it would carry about 2 to 4 times these shopper numbers before its CPU fills. Try-on grows with them, at 6 renders per server; the search quota is shared and does not.

### What the re-test found

1. **The database is the first limit at 10 stores.** The catalog mirror for 10 large stores is 15 GB against 1 GB of memory, so every merchant view reads from disk. Micro's baseline disk speed is then the ceiling for everyone. Supabase recommends Micro for databases up to 10 GB; production reaches that at about 5 to 6 large stores.
2. **A slow page starts the heaviest job there is.** When a Step 5 read times out, the app treats the mirror as unusable and walks the store's whole catalog from Google, then rewrites all 534,000 rows. The busier the database, the more often this fires, which makes it busier still. The same full walk also starts whenever a merchant opens Step 5 more than 6 hours after the last one.
3. **Counting and deep pages time out first.** Each Step 5 page counts all 534,000 rows of the store; the count is cached for only 60 s per server. Page 800 reads and skips 20,000 rows. Both failed at 4 merchants.
4. **Publishing several stores at once loses the fast path.** With 7 stores publishing, 12% of mirror writes timed out. The app then marks those stores' mirrors untrusted, so Step 5 and the agent summary fall back to Google until a full walk repairs them. Nothing is lost, but each repair is the heavy job in point 2.
5. **The new search index costs write speed.** It made search 40 times faster, but every publish write now updates it too; it is part of why writes fell from 681 to 244 a second. It takes 1.5 GB for 10 stores and took 29 minutes to build on them.
6. **Sign-ups are CPU-heavy by design.** Password hashing takes about 0.25 s of CPU each, so 30 merchants signing up in the same second wait 12 s. This only matters for a launch-day rush.
7. **The usage report fails under load.** It summarises usage inside one database call that times out from 10 busy merchants.

## How the audit was done

This section describes the first audit on 12 December; the 14 December re-test above describes its own setup. Nothing ran against production. All measurements come from persona-dev, a copy of the production database made on 12 December 2026, at the same Micro size.

- **Code review** of every route and background job a merchant or shopper triggers, from sign-up to the widget on a store's site.
- **Data at scale:** Fashionista's catalog (53,914 products, 534,115 ACS documents) was copied twice under new ids, giving three stores of that size on one database (4.3 GB).
- **Merchant simulation:** the app's own database code ran against those stores: the Step 5 table with 1, 4 and 16 merchants at once, the agent's catalog summary rebuild, the sizing resolve step, the publish queue at 5,000 to 20,000 messages, and publish writes for 1 and 2 stores at once.
- **Shopper simulation:** the real app ran locally against persona-dev, with fake ACS, Gemini and Shopify services answering at their real speeds and enforcing ACS's real limit of 300 searches a minute. Virtual signed-in shoppers chatted every 20 to 40 seconds and sent the widget's 15-second heartbeat, in phases of 50, 150, 300 and 600 shoppers at once.
- **Database health** (CPU, memory, disk) was read from Supabase's metrics endpoint during each test, and Supabase's own API logs were used to time every request.

Two limits of the method. The shopper test ran from Beirut to the database in Frankfurt, so it measures the cost of each request but not the absolute ceiling of a Render server sitting next to the database. And 100 stores were not built; their numbers are calculated from what one to three stores measured, using Google's and Gemini's published quotas ([ACS quotas](https://docs.cloud.google.com/retail/docs/quotas), [Gemini rate limits](https://aistudio.google.com/docs/rate-limits)).

## First audit, 12 December: merchant side

The merchant journey is fast where it reads small samples and slow or fragile wherever it handles a whole catalog. The steps a merchant clicks through are fine; the work behind them (scanning, publishing, the Step 5 table, keeping catalogs in sync) is where 100 large stores would break.

| Step | What it does | Measured or found | Verdict |
|---|---|---|---|
| Sign-up, branding, embed | A few small rows per merchant | Negligible load | Scales |
| Column mapping, Setup Tab 1 | Reads a 25-product sample, cached | Same speed for 50 or 50,000 products | Scales |
| Catalog scan (Tab 2) | Reads the whole Shopify catalog page by page under Shopify's rate limit | About 27 minutes for 54,000 products; all merchants' setup jobs run one after another in a single loop | Breaks at a few merchants onboarding at once |
| Brands and charts (Tabs 3, 4) | Per-brand work | Small | Scales |
| Sizing resolve | Reads every product record | 13 s for one 54,000-product store, 15 s for three at once | Scales |
| Publish to ACS (Tab 6) | Imports every product and size to Google | Google allows 100 imports a minute of 100 documents each, for all stores together: 53 minutes minimum per large store. Database writes are not the limit (681 documents a second for one store, 1,231 for two) | Slow; quota-bound |
| Publish queue | One shared queue for every store | 13 KB per message, about 700 MB per large publish; the "finished" check per store took 0.2 s at 5,000 messages and 0.76 s at 20,000, after every batch | Breaks with several stores publishing |
| Step 5 table | Pages the store's catalog mirror | 1.8 s per page for 1 merchant, 3.8 s for 16, disk 100% busy at 16; search failed 100% (8 s timeout) even for 1 merchant | Search broken; slows at about 16 merchants |
| Agent catalog summary | Rebuilt after each publish | 23 s from the mirror (39 s for three stores at once); about 10 minutes when it falls back to reading the whole shared ACS catalog | Scales only while the mirror stays trusted |
| Hourly catalog check | Re-reads every store's whole Shopify catalog, one store at a time | About 10 minutes per large store: 100 stores need about 16 hours per hourly pass | Breaks at about 6 large stores |
| Sizing tester, widget install | Per-request reads | Small | Scales |

**What breaks, in order of how soon:**

1. **ACS product limit.** Google's default is 4 million searchable products per project, shared by every store. Persona sends each size as its own document, so Fashionista alone is 534,115 documents. Seven such stores fill the project.
2. **Step 5 search.** It scans all 534,000 rows of the store's mirror text with no matching index. It already fails for Fashionista's merchant today.
3. **Shared publish queue.** Each message carries the whole product (13 KB). After every batch the worker counts the whole queue and scans every message once per store being published. Those scans grow with each store that publishes at the same time, and a big store's publish holds up other stores' small edits behind it, first in first out.
4. **Background worker inside the web server.** Setup jobs for all merchants run one after another; one 27-minute scan blocks every other merchant's next step. While an instance scans, it also stops draining the publish queue, and all of this shares the CPU with shoppers' widget requests.
5. **Full-catalog walks.** The hourly check re-reads every store's whole Shopify catalog. When a store's mirror is not trusted, the summary rebuild and Step 5 read the entire shared ACS catalog, all customers' products, which grows with every customer. Production's Fashionista mirror is in that untrusted state right now.
6. **Mirror size.** Each large store costs 1.6 to 2 GB of database, mostly sizes stored as full rows that repeat their product's data. 100 such stores would need 160 to 200 GB, and the Micro database's 1 GB of memory already cannot hold one store's working set: 16 merchants on Step 5 drove its disk to 100%.

**What is solid:** the sizing resolve, publish database writes, Tab 1 sampling, caching of store settings, idempotent billing, the import rate limiter that spreads Google's quota across instances, and the 10 December fixes (indexes, keyset paging, retries) all held up under the simulation.

## First audit, 12 December: shopper widget

The widget's own code is light: about 10 ms of server CPU and 61 ms of database time per request, with no database errors at any load tested. What limits it today are outside quotas shared by every store, plus a few gaps that matter once traffic spreads over several servers.

| Shoppers at once | Requests a second | Chat reply (typical) | Failures | Server CPU, memory | Database CPU |
|---|---|---|---|---|---|
| 50 | 6 | 6.3 s | none | 0.08 cores, 184 MB | 7% |
| 150 | 18 | 6.3 s | 91 chat turns (ACS search limit) | 0.15 cores, 258 MB | 7% |
| 300 | 22 | 16 s | 153 chat turns, 70 timeouts | 0.16 cores, 592 MB | 9% |
| 600 | 22 | 61 s | 306 chat turns, about 690 timeouts | 0.16 cores, 922 MB | 10% |

The chat failures from 150 shoppers on are the ACS limit of 300 searches a minute: each chat turn made 1.5 searches and 2.4 Gemini calls on average. The flat 22 requests a second and the timeouts at 300 and 600 came from the test's own network path from Beirut. Supabase's logs show it answered every request in 61 ms typically and under 155 ms for 99% of them, with no errors. On Render, next to the database, that ceiling is far higher. Server memory still grew to 922 MB as requests queued, against 2 GB per Render instance.

| Monthly Persona users (all stores) | Chat turns at the busiest minute | ACS searches a minute (limit 300) | Gemini chat calls a minute | Try-on images a day | Servers needed |
|---|---|---|---|---|---|
| 300,000 (about 10 large stores) | about 3.5 a second | about 315: over the limit | about 500 | about 20,000: needs Gemini Tier 3 (Tier 2 allows 15,000) | 2 instances |
| 3,000,000 (about 100 large stores) | about 35 a second | about 3,150 | about 5,000 | about 200,000 | 8 or more instances (autoscale is capped at 4) |

Assumptions: each Persona user chats 6 turns and makes 2 try-on images in a 10-minute visit; the busiest minute carries 5 times the average.

**Gaps found in the widget code:**

1. **Fixed 17 December, through Redis ([RATE_LIMITS.md](RATE_LIMITS.md)).** *No shared rate limiter.* Without Redis, each server instance keeps its own limits, so 4 instances allow 4 times the intended rate per shopper and per store.
2. **Fixed 21 December: the lookup is kept 15 s on each server.** *Every widget request looks up the store in the database* by its embed token, the 15-second heartbeat included, with no cache. Billing and store settings are already cached for 5 s; this lookup is not.
3. **Fixed 21 December: a nightly job deletes visits older than 200 days.** *Heartbeat rows are never deleted.* Every visit leaves a row in live_sessions forever: about 300,000 new rows a month at 10 large stores. The heartbeat also keeps firing from background tabs.
4. **Fixed 22 December, 96 renders at once per server ([Try-on capacity](#try-on-capacity-22-december)).** *Try-on capacity is fixed per server:* 6 renders at once per instance, 24 at most with 4 instances. At 11 s per render that is about 2 images a second for all stores together, and the Gemini daily image quota runs out before that.
5. **Half fixed: the background worker left these servers on 17 December; the cap of 4 is still on ([OPEN_ITEMS.md](OPEN_ITEMS.md)).** *Autoscaling stops at 4 instances* of 1 CPU and 2 GB, and the background worker runs inside those same instances.

## Try-on capacity, 22 December

Each server took 6 try-on renders at once (`src/lib/try-on/render-gate.ts`); the rest waited up to 30 s and were then refused as busy. It now takes 96, and a render waits up to 60 s for a place.

**What a render costs a server.** Most of a render (about 11 s) is waiting on Google's image model, which costs no memory or processor. The cost is the pictures: the avatar and up to 10 garment photos are downloaded, held in memory and sent. Four things made that expensive, and all four are changed:

- **Shopify sent AVIF.** The app asked stores for `image/avif` first, so Shopify's CDN answered in AVIF, which the model does not read: every Shopify garment, even a small one, was decoded and re-encoded on the server. Try-on fetches now ask only for WebP, JPEG and PNG.
- **Large photos were shrunk to 1,600 px on every render.** Google bills a picture the same whatever its size: the same render with garments at 1,600 px and at 2,800 x 3,725 px was billed the same 4,515 input tokens (two real renders on Gemini, 22 December; the free token count gave 4,405 for 1,600, 2,560 and 3,725 px alike). OpenAI, the 'Fast' engine that Fashionista and Moustache Stores use, bills the same way: 5,808 image input tokens and 1,132 output tokens for both sizes (two real renders, 22 December). A garment the model reads as it is now goes as it is up to 4,096 px and 2 MB; an EXIF rotation included; only larger ones, and formats the engines do not read, are still rewritten. Nothing checks for transparency any more: that served the avatar backgrounds, which are gone (`GARMENT_PASS_MAX_PX` in `src/lib/try-on/image-source.ts`).
- **Garments on Shopify's CDN are fetched ready-sized** with `width=1600&height=1600` (`shopifySizedGarmentUrl`): Shopify resizes and keeps the copy (whole picture, nothing cropped, never enlarged), a third of the bytes to download, hold and send. If that copy fails, the second attempt takes the original.
- **Downloads are limited to 24 at a time per store host on each server** (`withHostSlot`). With 48 renders at once, 480 new connections to cdn.shopify.com in the same instant timed out while connecting, and each timed-out garment fell back to its large original and a shrink.

A cache of shrunk photos on the server was considered and left out: with catalogs of 100,000 products, two shoppers rarely try on the same item close together.

**Measured on Render**, on a temporary server the size of a production one (1 CPU, 2 GB, Frankfurt), with the app's own render code, Google's model faked at 11 s, ten garments per render, photos downloaded live from the stores unless noted. Time is until the last render of the burst finished; memory is the process's peak.

| Renders arriving in the same second | Before: time | Before: memory | After: time | After: memory |
|---|---|---|---|---|
| Fashionista, 48 | 42.6 s, 8 of 48 failed | 755 MB | 13.3 s, none failed | 317 MB |
| Fashionista, 96 | not run | | 15.3 s, none failed | 537 MB |
| MoustacheGroup (up to 2,800 px), 6 | 39.4 s | 1,430 MB | 11.8 s | 194 MB |
| MoustacheGroup, 48 | 86 s | 1,773 MB | 13.8 s | 401 MB |
| MoustacheGroup, 96 | not run | | 15.7 s | 686 MB |
| MoustacheGroup, 120 with the limit of 96 | not run | | 24.2 s, 24 waited, none refused | 663 MB |
| WooCommerce store photos (served from memory), 96 | not run | | 15.0 s | 522 MB |
| WordPress worst case: every garment 2,560 px (served from memory), 96 | not run | | 14.8 s | 1,382 MB |
| Same, 120 with the limit of 96 | not run | | 23.3 s, 24 waited, none refused | 1,553 MB |

- Processor per render fell from 0.9 to 4.75 s (before) to 0.04 to 0.06 s (after). Before, MoustacheGroup's photos alone could bring a server close to 2 GB at the old limit of 6.
- **Why 96, and its margin.** Shopify and real WooCommerce photos stay under 0.7 GB at 96 at once. The worst case, 96 shoppers each trying on ten 2,560 px WordPress photos in the same second, peaked at 1.4 to 1.55 GB in the test process: that is the case to watch, since the live app adds its own 115 to 210 MB.
- **Next ceilings:** Google's own limits on image requests (the Gemini Tier 3 request, P0), and the 4-server autoscale cap.

## The scalability sprint

P0 items are needed before marketing brings in large stores, P1 before about 10 of them, P2 before about 50 to 100. Six code fixes were released to production on 15 December. The remaining P0 items are in working order: code first, paid upgrades and quota requests last. Every change is tested on persona-dev first, then this simulation is run again to confirm the numbers.

Everything not yet released is in [OPEN_ITEMS.md](OPEN_ITEMS.md).

| Priority | Fix | Effect | Effort | Risk | Status |
|---|---|---|---|---|---|
| P0 | Step 5 search: a trigram index on the mirror's search text, and no exact count of every row on each page | Search 0.2 s instead of an 8 s timeout | Done | Slower publish writes; 1.5 GB for 10 stores | Released 15 December |
| P0 | Index the publish queue by store, so the "finished" check reads only that store's messages | The check stays at about 0.2 s from 5,000 to 20,000 messages | Done | Low | Released 15 December |
| P0 | Keep each store's mirror trusted after a publish and stop reading the whole shared ACS catalog as a fallback | Summary rebuilt from the mirror in 30 s instead of about 10 minutes | Done | Medium; failed writes still untrust the mirror | Released 15 December |
| P0 | One lane per merchant in the background worker | One large store's setup no longer makes every other merchant wait | Done | Low | Released 15 December |
| P0 | Stop a timed-out Step 5 read from starting a full catalog walk; run repairs from the worker on a schedule, one store at a time | Removes the feedback loop that adds load when the database is slowest | 1 to 2 days | Low | Released 15 December |
| P0 | Store each store's product counts when its mirror is written; page Step 5 by position, not offset | Step 5 pages stay fast at any page and any number of merchants | 1 to 2 days | Low | Released 15 December |
| P0 | Add Redis (Render Key Value) for the rate limiter | Limits hold across all servers | Hours | Low | Released 17 December: [RATE_LIMITS.md](RATE_LIMITS.md) |
| P0 | Run the background worker as its own Render service | The widget's servers stop sharing CPU with catalog work | Half a day | Cost: one more server | Released 17 December, on Render Workflows: each job runs on its own machine. [BACKGROUND_JOBS.md](BACKGROUND_JOBS.md) |
| P0 | Request Google quota raises: ACS products (4 million to 60 million or more), searches (300 to 3,000 or more a minute), imports (100 to 1,000 or more a minute); move Gemini to Tier 3 | Removes the cap of about 7 large stores and the chat errors from 150 shoppers | Forms only; Google answers within 48 hours | None | Not started |
| P0 | Move the database from Micro to Small after the code fixes, and to Medium before 5 large stores | Memory and disk speed for several large catalogs; the limit the re-test hit first | Settings; a few minutes of downtime | Cost: about $15, then about $60 a month | Small since 20 December (a few minutes offline); Medium before 5 large stores |
| P1 | Store the mirror as one row per product with its sizes inside, not a full row per size | About 1.5 GB down to about 0.2 GB per large store; reads several times faster | 3 to 5 days | Medium; every read and write of the copy is rebuilt | Released 20 December: 2,462 MB down to 286 MB for the 4 stores, the same answers, reads as fast as before and the slowest much faster |
| P1 | Queue product ids, not whole 13 KB products | Queue 10 to 100 times smaller | 1 day | Low | Not started |
| P1 | Read full catalogs with Shopify's Bulk Operations export instead of page by page | Scan, publish and sync of 54,000 products in minutes instead of about 30 | 3 to 4 days | Low | Not started |
| P1 | Hourly sync: rely on webhooks plus products changed since the last sync, spread stores across the hour | Hourly work stays small as stores grow | 2 days | Low | Released: every store reads only what changed since 21 December, after the side-by-side review ([CATALOG_SYNC.md](CATALOG_SYNC.md)); stores spread across the hour since 21 December |
| P1 | Raise try-on capacity (a render queue or more renders per server) and Render autoscale above 4 servers | Fewer "busy" try-ons from 150 shoppers; room for traffic peaks | 1 to 2 days | Cost | Try-on released 22 December: 96 renders at once per server instead of 6 ([Try-on capacity](#try-on-capacity-22-december)); autoscale above 4 servers not started |
| P1 | Usage report from stored daily totals; cache the embed-token lookup; delete heartbeat rows older than a day; purge old job history and queue archive | The report stops timing out; tables stop growing without limit | 1 to 2 days | None | Released 21 December, changed: the embed-token lookup is kept 15 s per server; a nightly job trims job history to a week, heartbeat rows to 200 days (analytics reads up to 180) and the queue archive to 30 days. The usage report kept its query: indexed, and it never failed in the 21 December re-test (3.2 s at 40 merchants) |
| P2 | Evaluate one ACS document per product with sizes as attributes, instead of one per size | About 10 times fewer documents: publish 10 times faster, far below Google's limits | 1 to 2 weeks with testing | High; size filtering in search must keep working | Not started |
| P2 | First publish through ACS's Cloud Storage bulk import | A 50,000-product store goes live in minutes, not an hour | 3 to 5 days | Medium | Not started |
| P2 | Give persona-dev its own ACS branch and Stripe test keys | Local testing can publish safely | Hours | None | Not started |

### Other issues found during the sprint

Found while building the fixes above. The priorities are suggestions. Issues 1, 2, 3, 4, 6 and 7 were fixed and released on 21 December; issue 5 is in [OPEN_ITEMS.md](OPEN_ITEMS.md).

1. **Fixed 21 December: the address of a request with a session token is counted too.** *A made-up shopper token gets around the widget's limits per shopper and per address* (suggested P1, hours). `callerOf` in `src/lib/embed/resolve.ts` counts a request that carries a sign-in token by that token, before anything checks that the token is real, and then does not count its address at all. A script that sends a new random token with every request is held back only by the store's ceiling: 6,000 paid requests a minute, 15,000 cart and profile requests, 80,000 pings and events. Paid features still need a real sign-in, so no wallet is spent. But such a script can use up a store's ceiling and refuse its real shoppers for the rest of that minute, or fill its analytics with made-up cart, chat and try-on events. Fix: count the address as well, with its larger budget, or count by token only once the session is found.
2. **Fixed 21 December: a store's hourly sync waits while it publishes.** *During a publish, the hourly sync writes the catalog a second time* (suggested P1, hours). The publish id is part of every product's fingerprint (`sourceConfigKey` in `src/lib/catalog/source-hash.ts`), and `getAcsPublishStampId` (`src/lib/db/sizing-runs.ts`) returns the new publish's id as soon as the publish is queued. The hourly sync then sees the store's products as changed and queues them alongside the publish, so a large store's publish can cost up to twice its writes and Google import quota. Fix: skip a store's hourly sync while its publish is pending or running, as it already does during a backfill.
3. **Fixed 21 December: the lookup fails instead of answering "no publish", and the sync or the queue tries again.** *A database error while reading the publish id makes the hourly sync write the whole catalog, twice* (suggested P1, an hour). `getAcsPublishStampId` returns no id when the database does not answer, which changes every product's fingerprint: that hour writes every product again, and the next hour, with the id back, writes them all once more. For Fashionista that is 53,914 products twice. Fix: let the error fail that hour's sync, which is then retried, instead of reading on without an id.
4. **Fixed 21 December: the daily full read takes out of stock what the store no longer has, at most 50 or a tenth of the store at once (`retire-gone.ts`).** *A product deleted in the store stays in Google if its deletion notice was lost* (suggested P1, about a day). The hourly sync adds and updates products but never removes one; only a finished publish retires what the store no longer has (`retireStaleAcsProducts` in `src/lib/catalog/acs/catalog-reads.ts`). Until the store publishes again, shoppers can be shown a product that is gone. Fix: on the daily full read, compare the store's product ids with the mirror's and retire the missing ones.
5. **persona-dev holds production keys** (P2, in the table above). `.env.local` points at persona-dev but carries the production ACS, Gemini and Stripe keys, so a publish from a developer's machine would write to the live Google catalog. Until persona-dev has keys of its own, nothing is published from a local machine.
6. **Fixed 21 December, with `<`. Tests also no longer reach a real database (`vitest.setup.ts`).** *One test sometimes fails on its own* (suggested P2, minutes). In `src/app/api/store-connection/mapping-options/route.test.ts`, "answers a revisit from the last store read and re-reads when asked to" fails when its two requests land in the same millisecond: `src/lib/cache/swr-cache.ts` counts an entry as fresh while `Date.now() - entry.builtAt <= maxAgeMs`, which holds at 0 ms when `maxAgeMs` is 0. It failed 4 runs in 6 when run alone. Fix: `<` instead of `<=`, or treat 0 as "always read again".
7. **Fixed 21 December: each store syncs on its own minute of the hour, taken from its id.** *Every store's hourly sync starts in the same few minutes* (part of the P1 hourly sync item, hours). All four production stores run at about 3 to 6 minutes past the hour: the "spread stores across the hour" half of that item is not done. With many stores, they would wait behind the two-at-a-time limit at the top of every hour. Fix: give each store its own minute, taken from its id.

## Appendix: raw measurements and test setup

First audit only: all timings below are on persona-dev (Supabase Micro, 1 GB RAM, eu-central-1), 12 December 2026, with three stores of 53,914 products and 534,115 documents each.

| Test | Load | Typical | Slowest 5% | Failed |
|---|---|---|---|---|
| Step 5, first page | 1 / 4 / 16 merchants | 1.8 / 2.0 / 3.8 s | 2.1 / 2.3 / 4.0 s | 0 |
| Step 5, page 800 | 1 / 4 / 16 merchants | 1.8 / 2.4 / 3.4 s | 1.9 / 2.7 / 4.6 s | 0 (disk 100% busy at 16) |
| Step 5, search "dress" | 1 / 4 / 16 merchants | 8.2 / 8.2 / 15.9 s | 8.2 / 8.4 / 16.4 s | 3 of 3 / 12 of 12 / 48 of 48 |
| Agent summary rebuild from mirror | 1 / 3 stores | 23 s / 39 s |  | 0 |
| Sizing resolve, every record | 1 / 3 stores | 13 s / 15 s per store | 0.33 / 0.39 s per page | 0 |
| Publish writes to mirror | 1 / 2 stores | 681 / 1,231 documents a second | 0.17 / 0.19 s per batch | 0 |
| Queue "finished" check per store | 5,000 / 10,000 / 20,000 messages | 0.21 / 0.26 / 0.76 s |  | 0 |

Widget test: virtual shoppers signed in with real sessions, chatting through the real chat route; fake external services at Gemini 2.2 s, ACS search 0.35 s, Shopify 0.3 s, image 11 s. Supabase API logs for the test window: up to 4,700 requests a minute, 61 ms typical, under 155 ms for 99%, no 5xx or 429 responses.

Cleaned up on 14 December, after the re-test: all 9 copied stores and the two Sim Stores (about 4.8 million catalog rows), every test merchant, shopper and login code (all on the reserved `@example.invalid` domain), the `sim` schema and its scheduled jobs are deleted from persona-dev. Persona-dev is back to its 5 real users and 4 real stores. The test scripts, the temporary branch `sim/scalability-test` and the temporary API key are deleted. The Render test service persona-sim-temp is suspended and still has to be deleted from the Render dashboard. Kept on persona-dev: the P0 fixes' two migrations, including the search index. The dev disk stays at 27 GB because Supabase disks can't shrink (about $2.40 a month).

Also fixed during the audit: `tsconfig.json` now excludes the local `clients-merchants` folder. A downloaded Shopify theme file there was the cause of the long-standing local type error and of the local build failure.
