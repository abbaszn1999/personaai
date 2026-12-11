import { createClient } from "@supabase/supabase-js";
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const C = "d8bc2a24-00e6-4bbd-a05c-757fdc5eaa31";
const start = Date.now();
let last = "";
while (Date.now() - start < 85 * 60_000) {
  try {
    const p = await db.from("persona_path_configs").select("built_at,stale_at,in_stock_count,leaf_count").eq("connection_id", C).single();
    const m = await db.from("acs_catalog_mirror_state").select("complete_at").eq("connection_id", C).single();
    const s = JSON.stringify({ ...p.data, mirror_complete: m.data?.complete_at ?? null, err: p.error?.message });
    if (s !== last) { console.log(new Date().toISOString().slice(11, 19), s); last = s; }
    if (p.data && !p.data.stale_at && p.data.in_stock_count > 0) { console.log("DONE"); process.exit(0); }
  } catch (e) { console.log("poll error", String(e).slice(0, 120)); }
  await new Promise((r) => setTimeout(r, 30_000));
}
console.log("TIMEOUT");
