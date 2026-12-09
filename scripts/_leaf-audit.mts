import { EXTRACTED_BRANDS } from "../src/lib/sizing/seeds/global-brands/registry";
import { PERSONA_SUB_CATEGORIES } from "../src/modules/store/mapping/persona-taxonomy";
const key = process.argv[2];
const seed = EXTRACTED_BRANDS.find((b) => b.brandKey === key)!;
const claimed = new Set(seed.charts.flatMap((c: any) => c.coversLeaves));
const gapped = new Set(seed.audit.gaps.flatMap((g: any) => g.leaves));
const unsupported = new Set(seed.audit.unsupportedDepartments.flatMap((u: any) => u.departments));
const missing: string[] = [];
for (const [dept, cats] of Object.entries(PERSONA_SUB_CATEGORIES)) {
  if (unsupported.has(dept)) continue;
  for (const [cat, subs] of Object.entries(cats as Record<string, string[]>)) for (const sub of subs) {
    const leaf = `${dept}:${cat}:${sub}`;
    if (!claimed.has(leaf) && !gapped.has(leaf)) missing.push(leaf);
  }
}
console.log(missing.join("\n") || "none");
const overlap = [...gapped].filter((l) => claimed.has(l));
if (overlap.length) console.log("GAP+CLAIMED:\n" + overlap.join("\n"));
