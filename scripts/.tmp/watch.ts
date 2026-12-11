import { createClient } from "@supabase/supabase-js";
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const RUN = "5d7b1861-495e-463c-a79c-8bd2cc47212f";
const C = "d8bc2a24-00e6-4bbd-a05c-757fdc5eaa31";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function main() {
  let last = ""; let lastChange = Date.now(); let started = false; const start = Date.now();
  while (Date.now() - start < 5 * 3600_000) {
    const r = await db.from("sizing_runs").select("stage,status,published_at,phase_done,phase_total,error").eq("id", RUN).single();
    const c = await db.from("store_connections").select("catalog_sync_status,catalog_sync_progress,catalog_sync_total").eq("id", C).single();
    const q = await db.rpc("catalog_queue_depth_for_connection", { p_connection_id: C });
    const now = new Date().toISOString().slice(11, 19);
    if (r.error) { await sleep(30_000); continue; }
    const d = r.data!;
    if (!started) { if (d.status === "pending" || d.status === "running") { started = true; console.log(now, "STARTED"); } else { await sleep(20_000); continue; } }
    const s = JSON.stringify({ ...d, sync: c.data, queue: q.error ? "err" : q.data });
    if (s !== last) { console.log(now, s); last = s; lastChange = Date.now(); }
    if (d.error || d.status === "failed") { console.log(now, "STOP: run error"); return; }
    if (d.published_at && q.data === 0) { console.log(now, "STOP: published, queue empty"); return; }
    if (Date.now() - lastChange > 15 * 60_000) { console.log(now, "STOP: no change for 15 minutes"); return; }
    await sleep(60_000);
  }
  console.log("STOP: time limit");
}
main();
