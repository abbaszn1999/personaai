import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
}
const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, key, { auth: { persistSession: false } });
const RUN = "5d7b1861-495e-463c-a79c-8bd2cc47212f";
const C = "d8bc2a24-00e6-4bbd-a05c-757fdc5eaa31";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t = () => new Date().toISOString().slice(11, 19);
let last = { stage: null, status: null, bucket: -1, sync: null, queueBucket: -1 };
let lastMove = Date.now(); let lastSig = ""; let slowStreak = 0; let errStreak = 0;
for (;;) {
  const started = Date.now();
  const [r, c, q] = await Promise.all([
    db.from("sizing_runs").select("stage,status,phase_done,phase_total,error,published_at").eq("id", RUN).single(),
    db.from("store_connections").select("catalog_sync_status,catalog_sync_progress,catalog_sync_total").eq("id", C).single(),
    db.rpc("catalog_queue_depth_for_connection", { p_connection_id: C }),
  ]);
  const ms = Date.now() - started;
  if (r.error || c.error) {
    errStreak++;
    if (errStreak === 1 || errStreak % 5 === 0) console.log(`${t()} DB-ERROR (${errStreak}x): ${(r.error ?? c.error).message}`);
    await sleep(30_000); continue;
  }
  if (errStreak > 0) console.log(`${t()} DB back after ${errStreak} failed check(s)`);
  errStreak = 0;
  if (ms > 5000) { slowStreak++; if (slowStreak === 1 || slowStreak % 4 === 0) console.log(`${t()} DB-SLOW: status check took ${(ms / 1000).toFixed(1)}s`); }
  else if (slowStreak > 0) { console.log(`${t()} DB responsive again (${ms} ms)`); slowStreak = 0; }
  const d = r.data, s = c.data, queue = q.error ? null : q.data;
  const sig = JSON.stringify([d.stage, d.status, d.phase_done, s.catalog_sync_progress, s.catalog_sync_status, queue]);
  if (sig !== lastSig) { lastSig = sig; lastMove = Date.now(); }
  const pct = d.phase_total ? Math.floor((d.phase_done / d.phase_total) * 10) : 0;
  if (d.stage !== last.stage || d.status !== last.status) {
    console.log(`${t()} STAGE ${d.stage}/${d.status} ${d.phase_done}/${d.phase_total} | sync ${s.catalog_sync_status} ${s.catalog_sync_progress}/${s.catalog_sync_total} | queue ${queue}`);
    last.stage = d.stage; last.status = d.status; last.bucket = pct;
  } else if (pct !== last.bucket) {
    console.log(`${t()} progress ${d.stage} ${d.phase_done}/${d.phase_total} (${pct * 10}%) | sync ${s.catalog_sync_progress}/${s.catalog_sync_total} | queue ${queue}`);
    last.bucket = pct;
  }
  if (s.catalog_sync_status !== last.sync) { console.log(`${t()} sync status -> ${s.catalog_sync_status} (${s.catalog_sync_progress}/${s.catalog_sync_total}, queue ${queue})`); last.sync = s.catalog_sync_status; }
  const qb = queue == null ? -1 : Math.floor(queue / 5000);
  if (qb !== last.queueBucket) { console.log(`${t()} queue ${queue} | sync ${s.catalog_sync_progress}/${s.catalog_sync_total}`); last.queueBucket = qb; }
  if (d.error) { console.log(`${t()} RUN-ERROR: ${String(d.error).slice(0, 300)}`); process.exit(0); }
  if (d.status === "failed") { console.log(`${t()} RUN FAILED`); process.exit(0); }
  if (d.published_at && queue === 0 && s.catalog_sync_status === "ready") { console.log(`${t()} DONE: published ${d.published_at}, sync ${s.catalog_sync_progress}/${s.catalog_sync_total}`); process.exit(0); }
  if (Date.now() - lastMove > 10 * 60_000) { console.log(`${t()} STALL: no change for 10 min (${d.stage}/${d.status} ${d.phase_done}/${d.phase_total}, queue ${queue})`); lastMove = Date.now(); }
  await sleep(30_000);
}
