// Widget (end-user) load simulation against the LOCAL app (connected to persona-dev, fake externals).
//   node scripts/.tmp/sim-widget.mjs <serverPid> [phases e.g. 50,150,300,600] [secondsPerPhase]
import { readFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

const BASE = process.env.SIM_BASE ?? "http://localhost:3100";
const PID = Number(process.argv[2]);
const PHASES = (process.argv[3] ?? "50,150,300,600").split(",").map(Number);
const PHASE_S = Number(process.argv[4] ?? 120);
const shoppers = JSON.parse(readFileSync(new URL("./sim-shoppers.json", import.meta.url), "utf8"));
const env = Object.fromEntries(readFileSync(new URL("../../.env.local", import.meta.url), "utf8").split(/\r?\n/).map((l) => l.match(/^([A-Z0-9_]+)=(.*)$/)).filter(Boolean).map((m) => [m[1], m[2].trim()]));
if (!env.NEXT_PUBLIC_SUPABASE_URL.includes("nvcfbhcayojmgpryusnd")) throw new Error("not dev");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MESSAGES = ["I need a dress", "find me a jacket", "show me jeans", "a t-shirt for summer", "trousers for work", "something under 40"];

let stats;
function resetStats() { stats = {}; }
function rec(kind, ms, ok, status, sample) {
  const s = (stats[kind] ??= { n: 0, failed: 0, ms: [], statuses: {} });
  if (!ok && sample && !s.sample) s.sample = String(sample).slice(0, 400);
  s.n++; if (!ok) s.failed++; s.ms.push(ms); s.statuses[status] = (s.statuses[status] ?? 0) + 1;
}
const pct = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return Math.round(s[Math.min(s.length - 1, Math.floor(p / 100 * s.length))]); };

async function call(kind, path, { method = "POST", body, token, stream = false, ip } = {}) {
  const start = performance.now();
  try {
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers: { "content-type": "application/json", ...(ip ? { "x-forwarded-for": ip } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(65_000),
    });
    let ttfb = performance.now() - start;
    let text = "";
    if (stream && res.body) {
      const reader = res.body.getReader();
      let first = true;
      for (;;) {
        const { done, value } = await reader.read();
        if (first) { ttfb = performance.now() - start; first = false; }
        if (done) break;
        text += new TextDecoder().decode(value);
      }
    } else text = await res.text();
    const ms = performance.now() - start;
    const ok = res.ok && !(stream && /"type":"error"/.test(text));
    rec(kind, ms, ok, res.status, ok ? null : (text.match(/"type":"error".{0,300}/)?.[0] ?? text));
    if (stream) rec(`${kind} (first byte)`, ttfb, res.ok, res.status);
    return { ok, status: res.status, text };
  } catch (e) {
    rec(kind, performance.now() - start, false, e.name === "TimeoutError" ? "timeout" : "neterr");
    return { ok: false, status: 0, text: "" };
  }
}

async function codeFor(email) {
  if (!/\/\/(localhost|127\.0\.0\.1)[:/]/.test(BASE + "/")) {
    try { return (await (await fetch(`${BASE}/__sim/codes?email=${encodeURIComponent(email)}`)).json()).code ?? null; } catch { return null; }
  }
  const f = new URL("./sim-codes.json", import.meta.url);
  if (!existsSync(f)) return null;
  try { return JSON.parse(readFileSync(f, "utf8"))[email] ?? null; } catch { return null; }
}
const FIX = JSON.parse(readFileSync(new URL("./sim-fixture.json", import.meta.url), "utf8"));
const RUN = Date.now().toString(36);
const rid = () => `sim${Math.random().toString(36).slice(2, 14)}`;

