# One Google search project per store: the plan

Written 23 December 2026. Owner's decision: every store gets its own Google Cloud project for AI Commerce
Search (ACS). Nothing is shared between stores: not the products, not the limits, not Google's learning and
not the cost. This replaces today's set-up, where every store sits in one shared project and is kept apart
only by a store filter on each search.

Why: every Google limit is per project. In one shared project, one busy store uses up the searches and the
publishing speed of all the others, and 4 million products is a ceiling for the whole business. With one
project per store, every store has its own 300 searches a minute (raised on request), 100 publishes a
minute and 4 million products, and each new store brings its own.

The research behind this is in `reports/Google Cloud limits for Persona growth.md`. That report recommends
shared "pool" projects; the owner chose one project per store instead.

## What is already done

All of this is in the new Google organization and changes nothing live.

| Done | Details |
|---|---|
| Organization **autommerce.com** (ID 840901614419) | Cloud Identity Free, no cost. The owner's Gmail is Organization Administrator, Project Creator, Organization Policy Administrator, Billing Account Creator and Cloud Quotas Viewer. Login for the organization itself: admin@autommerce.com |
| Organization rules loosened where needed | Outside accounts may be added (needed for the Gmail). Key files for robot logins are allowed only in the control project |
| **Control project** `autommerce-persona-control` | Not billed. Holds the robot login that creates store projects, `persona-provisioner`. Its key file is on the owner's computer only, at `C:\Users\hasso\.persona-keys\` |
| **Folder `persona-stores`** (ID 154914583340) | Where client store projects are created. `ACS_STORES_FOLDER_ID` |
| **App login** `persona-runtime@autommerce-persona-control.iam.gserviceaccount.com` | Search and publish rights (Retail Admin) and the right to charge each project (Service Usage Consumer) on the folder, so it reaches every store project in it and nothing else. Its key file is next to the provisioner's, for Render's settings at release |
| Test store projects `autommerce-store-test-1`, `psdev-f99a1bgyx6` | Used for the tests on 22 and 23 December. Taken off "My Billing Account 2" and deleted on 24 December, together with the two empty "My First Project"s Google made (`round-essence-518513-c7`, `woven-surface-518723-n5`); Google keeps a deleted project restorable for 30 days. The organization now holds only the control project. The test project's row is gone from persona-dev's `acs_projects` |
| Proven end to end | Create project, link billing, switch on search, accept terms, set up catalog fields, publish, and search ("dress" found 52 of 60) all ran automatically |
| **Payment account for client stores:** "My Billing Account 2" `013579-C1D749-0E85BD` | Owner's decision, 24 December, for now: open, and the robot that creates projects may link projects to it. `ACS_BILLING_ACCOUNT_ID`. 3 of its 5 places used since 24 December: Moustache's project, Fashionista's and the ready spare |
| A new account made for this, `0113EB-43A572-74EE09` | Created 24 December, but Google showed it as closed. Not used: renamed "Closed - not used", the robot's permission removed. Google never deletes a payment account; a closed one stays in the list and costs nothing |

### What the test taught us

1. **Every call must name the store's own project as the one to charge** (the `x-goog-user-project` header).
   Without it Google charges the robot's home project, and all stores would share one set of limits again.
2. **A brand-new catalog takes about 35 minutes to settle.** Before that, the store filter is sometimes
   refused. This is why stores get projects that were prepared in advance.
3. **The app's catalog set-up fails on one field ("colors") in a brand-new catalog.** The live catalog is
   old, so this never showed. Small fix.
4. **Products must go in only after the catalog has settled.** The first test products went in 5 minutes after
   the catalog fields were set up, and their search results came back without title, price or picture.
   Loaded again after the catalog had settled, every detail came back within 5 minutes (confirmed 23
   December). Google applies the field settings when it stores a product, not afterwards. Prepared projects
   follow this rule by design: a store's products only go into a project that is already `ready`.

## Limits and payment accounts

