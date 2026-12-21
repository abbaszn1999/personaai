// persona-dev ONLY, for the 21 December re-test. Not for main.
// Prepares the simulated stores (Sim Store 1..9, cloned from Fashionista): a test password for each store's
// merchant, 100 signed-in test shoppers per store, and the product fixture the widget test uses.
// Writes sim-merchants.json, sim-shoppers.json and sim-fixture.json next to this file.
// Uses persona-dev's own service key from .env.local; never the Supabase Management API.
import { readFileSync, writeFileSync } from "node:fs";
import { randomBytes, createHash } from "node:crypto";
import { createRequire } from "node:module";

const require = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = require("@supabase/supabase-js");
const bcrypt = require("bcryptjs");

const env = Object.fromEntries(readFileSync(new URL("../../.env.local", import.meta.url), "utf8").split(/\r?\n/).map((l) => l.match(/^([A-Z0-9_]+)=(.*)$/)).filter(Boolean).map((m) => [m[1], m[2].trim()]));
if (!env.NEXT_PUBLIC_SUPABASE_URL?.includes("nvcfbhcayojmgpryusnd")) throw new Error("not persona-dev");
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const FASHIONISTA = "d8bc2a24-00e6-4bbd-a05c-757fdc5eaa31";
const PER_STORE = Number(process.argv[2] ?? 100);
const here = (f) => new URL(`./${f}`, import.meta.url);
const must = (r, what) => { if (r.error) throw new Error(`${what}: ${r.error.message}`); return r.data; };

// The simulated stores and their merchants.
const stores = must(await db.from("store_connections").select("id, owner_id, store_name").like("store_name", "Sim Store %").order("store_name"), "stores");
if (stores.length === 0) throw new Error("no simulated stores");
const owners = must(await db.from("users").select("id, email, embed_token, embed_enabled, store_name").in("id", stores.map((s) => s.owner_id)), "owners");

// 1. Merchants: one shared test password, verified and onboarded, as on 13 December.
const password = `Sim-${randomBytes(9).toString("base64url")}`;
const password_hash = await bcrypt.hash(password, 12);
must(await db.from("users").update({ password_hash, email_verified: true, has_completed_onboarding: true }).in("id", owners.map((o) => o.id)), "merchants");
writeFileSync(here("sim-merchants.json"), JSON.stringify(owners.map((o) => ({ ownerId: o.id, email: o.email, password, store: o.store_name }))));
console.log(`${owners.length} merchants ready`);

// 2. Shoppers: PER_STORE signed-in shoppers per simulated store, with their session tokens.
const shoppers = [];
for (const owner of owners) {
  if (!owner.embed_enabled) must(await db.from("users").update({ embed_enabled: true }).eq("id", owner.id), "embed");
  const rows = Array.from({ length: PER_STORE }, (_, i) => ({
    token: randomBytes(32).toString("hex"),
    email: `sim-shopper-${i}-${owner.id.slice(0, 8)}@example.invalid`,
    audience: i % 2 ? "man" : "woman",
  }));
  const now = new Date().toISOString();
  const accounts = must(await db.from("shopper_accounts")
    .upsert(rows.map((r) => ({ email: r.email, email_verified_at: now, privacy_accepted_at: now, owner_id: owner.id, updated_at: now })), { onConflict: "owner_id,email" })
    .select("id, email"), "shopper accounts");
  const idByEmail = new Map(accounts.map((a) => [a.email, a.id]));
  const expires = new Date(Date.now() + 7 * 86_400_000).toISOString();
  must(await db.from("shopper_sessions").insert(rows.map((r) => ({
    shopper_account_id: idByEmail.get(r.email),
    token_hash: createHash("sha256").update(r.token, "utf8").digest("hex"),
    user_agent: "sim-load-test",
    expires_at: expires,
  }))), "shopper sessions");
  for (const r of rows) shoppers.push({ embedToken: owner.embed_token, token: r.token, audience: r.audience, store: owner.store_name });
}
writeFileSync(here("sim-shoppers.json"), JSON.stringify(shoppers));
console.log(`${shoppers.length} shoppers ready across ${owners.length} stores`);

// 3. Fixture: 200 of Fashionista's in-stock products with pictures, and one real product photo.
const docs = must(await db.from("acs_catalog_mirror").select("document").eq("connection_id", FASHIONISTA)
  .not("record", "is", null).eq("availability", "IN_STOCK").not("document", "is", null).order("primary_id").limit(200), "fixture");
const products = docs.map((r) => r.document).filter((d) => d?.images?.length);
const image = Buffer.from(await (await fetch(products[0].images[0].uri)).arrayBuffer());
const paths = ["women > full-body > dress", "men > top > t-shirt", "women > top > t-shirt", "women > bottom > trouser", "men > bottom > trouser", "women > bottom > jean", "women > outerwear > jacket", "men > top > hoodie", "men > outerwear > jacket", "women > bottom > skirt"];
writeFileSync(here("sim-fixture.json"), JSON.stringify({ products, paths, imageBase64: image.toString("base64") }));
console.log(`fixture: ${products.length} products, image ${Math.round(image.length / 1024)} KB`);
