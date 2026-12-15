import type { WorkflowsTarget } from "./mode";

const START_TIMEOUT_MS = 10_000;

/**
 * Asks Render to run a task on a machine of its own. Resolves once Render has accepted the run, and
 * throws when it has not or did not say: a run that did start after all finds its claim gone and stops.
 *
 * A plain request rather than the SDK's client, which would put the whole SDK in the web server for
 * one call.
 */
export async function startTaskRun(
  target: WorkflowsTarget,
  task: string,
  input: readonly unknown[],
  idempotencyKey: string,
): Promise<void> {
  const response = await fetch(`${target.baseUrl}/v1/task-runs`, {
    method: "POST",
    headers: { Authorization: `Bearer ${target.apiKey}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ task: `${target.workflow}/${task}`, input, idempotencyKey }),
    signal: AbortSignal.timeout(START_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`Render answered ${response.status}: ${(await response.text().catch(() => "")).slice(0, 200)}`);
  }
  await response.body?.cancel();
}
