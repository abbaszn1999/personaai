/**
 * Business-side scalability simulation against persona-dev ONLY. Not for main (21 December re-test).
 *
 *   npx tsx --env-file=.env.local scripts/.tmp/sim-business.ts <test>
 *   tests: step5 | pathconfig | resolve | publish | queue | all
 *
 * Every test calls the app's own database code (the same functions production runs) and samples
 * the database host's CPU, memory and disk IO while it runs.
 */
import { readMirrorPage, readMirrorDocumentPages, mirrorImported } from "@/lib/catalog/acs/mirror";
import { createPathConfigBuilder } from "@/lib/catalog/path-config/build";
import { listSizingProductRecordsPage } from "@/lib/db/sizing-product-records";
import {
  enqueueCatalogMessages,
  readCatalogMessages,
  ackCatalogMessages,
  getCatalogQueueDepth,
  getCatalogQueueDepthForConnection,
  purgeConnectionFromQueue,
} from "@/lib/db/catalog-queue";
import { db } from "@/lib/supabase/server";
import type { AcsProduct } from "@/lib/catalog/acs/types";
import { randomBytes } from "node:crypto";

const DEV_REF = "nvcfbhcayojmgpryusnd";
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!URL_.includes(DEV_REF)) throw new Error(`Refusing to run: not persona-dev (${URL_})`);

const FASHIONISTA = "d8bc2a24-00e6-4bbd-a05c-757fdc5eaa31";

// ---------------- measurement helpers ----------------
const results: Array<Record<string, unknown>> = [];
function pct(values: number[], p: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return Math.round(sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]);
}
async function timed<T>(fn: () => Promise<T>): Promise<{ ms: number; value: T | null; error: string | null }> {
  const start = performance.now();
  try {
    const value = await fn();
    return { ms: performance.now() - start, value, error: null };
  } catch (e) {
    return { ms: performance.now() - start, value: null, error: e instanceof Error ? e.message : String(e) };
  }
}
function record(test: string, label: string, samples: Array<{ ms: number; ok: boolean }>, extra: Record<string, unknown> = {}) {
  const ms = samples.map((s) => s.ms);
  const row = {
    test,
    label,
    n: samples.length,
    failed: samples.filter((s) => !s.ok).length,
    p50_ms: pct(ms, 50),
    p95_ms: pct(ms, 95),
    max_ms: Math.round(Math.max(0, ...ms)),
    ...extra,
  };
  results.push(row);
  console.log(JSON.stringify(row));
}

