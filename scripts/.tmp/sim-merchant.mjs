// Merchant (business-side) load simulation against a Persona server connected to persona-dev, with
// fake external services (sim-fake-externals.mjs). Two parts:
//   signup <n>                 n brand-new merchants register, verify, onboard and open the dashboard at once
//   journey <phases> <secs>    phases of concurrent merchants (e.g. 10,30,60,100) clicking through the
//                              dashboard, branding, setup Tabs 1-5, the sizing tester and analytics
// Usage: node scripts/.tmp/sim-merchant.mjs signup 30
//        node scripts/.tmp/sim-merchant.mjs journey 10,30,60,100 120
import { readFileSync, existsSync } from "node:fs";

const BASE = process.env.SIM_BASE ?? "http://localhost:3100";
const env = Object.fromEntries(readFileSync(new URL("../../.env.local", import.meta.url), "utf8").split(/\r?\n/).map((l) => l.match(/^([A-Z0-9_]+)=(.*)$/)).filter(Boolean).map((m) => [m[1], m[2].trim()]));
if (!env.NEXT_PUBLIC_SUPABASE_URL.includes("nvcfbhcayojmgpryusnd")) throw new Error("not dev");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pct = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return Math.round(s[Math.min(s.length - 1, Math.floor(p / 100 * s.length))]); };

let stats = {};
function rec(kind, ms, ok, status) {
  const s = (stats[kind] ??= { n: 0, failed: 0, ms: [], statuses: {} });
  s.n++; if (!ok) s.failed++; s.ms.push(ms); s.statuses[status] = (s.statuses[status] ?? 0) + 1;
}

