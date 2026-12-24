import { Badge } from "@/components/ui/badge";
import type { MerchantAcsCard } from "@/lib/db/admin-acs";
import { AcsActions, type AcsActionButton } from "./acs-actions";

/** Google charges this for each search (AI Commerce Search list price). */
const DOLLARS_PER_SEARCH = 2.5 / 1000;

const STATUS_LABEL: Record<string, string> = {
  preparing: "Preparing",
  ready: "Ready",
  filling: "Moving: catalog going in, shared project still answering",
  serving: "Live on its own project",
  wiping: "Being emptied",
  failed: "Failed",
};

function consoleLink(projectId: string): string {
  return `https://console.cloud.google.com/ai/retail/catalogs/default_catalog/products?project=${encodeURIComponent(projectId)}`;
}

function when(iso: string | null | undefined): string {
  return iso ? iso.slice(0, 16).replace("T", " ") : "—";
}

/** The "Google search" card on a merchant's admin page. */
export function AcsCard({ card }: { card: MerchantAcsCard | null }) {
  if (!card) {
    return (
      <section className="card-base p-5">
        <h2 className="text-sm font-semibold">Google search</h2>
        <p className="mt-2 text-sm text-[var(--color-text-muted)]">No store connected.</p>
      </section>
    );
  }

  const { project } = card;
  const usage = (project?.usage ?? {}) as { searchLimitPerMinute?: number | null; busiestSearchMinute24h?: number | null };
  const limit = usage.searchLimitPerMinute ?? project?.search_quota_granted ?? null;
  const buttons: AcsActionButton[] = [];
  // Moving is off a shared project; where there is none (the live site), every store takes its own
  // project from stock, and nothing here can send it anywhere else.
  if (!project && card.sharedProject && card.catalogSyncStatus !== "idle") {
    buttons.push({
      label: "Start moving to its own project",
      action: "start-move",
      connectionId: card.connectionId,
      confirm: "Take a ready project for this store and publish its whole catalog into it? The shared project keeps answering its shoppers until you switch.",
    });
  }
  if (card.sharedProject && (project?.status === "filling" || project?.status === "serving")) {
    buttons.push({ label: "Compare product counts", action: "compare", connectionId: card.connectionId, confirm: "Count the products this store's search finds in each project?" });
  }
  if (project?.status === "filling") {
    buttons.push({
      label: "Switch to its own project",
      action: "switch",
      connectionId: card.connectionId,
      confirm: "Switch this store's searches to its own project now? You can switch back at any time.",
      variant: "outline",
    });
  }
  if (card.sharedProject && project?.status === "serving") {
    buttons.push({
      label: "Switch back to the shared project",
      action: "switch-back",
      connectionId: card.connectionId,
      confirm: "Send this store's searches back to the shared project? Its writes keep going to both.",
    });
  }
  if (project && project.status !== "preparing" && project.status !== "wiping") {
    buttons.push({ label: "Ask Google for a higher search limit", action: "request-limit", projectId: project.project_id, confirm: "", asksForLimit: true });
    buttons.push({ label: "Run the catalog set-up again", action: "refresh-fields", projectId: project.project_id, confirm: "Set this project's catalog fields up again?" });
  }
  if (project?.status === "failed") {
    buttons.push({ label: "Retry", action: "retry", projectId: project.project_id, confirm: "Carry on from the step it failed at?", variant: "outline" });
  }

  return (
    <section className="card-base space-y-4 p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">Google search</h2>
        <Badge variant={project?.status === "serving" ? "success" : project?.status === "failed" ? "warning" : "default"}>
          {project ? (STATUS_LABEL[project.status] ?? project.status) : card.sharedProject ? "On the shared project" : "Waiting for its own project"}
        </Badge>
      </div>

      <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-xs text-[var(--color-text-muted)]">Project</p>
          {project ? (
            <a className="text-[var(--color-brand-strong)] underline" href={consoleLink(project.project_id)} target="_blank" rel="noreferrer">
              {project.project_id}
            </a>
          ) : (
            <p>{card.sharedProject ? "Shared" : "None yet: handed one from stock as soon as one is ready"}</p>
          )}
          {project?.serving_since && <p className="text-xs text-[var(--color-text-muted)]">Own project since {when(project.serving_since)}</p>}
        </div>
        <div>
          <p className="text-xs text-[var(--color-text-muted)]">Products in Google</p>
          <p>{card.documents.inStock.toLocaleString()} in stock</p>
          <p className="text-xs text-[var(--color-text-muted)]">{card.documents.outOfStock.toLocaleString()} out of stock</p>
        </div>
        <div>
          <p className="text-xs text-[var(--color-text-muted)]">Searches</p>
          <p>{card.searches.last24h.toLocaleString()} in 24 h</p>
          <p className="text-xs text-[var(--color-text-muted)]">
            {card.searches.last30d.toLocaleString()} in 30 days · ${(card.searches.last30d * DOLLARS_PER_SEARCH).toFixed(2)} at Google
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--color-text-muted)]">Search limit</p>
          <p>{limit ? `${limit.toLocaleString()} a minute` : project ? "Not read yet" : card.sharedProject ? "Shared by every store" : "—"}</p>
          <p className="text-xs text-[var(--color-text-muted)]">
            Busiest minute (24 h): {usage.busiestSearchMinute24h ?? "—"}
            {project?.search_quota_requested ? ` · asked for ${project.search_quota_requested.toLocaleString()}` : ""}
          </p>
        </div>
      </div>

      <div className="grid gap-3 text-xs text-[var(--color-text-muted)] sm:grid-cols-2">
        <p>
          Catalog: {card.catalogSyncStatus} · last sync {when(card.syncedAt)}
        </p>
        {project && (
          <p>
            Set-up: {Object.keys(project.setup_steps).filter((step) => step !== "failures").join(", ") || "—"}
            {project.last_error ? ` · last error: ${project.last_error.slice(0, 160)}` : ""}
          </p>
        )}
      </div>

      <AcsActions buttons={buttons} />
    </section>
  );
}
