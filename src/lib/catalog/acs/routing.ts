import { getStoreProject, type StoreProject } from "@/lib/db/acs-projects";
import { acsConfigFor, sharedAcsProjectId, storeProjectsEnabled, type AcsConfig } from "./config";
import { assertConnectionId } from "./isolation";

/**
 * Which Google project a store's ACS calls go to (Documentation/Scalability/ACS_PER_STORE_PROJECTS.md).
 *
 * - No project of its own yet: the shared project, for reads and writes.
 * - `filling` (its catalog is going into its own project): reads from the shared project, which still
 *   answers its shoppers; writes to both, so the new project is complete at the switch.
 * - `serving`: its own project only.
 *
 * Until store projects are switched on (`ACS_STORES_FOLDER_ID`), every store uses the shared project and
 * the table is never read.
 */

/** How long a store's project is remembered. A switch reaches every server within this. */
const ROUTE_TTL_MS = 60_000;

const remembered = new Map<string, { project: StoreProject | null; at: number }>();

async function storeProject(connectionId: string): Promise<StoreProject | null> {
  const hit = remembered.get(connectionId);
  if (hit && Date.now() - hit.at < ROUTE_TTL_MS) return hit.project;
  try {
    const project = await getStoreProject(connectionId);
    remembered.set(connectionId, { project, at: Date.now() });
    return project;
  } catch (error) {
    // A database hiccup must not move a store: the last known answer stands until it can be read.
    if (hit) {
      console.warn("[acs/routing] using the last known project for", connectionId, error instanceof Error ? error.message : error);
      return hit.project;
    }
    throw error;
  }
}

function noProject(connectionId: string): Error {
  return new Error(`[acs/routing] store ${connectionId} has no Google search project, and there is no shared one`);
}

/** The project a store's searches and reads go to. */
export async function acsReadConfig(connectionId: string): Promise<AcsConfig> {
  const shared = sharedAcsProjectId();
  if (!storeProjectsEnabled()) {
    if (!shared) throw noProject(connectionId);
    return acsConfigFor(shared);
  }
  assertConnectionId(connectionId);

  let project: StoreProject | null;
  try {
    project = await storeProject(connectionId);
  } catch (error) {
    // Searching the shared project is safe without knowing: every search there carries the store's own
    // filter, so the worst case is a store that already moved seeing fewer results for a moment.
    if (!shared) throw error;
    console.warn("[acs/routing] project unknown, reading the shared one for", connectionId, error instanceof Error ? error.message : error);
    return acsConfigFor(shared);
  }

  if (project?.status === "serving") return acsConfigFor(project.projectId);
  if (shared) return acsConfigFor(shared);
  if (project) return acsConfigFor(project.projectId);
  throw noProject(connectionId);
}

/** Every project a store's writes go to: one, or two while it is filling. Throws when the store's
 *  project cannot be known, since a write sent to the wrong place would leave its catalog behind. */
export async function acsWriteConfigs(connectionId: string): Promise<AcsConfig[]> {
  const shared = sharedAcsProjectId();
  if (!storeProjectsEnabled()) {
    if (!shared) throw noProject(connectionId);
    return [acsConfigFor(shared)];
  }
  assertConnectionId(connectionId);

  const project = await storeProject(connectionId);
  if (project?.status === "serving") return [acsConfigFor(project.projectId)];
  const targets = [...new Set([shared, project?.projectId].filter((id): id is string => Boolean(id)))];
  if (targets.length === 0) throw noProject(connectionId);
  return targets.map(acsConfigFor);
}

/** The project to walk for one store's catalog: its read project, or undefined (the shared project,
 *  `listProducts`' default) while store projects are off, so a walk then reads exactly as it always did. */
export async function acsWalkConfig(connectionId: string): Promise<AcsConfig | undefined> {
  return storeProjectsEnabled() ? acsReadConfig(connectionId) : undefined;
}

/** Forgets what was remembered about one store (after its switch) or every store (tests). */
export function forgetAcsRoutes(connectionId?: string): void {
  if (connectionId) remembered.delete(connectionId);
  else remembered.clear();
}
