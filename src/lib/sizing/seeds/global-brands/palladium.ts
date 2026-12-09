import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Palladium, transcribed from the brand's own size chart (captured 2026-12-06):
 *
 *   https://palladiumboots.co.uk/pages/size-chart
 *
 * Six tables (Men's / Women's / Unisex / Boys / Children's conversion, plus an unheaded baby table),
 * each EUR / UK / USA / CM. The CM column is stored as foot length; sizes are EUR.
 */

const BRAND = "palladium";
const URL = "https://palladiumboots.co.uk/pages/size-chart";
const p = (xs: number[]): SeedBound[] => xs.map((x) => [x, x] as [number, number]);
const foot = (d: PersonaDepartmentId) => leafKeysFor(d, "footwear").filter((l) => !l.endsWith(":sock"));
type Row = [string, string, string, number];
const t = (id: string, title: string, audience: Audience, depts: [PersonaDepartmentId, string][], rows: Row[]): OfficialTable[] =>
  depts.map(([d, label]) => ({
    brandKey: BRAND, sourceTableId: `${id}-${d}`, title, url: URL, audience,
    verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-GB", evidenceLocator: `palladiumboots.co.uk/pages/size-chart, ${title}` },
    sizes: rows.map((r) => r[0]),
    aliases: { uk: rows.map((r) => r[1]), us: rows.map((r) => r[2]) },
    bounds: { foot_length: p(rows.map((r) => r[3])) },
    points: true,
    scopes: [{ group: "footwear", variant: `${label} Footwear (${title})`, leaves: foot(d) }],
    notes: ["Sizes are EUR; the CM column is stored as foot length."],
  }));
const rows = (s: string): Row[] => s.trim().split(/\n/).map((l) => { const [a, b, c, d] = l.trim().split(/\s+/); return [a, b, c, Number(d)]; });

const MEN = rows(`39 5.5 6.5 24.5
39.5 6 7 25
40 6.5 7.5 25.5
41 7 8 26
41.5 7.5 8.5 26.5
42 8 9 27
42.5 8.5 9.5 27.5
43 9 10 28
44 9.5 10.5 28.5
44.5 10 11 29
45 10.5 11.5 29.5
46 11 12 30
46.5 11.5 12.5 30.5
47 12 13 31
49 13 14 32
50 14 15 32.5`);
const WOMEN = rows(`35 2.5 4.5 21.5
35.5 3 5 22
36 3.5 5.5 22.5
37 4 6 23
37.5 4.5 6.5 23.5
38 5 7 24
39 5.5 7.5 24.5
39.5 6 8 25
40 6.5 8.5 25.5
41 7 9 26
41.5 7.5 9.5 26.5
42 8 10 27
43 9 11 28
44.5 10 12 29`);
const UNISEX = rows(`36 3.5 4 22
37 4 4.5 22.5
38 5 5.5 23.5
39 5.5 6 24
40 6 7 25
41 7 8 26
42 8 9 27
43 9 10 28
44 9.5 10.5 28.5
44.5 10 11 29
45 10.5 11.5 29.5
46 11 12 30
47 12 13 31
48 13 14 32`);
const BOYS = rows(`33 1 1.5 20.25
33.5 1.5 2 20.5
34 2 2.5 21
35 2.5 3 21.5
35.5 3 3.5 22
36 3.5 4 22.5
37 4 4.5 23
37.5 4.5 5 23.5
38 5 5.5 24
39 5.5 6 24.5
39.5 6 6.5 25
40 6.5 7 25.5`);
const CHILD = rows(`28 10 10.5 17
28.5 10.5 11 17.5
29 11 11.5 17.75
29.5 11.5 12 18
30 12 12.5 18.5
31 12.5 13 19
32 13 13.5 19.5
32.5 13.5 1 20
33 1 1.5 20.25
33.5 1.5 2 20.5
34 2 2.5 21
35 2.5 3 21.5`);
const BABY = rows(`19.5 3.5 4 11.5
20 4 4.5 12
21 4.5 5 12.5
21.5 5 5.5 12.75
22 5.5 6 13
23 6 6.5 13.5
23.5 6.5 7 14
24 7 7.5 14.5
25 7.5 8 15
25.5 8 8.5 15.25
26 8.5 9 15.5
27 9 9.5 16
27.5 9.5 10 16.5`);

const KIDS: [PersonaDepartmentId, string][] = [["kids-boys", "Boys"], ["kids-girls", "Girls"], ["kids-unisex", "Kids"]];
const TABLES = [
  ...t("men", "Men's Size Conversion", "mens", [["men", "Men"]], MEN),
  ...t("women", "Women's Size Conversion", "womens", [["women", "Women"]], WOMEN),
  ...t("unisex", "Unisex Size Conversion", "unisex", [["unisex", "Unisex"]], UNISEX),
  ...t("boys", "Boys Size Conversion", "boys", [["kids-boys", "Boys"]], BOYS),
  ...KIDS.flatMap(([d, l]) => t("children", "Children's Size Conversion", d === "kids-girls" ? "girls" : d === "kids-boys" ? "boys" : "kids", [[d, l]], CHILD)),
  ...KIDS.flatMap(([d, l]) => t("baby", "Baby Sizes (unheaded table)", d === "kids-girls" ? "girls" : d === "kids-boys" ? "boys" : "kids", [[d, l]], BABY)),
];
const DEPTS = ["men", "women", "unisex", "kids-boys", "kids-girls", "kids-unisex"] as const;

export const PALLADIUM: BrandSeed = {
  brandKey: BRAND,
  brandName: "Palladium",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [],
    gaps: [
      { leaves: DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c))), reason: "Palladium's size chart covers footwear only; no apparel table." },
      { leaves: DEPTS.flatMap((d) => leafKeysFor(d, "footwear").filter((l) => l.endsWith(":sock"))), reason: "Palladium publishes no sock size table." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Men 39-50, Women 35-44.5, Unisex 36-48, Boys 33-40, Children 28-35, baby 19.5-27.5 (EUR/UK/USA/CM)." }],
};
