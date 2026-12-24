import { getCurrentAdmin } from "@/modules/auth/lib/admin-session";
import { writeAuditLog } from "@/lib/db/admin";
import {
  assignStoreProject,
  getAcsProject,
  getStoreProject,
  requestSearchLimitLater,
  retryFailedProject,
  setStoreProjectFilling,
  setStoreProjectServing,
} from "@/lib/db/acs-projects";
import { getStoreConnectionById, updateCatalogSyncState } from "@/lib/db/store-connections";
import { retryScheduledJobIn } from "@/lib/db/scheduled-jobs";
import { ensureAcsCatalogAttributes } from "@/lib/catalog/acs/attributes-config";
import { getAcsAccessToken } from "@/lib/catalog/acs/auth";
import { acsConfigFor, chargeHeadersFor, defaultPlacementPath, sharedAcsProjectId, storeProjectsEnabled } from "@/lib/catalog/acs/config";
import { merchantFilterClause } from "@/lib/catalog/acs/isolation";
import { requestMirrorRecheck } from "@/lib/catalog/acs/mirror";
import { forgetAcsRoutes } from "@/lib/catalog/acs/routing";
import { markPathConfigStale } from "@/lib/catalog/path-config/rebuild";
import { ACS_STOCK_JOB, ACS_STOCK_SECONDS } from "@/lib/jobs/schedule";

/**
 * The admin panel's actions on the stores' Google search projects
 * (Documentation/Scalability/ACS_PER_STORE_PROJECTS.md). Each is audited.
 *
 * - `prepare-now`: the stock keeper runs within a minute instead of at its next ten-minute turn.
 * - `retry`: a failed project carries on from the step it failed at.
 * - `start-move`: a live store on the shared project takes a ready project and publishes its whole catalog
 *   into it, while the shared project keeps answering its shoppers.
 * - `compare`: how many products a store's search finds in the shared project and in its own.
 * - `switch`: the store searches only its own project from now on. `switch-back` undoes it.
 * - `request-limit`: asks Google for a higher search limit.
 * - `refresh-fields`: sets the project's catalog fields up again.
 */

type Action = "prepare-now" | "retry" | "start-move" | "compare" | "switch" | "switch-back" | "request-limit" | "refresh-fields";

interface Body {
  action?: Action;
  projectId?: string;
  connectionId?: string;
  perMinute?: number;
}

function bad(message: string, status = 400): Response {
  return Response.json({ error: message }, { status });
}

/** Products a store's search finds in one project: an empty-query browse through the store's own filter. */
/** After a switch either way, the store's catalog copy and its chat summary still describe the project it
 *  read before, which may hold products the other never got: both are rebuilt from the one it reads now. */
async function afterSwitch(connectionId: string): Promise<void> {
  await requestMirrorRecheck(connectionId);
  await markPathConfigStale(connectionId);
}