| Limit | Now | Plan |
|---|---|---|
| Projects in the organization | 50 | Enough for launch. Ask Google for more once about 30 are used; Google marks it as raisable. A deleted project still counts for 30 days |
| Projects one payment account can pay for | 5 per account | **"My Billing Account 2"** pays for client stores, for now: 3 of its 5 places used (the two real clients and the spare). Send Google's increase form for it before about the second new client |
| Searches per store | 300 a minute per project | Each new project asks Google for 1,000 a minute automatically. Big stores ask for more when needed |

Payment accounts after the move:

| Payment account | Pays for |
|---|---|
| **My Billing Account 2** | Client store projects only, for now |
| My Billing Account 3 | The old Persona project and the 4 AI Studio projects, unchanged |
| To decide before phase 7 | Dev's store projects |

The payment account can be changed at any time: one setting on the jobs (`ACS_BILLING_ACCOUNT_ID`), and the
robot needs Billing Account User on the new one. A store project already on an account stays there until it is
moved; an account must never be closed while store projects are on it.

## How it will work

### The life of a store's project

1. **Preparing:** the stock keeper creates a project in the "persona-stores" folder and links it to the
   client stores' payment account. It then switches on search, accepts Google's terms, sets up the catalog fields, asks Google for
   the higher search limit, and waits until the catalog has settled.
2. **Ready:** the project waits in stock.
3. **Filling:** a store is given a ready project, and its catalog is published into it at full speed.
4. **Serving:** the store's chat searches its own project.
5. **Wiping:** the store leaves. Its products and shopper history are deleted, and the project goes back to
   stock. It is never deleted, because a deleted project still counts against the limit for 30 days.

### New client

The client connects their store and gets a ready project from stock at once. The first publish goes into it
in parallel with every other store. The stock keeper sees one fewer ready project and prepares the next.
If the stock is empty, the store waits for one: its first publish is not started (its product updates are
skipped too, as the first publish carries everything) until the stock keeper hands it the next ready project,
about 40 minutes after one is started, and then starts by itself. Nothing of it goes anywhere else
meanwhile: the live site has no shared project (since 25 December, `awaitingOwnProject` in `routing.ts`).

### Every day

Hourly syncs, webhooks, shopper searches and shopper events work as today, each in the store's own
project. The limit watcher checks each project's use and asks Google for more search capacity before a
busy store needs it.

### When Google says no

When Google refuses a new project (payment account or organization full), the owner gets an email with
the form to send while there is still stock left. Until it is approved, stores already live are not
affected; only new stores wait.

## Database

One new table. Nothing else changes: a project belongs to a **store connection** (one per account), not to
a Persona project (`workspaces`).

**`acs_projects`**: one row for every Google store project, including the ones in stock.

| Column | Holds |
|---|---|
| `project_id` (key) | Google's project id, for example `ps-7k2m9x` |
| `project_number` | Google's number for it |
| `connection_id` | The store using it; empty while in stock. Unique: one store, one project. Set back to empty if the store connection is deleted |
| `status` | `preparing`, `ready`, `filling`, `serving`, `wiping`, `failed` |
| `billing_account` | The payment account it is linked to |
| `search_quota_requested`, `search_quota_granted` | What was asked of Google, and what Google gave |
| `setup_steps` | Each preparation step with its time, so a failed one resumes where it stopped |
| `last_error` | Why the last step failed |
| `usage` | The limit watcher's latest reading, for the admin panel: searches in the last 24 hours, the busiest minute, publishes today, products stored |
| `usage_checked_at` | When `usage` was read |
| `created_at`, `ready_at`, `assigned_at`, `serving_since`, `released_at`, `updated_at` | When each stage happened |

Row-level security on, with no public access: only the server reads it. A store with no `serving` row
keeps using the old shared project. That is what lets the 4 live stores move one at a time, and move back
in seconds.

No change is needed to `background_jobs` (job kinds are free text) or `shared_rate_limits` (each project's
publishing allowance is just a new name). The publishing queue stays one queue for every store, with two
new functions that read it one store at a time (`catalog_queue_read_for_connection`,
`catalog_queue_waiting_connections`), so each store's publish job takes only its own products.

