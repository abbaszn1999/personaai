import { listSizingProductRecordsPage } from "@/lib/db/sizing-product-records";
const [conn, pattern] = process.argv.slice(2);
const re = new RegExp(pattern, "i");
const formats = new Map<string, number>();
const leaves = new Map<string, number>();
let offset = 0, total = 0;
do {
  const page = await listSizingProductRecordsPage(conn, { limit: 1000, offset });
  total = page.total;
  for (const r of page.records) {
    if (!re.test(r.brandKey) || (process.argv[4] && r.primaryPersonaLeafKey !== process.argv[4])) continue;
    leaves.set(`${r.brandKey} ${r.primaryPersonaLeafKey}`, (leaves.get(`${r.brandKey} ${r.primaryPersonaLeafKey}`) ?? 0) + 1);
    formats.set(String(r.rawSizeFormat).slice(0, 140), (formats.get(String(r.rawSizeFormat).slice(0, 140)) ?? 0) + 1);
  }
  offset += page.records.length;
  if (!page.records.length) break;
} while (offset < total);
console.log("LEAVES");
for (const [k, v] of [...leaves].sort((a, b) => b[1] - a[1])) console.log(String(v).padStart(5), k);
console.log("FORMATS");
for (const [k, v] of [...formats].sort((a, b) => b[1] - a[1]).slice(0, 30)) console.log(String(v).padStart(5), k);
