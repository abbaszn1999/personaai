import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import type { SizingGroup } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * REEF, transcribed from the brand's own size guide page (captured 2026-12-06):
 *   https://www.reef.com/pages/size-guide
 * Footwear tables print a CM foot-length row (stored as printed). Apparel tables are inches only and are converted
 * x2.54 to one decimal. Evidence: evidence/reef/size-guide.json
 */

const BRAND = "reef";
const URL = "https://www.reef.com/pages/size-guide";
const VER = (t: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-US", evidenceLocator: `reef.com/pages/size-guide, '${t}' table (evidence/reef/size-guide.json)` });
const L = (s: string) => s.trim().split(/\s+/);
const N = (s: string) => L(s).map(Number);
const IN = (s: string) => L(s).map((p) => p.split("-").map((x) => Math.round(Number(x) * 25.4) / 10)).map(([a, b]) => [a, b ?? a] as const);
const INCH = "Printed in inches only; converted x2.54 to one decimal.";

const foot = (id: string, title: string, a: Audience, d: PersonaDepartmentId, variant: string, leaves: string[], us: string, eu: string, uk: string, cm: string, extra: string[] = []): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience: a, verification: VER(title),
  sizes: L(us), aliases: { eu: L(eu), uk: L(uk) }, bounds: { foot_length: exact(N(cm)) }, points: true,
  notes: ["US size as primary label; EU/UK rows as aliases; CM row stored as foot length (INCHES row is the same length in fractions).", ...extra],
  scopes: [{ group: "footwear", variant, leaves: leaves.filter((l) => l.startsWith(d + ":")) }],
});
const fw = (d: PersonaDepartmentId, subs: string[]) => leafKeysFor(d, "footwear").filter((l) => subs.some((s) => l.endsWith(":" + s)));
const KIDS: [PersonaDepartmentId, Audience, string][] = [["kids-boys", "boys", "Boys"], ["kids-girls", "girls", "Girls"], ["kids-unisex", "kids", "Kids"]];

const apparel = (id: string, title: string, a: Audience, d: PersonaDepartmentId, v: string, groups: [SizingGroup, "top" | "bottom" | "full-body" | "outerwear"][], body: Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes">): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience: a, verification: VER(title), ...body,
  scopes: groups.map(([g, c]) => ({ group: g, variant: v, leaves: leafKeysFor(d, c).filter((l) => !APX.test(l)) })),
});
const APX = /:(bra|swim-top|swim-bottom|swimsuit|swim-short|thobe|kaftan|suit|sleep-top|sleep-bottom|sleepwear-set|blazer)$/;
const WOMEN_HIP = IN("33.5-35.5 35.5-37.5 37.5-39.5 39.5-41.5 42.5-44.5");
const WOMEN_WAIST = IN("23-25 25-27 27-29 29-31 32-34");

