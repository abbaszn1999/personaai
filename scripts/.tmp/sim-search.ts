/**
 * Step 5 search load on persona-dev ONLY: the 10-store data, 16 and 40 merchants searching at once.
 * Not for main. Temporary, for the Step 5 search total fix.
 *
 *   A. "database only": each search asks the database for its page and its total, no memory between
 *      searches (the database's share, as the old code asked for it on every page).
 *   B. "app": the app's own readMirrorPage, with the total kept for a minute and never failing the page.
 */
import { readMirrorPage } from "@/lib/catalog/acs/mirror";
import { db } from "@/lib/supabase/server";

const DEV_REF = "nvcfbhcayojmgpryusnd";
if (!(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").includes(DEV_REF)) throw new Error("Refusing to run: not persona-dev");

const WORDS = ["dress", "shirt", "black", "women", "blue"];

function pct(values: number[], p: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return Math.round(sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]);
}

async function bigStores(): Promise<string[]> {
  const { data, error } = await db.from("acs_catalog_mirror_totals").select("connection_id, total");
  if (error) throw error;
  const sums = new Map<string, number>();
  for (const row of data ?? []) sums.set(row.connection_id as string, (sums.get(row.connection_id as string) ?? 0) + Number(row.total));
  return [...sums].filter(([, n]) => n > 100_000).map(([id]) => id);
}

async function run(label: string, concurrency: number, one: (store: string, word: string) => Promise<{ ok: boolean; unknown?: boolean }>, stores: string[], words: string[]) {
  const ms: number[] = [];
  let failed = 0;
  let unknown = 0;
  await Promise.all(Array.from({ length: concurrency }, async (_, i) => {
    for (let r = 0; r < 3; r++) {
      const store = stores[(i + r) % stores.length];
      const word = words[(i * 3 + r) % words.length];
      const start = performance.now();
      try {
        const result = await one(store, word);
        if (!result.ok) failed++;
        if (result.unknown) unknown++;
      } catch {
        failed++;
      }
      ms.push(performance.now() - start);
    }
  }));
  console.log(JSON.stringify({ label, n: ms.length, failed, total_unknown: unknown, p50_ms: pct(ms, 50), p95_ms: pct(ms, 95), max_ms: Math.round(Math.max(...ms)) }));
}

async function databaseOnly(store: string, word: string) {
  const filters = { p_connection_id: store, p_type: null, p_availability: null, p_brand_keys: null, p_pattern: `%${word}%` };
  const [page, count] = await Promise.all([
    db.rpc("acs_catalog_mirror_page", { ...filters, p_after_primary: null, p_after_type: null, p_after_id: null, p_offset: 0, p_limit: 26 }),
    db.rpc("acs_catalog_mirror_count", { ...filters, p_exact_up_to: 500 }),
  ]);
  return { ok: !page.error && !count.error };
}

async function app(store: string, word: string) {
  const page = await readMirrorPage(store, { offset: 0, limit: 25, query: word }, { allowUntrusted: true });
  return { ok: page !== null, unknown: Boolean(page?.totalUnknown) };
}

const stores = await bigStores();
console.log(`${stores.length} large stores`);
const mode = process.argv[2] ?? "app-words";
if (mode === "app-words") {
  for (const concurrency of [5, 16, 40]) {
    await run(`app, a different common word each time x${concurrency} merchants`, concurrency, app, stores, [...WORDS, "cotton", "white", "jeans", "size", "red", "men", "top"]);
  }
}
process.exit(0);
