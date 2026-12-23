/**
 * One-time (idempotent) setup for a fresh ACS catalog: registers the custom attributes this app's
 * isolation and scope filters depend on. Run after pointing `ACS_*` env vars at a new catalog, and
 * before the first product import — an unregistered catalog rejects every scoped query.
 *
 * Without an argument it sets up the shared project. A store's own project is set up by the stock keeper
 * while it is prepared; give its id to set it up again by hand:
 *
 *   npm run acs:bootstrap [-- <projectId>]
 */
import { ensureAcsCatalogAttributes } from "@/lib/catalog/acs/attributes-config";
import { acsConfigFor, getAcsConfig } from "@/lib/catalog/acs/config";

async function main() {
  const projectId = process.argv[2];
  const config = projectId ? acsConfigFor(projectId) : getAcsConfig();
  console.log(`Registering catalog attributes on ${config.projectId}/${config.catalogId}...`);

  const labels = {
    created: "registered",
    "configuration-refreshed": "configuration refreshed",
    "retrievable-enabled": "made retrievable",
  };
  for (const result of await ensureAcsCatalogAttributes(projectId ? config : undefined)) {
    console.log(`  ${labels[result.status]}: ${result.key}`);
  }

  console.log("Done.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
