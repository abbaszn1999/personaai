// persona-dev ONLY, 21 December re-test, not for main.
// Gives the 9 simulated stores fake Shopify credentials, and a fake Gemini key where their owner row holds
// one, encrypted with the test server's throwaway secret (the argument). The test server can then read
// them, and the copies stop carrying the source store's real credentials. Real stores are not touched.
import { readFileSync } from "node:fs";
import crypto from "node:crypto";
import { createRequire } from "node:module";
const require = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = require("@supabase/supabase-js");
const env = Object.fromEntries(readFileSync(new URL("../../.env.local", import.meta.url), "utf8").split(/\r?\n/).map((l) => l.match(/^([A-Z0-9_]+)=(.*)$/)).filter(Boolean).map((m) => [m[1], m[2].trim()]));
if (!env.NEXT_PUBLIC_SUPABASE_URL?.includes("nvcfbhcayojmgpryusnd")) throw new Error("not persona-dev");
const TEST_SECRET = process.argv[2];
if (!TEST_SECRET) throw new Error("usage: node sim-fake-credentials.mjs <test server secret>");
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

// As src/lib/utils/crypto.ts encryptSecret, with the test server's key.
const key = crypto.createHash("sha256").update(TEST_SECRET).digest();
function encrypt(plaintext) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64");
}

const { data: stores, error } = await db.from("store_connections").select("id, owner_id, store_name, platform").like("store_name", "Sim Store %");
if (error) throw error;
if (!stores.length) throw new Error("no simulated stores");
let fixed = 0;
for (const s of stores) {
  const r = await db.from("store_connections").update({ api_key_encrypted: encrypt(JSON.stringify({ clientId: "sim", clientSecret: "sim" })) }).eq("id", s.id).like("store_name", "Sim Store %");
  if (r.error) throw r.error;
  fixed++;
}
const { data: owners } = await db.from("users").select("id").in("id", stores.map((s) => s.owner_id)).not("gemini_api_key_encrypted", "is", null);
for (const o of owners ?? []) {
  const r = await db.from("users").update({ gemini_api_key_encrypted: encrypt("sim") }).eq("id", o.id);
  if (r.error) throw r.error;
}
console.log(`${fixed} simulated stores given fake Shopify credentials; ${owners?.length ?? 0} owners given a fake Gemini key (${stores.map((s) => s.platform).join(",")})`);
