/**
 * ACS connection config.
 *
 * Every store is moving to a Google Cloud project of its own (see
 * Documentation/Scalability/ACS_PER_STORE_PROJECTS.md); `routing.ts` decides which project a store's
 * call goes to. Until a store has moved, it uses the shared project every store used before
 * (`ACS_PROJECT_ID`). One catalog and one branch per project, always the same names.
 *
 * `GOOGLE_APPLICATION_CREDENTIALS_JSON` (inline service-account JSON, the practical option in a
 * serverless deploy target with no writable filesystem for a key file) takes precedence over
 * `GOOGLE_APPLICATION_CREDENTIALS` (a file path, for local dev) — `google-auth-library`'s
 * `GoogleAuth` falls back to that and then to ambient ADC automatically if neither is set.
 */
export interface AcsConfig {
  projectId: string;
  location: string;
  catalogId: string;
  branchId: string;
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `[acs/config] Missing required env var ${name}. See the ACS setup notes in the plan's ` +
        `"Phase 1: Project setup" section — this requires a real GCP project with the Retail API ` +
        `enabled before any ACS call can succeed.`
    );
  }
  return value;
}

/** True once stores can have projects of their own: the folder that holds them is configured. Until
 *  then every store uses the shared project and nothing reads `acs_projects`. */
export function storeProjectsEnabled(): boolean {
  return Boolean(process.env.ACS_STORES_FOLDER_ID);
}

/** Cheap presence check for call sites that must degrade gracefully (reads, best-effort writes)
 *  rather than throw — `getAcsConfig()` stays fail-loud for the paths that have no sane fallback. */
export function isAcsConfigured(): boolean {
  return Boolean(process.env.ACS_PROJECT_ID) || storeProjectsEnabled();
}

/** Where stores' Google calls go, in one line for the startup log: the live site names no shared project. */
export function describeAcsSetup(): string {
  const shared = sharedAcsProjectId();
  if (storeProjectsEnabled()) {
    return shared ? `each store on its own project; shared project ${shared} still set` : "each store on its own project; no shared project";
  }
  return shared ? `every store on the shared project ${shared}` : "not set up";
}

/** The project every store shared before having its own; null once it is retired. */
export function sharedAcsProjectId(): string | null {
  return process.env.ACS_PROJECT_ID || null;
}

/** The catalog of one Google project. */
export function acsConfigFor(projectId: string): AcsConfig {
  return {
    projectId,
    location: process.env.ACS_LOCATION ?? "global",
    catalogId: process.env.ACS_CATALOG_ID ?? "default_catalog",
    branchId: process.env.ACS_BRANCH_ID ?? "0",
  };
}

/** The shared project's catalog. For store-specific calls use `routing.ts`, which knows whether the
 *  store has a project of its own. */
export function getAcsConfig(): AcsConfig {
  return acsConfigFor(requireEnv("ACS_PROJECT_ID"));
}

/**
 * The project the app's service account belongs to (`name@<project>.iam.gserviceaccount.com`), or null
 * when it cannot be told. Google charges a service account's calls to this project unless a call names
 * another one, so a call to any other project has to name it (see `acsFetch`).
 */
export function acsCredentialProjectId(): string | null {
  let email = process.env.ACS_CLIENT_EMAIL;
  if (!email && process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON) {
    try {
      email = (JSON.parse(process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON) as { client_email?: string }).client_email;
    } catch {
      email = undefined;
    }
  }
  return email?.match(/@([^.]+)\.iam\.gserviceaccount\.com$/)?.[1] ?? null;
}

/**
 * Google charges a service account's calls to the account's own project unless the call names another.
 * A store's project has its own limits only if its calls are charged to it, so a call to any project
 * other than the account's own names that project. Calls to the account's own project stay as they
 * always were.
 */
export function chargeHeadersFor(project: string | undefined): Record<string, string> {
  const own = acsCredentialProjectId();
  return project && own && project !== own ? { "x-goog-user-project": project } : {};
}

export function catalogPath(config: AcsConfig): string {
  return `projects/${config.projectId}/locations/${config.location}/catalogs/${config.catalogId}`;
}

export function branchPath(config: AcsConfig): string {
  return `${catalogPath(config)}/branches/${config.branchId}`;
}

export function defaultPlacementPath(config: AcsConfig): string {
  // ACS ships a `default_search` serving config on every catalog out of the box.
  return `${catalogPath(config)}/servingConfigs/default_search`;
}