/** One browser: keeps its own session cookie and IP. */
function browser(ip) {
  let cookie = "";
  return async function call(kind, path, { method = "GET", body, expect = [200, 201] } = {}) {
    const start = performance.now();
    try {
      const res = await fetch(`${BASE}${path}`, {
        method,
        headers: { "content-type": "application/json", "x-forwarded-for": ip, ...(cookie ? { cookie } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(90_000),
        redirect: "manual",
      });
      const set = res.headers.getSetCookie?.() ?? [];
      for (const c of set) {
        const pair = c.split(";")[0];
        const name = pair.split("=")[0];
        cookie = [...cookie.split("; ").filter((p) => p && !p.startsWith(`${name}=`)), pair].join("; ");
      }
      const text = await res.text();
      const ms = performance.now() - start;
      const ok = expect.includes(res.status);
      rec(kind, ms, ok, res.status);
      let json = null; try { json = JSON.parse(text); } catch {}
      return { ok, status: res.status, json };
    } catch (e) {
      rec(kind, performance.now() - start, false, e.name === "TimeoutError" ? "timeout" : "neterr");
      return { ok: false, status: 0, json: null };
    }
  };
}

async function dbHost() {
  const res = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/customer/v1/privileged/metrics`, { headers: { Authorization: "Basic " + Buffer.from(`service_role:${env.SUPABASE_SECRET_KEY}`).toString("base64") } });
  const t = await res.text();
  let busy = 0, total = 0, conns = 0, ioBusy = 0;
  for (const l of t.split("\n")) {
    if (l.startsWith("node_cpu_seconds_total")) { const v = Number(l.slice(l.lastIndexOf(" ") + 1)); total += v; if (!/mode="(idle|iowait)"/.test(l)) busy += v; }
    if (l.startsWith("node_disk_io_time_seconds_total")) ioBusy += Number(l.slice(l.lastIndexOf(" ") + 1));
    if (l.startsWith("pg_stat_database_num_backends") && l.includes('datname="postgres"')) conns = Number(l.slice(l.lastIndexOf(" ") + 1));
  }
  return { busy, total, conns, ioBusy, at: Date.now() };
}

function summary() {
  return Object.fromEntries(Object.entries(stats).sort().map(([k, s]) => [k, { n: s.n, failed: s.failed, p50: pct(s.ms, 50), p95: pct(s.ms, 95), max: pct(s.ms, 100), statuses: s.statuses }]));
}

async function measured(label, fn) {
  stats = {};
  const d0 = await dbHost().catch(() => null);
  let peakConns = d0?.conns ?? 0;
  const sampler = setInterval(async () => { try { const d = await dbHost(); if (d.conns > peakConns) peakConns = d.conns; } catch {} }, 10_000);
  const t0 = Date.now();
  await fn();
  clearInterval(sampler);
  const d1 = await dbHost().catch(() => null);
  const seconds = (Date.now() - t0) / 1000;
  const total = Object.values(stats).reduce((a, s) => a + s.n, 0);
  const failed = Object.values(stats).reduce((a, s) => a + s.failed, 0);
  const out = {
    phase: label, seconds: Math.round(seconds), requests: total, failed, requests_per_s: +(total / seconds).toFixed(1),
    db_cpu_pct: d0 && d1 ? Math.round((100 * (d1.busy - d0.busy)) / Math.max(1e-9, d1.total - d0.total)) : null,
    db_disk_busy_pct: d0 && d1 ? Math.round((100 * (d1.ioBusy - d0.ioBusy)) / Math.max(1e-9, (d1.at - d0.at) / 1000)) : null,
    db_peak_connections: peakConns,
    endpoints: summary(),
  };
  console.log(JSON.stringify(out));
  return out;
}

// ---------- part 1: brand-new merchants ----------
async function codeFor(email) {
  if (!/\/\/(localhost|127\.0\.0\.1)[:/]/.test(BASE + "/")) {
    try { return (await (await fetch(`${BASE}/__sim/codes?email=${encodeURIComponent(email)}`)).json()).code ?? null; } catch { return null; }
  }
  const f = new URL("./sim-codes.json", import.meta.url);
  if (!existsSync(f)) return null;
  try { return JSON.parse(readFileSync(f, "utf8"))[email] ?? null; } catch { return null; }
}

async function signupOne(i, runId) {
  const email = `sim-signup-${runId}-${i}@example.invalid`;
  const password = `Sim-${runId}-Passw0rd!`;
  const call = browser(`10.200.${(i >> 8) & 255}.${i & 255}`);
  const reg = await call("signup: register", "/api/auth/register", { method: "POST", body: { email, password, firstName: "Sim", lastName: `Merchant ${i}` } });
  if (!reg.ok) return;
  let code = null;
  for (let t = 0; t < 40 && !code; t++) { await sleep(250); code = await codeFor(email); }
  if (!code) { rec("signup: email code captured", 0, false, "missing"); return; }
  const v = await call("signup: verify email", "/api/auth/verify-email", { method: "POST", body: { email, code } });
  if (!v.ok) return;
  await call("signup: login", "/api/auth/login", { method: "POST", body: { email, password } });
  await call("signup: onboarding answers", "/api/onboarding/complete", { method: "POST", body: { role: "owner", platform: "shopify", mainGoal: "conversion", catalogSize: "10k-50k", monthlyTraffic: "100k-500k" } });
  await call("dashboard: user", "/api/auth/user");
  await call("dashboard: projects", "/api/workspaces");
  await call("dashboard: plan badge", "/api/account/plan-badge");
  await call("dashboard: billing summary", "/api/account/billing-summary", { expect: [200, 404] });
  await call("dashboard: store connection", "/api/store-connection", { expect: [200, 404] });
}

// ---------- part 2: existing big-store merchants clicking through ----------
async function merchantJourney(m, i, until) {
  const call = browser(`10.100.${(i >> 8) & 255}.${i & 255}`);
  const think = () => sleep(1500 + Math.random() * 3000);
  await sleep(Math.random() * 10_000);
  const login = await call("login", "/api/auth/login", { method: "POST", body: { email: m.email, password: m.password } });
  if (!login.ok) return;
  let round = 0;
  while (Date.now() < until) {
    // Dashboard
    await Promise.all([
      call("dashboard: user", "/api/auth/user"),
      call("dashboard: plan badge", "/api/account/plan-badge"),
      call("dashboard: billing summary", "/api/account/billing-summary"),
      call("dashboard: store connection", "/api/store-connection"),
    ]);
    const ws = await call("dashboard: projects", "/api/workspaces");
    const workspaceId = ws.json?.workspaces?.[0]?.id ?? ws.json?.[0]?.id ?? m.ownerId;
    await think();
    // Branding
    const color = `#${(0x100000 + Math.floor(Math.random() * 0xefffff)).toString(16)}`;
    await call("branding: save colour", `/api/workspaces/${workspaceId}`, { method: "PATCH", body: { branding: { primaryColor: color } } });
    await think();
    // Tab 1: column / category mapping
    const [opts] = await Promise.all([
      call("tab1: mapping options", "/api/store-connection/mapping-options"),
      call("tab1: store columns", "/api/store-connection/cms-columns/discover"),
      call("tab1: persona mapping", "/api/store-connection/persona-mapping"),
      call("tab1: audiences", "/api/store-connection/onboarding-audiences"),
    ]);
    const cats = opts.json?.categories ?? opts.json?.options ?? [];
    const catId = Array.isArray(cats) && cats.length ? (cats[i % cats.length].id ?? cats[i % cats.length].categoryId) : null;
    await call("tab1: mapping preview", "/api/store-connection/mapping-preview");
    if (catId) await call("tab1: category items preview", `/api/store-connection/category-samples?categoryId=${encodeURIComponent(catId)}&pageSize=25`);
    await think();
    // Tab 2: item preview (first page, then page 2)
    await Promise.all([
      call("tab2: items page", "/api/store-connection/sizing/sample?pageSize=50"),
      call("tab2: filters", "/api/store-connection/sizing/sample/facets"),
    ]);
    await call("tab2: items page", "/api/store-connection/sizing/sample?pageSize=50&offset=50");
    await think();
    // Tab 3: brand discovery
    await Promise.all([
      call("tab3: scan status", "/api/store-connection/sizing/run"),
      call("tab3: brand list", "/api/store-connection/sizing/brand-mapping"),
    ]);
    await think();
    // Tab 4: size charts
    await call("tab4: size charts", "/api/store-connection/sizing/charts");
    await think();
    // Tab 5: confirmation + Google catalog table
    await Promise.all([
      call("tab5: resolution summary", "/api/store-connection/sizing/resolution-summary"),
      call("tab5: product table", "/api/store-connection/sizing/acs-products?pageSize=50&offset=0"),
    ]);
    await call("tab5: product table", `/api/store-connection/sizing/acs-products?pageSize=50&offset=${50 * (1 + (round % 20))}`);
    await call("tab5: search", `/api/store-connection/sizing/acs-products?pageSize=50&offset=0&q=${["dress", "jacket", "jeans", "shirt"][(i + round) % 4]}`);
    await call("tab5: filter", "/api/store-connection/sizing/acs-products?pageSize=50&offset=0&type=PRIMARY&availability=IN_STOCK");
    await think();
    // Sizing tester
    await call("tester: options", "/api/store-connection/sizing/tester/options");
    await call("tester: fit search", "/api/store-connection/sizing/tester/products?target=women&fitGroup=tops&brand=__none__&chest=92&waist=76");
    await think();
    // Analytics / usage
    await Promise.all([
      call("analytics: summary", `/api/workspaces/${workspaceId}/analytics/summary`),
      call("analytics: usage report", "/api/account/usage/report"),
    ]);
    round++;
    await think();
  }
}

const mode = process.argv[2];
const results = [];
if (mode === "signup") {
  const n = Number(process.argv[3] ?? 30);
  const runId = Date.now().toString(36);
  results.push(await measured(`${n} new merchants sign up at once`, () => Promise.all(Array.from({ length: n }, (_, i) => signupOne(i, runId)))));
} else if (mode === "journey") {
  const merchants = JSON.parse(readFileSync(new URL("./sim-merchants.json", import.meta.url), "utf8"));
  const phases = (process.argv[3] ?? "10,30,60,100").split(",").map(Number);
  const secs = Number(process.argv[4] ?? 120);
  for (const n of phases) {
    const until = Date.now() + secs * 1000;
    results.push(await measured(`${n} merchants working at once (${merchants.length} big stores)`, () =>
      Promise.all(Array.from({ length: n }, (_, i) => merchantJourney(merchants[i % merchants.length], i, until)))));
  }
} else throw new Error("mode: signup | journey");
console.log("RESULTS " + JSON.stringify(results));
