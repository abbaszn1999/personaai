import { listProducts } from "@/lib/catalog/acs/client";
async function main() {
  let token: string | undefined;
  for (let i = 0; i < 3; i++) {
    const t = Date.now();
    const r = await listProducts(token);
    const bytes = JSON.stringify(r).length;
    const mine = (r.products ?? []).filter((p) => p.id.startsWith("d8bc2a24")).length;
    console.log(`page ${i}: ${r.products?.length ?? 0} docs (${mine} fashionista), ${(bytes / 1e6).toFixed(1)} MB, ${Date.now() - t} ms`);
    token = r.nextPageToken;
    if (!token) break;
  }
}
main().catch((e) => { console.error(String(e).slice(0, 300)); process.exit(1); });