// Database host metrics (Supabase privileged metrics endpoint).
interface HostSample { t: number; cpuBusy: number; cpuTotal: number; memAvail: number; memTotal: number; ioTime: number; readBytes: number; writeBytes: number }
async function hostSample(): Promise<HostSample | null> {
  try {
    const res = await fetch(`${URL_}/customer/v1/privileged/metrics`, {
      headers: { Authorization: "Basic " + Buffer.from(`service_role:${process.env.SUPABASE_SECRET_KEY}`).toString("base64") },
    });
    const text = await res.text();
    let busy = 0, total = 0, memAvail = 0, memTotal = 0, ioTime = 0, readBytes = 0, writeBytes = 0;
    for (const line of text.split("\n")) {
      if (line.startsWith("node_cpu_seconds_total")) {
        const v = Number(line.slice(line.lastIndexOf(" ") + 1));
        total += v;
        if (!line.includes('mode="idle"') && !line.includes('mode="iowait"')) busy += v;
      } else if (line.startsWith("node_memory_MemAvailable_bytes")) memAvail = Number(line.slice(line.lastIndexOf(" ") + 1));
      else if (line.startsWith("node_memory_MemTotal_bytes")) memTotal = Number(line.slice(line.lastIndexOf(" ") + 1));
      else if (line.startsWith("node_disk_io_time_seconds_total") && line.includes("nvme0n1")) ioTime = Number(line.slice(line.lastIndexOf(" ") + 1));
      else if (line.startsWith("node_disk_read_bytes_total") && line.includes("nvme0n1")) readBytes = Number(line.slice(line.lastIndexOf(" ") + 1));
      else if (line.startsWith("node_disk_written_bytes_total") && line.includes("nvme0n1")) writeBytes = Number(line.slice(line.lastIndexOf(" ") + 1));
    }
    return { t: Date.now(), cpuBusy: busy, cpuTotal: total, memAvail, memTotal, ioTime, readBytes, writeBytes };
  } catch {
    return null;
  }
}
async function withHostMetrics<T>(fn: () => Promise<T>): Promise<{ value: T; host: Record<string, number> }> {
  const samples: HostSample[] = [];
  let running = true;
  const sampler = (async () => {
    while (running) {
      const s = await hostSample();
      if (s) samples.push(s);
      await new Promise((r) => setTimeout(r, 3000));
    }
  })();
  const value = await fn();
  running = false;
  await sampler;
  const last = await hostSample();
  if (last) samples.push(last);
  let peakCpu = 0, peakIo = 0;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1], b = samples[i];
    const cpu = (b.cpuBusy - a.cpuBusy) / Math.max(1e-9, b.cpuTotal - a.cpuTotal);
    const io = (b.ioTime - a.ioTime) / Math.max(1e-9, (b.t - a.t) / 1000);
    peakCpu = Math.max(peakCpu, cpu);
    peakIo = Math.max(peakIo, io);
  }
  const first = samples[0], end = samples[samples.length - 1];
  const host = first && end ? {
    db_cpu_avg_pct: Math.round((100 * (end.cpuBusy - first.cpuBusy)) / Math.max(1e-9, end.cpuTotal - first.cpuTotal)),
    db_cpu_peak_pct: Math.round(100 * peakCpu),
    db_disk_busy_peak_pct: Math.round(100 * Math.min(1, peakIo)),
    db_mem_avail_min_mb: Math.round(Math.min(...samples.map((s) => s.memAvail)) / 1e6),
    db_read_mb: Math.round((end.readBytes - first.readBytes) / 1e6),
    db_written_mb: Math.round((end.writeBytes - first.writeBytes) / 1e6),
  } : {};
  return { value, host };
}

async function bigStores(): Promise<string[]> {
  const { data } = await db.from("acs_catalog_mirror_state").select("connection_id");
  const ids = (data ?? []).map((r) => r.connection_id as string);
  const sized: string[] = [];
  for (const id of ids) {
    const { count } = await db.from("sizing_product_records").select("id", { count: "exact", head: true }).eq("connection_id", id);
    if ((count ?? 0) > 10_000) sized.push(id);
  }
  return sized;
}

// ---------------- T1: Step 5 table ----------------
async function step5() {
  const stores = await bigStores();
  console.log(`step5: ${stores.length} large stores`);
  const views: Array<[string, Parameters<typeof readMirrorPage>[1]]> = [
    ["first page", { offset: 0, limit: 25 }],
    ["in-stock products", { offset: 0, limit: 25, type: "PRIMARY", availability: "IN_STOCK" }],
    ["page 800", { offset: 20_000, limit: 25 }],
    ["search 'dress'", { offset: 0, limit: 25, query: "dress" }],
  ];
  for (const concurrency of [1, 4, 16]) {
    for (const [label, options] of views) {
      const { value: samples, host } = await withHostMetrics(async () => {
        const out: Array<{ ms: number; ok: boolean }> = [];
        await Promise.all(Array.from({ length: concurrency }, async (_, i) => {
          for (let r = 0; r < 3; r++) {
            const store = stores[(i + r) % stores.length];
            const t = await timed(() => readMirrorPage(store, options, { allowUntrusted: true }));
            out.push({ ms: t.ms, ok: !t.error && t.value !== null });
          }
        }));
        return out;
      });
      record("step5", `${label} x${concurrency} merchants`, samples, host);
    }
  }
}

