import { assignStoreProject, getStoreProject, setStoreProjectServing } from "@/lib/db/acs-projects";
import { sharedAcsProjectId, storeProjectsEnabled } from "./config";
import { forgetAcsRoutes } from "./routing";

/**
 * A store's own Google project over the store's life (Documentation/Scalability/ACS_PER_STORE_PROJECTS.md):
 * handed one from stock when it connects, emptied when it leaves (the stock keeper wipes a project whose
 * store connection was deleted).
 */

/**
 * Gives a store that has never published a ready project from stock, serving straight away: a new store
 * has nothing in the shared project to keep answering from. A store that already published is left on
 * the shared project; it moves with the planned move, one store at a time. Null when the stock is empty
 * (the stock keeper hands it the next ready one) or store projects are off.
 */
export async function claimProjectForNewStore(connectionId: string, catalogSyncStatus: string): Promise<string | null> {
  if (!storeProjectsEnabled()) return null;
  // Once the shared project is retired there is nothing to fall back to: every store needs its own,
  // whatever its catalog's state.
  if (catalogSyncStatus !== "idle" && sharedAcsProjectId()) return null;
  const existing = await getStoreProject(connectionId);
  if (existing) return existing.projectId;
  const projectId = await assignStoreProject(connectionId);
  if (!projectId) return null;
  await setStoreProjectServing(connectionId);
  forgetAcsRoutes(connectionId);
  return projectId;
}

/** The store's own project when it searches only there; null while it is on the shared project. */
export async function ownServingProject(connectionId: string): Promise<string | null> {
  if (!storeProjectsEnabled()) return null;
  const project = await getStoreProject(connectionId);
  return project?.status === "serving" ? project.projectId : null;
}