async function searchableProducts(projectId: string, connectionId: string): Promise<number | null> {
  const config = acsConfigFor(projectId);
  const placement = defaultPlacementPath(config);
  const res = await fetch(`https://retail.googleapis.com/v2/${placement}:search`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${await getAcsAccessToken()}`,
      "Content-Type": "application/json",
      ...chargeHeadersFor(projectId),
    },
    body: JSON.stringify({ placement, visitorId: "system:admin-compare", query: "", pageSize: 1, filter: merchantFilterClause(connectionId) }),
  });
  if (!res.ok) return null;
  const body = (await res.json()) as { totalSize?: number };
  return body.totalSize ?? 0;
}

export async function POST(req: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) return bad("Unauthorized", 401);
  if (!storeProjectsEnabled()) return bad("Store projects are not switched on (ACS_STORES_FOLDER_ID)", 409);

  const body = (await req.json().catch(() => ({}))) as Body;
  const audit = (details: Record<string, unknown>) =>
    writeAuditLog({ adminEmail: admin.email, action: `acs_${body.action}`, details: { ...details, projectId: body.projectId, connectionId: body.connectionId } });

  try {
    switch (body.action) {
      case "prepare-now": {
        await retryScheduledJobIn(ACS_STOCK_JOB, ACS_STOCK_SECONDS, 0);
        await audit({});
        return Response.json({ ok: true, message: "The stock keeper runs within a minute." });
      }

      case "retry": {
        if (!body.projectId) return bad("projectId is required");
        if (!(await retryFailedProject(body.projectId))) return bad("That project has not failed", 409);
        await retryScheduledJobIn(ACS_STOCK_JOB, ACS_STOCK_SECONDS, 0);
        await audit({});
        return Response.json({ ok: true, message: "It carries on from the step it failed at, within a minute." });
      }

      case "start-move": {
        if (!body.connectionId) return bad("connectionId is required");
        // A move is off a shared project. Without one (the live site), a store without a project is
        // handed one from stock automatically, serving from the start.
        if (!sharedAcsProjectId()) {
          return bad("There is no shared project to move from: a store without a project is handed one from stock automatically.", 409);
        }
        const connection = await getStoreConnectionById(body.connectionId);
        if (!connection) return bad("No such store", 404);
        if (await getStoreProject(body.connectionId)) return bad("This store already has a project", 409);
        const projectId = await assignStoreProject(body.connectionId);
        if (!projectId) return bad("No ready project in stock. Use Prepare a project now, and try again when one is ready.", 409);
        forgetAcsRoutes(body.connectionId);
        // A full publish (not only what changed) is what fills the new project; until the switch every
        // write also still goes to the shared project, which keeps answering the store's shoppers.
        await updateCatalogSyncState(body.connectionId, { status: "pending" });
        await audit({ assigned: projectId });
        return Response.json({ ok: true, message: `Moving to ${projectId}: its whole catalog is being published there.` });
      }

      case "compare": {
        if (!body.connectionId) return bad("connectionId is required");
        const own = await getStoreProject(body.connectionId);
        const shared = sharedAcsProjectId();
        const [inShared, inOwn] = await Promise.all([
          shared ? searchableProducts(shared, body.connectionId) : Promise.resolve(null),
          own ? searchableProducts(own.projectId, body.connectionId) : Promise.resolve(null),
        ]);
        return Response.json({ ok: true, message: `Products found: shared project ${inShared ?? "n/a"}, own project ${inOwn ?? "n/a"}.` });
      }

      case "switch": {
        if (!body.connectionId) return bad("connectionId is required");
        if (!(await setStoreProjectServing(body.connectionId))) return bad("This store has no project being filled", 409);
        forgetAcsRoutes(body.connectionId);
        await afterSwitch(body.connectionId);
        await audit({});
        return Response.json({ ok: true, message: "Switched: the store searches its own project (every server within a minute)." });
      }

      case "switch-back": {
        if (!body.connectionId) return bad("connectionId is required");
        if (!sharedAcsProjectId()) return bad("There is no shared project to switch back to", 409);
        if (!(await setStoreProjectFilling(body.connectionId))) return bad("This store is not on its own project", 409);
        forgetAcsRoutes(body.connectionId);
        await afterSwitch(body.connectionId);
        await audit({});
        return Response.json({ ok: true, message: "Switched back: the store searches the shared project again, and keeps writing to both." });
      }

      case "request-limit": {
        const perMinute = Math.floor(Number(body.perMinute));
        if (!body.projectId || !Number.isFinite(perMinute) || perMinute < 300 || perMinute > 100_000) {
          return bad("projectId and a limit between 300 and 100,000 a minute are required");
        }
        // Sent by the stock keeper within a minute: only the jobs machine holds the login that may ask.
        if (!(await requestSearchLimitLater(body.projectId, perMinute))) return bad("No such project", 404);
        await retryScheduledJobIn(ACS_STOCK_JOB, ACS_STOCK_SECONDS, 0);
        await audit({ perMinute });
        return Response.json({ ok: true, message: `Google will be asked for ${perMinute} searches a minute within a minute. Its answer shows here within the hour.` });
      }

      case "refresh-fields": {
        if (!body.projectId || !(await getAcsProject(body.projectId))) return bad("No such project", 404);
        const results = await ensureAcsCatalogAttributes(acsConfigFor(body.projectId));
        await audit({ fields: results.length });
        return Response.json({ ok: true, message: `Catalog fields set up again (${results.length}).` });
      }

      default:
        return bad("Unknown action");
    }
  } catch (error) {
    console.error("[admin/acs]", body.action, error);
    return bad(error instanceof Error ? error.message : "Request failed", 500);
  }
}
