import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { getAcsOverview } from "@/lib/db/admin-acs";
import { AcsActions } from "@/modules/admin/acs-actions";

/** Projects the organization may hold before Google must be asked for more (Quotas & System Limits). */
const ORGANIZATION_PROJECT_LIMIT = 50;
const BILLING_FORM = "https://support.google.com/code/contact/billing_quota_increase";

function when(iso: string | null): string {
  return iso ? iso.slice(0, 16).replace("T", " ") : "—";
}

/** Every store's Google search project, the stock of ready ones, and how full Google's limits are. */
export default async function AcsOverviewPage() {
  const enabled = Boolean(process.env.ACS_STORES_FOLDER_ID);
  const overview = enabled ? await getAcsOverview().catch(() => null) : null;
  const reserve = Number(process.env.ACS_RESERVE_SIZE) || 1;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-[var(--color-text-primary)]">Google search projects</h1>
        <p className="text-sm text-[var(--color-text-muted)]">One Google project per store. Ready ones wait in stock for the next store.</p>
      </div>

      {!enabled && (
        <section className="card-base p-5 text-sm text-[var(--color-text-secondary)]">
          Store projects are not switched on yet: every store uses the shared project (set ACS_STORES_FOLDER_ID).
        </section>
      )}

      {overview && (
        <>
          <div className="grid gap-3 md:grid-cols-3">
            <section className="card-base p-5">
              <h2 className="text-sm font-semibold">Stock</h2>
              <p className="mt-2 text-2xl font-display font-extrabold">
                {overview.counts.ready} ready <span className="text-sm font-normal text-[var(--color-text-muted)]">of {reserve} wanted</span>
              </p>
              <p className="text-xs text-[var(--color-text-muted)]">
                {overview.counts.preparing} preparing · {overview.counts.wiping} being emptied · {overview.counts.failed} failed
              </p>
              <div className="mt-3">
                <AcsActions buttons={[{ label: "Prepare a project now", action: "prepare-now", confirm: "Run the stock keeper now?" }]} />
              </div>
            </section>
            <section className="card-base p-5">
              <h2 className="text-sm font-semibold">Stores</h2>
              <p className="mt-2 text-2xl font-display font-extrabold">{overview.counts.serving} live on their own project</p>
              <p className="text-xs text-[var(--color-text-muted)]">{overview.counts.filling} moving</p>
            </section>
            <section className="card-base p-5">
              <h2 className="text-sm font-semibold">Google&apos;s limits</h2>
              <p className="mt-2 text-sm">
                Organization: {overview.projects.length} of {ORGANIZATION_PROJECT_LIMIT} projects (store projects only)
              </p>
              {overview.billingAccounts.map((row) => (
                <p key={row.account} className="text-sm">
                  Payment account {row.account}: {row.projects} store project(s)
                </p>
              ))}
              <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                A payment account starts at 5 projects.{" "}
                <a className="underline" href={BILLING_FORM} target="_blank" rel="noreferrer">
                  Ask Google for more
                </a>
              </p>
            </section>
          </div>

          <section className="card-base overflow-x-auto p-5">
            <h2 className="text-sm font-semibold">Every project</h2>
            <table className="mt-3 w-full text-left text-sm">
              <thead className="text-xs text-[var(--color-text-muted)]">
                <tr>
                  <th className="py-2 pr-4">Project</th>
                  <th className="py-2 pr-4">Store</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Search limit</th>
                  <th className="py-2 pr-4">Busiest minute</th>
                  <th className="py-2 pr-4">Created</th>
                  <th className="py-2 pr-4" />
                </tr>
              </thead>
              <tbody>
                {overview.projects.map((row) => {
                  const usage = row.usage as { searchLimitPerMinute?: number | null; busiestSearchMinute24h?: number | null };
                  return (
                    <tr key={row.project_id} className="border-t border-[var(--color-border)] align-top">
                      <td className="py-2 pr-4 font-mono text-xs">{row.project_id}</td>
                      <td className="py-2 pr-4">
                        {row.connection_id ? row.storeName || row.connection_id.slice(0, 8) : <span className="text-[var(--color-text-muted)]">in stock</span>}
                      </td>
                      <td className="py-2 pr-4">
                        <Badge variant={row.status === "serving" ? "success" : row.status === "failed" ? "warning" : "neutral"}>{row.status}</Badge>
                        {row.last_error && <p className="mt-1 max-w-xs text-xs text-[var(--color-text-muted)]">{row.last_error.slice(0, 140)}</p>}
                      </td>
                      <td className="py-2 pr-4">{usage.searchLimitPerMinute ?? row.search_quota_granted ?? "—"}</td>
                      <td className="py-2 pr-4">{usage.busiestSearchMinute24h ?? "—"}</td>
                      <td className="py-2 pr-4 text-xs">{when(row.created_at)}</td>
                      <td className="py-2 pr-4">
                        {row.status === "failed" && (
                          <AcsActions
                            buttons={[{ label: "Retry", action: "retry", projectId: row.project_id, confirm: "Carry on from the step it failed at?" }]}
                          />
                        )}
                      </td>
                    </tr>
                  );
                })}
                {overview.projects.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-3 text-sm text-[var(--color-text-muted)]">
                      No projects yet. The stock keeper prepares the first within minutes.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-[var(--color-text-muted)]">
              A store&apos;s own actions (move, switch, limit) are on its <Link className="underline" href="/admin/merchants">merchant page</Link>.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