async function shopperLoop(s, until) {
  const sessionId = `sim-${s.token.slice(-12)}-${Math.random().toString(36).slice(2, 8)}`;
  const kindOf = s.i % 10;  // 0-4 returning (already signed in), 5-7 new email sign-in, 8-9 guest
  await sleep(Math.random() * 20_000);
  await call("widget: open", `/api/embed/workspace/${s.embedToken}`, { ip: s.ip, method: "GET" });
  let token = s.token;
  let isNew = false;
  if (kindOf >= 5 && kindOf <= 7) {
    const email = `sim-new-${RUN}-${s.i}@example.invalid`;
    const rc = await call("sign-in: request code", "/api/embed/shopper/request-code", { ip: s.ip, body: { embedToken: s.embedToken, email, sessionId } });
    let code = null;
    for (let t = 0; rc.ok && t < 40 && !code; t++) { await sleep(250); code = await codeFor(email); }
    const vc = code ? await call("sign-in: verify code", "/api/embed/shopper/verify-code", { ip: s.ip, body: { embedToken: s.embedToken, email, code, acceptPrivacy: true, sessionId } }) : { ok: false };
    try { token = JSON.parse(vc.text).token ?? null; } catch { token = null; }
    isNew = true;
  } else if (kindOf >= 8) {
    const g = await call("sign-in: guest", "/api/embed/shopper/guest", { ip: s.ip, body: { embedToken: s.embedToken, sessionId } });
    try { token = JSON.parse(g.text).token ?? null; } catch { token = null; }
    isNew = true;
  }
  if (!token) return;
  const me = await call("shopper/me", `/api/embed/shopper/me?embedToken=${s.embedToken}&sessionId=${sessionId}`, { ip: s.ip, method: "GET", token });
  if (kindOf < 8) {
    let profiles = [];
    try { profiles = JSON.parse(me.text).profiles ?? []; } catch {}
    if (profiles.length < 3) {
      await call("profile: create", "/api/embed/shopper/profiles", { ip: s.ip, token, body: { embedToken: s.embedToken, label: `Me ${s.i}`, audience: s.audience, heightCm: 170, weightKg: 65 } });
    } else {
      await call("profile: switch/edit", `/api/embed/shopper/profiles/${profiles[s.i % profiles.length].id}`, { ip: s.ip, method: "PATCH", token, body: { embedToken: s.embedToken, label: `Me ${s.i}` } });
    }
  }
  const hb = (async () => {
    while (Date.now() < until) {
      await call("heartbeat", "/api/embed/heartbeat", { ip: s.ip, body: { embedToken: s.embedToken, sessionId } });
      await sleep(15_000);
    }
  })();
  const history = [];
  let turn = 0;
  let avatarDone = false;
  while (Date.now() < until) {
    const content = MESSAGES[(turn + s.i) % MESSAGES.length];
    history.push({ id: `m${Date.now()}${Math.random()}`, role: "user", content, timestamp: new Date().toISOString() });
    await call("chat-event", "/api/embed/chat-event", { ip: s.ip, body: { embedToken: s.embedToken, sessionId, role: "user", topic: "find" } });
    const reply = await call("chat turn", "/api/embed/wearable", {
      ip: s.ip, token, stream: true,
      body: { embedToken: s.embedToken, sessionId, messages: history.slice(-8), audience: s.audience,
        measurements: { heightCm: 170, chestCm: 92, waistCm: 76, hipsCm: 98 } },
    });
    history.push({ id: `a${Date.now()}`, role: "assistant", content: reply.ok ? "Here are some options." : "error", timestamp: new Date().toISOString() });
    await call("chat-event", "/api/embed/chat-event", { ip: s.ip, body: { embedToken: s.embedToken, sessionId, role: "assistant" } });
    if (!avatarDone && Math.random() < 0.5) {
      avatarDone = true;
      await call("avatar: create", "/api/embed/persona/avatar", { ip: s.ip, token, stream: true,
        body: { embedToken: s.embedToken, sessionId, photoBase64: FIX.imageBase64, photoMimeType: "image/jpeg", count: 1, heightCm: 170, weightKg: 65, shoeSizeEu: 40, chestCm: 92, waistCm: 76 } });
    }
    if (avatarDone && turn % 2 === 1) {
      const p = FIX.products[(s.i + turn) % FIX.products.length];
      const garment = p?.images?.[0]?.uri ?? "https://cdn.shopify.com/s/files/sim/garment.jpg";
      const t = await call("try-on", "/api/embed/persona/try-on", { ip: s.ip, token,
        body: { embedToken: s.embedToken, sessionId, requestId: rid(), avatarImageUrl: "https://cdn.shopify.com/s/files/sim/avatar.jpg", garments: [{ imageUrl: garment, slot: "top" }] } });
      if (t.ok) await call("try-on-event", "/api/embed/try-on-event", { ip: s.ip, body: { embedToken: s.embedToken, sessionId, generationId: rid(), items: [{ productId: p?.id ?? "sim", productName: p?.title ?? "sim", recommendedSize: "M" }] } });
      if (Math.random() < 0.3) await call("cart-event", "/api/embed/cart-event", { ip: s.ip, body: { embedToken: s.embedToken, sessionId, productId: p?.id ?? "sim", productName: p?.title ?? "sim", price: 39.9, success: true, quantity: 1, currency: "USD", platform: "shopify" } });
    }
    turn++;
    await sleep(20_000 + Math.random() * 20_000);
  }
  await hb;
  if (isNew) await call("sign-out", "/api/embed/shopper/logout", { ip: s.ip, token, body: { embedToken: s.embedToken } });
}

