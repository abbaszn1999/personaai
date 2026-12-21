// Preloaded into the local Next.js server for the widget simulation (NODE_OPTIONS=--import ...).
// Answers every outgoing call to Google (auth, ACS/Retail, Gemini), Shopify and image hosts with a
// fake response after a realistic delay, so no real provider is called and nothing is billed.
// Requests to Supabase (persona-dev) pass through untouched.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
if (!(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").includes("nvcfbhcayojmgpryusnd")) {
  // Next loads .env files after this preload, so the guard also runs once Next has read them (below).
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) throw new Error("[sim] refusing to run: not persona-dev");
}

const FIXTURE_FILE = new URL("./sim-fixture.json", import.meta.url);
const FIXTURE = existsSync(FIXTURE_FILE) ? JSON.parse(readFileSync(FIXTURE_FILE, "utf8")) : await fixtureFromDev();

/** Builds the fake search results from persona-dev itself (cloud runs keep no product data in git). */
async function fixtureFromDev() {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  if (!base.includes("nvcfbhcayojmgpryusnd")) throw new Error("[sim] refusing to run: not persona-dev");
  const key = process.env.SUPABASE_SECRET_KEY;
  const res = await fetch(`${base}/rest/v1/acs_catalog_mirror?select=document&connection_id=eq.d8bc2a24-00e6-4bbd-a05c-757fdc5eaa31&record=not.is.null&availability=eq.IN_STOCK&document=not.is.null&order=primary_id&limit=200`,
    { headers: { apikey: key, Authorization: `Bearer ${key}` } });
  const products = (await res.json()).map((r) => r.document).filter((d) => d?.images?.length);
  const img = Buffer.from(await (await fetch(products[0].images[0].uri)).arrayBuffer());
  const paths = ["women > full-body > dress", "men > top > t-shirt", "women > top > t-shirt", "women > bottom > trouser", "men > bottom > trouser", "women > bottom > jean", "women > outerwear > jacket", "men > top > hoodie", "men > outerwear > jacket", "women > bottom > skirt"];
  return { products, paths, imageBase64: img.toString("base64") };
}
const STATS_FILE = new URL("./sim-external-stats.json", import.meta.url);
const CODES_FILE = new URL("./sim-codes.json", import.meta.url);
const CODES = {};
const realFetch = globalThis.fetch;

const ACS_SEARCH_PER_MINUTE = Number(process.env.SIM_ACS_SEARCH_PER_MINUTE ?? 300); // Google default quota
const LAT = {
  gemini: Number(process.env.SIM_GEMINI_MS ?? 2200),
  acsSearch: Number(process.env.SIM_ACS_MS ?? 350),
  shopify: Number(process.env.SIM_SHOPIFY_MS ?? 300),
  image: Number(process.env.SIM_IMAGE_MS ?? 11000),
};

const stats = { started: new Date().toISOString(), calls: {}, rejected: {} };
const count = (k, bucket = "calls") => { stats[bucket][k] = (stats[bucket][k] ?? 0) + 1; };
setInterval(() => { try { writeFileSync(STATS_FILE, JSON.stringify(stats)); } catch {} }, 2000).unref();

const searchWindow = [];
function acsQuotaOk() {
  const now = Date.now();
  while (searchWindow.length && now - searchWindow[0] > 60_000) searchWindow.shift();
  if (searchWindow.length >= ACS_SEARCH_PER_MINUTE) return false;
  searchWindow.push(now);
  return true;
}

const sleep = (ms, signal) => new Promise((resolve, reject) => {
  const t = setTimeout(resolve, ms * (0.75 + Math.random() * 0.5));
  signal?.addEventListener?.("abort", () => { clearTimeout(t); reject(signal.reason ?? new DOMException("aborted", "AbortError")); }, { once: true });
});
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function decision() {
  const path = FIXTURE.paths[Math.floor(Math.random() * FIXTURE.paths.length)];
  return {
    reasoning: "simulated", action: "filter", refine: false, drop: [], reply: "Here are some options in your size.",
    path, also_paths: [], brands: [], exclude_brands: [], price_min: null, price_max: null, attributes: [],
    exclude_attributes: [], sizes: [], query: "", exclude_ids: [], quick_options: ["Casual", "Under 40"], confidence: 0.9,
  };
}

