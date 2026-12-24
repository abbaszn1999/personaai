# Background jobs on Render Workflows

Scanning a store, publishing to Google, the hourly sync, repairs and cleanups can run in two places:

| Mode | Where the work runs | Setting on the web service |
|---|---|---|
| In-process (default) | Inside the web servers, beside shoppers' requests | `BACKGROUND_JOBS` not set |
| Workflows | Each job on its own machine, started when due and shut down when it ends | `BACKGROUND_JOBS=workflows` |

The work waiting to be done is in the database in both modes, so switching loses nothing.

## How it works

1. Every web server looks for due work every 5 seconds (`src/lib/jobs/dispatch.ts`).
2. It claims the job in the `background_jobs` table, so no other server starts the same one, and asks
   Render to run it.
3. Render starts a machine, which runs the job (`src/lib/jobs/run.ts`) and renews its claim every 30 seconds.
4. When the job and everything it set going have ended, the claim is given up and the machine stops.

| Job | What it does | At once |
|---|---|---|
| `store-setup` | Scan, sort brands, match charts, start a publish; also Sync of new products | 3 stores |
| `store-columns` | Read every product's columns for Stage 1 | 3 stores |
| `store-backfill` | Queue newly selected categories | 3 stores |
| `store-sync` | The hourly check of one store (see `CATALOG_SYNC.md`) | 2 stores |
| `publish-queue` | Send queued products to Google: every store's in one job while stores share one Google project; once store projects are on (`ACS_STORES_FOLDER_ID`), a job per store with products waiting, each taking only its own | 1, or `PUBLISH_JOBS` (4) stores once store projects are on |
| `setup-reset` | Finish Start from scratch | 1 |
| `mirror-repair` | Correct our copy of the catalogs | 1 |
| `upkeep` | Hourly agent summaries and billing check. Once a day it also removes stored files whose store, shopper or merchant no longer exists (`storage/orphan-sweep.ts`): deleting a store or an account removes its rows but never its files. Only files more than a day old, whose name names an owner that is gone; a failed read removes nothing | 1 |
| `acs-stock` | Every 10 minutes once store projects are on: empty the projects of stores that left, prepare new ones, hand new stores a project, watch each store's search limit ([ACS_PER_STORE_PROJECTS.md](ACS_PER_STORE_PROJECTS.md)) | 1 |

The first four share 3 places in all, and hourly syncs may take only 2, so a merchant at their screen
never waits behind them. The limit protects the shared database: raise `BACKGROUND_STORE_JOBS` only
after the database is upgraded.

## When something goes wrong

| What happens | Result |
|---|---|
| A machine dies | Render starts another within seconds and it carries on with the same job |
| Render gives up on it | The claim runs out within 3 minutes. Publishing, syncs and cleanups start again then; an interrupted scan after 20 minutes |
| The publish machine dies | Products it was holding return to the queue after 15 minutes |
| A job fails | It waits 60 seconds before it can start again. A store's hourly check that failed is due again 5 minutes later, then 15 |
| Render refuses or does not answer | Nothing is lost; the next try is 30 seconds later |
| Workflows has a lasting problem | Remove `BACKGROUND_JOBS` from the web service and redeploy: jobs run in the web servers again |

## Settings

| Where | Variable | Value |
|---|---|---|
| Web service | `BACKGROUND_JOBS` | `workflows` |
| Web service | `BACKGROUND_WORKFLOW` | The workflow's slug, e.g. `persona-jobs` |
| Web service | `RENDER_API_KEY` | A key that may only read workflows and run their tasks |
| Workflow | The app's own variables | `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `ACS_*` (not the import limits), `GEMINI_API_KEY`, `OPENAI_KEY_ENCRYPTION_SECRET`, `APP_RESEND_API_KEY`, `RESEND_FROM_EMAIL`. Not Stripe or sign-in |
| Both, optional | `BACKGROUND_STORE_JOBS` | Stores worked on at once. Default 3 |
| Workflow, optional | `ACS_SHARED_IMPORTS_PER_MINUTE` | Default 90. Google allows 100 a minute for the shared project, all stores on it together |
| Workflow, optional | `ACS_IMPORTS_PER_MINUTE_PER_PROJECT` | Default 90. The same allowance for each store's own project |
| Workflow, optional | `CATALOG_DRAIN_CONCURRENCY` | Batches sent to Google side by side. Default 6 |
| Both | `ACS_STORES_FOLDER_ID` | Switches store projects on. Empty: every store on the shared project, one publish job, no `acs-stock` |
| Web, optional | `PUBLISH_JOBS` | Stores publishing at once once store projects are on. Default 4 |
| Workflow only | `ACS_PROVISIONER_CLIENT_EMAIL`, `ACS_PROVISIONER_PRIVATE_KEY`, `ACS_BILLING_ACCOUNT_ID`, `ACS_RESERVE_SIZE`, `ACS_SEARCH_QUOTA_TARGET`, `ACS_PROJECT_PREFIX`, `ACS_QUOTA_CONTACT_EMAIL` | The stock keeper's settings. The provisioner login never goes on the web service |

In Workflows mode `ACS_IMPORTS_PER_MINUTE` is only the fallback for when the database cannot be reached.

## Turning it on

Order matters: the database first, then the workflow, then the web service.

1. Apply `supabase/migrations/20261216000000_background_jobs.sql` and `20261216000100_stale_mirror_ids.sql`.
2. Create the workflow from this repository, with its variables: Render's tools cannot add them later, only the dashboard can. Build:
   `corepack enable; NODE_ENV=development pnpm install --frozen-lockfile; pnpm run build:workflows`.
   Start: `node --enable-source-maps dist/workflows/index.mjs`. Region: the web service's.
3. Check that its release lists the 8 tasks above.
4. Set the three variables on the web service and deploy it.

Deploy the workflow and the web service from the same commit whenever `src/lib` changes.