## Settings (environment variables)

| Setting | Change | Where | Notes |
|---|---|---|---|
| `ACS_CLIENT_EMAIL`, `ACS_PRIVATE_KEY` | **New values** | Web + jobs | A new robot login, `persona-runtime`, in the control project. It reaches every store project through the folder |
| `ACS_STORES_FOLDER_ID` | **New** | Web + jobs | The folder holding the store projects |
| `ACS_BILLING_ACCOUNT_ID` | **New** | Jobs | "My Billing Account 2", `013579-C1D749-0E85BD`, for now |
| `ACS_PROVISIONER_CLIENT_EMAIL`, `ACS_PROVISIONER_PRIVATE_KEY` | **New** | **Jobs only** | The robot that creates projects. Kept off the web servers |
| `ACS_PROJECT_PREFIX` | **New** | Jobs | Start of new project ids, `ps-` |
| `ACS_RESERVE_SIZE` | **New** | Jobs | Ready projects to keep: 1 until Google raises the payment account, then 3 |
| `ACS_SEARCH_QUOTA_TARGET` | **New** | Jobs | Searches a minute to request for each new project: 1,000 |
| `ACS_IMPORTS_PER_MINUTE_PER_PROJECT` | **New** | Jobs | Publishing speed per project. Default 90, under Google's 100 |
| `PUBLISH_JOBS` | **New**, optional | Web | Stores publishing at once, each on its own machine. Default 4 once store projects are on; 1 (every store in one job, as before) while they are off |
| (no control-project setting) | — | — | The provisioner's set-up calls are charged to its own project, the control project, without naming it |
| `ACS_QUOTA_CONTACT_EMAIL` | **New**, optional | Jobs | The address Google may write to about a search-limit request. Falls back to `ADMIN_EMAIL`; with neither, no request is sent and the alert says to ask by hand |
| `ADMIN_EMAIL`, `APP_RESEND_API_KEY` | Existing, now also used | Jobs | Where the store-project alerts go, and how they are sent |
| `ACS_PROJECT_ID` | **Removed from the live site, 25 December** | Web + jobs | The old shared project, kept during the move for stores not yet moved. The live site has none now; dev keeps it as its only project |
| `ACS_LOCATION`, `ACS_CATALOG_ID`, `ACS_BRANCH_ID` | **Removed** | Web + jobs | Always `global`, `default_catalog`, `0`; written into the code |
| `ACS_SHARED_IMPORTS_PER_MINUTE` | **Removed** | Jobs | Replaced by the per-project allowance |
| `ACS_IMPORTS_PER_MINUTE` | Kept | Jobs | Only the fallback when Redis and the database cannot be reached, now per project |

`render.yaml` and `Documentation/RENDER_DEPLOY.md` change to match. The provisioner key goes on the
`persona-jobs` workflow only, not in the shared `persona-secrets` group.

## Background jobs

| Job | Change |
|---|---|
| `publish` | Today one machine for every store, because all stores share one publishing allowance. After: several machines at once, each store's allowance counted separately (`acs-imports:<project>`) |
| `sync`, `setup`, `columns`, `backfill` | Unchanged, except every Google call goes to the store's project |
| `repair` | Walks only the store's own project, which is much faster than walking every store's products |
| `upkeep` | Unchanged. The **limit watcher** runs inside `acs-stock` instead (below) |
| **New: `acs-stock`** | Every 10 minutes: empties the projects of stores that left and returns them to stock; carries on preparing; hands a ready project to a new store that connected while the stock was empty; tops the stock up (2 new projects a run at most); about hourly reads each store's search limit and busiest minute and asks for double past 70%. A Google limit stops new projects (the stopped one is retried every 6 hours) and emails the admin once a day |
| Start from scratch | A store on its own project has every product deleted in one go, then the usual check that nothing is left |

## Code changes