// Safety net for SDKs that use Node's own https client instead of fetch (google-auth-library's
// token exchange, Stripe): those hosts are answered by a local fake server, never the real one.
import http from "node:http";
import https from "node:https";
const FAKE_HTTPS_HOSTS = /(^|\.)(googleapis\.com|openai\.com|stripe\.com|resend\.com|decart\.ai)$/;
const fakeServer = http.createServer((req, res) => {
  const host = req.headers["x-sim-host"] ?? "?";
  req.resume();
  req.on("end", () => {
    if (host === "oauth2.googleapis.com") {
      count("google_oauth");
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ access_token: "sim-token", expires_in: 3600, token_type: "Bearer" }));
      return;
    }
    count(`blocked:${host}`, "rejected");
    res.writeHead(503, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: { message: "blocked by simulation" } }));
  });
}).listen(0, "127.0.0.1");
fakeServer.unref();

// Cloud runs: the test scripts cannot read this server's disk, so it answers two test-only paths
// before Next sees the request. Codes are only ever returned for @example.invalid test addresses.
const realEmit = http.Server.prototype.emit;
http.Server.prototype.emit = function (event, req, res) {
  // Each simulated browser sends its own address as the first x-forwarded-for hop. Since 17 December the
  // app reads the caller from Cloudflare (true-client-ip), which would make every simulated visitor the
  // load generator itself; on this test server only, the first hop is put back where the app reads it,
  // which is how the app read it during the 14 December test.
  if (event === "request" && req?.headers) {
    const hop = String(req.headers["x-forwarded-for"] ?? "").split(",")[0].trim();
    if (hop) { req.headers["true-client-ip"] = hop; delete req.headers["cf-connecting-ip"]; }
  }
  if (event === "request" && typeof req?.url === "string" && req.url.startsWith("/__sim/")) {
    const url = new URL(req.url, "http://sim");
    let body = null;
    if (url.pathname === "/__sim/codes") {
      const email = url.searchParams.get("email") ?? "";
      body = { code: email.endsWith("@example.invalid") ? CODES[email] ?? null : null };
    } else if (url.pathname === "/__sim/stats") {
      body = stats;
    }
    if (body) {
      res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
      res.end(JSON.stringify(body));
      return true;
    }
  }
  return realEmit.apply(this, arguments);
};
const realHttpsRequest = https.request;
function fakeHttps(original) {
  return function (...args) {
    const first = args[0];
    const isUrl = typeof first === "string" || first instanceof URL;
    const host = isUrl ? new URL(first).hostname : (first?.hostname ?? first?.host ?? "");
    if (!FAKE_HTTPS_HOSTS.test(String(host).replace(/:\d+$/, ""))) return original.apply(this, args);
    const opts = isUrl ? (typeof args[1] === "object" && args[1] ? args[1] : {}) : first;
    const cb = args.find((a) => typeof a === "function");
    return http.request({ method: opts.method ?? "GET", host: "127.0.0.1", port: fakeServer.address().port, path: "/",
      headers: { ...(opts.headers ?? {}), "x-sim-host": String(host) } }, cb);
  };
}
https.request = fakeHttps(realHttpsRequest);
https.get = function (...args) { const r = https.request(...args); r.end(); return r; };

