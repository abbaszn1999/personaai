import { task, type TaskContext } from "@renderinc/sdk/workflows";
import { runBackgroundJob } from "@/lib/jobs/run";
import { JOB_TASKS, type JobKind } from "@/lib/jobs/kinds";
import { installProcessGuards } from "@/lib/runtime/process-guards";

/**
 * The Render Workflows service: one task per kind of background job. Built by
 * `scripts/build-workflows.mjs` and started on a fresh machine for every run; the web servers decide
 * what to run (`lib/jobs/dispatch.ts`).
 *
 * `BACKGROUND_JOBS` is set here as well, so this side always draws on the shared import allowance
 * whatever its environment holds.
 */
process.env.BACKGROUND_JOBS = "workflows";
// Every batch of the whole service goes through the one publish machine, which spends its time waiting
// on Google rather than working.
process.env.CATALOG_DRAIN_CONCURRENCY ??= "6";

installProcessGuards();

const TIMEOUT_SECONDS = 6 * 60 * 60;

for (const kind of Object.keys(JOB_TASKS) as JobKind[]) {
  task(
    {
      name: JOB_TASKS[kind],
      plan: "flex",
      timeoutSeconds: TIMEOUT_SECONDS,
      // For a machine that dies: the next one carries on with the same claim. A job that fails by
      // itself gives its claim up, so its retry finds nothing to do and the next check starts it again.
      retry: { maxRetries: 2, waitDurationMs: 5_000, backoffScaling: 2 },
    },
    (_ctx: TaskContext, subject: string, token: string) => runBackgroundJob({ kind, subject }, token),
  );
}
