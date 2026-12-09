import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * HEYDUDE (Crocs Inc.), transcribed from the brand's own size guide (captured 2026-12-05):
 *
 *   https://www.heydude.com/on/demandware.store/Sites-heydude_us-Site/default/SizeChart-Show
 *   (linked as "Size Guide" from heydude.com)
 *
 * Tabs Women / Men / Kids. Each shoe table prints foot length per US size with the EU size. Women's and
 * men's foot lengths are stored from the page's cm toggle; the kids' table stayed in inches and is
 * converted (x 2.54, one decimal). The T-shirt and hoodie tables are garment measurements (length and
 * flat chest) and are not charts.
 */

const BRAND = "hey_dude";
const URL = "https://www.heydude.com/on/demandware.store/Sites-heydude_us-Site/default/SizeChart-Show";
const p = (...xs: number[]): SeedBound[] => xs.map((x) => [x, x] as [number, number]);
const inch = (...xs: number[]): SeedBound[] => xs.map((x) => { const c = Math.round(x * 25.4) / 10; return [c, c] as [number, number]; });
const verification = (tab: string) => ({ verifiedAt: "2026-12-05", status: "verified" as const, locale: "en-US", evidenceLocator: `heydude.com SizeChart-Show, ${tab} tab` });
const foot = (dept: PersonaDepartmentId) => leafKeysFor(dept, "footwear").filter((l) => !l.endsWith(":sock"));

const table = (t: Omit<OfficialTable, "brandKey" | "url" | "points">): OfficialTable => ({ ...t, brandKey: BRAND, url: URL, points: true });

const W: OfficialTable = table({
  sourceTableId: "womens-shoes", title: "Women's Shoes", audience: "womens", verification: verification("Women (cm)"),
  sizes: ["4", "5", "6", "7", "8", "9", "10", "11", "12"],
  aliases: { eu: ["35", "36", "37", "38", "39", "41", "42", "43", "44.5"] },
  bounds: { foot_length: p(21, 22, 23, 24, 24.5, 25, 26, 27, 28) },
  scopes: [{ group: "footwear", variant: "Women Shoes", leaves: foot("women") }],
  notes: ["Sizes are US women's; whole sizes only."],
});
const M: OfficialTable = table({
  sourceTableId: "mens-shoes", title: "Men's Shoes", audience: "mens", verification: verification("Men (cm)"),
  sizes: ["4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15", "16", "17"],
  aliases: { eu: ["37", "38", "39", "40", "41", "42", "44", "45", "46", "47", "49", "50", "51", "52"] },
  bounds: { foot_length: p(22, 23, 24, 24.5, 25, 26, 27, 28, 29, 30, 30.5, 31, 32, 33) },
  scopes: [{ group: "footwear", variant: "Men Shoes", leaves: foot("men") }],
  notes: ["Sizes are US men's; whole sizes only."],
});
const kids = (dept: PersonaDepartmentId, audience: Audience, name: string): OfficialTable[] => [
  table({
    sourceTableId: `kids-shoes-toddler-${dept}`, title: "Kids' Shoes: Toddlers / Little Kids", audience, verification: verification("Kids (inches)"),
    sizes: ["5", "6", "7", "8", "9", "10", "11"],
    aliases: { eu: ["22", "23", "24-25", "26", "27", "28", "29-30"] },
    bounds: { foot_length: inch(4.875, 5.125, 5.5, 5.875, 6.125, 6.5, 6.875) },
    scopes: [{ group: "footwear", variant: `${name} Toddler & Little Kids Shoes`, leaves: foot(dept) }],
    notes: ["Foot length printed in inches (4 7/8 ...); converted to cm."],
  }),
  table({
    sourceTableId: `kids-shoes-big-${dept}`, title: "Kids' Shoes: Big Kids", audience, verification: verification("Kids (inches)"),
    sizes: ["11", "12", "13", "1", "2", "3", "4", "5"],
    aliases: { eu: ["29-30", "31", "32", "33-34", "35", "36", "37", "38"] },
    bounds: { foot_length: inch(6.875, 7.125, 7.5, 7.875, 8.125, 8.5, 8.875, 9.125) },
    scopes: [{ group: "footwear", variant: `${name} Big Kids Shoes`, leaves: foot(dept) }],
    notes: ["Foot length printed in inches; converted to cm. US 11 appears in both kids' rows."],
  }),
];

const KID_DEPTS = [["kids-boys", "boys", "Boys"], ["kids-girls", "girls", "Girls"], ["kids-unisex", "kids", "Kids"]] as const;
const APPAREL = (["men", "women", "kids-boys", "kids-girls", "kids-unisex"] as const).flatMap((d) =>
  (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c)),
);
const SOCKS = (["men", "women", "kids-boys", "kids-girls", "kids-unisex"] as const).flatMap((d) => leafKeysFor(d, "footwear").filter((l) => l.endsWith(":sock")));

export const HEY_DUDE: BrandSeed = {
  brandKey: BRAND,
  brandName: "Hey Dude",
  charts: [W, M, ...KID_DEPTS.flatMap(([d, a, n]) => kids(d, a, n))].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "HEYDUDE's size guide has Women, Men and Kids tabs only." }],
    gaps: [
      { leaves: APPAREL, reason: "HEYDUDE's apparel tables (T-shirts, hoodies) are garment length/flat-chest measurements, not body charts." },
      { leaves: SOCKS, reason: "HEYDUDE publishes no sock size table." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: "https://www.heydude.com/pages/size-guide", result: "Redirects to SizeChart-Show." },
    { url: URL, result: "Women's US 4-12 and men's US 4-17 foot length (cm); kids toddler/big kids foot length (in); garment tables for tees/hoodies." },
  ],
};