function cpuSeconds(pid) {
  if (!pid) return { cpu: NaN, mem: NaN }; // remote server: CPU and memory come from Render metrics
  try {
    const out = execSync(`powershell -NoProfile -Command "(Get-Process -Id ${pid}).CPU; (Get-Process -Id ${pid}).WorkingSet64"`, { encoding: "utf8" }).trim().split(/\r?\n/);
    return { cpu: Number(out[0]), mem: Number(out[1]) };
  } catch { return { cpu: NaN, mem: NaN }; }
}
async function dbHost() {
  const res = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/customer/v1/privileged/metrics`, { headers: { Authorization: "Basic " + Buffer.from(`service_role:${env.SUPABASE_SECRET_KEY}`).toString("base64") } });
  const t = await res.text();
  let busy = 0, total = 0, conns = 0;
  for (const l of t.split("\n")) {
    if (l.startsWith("node_cpu_seconds_total")) { const v = Number(l.slice(l.lastIndexOf(" ") + 1)); total += v; if (!/mode="(idle|iowait)"/.test(l)) busy += v; }
    if (l.startsWith("pg_stat_database_num_backends") && l.includes('datname="postgres"')) conns = Number(l.slice(l.lastIndexOf(" ") + 1));
  }
  return { busy, total, conns };
}
function externalStats() {
  const f = new URL("./sim-external-stats.json", import.meta.url);
  return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null;
}

const all = [];
for (const concurrent of PHASES) {
  resetStats();
  const extBefore = externalStats();
  const cpu0 = cpuSeconds(PID), db0 = await dbHost(), t0 = Date.now();
  const until = Date.now() + PHASE_S * 1000;
  let peakMem = cpu0.mem, peakConns = db0.conns;
  const sampler = setInterval(async () => {
    const c = cpuSeconds(PID); if (c.mem > peakMem) peakMem = c.mem;
    try { const d = await dbHost(); if (d.conns > peakConns) peakConns = d.conns; } catch {}
  }, 10_000);
  await Promise.all(Array.from({ length: concurrent }, (_, i) => shopperLoop({ ...shoppers[i % shoppers.length], i, ip: `10.${(i >> 16) & 255}.${(i >> 8) & 255}.${i & 255}` }, until)));
  clearInterval(sampler);
  const cpu1 = cpuSeconds(PID), db1 = await dbHost();
  const seconds = (Date.now() - t0) / 1000;
  const extAfter = externalStats();
  const ext = {};
  for (const [k, v] of Object.entries(extAfter?.calls ?? {})) ext[k] = v - (extBefore?.calls?.[k] ?? 0);
  for (const [k, v] of Object.entries(extAfter?.rejected ?? {})) ext[`REJECTED ${k}`] = v - (extBefore?.rejected?.[k] ?? 0);
  const totalReq = Object.entries(stats).filter(([k]) => !k.includes("first byte")).reduce((a, [, s]) => a + s.n, 0);
  const phase = {
    concurrent_shoppers: concurrent,
    seconds: Math.round(seconds),
    requests_per_s: +(totalReq / seconds).toFixed(1),
    server_cpu_cores_used: +((cpu1.cpu - cpu0.cpu) / seconds).toFixed(2),
    server_cpu_ms_per_request: Math.round(((cpu1.cpu - cpu0.cpu) * 1000) / Math.max(1, totalReq)),
    server_peak_mem_mb: Math.round(peakMem / 1e6),
    db_cpu_pct: Math.round((100 * (db1.busy - db0.busy)) / Math.max(1e-9, db1.total - db0.total)),
    db_peak_connections: peakConns,
    external_calls: ext,
    endpoints: Object.fromEntries(Object.entries(stats).map(([k, s]) => [k, { n: s.n, failed: s.failed, p50: pct(s.ms, 50), p95: pct(s.ms, 95), p99: pct(s.ms, 99), statuses: s.statuses, ...(s.sample ? { sample: s.sample } : {}) }])),
  };
  all.push(phase);
  console.log(JSON.stringify(phase));
}
console.log("RESULTS " + JSON.stringify(all));