| Area | Change |
|---|---|
| `src/lib/catalog/acs/config.ts` | `projectFor(connectionId)`: the store's `serving` project from the database (cached about a minute), else the old shared project during the move. Fixed values for location, catalog and branch |
| `src/lib/catalog/acs/client.ts` | Every call takes the store, or reads it from the product id (`<store>_<product>`). Sends the `x-goog-user-project` header. Import limiter per project |
| Writes during `filling` | Product writes go to both the serving and the filling project, so the new project is complete at the switch and the old one stays current until then |
| `src/lib/catalog/acs/attributes-config.ts` | Set-up for one project. Dynamic fields remembered per project. The "colors" fix |
| New `src/lib/catalog/acs/provision.ts` | Google's set-up calls: create the project in the folder, link billing, switch on services, accept terms, switch on search, catalog fields, search-limit request, settling check |
| New `src/lib/db/acs-projects.ts` | Reads and writes `acs_projects` |
| `catalog-reads.ts`, `stage-five-listing.ts`, `mirror-repair.ts`, `path-config/rebuild.ts` | Catalog walks list only the store's project |
| `sync.ts`, `process-queue.ts`, `user-events.ts`, `search-adapter.ts` | Pass the store to every Google call |
| Disconnecting a store, start from scratch | Wipe the store's project (`acs-wipe`) instead of deleting product by product from the shared catalog |
| `src/lib/jobs/kinds.ts`, `src/workflows/index.ts` | The new jobs; publishing on several machines |
| Alerts | Email to the admin when Google refuses a project or the stock is empty |
| Scripts `acs-bootstrap`, `acs-doctor`, `acs-purge-connection` | Take a store, or a project |
| Tests | About 10 test files that set `ACS_PROJECT_ID`, plus new tests for routing, the per-project allowance, preparation (with Google's answers simulated) and the move |

## Admin panel

The admin console (`/admin`) shows every store's Google search project, so problems are seen there before a
client notices.

**On each merchant's page** (`/admin/merchants/[id]`), a new "Google search" card:

| Shows | From |
|---|---|
| The store's project id, with a link to it in the Google console | `acs_projects` |
| Status and since when: preparing, ready, filling, serving, wiping, failed | `acs_projects` |
| Products in Google: in stock and out of stock | The store's catalog copy (`acs_catalog_mirror_totals`) |
| Searches in the last 24 hours and 30 days, and their Google cost at $2.50 per 1,000 | Usage already counted per store (`session_usage_events`) |
| Search limit: asked of Google, granted, and the busiest minute in the last day against it | `acs_projects` (`usage`, from the limit watcher) |
| Last publish and last sync | The store's sync state |
| Set-up steps and the last error | `acs_projects` |

Actions on the card, each confirmed before it runs:
- **Ask Google for a higher search limit**: sends the request with a new number.
- **Run the catalog set-up again**: repeats the catalog fields set-up.
- **Switch back to the shared project**: only while the live stores are moving.
- **Wipe and release the project**: only once the store has disconnected.

**A new page, `/admin/acs`**, for the whole business:

| Shows | Why |
|---|---|
| Stock: ready projects against the target, preparing, failed | A new client is never left waiting |
| Places used on each payment account, and organization projects used out of 50 | When to send Google's forms |
| Every project: store, status, search limit, busiest minute, created | One view of all stores |
| Refusals from Google, with the form to send | Acting before the stock runs out |

Actions on the page: **Prepare a project now**, and **Retry** for a failed one.

## Build steps

In this order, on a branch, with tests at every step. Nothing is pushed or released before phase 4.

| # | Step | Done when |
|---|---|---|
| B1 | `acs_projects` table (migration), applied to dev | The table exists on dev, and the server can read and write it |
| B2 | Routing: `projectFor(store)`, every Google call sent to the store's project and charged to it, with the shared project as fallback | Tests show each call reaches the right project with the right charge header, and a store without a project still uses the shared one |
| B3 | Publishing allowance per project, and the publish job on several machines | Tests show two stores publishing at full speed each, and one store never over its own 90 a minute |
| B4 | Writes to both projects while a store is `filling` | Tests show a sync during filling reaches both |
| B5 | Catalog walks (Step 5, repair, chat summary, after-publish clean-up) per project | Tests show a walk reads only the store's own project |
| B6 | Catalog set-up per project, "colors" fixed, "conditions" returned as on the live catalog | A fresh catalog is set up with no error |
| B7 | Preparation (`provision.ts`): create, billing, services, terms, search, fields, search-limit request, settling check with a test product (store filter and product details) | Tests with Google's answers simulated; then one real project prepared on "My Billing Account 2" reaches `ready` by itself |
| B8 | Jobs `acs-stock` and `acs-wipe`, the limit watcher in `upkeep`, the alert emails | A wiped project returns to `ready`; a refusal sends the email |
| B9 | Store hooks: connecting takes a ready project, the first publish waits for one, disconnecting and starting from scratch wipe | Tested end to end on dev |
| B10 | Admin panel: the merchant card and `/admin/acs`, with their actions | Shown and used on dev |
| B11 | Scripts `acs-bootstrap`, `acs-doctor`, `acs-purge-connection` per store | Run against the test store project |
| B12 | `render.yaml`, `RENDER_DEPLOY.md`, `BACKGROUND_JOBS.md` | Match the new settings and jobs |
| B13 | Whole test suite, type check, lint, `next build`, `build:workflows` | All pass |

**Progress** (branch `acs-per-store-projects`, nothing pushed):

| Step | Done | Saved as |
|---|---|---|
| B1 | 23 December: the table on dev, checked | `e1ddb99` |
| B2 | 23 December: routing, charging, the per-project import allowance | `0c06d06` |
| B3 | 23 December: a publish job per store, up to 4 at once; the queue functions on dev, checked | `b02444e` |
| B4 | Covered by B2: writes go to both projects while a store is filling | `0c06d06` |
| B5 | Covered by B2: every catalog walk reads the store's own project | `0c06d06`, `d95f378` |
| B6 | 23 December: catalog set-up for any project; "colors" fixed and checked on a new test project | `f14a534` |
| B7 | 23 December: preparation step by step; a real run in the dev folder got through every step to "settled" | `8810418`, `9107181` |
| B8 | 23 December: the `acs-stock` job (wipe, prepare, top up, limit watcher), alert emails | `c47c1cf` |
| B9 | 23 December: a new store takes a project on connecting; leaving or starting from scratch empties it in one go | `0190ff4`, `1124c77` |
| B10 | 23 December: the admin card and `/admin/acs`, including moving a live store (start, compare, switch, switch back) | `6734fb6`, `7f76b4d` |
| B11 | 23 December: `acs-bootstrap` takes a project id; `acs-purge` deletes wherever the store writes | `79372ef` |
| B12 | 23 December: `render.yaml`, `RENDER_DEPLOY.md`, `BACKGROUND_JOBS.md` | `b4f0621` |
| B13 | 23 December: type check clean; every changed file lints clean; `next build` and `build:workflows` pass; 2,639 of 2,641 tests pass, the 2 others being a timing check in `shared-counts.test.ts` that fails only on a busy machine and passes alone (untouched by this work). The 10 lint errors elsewhere were there before and are in files this work does not touch | — |

None of it changes anything until `ACS_STORES_FOLDER_ID` is set: until then every store uses the shared
project and one job publishes them all, exactly as before.

**Phase 3, tested on 23 December** with dev's own code and data, every Google write in test projects (the
dev folder `persona-dev-stores` on "My Billing Account 2"; `autommerce-store-test-1` standing in for the
shared project):

