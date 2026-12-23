import { GoogleAuth } from "google-auth-library";

/**
 * Reads a store project's search limit and how close its busiest minute came to it, for the limit
 * watcher and the admin panel, and asks Google for more. Uses the provisioner login, which owns every
 * project it created. Every read answers null rather than throwing: the watcher records what it could.
 *
 * Monitoring refuses a call billed to a project without a payment account, as the control project is,
 * so the busiest-minute reading is billed to the store's own project. Preparation switches Monitoring
 * on there.
 */

const QUOTAS = "https://cloudquotas.googleapis.com/v1";
const MONITORING = "https://monitoring.googleapis.com/v3";
const SEARCH_QUOTA_ID = "SearchPerMinutePerProject";
const SEARCH_QUOTA_METRIC = "retail.googleapis.com/search_calls";

let auth: GoogleAuth | null = null;

async function token(): Promise<string | null> {
  const email = process.env.ACS_PROVISIONER_CLIENT_EMAIL;
  const key = process.env.ACS_PROVISIONER_PRIVATE_KEY;
  if (!email || !key) return null;
  auth ??= new GoogleAuth({
    credentials: { client_email: email, private_key: key.replace(/\\n/g, "\n") },
    scopes: ["https://www.googleapis.com/auth/cloud-platform"],
  });
  const { token: value } = await (await auth.getClient()).getAccessToken();
  return value ?? null;
}

/** Test hook. */
export function resetLimitsAuthForTests(): void {
  auth = null;
}

/** `billTo` names the project the call is billed to; without it, the login's own (the control project). */
async function getJson<T>(url: string, billTo?: string): Promise<T | null> {
  const bearer = await token();
  if (!bearer) return null;
  const headers: Record<string, string> = { Authorization: `Bearer ${bearer}` };
  if (billTo) headers["x-goog-user-project"] = billTo;
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(60_000) });
  if (!res.ok) {
    console.warn("[acs/limits]", res.status, url.split("?")[0], (await res.text()).slice(0, 200));
    return null;
  }
  return (await res.json()) as T;
}

/** The searches a minute Google currently allows this project. */
export async function readSearchLimit(projectId: string): Promise<number | null> {
  const info = await getJson<{ dimensionsInfos?: Array<{ details?: { value?: string | number } }> }>(
    `${QUOTAS}/projects/${projectId}/locations/global/services/retail.googleapis.com/quotaInfos/${SEARCH_QUOTA_ID}`,
  );
  const value = Number(info?.dimensionsInfos?.[0]?.details?.value);
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** The most searches the project made in any one minute over the last `hours`, from Google's own
 *  quota usage. Null when it cannot be read; 0 when there were none. */
export async function readBusiestSearchMinute(projectId: string, hours = 24): Promise<number | null> {
  const end = new Date();
  const start = new Date(end.getTime() - hours * 60 * 60_000);
  const params = new URLSearchParams({
    filter:
      'metric.type="serviceruntime.googleapis.com/quota/rate/net_usage" AND resource.type="consumer_quota" ' +
      `AND metric.labels.quota_metric="${SEARCH_QUOTA_METRIC}"`,
    "interval.startTime": start.toISOString(),
    "interval.endTime": end.toISOString(),
    "aggregation.alignmentPeriod": "60s",
    "aggregation.perSeriesAligner": "ALIGN_SUM",
    "aggregation.crossSeriesReducer": "REDUCE_SUM",
  });
  const series = await getJson<{ timeSeries?: Array<{ points?: Array<{ value?: { int64Value?: string; doubleValue?: number } }> }> }>(
    `${MONITORING}/projects/${projectId}/timeSeries?${params}`,
    projectId,
  );
  if (!series) return null;
  let busiest = 0;
  for (const one of series.timeSeries ?? []) {
    for (const point of one.points ?? []) {
      const value = Number(point.value?.int64Value ?? point.value?.doubleValue ?? 0);
      if (value > busiest) busiest = value;
    }
  }
  return busiest;
}

/** Asks Google to raise the project's search limit to `perMinute`. Needs a contact address: Google asks
 *  for one with every increase. False when it could not be asked. */
export async function requestSearchLimit(projectId: string, perMinute: number): Promise<boolean> {
  const contact = process.env.ACS_QUOTA_CONTACT_EMAIL || process.env.ADMIN_EMAIL;
  const bearer = await token();
  if (!contact || !bearer) return false;
  const name = `projects/${projectId}/locations/global/quotaPreferences/retail-search-per-minute`;
  const body = {
    name,
    service: "retail.googleapis.com",
    quotaId: SEARCH_QUOTA_ID,
    quotaConfig: { preferredValue: String(perMinute) },
    dimensions: {},
    justification: "Product search for one online store's shopping assistant; its busiest minutes are nearing the current limit.",
    contactEmail: contact,
  };
  // Patch with allowMissing creates the preference the first time and updates it after.
  const res = await fetch(`${QUOTAS}/${name}?allowMissing=true`, {
    signal: AbortSignal.timeout(60_000),
    method: "PATCH",
    headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    console.warn("[acs/limits] could not ask for a higher search limit", projectId, res.status, (await res.text()).slice(0, 200));
    return false;
  }
  return true;
}