const TABLES: OfficialTable[] = [
  foot("womens-sandals", "Women's Sandals (Adults)", "womens", "women", "Women Sandals", fw("women", ["sandal", "slipper"]), "5 6 6.5 7 7.5 8 8.5 9 9.5 10 11 12 13", "35 36 37 37.5 38 38.5 39 40 40.5 41 42.5 43 44", "3 4 4.5 5 5.5 6 6.5 7 7.5 8 9 10 11", "22 22.8 23.6 24.4 25.2 25.6 26 26.4 26.8 27.2 27.6 28.4 29.2", ["Approximate men's equivalents row not stored."]),
  foot("womens-shoes", "Women's Shoes (Adults)", "womens", "women", "Women Shoes", fw("women", ["sneaker", "boot"]), "5 6 6.5 7 7.5 8 8.5 9 9.5 10 11 12", "35 36 37 37.5 38 38.5 39 40 40.5 41 42.5 43", "3 4 4.5 5 5.5 6 6.5 7 7.5 8 9 10", "22 23 23.5 24 24.5 25 25.5 26 26.5 27 28 29", ["Men's equivalents row not stored."]),
  foot("mens-sandals", "Men's Sandals (Adults)", "mens", "men", "Men Sandals", fw("men", ["sandal", "slipper"]), "4 5 6 7 8 8.5 9 9.5 10 10.5 11 11.5 12 13 14 15 16 17", "35 36 37.5 39 40 41 42 42.5 43 43.5 44 44.5 45 46 47 48 49 50", "3 4 5 6 7 7.5 8 8.5 9 9.5 10 10.5 11 12 13 14 15 16", "23.2 24 24.8 25.6 26.4 26.8 27.2 27.6 28 28.4 28.8 29.2 29.6 30.4 31.2 32 32.8 33.6", ["Approximate women's equivalents row (partial) not stored."]),
  foot("mens-shoes", "Men's Shoes (Adults)", "mens", "men", "Men Shoes", fw("men", ["sneaker", "boot"]), "4 5 6 7 7.5 8 8.5 9 9.5 10 10.5 11 11.5 12 13 14 15 16 17", "35 36 37 37.5 39 40 40.5 41 42.5 43 43.5 44 44.5 45 46 47 48 49 50", "3 4 5 6 6.5 7 7.5 8 8.5 9 9.5 10 10.5 11 12 13 14 15 16", "22 23 24 25 25.5 26 26.5 27 27.5 28 28.5 29 29.5 30 31 32 33 34 35", ["Women's equivalents row (partial) not stored."]),
  ...KIDS.flatMap(([d, a, v]) => [
    foot(`toddler-sandals-${d}`, "Toddlers Sandals (Little Kids) (2-4 yrs)", a, d, `${v} Toddlers Sandals`, fw(d, ["sandal", "slipper"]), "3 4 5 6 7 8 9 10 11 12", "19 20 21 22 23 24 25 26 28 29", "2 3 4 5 6 7 8 9 10 11", "11 12 13 14 14.5 15.5 16.5 17 18 19"),
    foot(`big-kids-sandals-${d}`, "Big Kids Sandals (5-10 yrs)", a, d, `${v} Big Kids Sandals`, fw(d, ["sandal", "slipper"]), "13 1 2 3 4 5 6 7", "31 32 33 34 35 36 37 38", "12 13 1 2 3 4 5 6", "19.5 20.5 21.5 22 23 24 25 25.5"),
    foot(`big-kids-shoes-${d}`, "Big Kids Shoes (5-10 yrs)", a, d, `${v} Big Kids Shoes`, fw(d, ["shoe", "boot"]), "12 13 1 2 3 4 5 6 7", "29 31 32 33 34 35 36 37 38", "11 12 13 1 2 3 4 5 6", "19 20 21 22 23 24 25 25.5 26"),
  ]),
  apparel("mens-tops", "Men's Tops", "mens", "men", "Men Tops", [["tops", "top"], ["outerwear", "outerwear"]], { sizes: L("XS S M L XL XXL XXXL"), bounds: { chest: IN("33-35 36-38 39-41 42-44 45-47 51-53 54-56") }, notes: [INCH, "Height row (overlapping, non-monotonic ranges) and single-value Neck row not stored; chest decides."] }),
  apparel("mens-bottoms", "Men's Bottoms", "mens", "men", "Men Bottoms", [["bottoms", "bottom"]], { sizes: L("XS S M L XL XXL"), bounds: { waist: IN("27-28 28.5-31 31-33 33-35 35-37 38-40"), hip: IN("33-35 36-38 38-40 41-42 43-44 47-48") }, notes: [INCH, "Height and Inseam rows (mixed single values/ranges) not stored."] }),
  apparel("womens-tops", "Women's Tops, Dresses & Rompers", "womens", "women", "Women Tops, Dresses & Rompers", [["tops", "top"], ["dresses", "full-body"], ["outerwear", "outerwear"]], { sizes: L("XS S M L XL"), aliases: { numeric: L("0-2 4-6 8-10 12-14 16") }, bounds: { chest: IN("31-33 33-35 35-37 37-39 40-42"), waist: WOMEN_WAIST, hip: WOMEN_HIP }, notes: [INCH, "Bust stored as chest; Numeric Size as numeric alias."] }),
  apparel("womens-bottoms", "Women's Bottoms", "womens", "women", "Women Bottoms", [["bottoms", "bottom"]], { sizes: L("XS S M L XL"), aliases: { numeric: L("0-2 4-6 8-10 12-14 16") }, bounds: { waist: WOMEN_WAIST, hip: WOMEN_HIP }, notes: [INCH, "Numeric Size as numeric alias."] }),
];

const claimed = new Set(TABLES.flatMap((t) => t.scopes.flatMap((s) => s.leaves)));
const DEPTS: PersonaDepartmentId[] = ["men", "women", "kids-boys", "kids-girls", "kids-unisex"];
const all = (d: PersonaDepartmentId) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c));

export const REEF: BrandSeed = {
  brandKey: BRAND,
  brandName: "REEF",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "REEF's guide is split by men, women and kids only; no unisex table." }],
    gaps: [
      { leaves: ["men", "women"].flatMap((d) => all(d as PersonaDepartmentId)).filter((l) => !claimed.has(l)), reason: "No swim, bra, sleepwear, tailoring, heel, dress-shoe or sock table on the size guide." },
      { leaves: DEPTS.slice(2).flatMap(all).filter((l) => !claimed.has(l)), reason: "Kids section of the guide covers footwear only (no kids apparel, sock or bootie table)." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Footwear: women's/men's sandals and shoes, toddler/big-kids sandals, big-kids shoes (US/EU/UK/CM). Apparel: men's tops/bottoms, women's tops-dresses-rompers/bottoms (inches)." }],
};