globalThis.fetch = async function simFetch(input, init = {}) {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const host = new URL(url).host;
  const signal = init.signal ?? (typeof input === "object" && "signal" in input ? input.signal : undefined);

  if (host.endsWith(".supabase.co") || host === "localhost" || host.startsWith("127.")) return realFetch(input, init);

  if (host === "oauth2.googleapis.com" || url.includes("/token")) {
    count("google_oauth");
    return json({ access_token: "sim-token", expires_in: 3600, token_type: "Bearer" });
  }
  if (host === "retail.googleapis.com") {
    if (url.includes(":search")) {
      if (!acsQuotaOk()) {
        count("acs_search", "rejected");
        return json({ error: { code: 429, status: "RESOURCE_EXHAUSTED", message: "Quota exceeded (simulated 300/min)" } }, 429);
      }
      count("acs_search");
      await sleep(LAT.acsSearch, signal);
      const start = Math.floor(Math.random() * Math.max(1, FIXTURE.products.length - 24));
      const results = FIXTURE.products.slice(start, start + 24).map((p) => ({ id: p.id, product: p }));
      return json({ results, totalSize: 500, attributionToken: "sim" });
    }
    if (url.includes(":write") || url.includes("userEvents")) { count("acs_user_event"); return json({}); }
    count("acs_other");
    return json({});
  }
  if (host === "generativelanguage.googleapis.com") {
    if (url.includes("/interactions")) {
      count("gemini_image");
      await sleep(LAT.image, signal);
      return json({ status: "completed", output_image: { type: "image", data: FIXTURE.imageBase64, mime_type: "image/jpeg" },
        usage: { total_input_tokens: 1800, total_output_tokens: 1290, output_tokens_by_modality: [{ modality: "image", tokens: 1290 }] } });
    }
    if (url.includes("cachedContents")) {
      count("gemini_cache");
      return json({ name: `cachedContents/sim-${Date.now()}`, expireTime: new Date(Date.now() + 3600_000).toISOString(), usageMetadata: { totalTokenCount: 9000 } });
    }
    count("gemini_chat");
    await sleep(LAT.gemini, signal);
    return json({
      candidates: [{ content: { role: "model", parts: [{ text: JSON.stringify(decision()) }] }, finishReason: "STOP" }],
      usageMetadata: { promptTokenCount: 12400, cachedContentTokenCount: 0, candidatesTokenCount: 190, totalTokenCount: 12590 },
      modelVersion: "sim",
    });
  }
  if (host === "api.openai.com") {
    if (url.includes("/images/")) {
      // The "Fast" image engine (avatars and try-ons for stores that chose it).
      count("openai_image");
      await sleep(Number(process.env.SIM_OPENAI_IMAGE_MS ?? 9000), signal);
      return json({ data: [{ b64_json: FIXTURE.imageBase64 }],
        usage: { input_tokens: 1500, output_tokens: 1056, input_tokens_details: { text_tokens: 300, image_tokens: 1200 } } });
    }
    count("openai_text");
    await sleep(LAT.gemini, signal);
    return json({ output: [{ type: "message", content: [{ type: "output_text", text: "{}" }] }], usage: { input_tokens: 1000, output_tokens: 50 } });
  }
  if (host === "api.resend.com") {
    // Emails are never sent: the login / verification code is kept for the load generator.
    count("email");
    try {
      const raw = typeof init.body === "string" ? init.body : "";
      const mail = JSON.parse(raw || "{}");
      const to = [].concat(mail.to ?? []).map((t) => String(t).toLowerCase());
      const code = /\b(\d{6})\b/.exec(`${mail.subject ?? ""} ${mail.text ?? ""} ${mail.html ?? ""}`)?.[1];
      if (code) for (const t of to) CODES[t] = code;
      writeFileSync(CODES_FILE, JSON.stringify(CODES));
    } catch {}
    await sleep(120, signal);
    return json({ id: `sim-${Date.now()}` });
  }
  if (host.endsWith(".myshopify.com")) {
    count("shopify");
    await sleep(LAT.shopify, signal);
    if (url.includes("oauth/access_token")) return json({ access_token: "sim", scope: "read_products" });
    return json({ data: { nodes: [] }, extensions: { cost: { throttleStatus: { maximumAvailable: 2000, currentlyAvailable: 1990, restoreRate: 100 } } } });
  }
  // Product and avatar pictures (CDNs): a real small JPEG.
  count(`asset:${host}`);
  await sleep(80, signal);
  return new Response(Buffer.from(FIXTURE.imageBase64, "base64"), { status: 200, headers: { "content-type": "image/jpeg" } });
};
console.error(`[sim] fake externals active: ACS search quota ${ACS_SEARCH_PER_MINUTE}/min, latencies ${JSON.stringify(LAT)}`);