// ---------------- T2: agent catalog summary rebuild from the mirror ----------------
async function pathconfig() {
  const stores = await bigStores();
  for (const concurrency of [1, stores.length]) {
    const { value: samples, host } = await withHostMetrics(async () => {
      const out: Array<{ ms: number; ok: boolean }> = [];
      await Promise.all(stores.slice(0, concurrency).map(async (store) => {
        const builder = createPathConfigBuilder({});
        const t = await timed(() => readMirrorDocumentPages(store, (page) => builder.add(page)));
        const config = builder.finish();
        out.push({ ms: t.ms, ok: t.value === true && config.inStock > 0 });
      }));
      return out;
    });
    record("pathconfig", `rebuild x${concurrency} stores at once`, samples, host);
  }
}

// ---------------- T3: sizing resolve paging (Stage "resolve" reads every product record) ----------------
async function resolve() {
  const stores = await bigStores();
  for (const concurrency of [1, stores.length]) {
    const { value: samples, host } = await withHostMetrics(async () => {
      const out: Array<{ ms: number; ok: boolean; offset: number }> = [];
      await Promise.all(stores.slice(0, concurrency).map(async (store) => {
        let offset = 0;
        for (;;) {
          const t = await timed(() => listSizingProductRecordsPage(store, { limit: 1000, offset }));
          const page = t.value;
          out.push({ ms: t.ms, ok: !t.error, offset });
          if (!page || page.records.length === 0) break;
          offset += page.records.length;
          if (offset >= page.total) break;
        }
      }));
      return out;
    });
    const early = samples.filter((s) => s.offset < 10_000);
    const late = samples.filter((s) => s.offset >= 45_000);
    record("resolve", `page through all records x${concurrency} stores`, samples, {
      ...host,
      first_pages_p50_ms: pct(early.map((s) => s.ms), 50),
      last_pages_p50_ms: pct(late.map((s) => s.ms), 50),
      total_s: Math.round(samples.reduce((a, s) => a + s.ms, 0) / 1000 / concurrency),
    });
  }
}

// ---------------- T4: publish write path (mirror upserts, as importProducts writes them) ----------------
async function sourceDocuments(store: string, products: number): Promise<AcsProduct[][]> {
  const { data } = await db
    .from("acs_catalog_mirror")
    .select("primary_id, document")
    .eq("connection_id", store)
    .not("record", "is", null)
    .not("document", "is", null)
    .order("primary_id")
    .limit(products);
  const batches: AcsProduct[][] = [];
  let batch: AcsProduct[] = [];
  for (const row of data ?? []) {
    const primary = row.document as AcsProduct;
    const family: AcsProduct[] = [primary];
    // A product with nine size variants, like Fashionista's average.
    for (let v = 0; v < 9; v++) {
      family.push({ ...primary, id: `${primary.id}::sim${v}`, type: "VARIANT", primaryProductId: primary.id, sizes: [String(36 + v)] });
    }
    for (const doc of family) {
      batch.push(doc);
      if (batch.length === 100) { batches.push(batch); batch = []; }
    }
  }
  if (batch.length) batches.push(batch);
  return batches;
}