| Check | Result |
|---|---|
| A project prepared from nothing by the app (`psdev-f99a1bgyx6`) | Ready, unattended |
| Dev store "My Store" moved: given the project, full publish of 45 products | 208 documents in both projects, identical |
| Switch | Reads and writes only its own project |
| Chat search with the agent's own scope, 3 minutes after publishing | Browse 45, "shirt" 4, "sneakers" 10, "blue" 30, full product details |
| Step 5 read, hourly sync | 208 documents read from its own project; sync found the 45 unchanged |
| Clear in one go, publish again | 0, then 208 |
| Switch back, switch again | Routes as expected each time |
| Webhooks while filling: a product marked out of stock, one size removed | Changed in the old project; the new one, not holding the product yet, skipped without error |
| The same webhooks once serving | Changed in the store's own project only; the old project untouched |
| Store leaves: project released, the stock keeper wipes it | Back in stock, empty |

Afterwards the test projects and My Store's dev catalog copy were exactly as they started.

**Found, older than this work:** when a product is deleted in the store, or leaves the selected categories,
the app marks only the product's own record out of stock, never its sizes (`getAcsVariantIds`). It looks the
sizes up with a search, and Google's search returns products, not sizes. On the test project the chat's
in-stock search still found such a product, because its sizes were still in stock. The live site runs the
same code (Shopify and WooCommerce delete webhooks). The fix: list the product's sizes from Google by parent
(`primary_product_id`), which found all 10 sizes where the search found none.

