// persona-dev ONLY, 21 December re-test, not for main: waits until the 9 simulated stores are all copied.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = require("@supabase/supabase-js");
const env = Object.fromEntries(readFileSync(new URL("../../.env.local", import.meta.url), "utf8").split(/\r?\n/).map((l) => l.match(/^([A-Z0-9_]+)=(.*)$/)).filter(Boolean).map((m) => [m[1], m[2].trim()]));
if (!env.NEXT_PUBLIC_SUPABASE_URL?.includes("nvcfbhcayojmgpryusnd")) throw new Error("not persona-dev");
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const want = Number(process.argv[2] ?? 9);
for (let i = 0; i < 120; i++) {
  const { data } = await db.from("store_connections").select("id").like("store_name", "Sim Store %");
  const ids = (data ?? []).map((r) => r.id);
  // A store is complete once its sizing records are in: they are copied last, in the same transaction.
  const { count } = ids.length ? await db.from("sizing_product_records").select("id", { count: "exact", head: true }).in("connection_id", ids) : { count: 0 };
  if (ids.length >= want && (count ?? 0) >= want * 53_914) { console.log(`${new Date().toISOString()} all ${ids.length} stores copied (${count} sizing records)`); process.exit(0); }
  await new Promise((r) => setTimeout(r, 30_000));
}
console.log("gave up waiting");
process.exit(1);