async function publish() {
  // Only the simulated stores are written to, never a real merchant's rows.
  const { data: clones } = await db.from("store_connections").select("id").like("store_name", "Sim Store %");
  const targets = (clones ?? []).map((c: { id: string }) => c.id);
  if (!targets.length) throw new Error("no simulated stores");
  const PRODUCTS = 1000; // 10,000 documents per store: a measurable slice of a 54k-product publish
  for (const concurrency of [1, targets.length]) {
    // Loaded one store at a time, before timing starts: only the writes are measured.
    const work: AcsProduct[][][] = [];
    for (const store of targets.slice(0, concurrency)) work.push(await sourceDocuments(store, PRODUCTS));
    console.log(`publish: loaded ${work.map((w) => w.length).join(",")} batches`);
    const { value: samples, host } = await withHostMetrics(async () => {
      const out: Array<{ ms: number; ok: boolean }> = [];
      const start = performance.now();
      await Promise.all(work.map(async (batches) => {
        for (const batch of batches) {
          const t = await timed(() => mirrorImported(batch));
          out.push({ ms: t.ms, ok: !t.error });
        }
      }));
      const seconds = (performance.now() - start) / 1000;
      (out as unknown as { seconds: number }).seconds = seconds;
      return out;
    });
    const seconds = (samples as unknown as { seconds: number }).seconds;
    const docs = concurrency * PRODUCTS * 10;
    record("publish", `mirror writes, ${concurrency} store(s) publishing at once`, samples, {
      ...host,
      docs_written: docs,
      docs_per_s: Math.round(docs / seconds),
      est_minutes_for_one_54k_store_alone: concurrency === 1 ? Math.round((534_115 / (docs / seconds)) / 60) : undefined,
    });
  }
}

// ---------------- T5: shared publish queue ----------------
function fakeMessage(connectionId: string, i: number) {
  // ~13 KB, the size of a real product message (full product + variants + metafields).
  return {
    connectionId,
    sourceCategoryIds: ["gid://shopify/Collection/1"],
    // Random text: real product JSON barely compresses, and repeated characters would make the
    // queue look far cheaper to scan than it is.
    product: { externalId: `sim-${i}`, title: `Simulated product ${i}`, body: randomBytes(9_400).toString("base64") },
  } as unknown as Parameters<typeof enqueueCatalogMessages>[0][number];
}

async function queue() {
  const stores = [FASHIONISTA, ...(await bigStores()).filter((s) => s !== FASHIONISTA)].slice(0, 4);
  const PER_STORE = Number(process.env.SIM_QUEUE_PER_STORE ?? 5000);
  const levels: Array<Record<string, unknown>> = [];
  try {
    let queued = 0;
    for (const step of [1, 2, 4]) {
      // Grow the queue to `step` stores' worth of messages.
      while (queued < step * PER_STORE) {
        const store = stores[Math.floor(queued / PER_STORE) % stores.length];
        const chunk = Array.from({ length: 50 }, (_, j) => fakeMessage(store, queued + j));
        await enqueueCatalogMessages(chunk);
        queued += chunk.length;
      }
      const depth = await timed(() => getCatalogQueueDepth());
      const perStore = await Promise.all(stores.map((s) => timed(() => getCatalogQueueDepthForConnection(s))));
      const read = await timed(() => readCatalogMessages(10, 1));
      if (read.value?.length) await ackCatalogMessages(read.value.map((m) => m.msgId)).catch(() => undefined);
      queued -= read.value?.length ?? 0;
      const row = {
        queued_messages: queued,
        approx_queue_mb: Math.round((queued * 13) / 1024),
        depth_ms: Math.round(depth.ms),
        depth_per_store_ms_each: Math.round(perStore.reduce((a, t) => a + t.ms, 0) / perStore.length),
        settle_check_ms_for_4_running_stores: Math.round(perStore.reduce((a, t) => a + t.ms, 0)),
        read_batch_ms: Math.round(read.ms),
      };
      levels.push(row);
      console.log(JSON.stringify({ test: "queue", ...row }));
    }
  } finally {
    for (const s of stores) await purgeConnectionFromQueue(s).catch(() => undefined);
  }
  results.push({ test: "queue", levels });
}

const tests: Record<string, () => Promise<void>> = { step5, pathconfig, resolve, publish, queue };
const which = process.argv[2] ?? "all";
(async () => {
  for (const name of which === "all" ? Object.keys(tests) : which.split(",")) {
    console.log(`== ${name}`);
    await tests[name]();
  }
  console.log("RESULTS " + JSON.stringify(results));
})().catch((e) => {
  console.error("FAILED", e);
  process.exit(1);
});