Fixed on 23 December (`42dc3d3` here; `99c3469` on the branch `fix-deleted-product-sizes`, for the live site
on its own). Tested against Google with the delete webhook's own code: on the shared project, the product
and all 10 sizes went out of stock and the chat's in-stock search stopped finding it within 40 seconds; on a
store's own project, the same there and nothing in the shared one.

Already affected on the live site (read on 23 December): only Moustache, 13 products whose own record is out
of stock with sizes in stock. Four are a kids' suit and three pairs of socks, kinds Moustache keeps out of
Persona, so they left its selection and kept their sizes in stock; one shirt is unclear; the other eight are
Tom Tailor items where Shopify still sells one size, which is right. A publish from Moustache's Setup takes
them out: after a publish, everything it did not write goes out of stock, sizes included. Since Moustache
moved on 24 December, its shoppers search only its own project, which holds just its current products, so
these no longer reach them and no publish is needed.

Fixed along the way, each with a test:
- **`408afb7`:** the readiness product is stored again when it comes back without details. It was stored before
  the fields took effect.
- **`89eccc0`:** every set-up call to Google times out after 60 seconds. A network drop had hung a run.
- **`8c90086`:** the agent's list of fields a catalog does not know is kept per store, not for all stores.

Not tested by hand:
- **The admin buttons in a browser.** Their actions are tested in code, and the pages build.
- **A real disconnect.** It would delete a dev store's data; the release-and-wipe it ends in was tested instead.
- **Asking Google for a higher search limit.** It sends a real request with a contact address, so it was
  tested in code only. The two readings it acts on were tested against Google (below).

Google pieces for the release, done 23 December:
- **The app's new login on the old shared project:** `persona-runtime` has Retail Admin and Service Usage
  Consumer on `persona-506014`, checked with a read. At the release the app switches to that login, and until
  every store has moved it still searches and writes the shared project, each call charged to the shared
  project by name, as each store project's calls are.
- **Monitoring for the limit watcher:** the watcher uses the project-creating login, which owns every store
  project, so no folder role is needed. Monitoring refuses a call billed to the control project, which has no
  payment account, so each reading is billed to the store's own project, and preparation now switches
  Monitoring on there. Checked on the two dev test projects: search limit 300 a minute, busiest minute read.

## Moving the 4 live stores, then dev

Every step is done only with the owner's yes.

| Phase | What happens | Who | How long |
|---|---|---|---|
| 1. Google set-up | Done 24 December, except Google's increase form: "My Billing Account 2" pays for client stores for now, with all 5 places free and the provisioner allowed to use it. (The "persona-stores" folder, the `persona-runtime` login and their permissions were created, and the product-details check passed, on 23 December) | Owner and developer | Plus Google's 2 or so days on the form |
| 2. Build | Everything in "Code changes", with tests | Developer | About 1.5 weeks |
| 3. Test on dev | Dev keeps the old shared project. One dev store is pointed at the test store project to try everything: publish, chat search, Step 5, hourly sync, webhook, start from scratch, disconnect and wipe, and the stock keeper preparing a project | Developer | 2 days |
| 4. Release | **Done 24 December.** The two database changes on production, the code live on web and jobs (main `7466b33`), the new settings in Render. On this Render set-up the web app and the jobs each hold their own settings (no shared group), so the three shared ones went on both. **No change for shoppers**: every store still uses the old shared project | Owner's yes | 1 hour |
| 5. Prepare | **Started 24 December, 11:57 UTC:** `ps-n5h6cbjwp1` on "My Billing Account 2". By the end of the day three were prepared: `ps-n5h6cbjwp1` (now Moustache's), `ps-8xivxg3lhh` (Fashionista's) and `ps-57ubh8dalb`, ready for the next new store. Each asked Google for 1,000 searches a minute the same day. The stock keeper prepares the store projects, one in stock at a time | Automatic | About 1 hour each |
| 6. Move, one store at a time | **Owner's decision, 24 December: only the two real clients move for now, Moustache then Fashionista.** My Store (the owner's own Shopify store) and the WooCommerce store stay on the shared project until the owner decides. **25 December: both deleted from the live site instead** (owner: not clients), so the live site holds only Moustache and Fashionista. **Moustache moved 24 December:** `ps-n5h6cbjwp1` filled with its 1,564 current products (1,561 in stock), the same as the products the move rewrote in its copy; the shared project still holds 684 of its older products (466 in stock) that left its selection, which its shoppers no longer see. Switched at 12:44 UTC, its catalog copy and chat summary marked to be rebuilt from its own project (by hand; since `a214e34`, live 24 December, a switch from the admin panel does this itself, either way). **Fashionista moved the same day:** `ps-8xivxg3lhh` filled with all 53,914 products in about an hour (0 failed); every product in its copy was rewritten by the move, so no old leftovers and no copy re-check. Both projects found 29,600 products in stock; for "sneakers" every product either one found is held by the other, and the small differences between their results come from matching (a new catalog has none of the old one's learning). Switched at 16:58 UTC. Smallest store first, Fashionista last. For each: fill its project while the old one keeps serving, check that product counts match and test searches, switch, watch for a day, then the next store | Developer, owner's yes per store | About a day per store |
| 7. Move dev | **On hold (owner, 24 December): to be discussed.** Dev gets its own folder, its own robot login and a payment account of its own (decided then, since "My Billing Account 2" now pays for client stores); each dev store gets a project like a live one | Developer, owner's yes | 1 day |
| 8. Clean up | **Live site done 25 December** (owner: the old project is dev's only, and the live site must not rely on it at all): no shared-project setting on the web app or the jobs, the live login's access to the old project removed, and a new store waits for its own project instead of falling back. Checked: the old project has had no request at all since 17:22 UTC on 24 December, just after Fashionista's switch. **The old project's records stay for now:** the 4 dev stores were copied from the live site on 12 December with the same ids, so the records the live stores left there are dev's catalogs too, and deleting them would empty dev. They, and the old project itself, are part of the dev discussion | Developer | Half a day |

**No way back to the shared project since 25 December:** the live site has none (owner's decision). Until
then a moved store's row could be set back from `serving`, and it searched the old shared project again
within a minute.

**Shopper history** (Google's learning from searches and add-to-carts) is not moved. With 147 searches in the
last 30 days there is little to lose, and each store's learning is its own from now on.

## What happens to existing clients and stores

**Live (production): the 4 stores**

| When | What they see |
|---|---|
| Phases 1 to 3 (build and test) | Nothing changes. They keep the old shared project |
| Phase 4 (release) | Nothing changes. The new code is live, but they have no project of their own yet, so they still use the shared one |
| Phase 6 (their move) | No downtime, and nothing for the merchant to do: no reconnecting, no republishing. Their catalog is copied into their own project while the shared one keeps answering shoppers, then they are switched. Settings, Step 5, sizing, mappings and the widget stay as they are, because all of it lives in our database |
| After the move | Their own search limits, products and Google learning. The learning starts again from zero in their new project |
| Phase 8 (clean-up) | Their old copy in the shared project is deleted |

**A new client before phase 5** (no stock yet) starts on the shared project like the live stores, and moves
with them. From phase 5 on, every new client gets their own project straight away.

**Clients who already disconnected** have nothing in Google any more (disconnecting deletes their products),
so nothing to move. Anything else left in the shared project is deleted in phase 8.

**Dev: the 4 dev stores**

| When | What happens |
|---|---|
| Phases 1 to 6 | Nothing changes. Dev keeps using the old shared project. For testing, one dev store is pointed at the test store project, then pointed back |
| Phase 7 | Each dev store gets its own project in a separate dev folder, on dev's own payment account |
| Phase 8 | The shared project is only cleaned after dev has moved, because dev reads from it until then |

## Dev

Unchanged until phase 7: dev keeps using the old shared project. The new flow is tried on dev only through
the test store project. In phase 7, dev gets its own folder, its own robot login and its own payment account,
so dev can never touch a client's project. That also closes the open item about dev using the live Google
keys.

Since 25 December the old shared project is dev's only. The live site names no shared project and its login
has no access to the old one; dev's login (a robot of the old project) has none to the live site's folder,
organization or store projects (checked that day). Dev can therefore publish there without touching the live
site. Dev's stores share their ids with the live stores, as dev was copied from the live site on 12
December, so the old project's records of them are dev's catalogs now. On 25 December dev was slimmed to the
WordPress store, Fashionista and My Store (owner's decision): the Moustache copy and its 14,515 records in the
old project are deleted, as is dev's abbaszn1999 account. Dev's Gemini key
also lives in the old project ("Persona Gemini Key"; the live site's is elsewhere), so dev needs another
before the old project is ever deleted. The rest of phase 7 is to be discussed.

## Cost

Google charges the same per search in one project or many ($2.50 per 1,000), and projects themselves are
free. The test so far cost under $1, on "My Billing Account 2". During a store's move, its catalog is
briefly stored twice, which Google does not charge for.

## Risks and unknowns

| Risk | What we do |
|---|---|
| Product details missing from results on a new catalog | Solved: happens only when products go in before the catalog settles. Projects are prepared and settled before a store gets one, and the settling check also confirms that a test product's details come back |
| Google approves fewer projects or a lower search limit than asked | The stock keeper and the email give warning before a client waits. Request in steps, early |
| Accepting Google's terms and switching on search use Google's preview API, which can change | If it changes, the same two steps are clicks in the Google console. Kept as a written fallback |
| A new catalog needs about 35 minutes to settle | Stores only ever get prepared projects |
| Each store's Google learning starts from zero | Little to lose at today's traffic |

## Still needed from the owner

1. ~~A payment account for client stores~~ Done 24 December: "My Billing Account 2" for now (owner's
   decision), open and empty. The new account made for it showed as closed and is not used.
2. Send **Google's increase form** for "My Billing Account 2", asking for 50 projects:
   https://support.google.com/code/contact/billing_quota_increase. Postponed by the owner until everything
   is done. 3 of its 5 places are used (Moustache, Fashionista, the spare), so it is needed before about the
   second new client. The answers:
   - Billing account `013579-C1D749-0E85BD`
   - The account that creates the projects: `persona-provisioner@autommerce-persona-control.iam.gserviceaccount.com`
   - 50 projects, paid services
   - Reason: isolating clients or environments
   - Description: Persona is an AI shopping assistant for online clothing stores. Each client store gets its
     own Google Cloud project in our organization autommerce.com, running Vertex AI Search for commerce for
     that store's catalog only, so each client's data, limits and costs stay separate. The projects are
     created by our automation (the service account above) and reused, never deleted, when a client leaves.
     We have 4 live client stores today and expect about 50 in the coming months. Our current production
     project, persona-506014, already runs Vertex AI Search for commerce for these clients and is paid
     through billing account 017E0E-8F6F1F-834727.
3. ~~Confirm the defaults~~ Confirmed on 24 December: stock of 1 project for now; 1,000 searches a minute
   requested for each new store; wipe and reuse when a store leaves.
4. ~~A yes for the release and for each store's move~~ Given on 24 December for the release and the two real
   clients' moves. Next: what to do with My Store, the WooCommerce store and dev.
