import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { SizeAliasKey, ChartApplicability } from "@/lib/sizing/chart-schema";
import type { Audience } from "@/lib/sizing/keys";
import type { Measurement } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Under Armour, transcribed from the brand's own size guide (captured 2026-12-05):
 *
 *   https://www.underarmour.co.uk/en-gb/t/size-guide/{mens,womens,boys,girls}-{tops,bottoms,footwear}/
 *
 * Each page prints one "Size Chart" with an INCHES / CENTIMETRES toggle; in headless capture the
 * CENTIMETRES toggle did not change the values, so the inch values are stored converted to cm
 * (x 2.54, one decimal). "26,5" is read as 26.5 and "½" as .5. Footwear pages print a CM column per
 * size (stored as foot length for men and women).
 */

const BRAND = "under_armour";
const URL = (g: string) => `https://www.underarmour.co.uk/en-gb/t/size-guide/${g}/`;
const cm = (x: number) => Math.round(x * 25.4) / 10;
const num = (s: string) => Number(s.trim().replace(",", ".").replace("½", ".5").replace(/^\./, "0."));
const ri = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map(num);
    return [cm(lo), cm(hi)] as [number, number];
  });
const p = (...xs: number[]): SeedBound[] => xs.map((x) => [x, x] as [number, number]);

interface Src {
  id: string;
  page: string;
  title: string;
  audience: Audience;
  sizes: string[];
  aliases?: Partial<Record<SizeAliasKey, string[]>>;
  bounds: Partial<Record<Measurement, SeedBound[]>>;
  points?: boolean;
  applicability?: ChartApplicability;
  scopes: TableScope[];
  notes?: string[];
}
const t = (s: Src): OfficialTable => ({
  brandKey: BRAND,
  sourceTableId: s.id,
  title: s.title,
  url: URL(s.page),
  audience: s.audience,
  verification: { verifiedAt: "2026-12-05", status: "verified", locale: "en-GB", evidenceLocator: `underarmour.co.uk size guide, ${s.page} Size Chart (inches)` },
  sizes: s.sizes,
  aliases: s.aliases,
  bounds: s.bounds,
  points: s.points,
  applicability: s.applicability,
  scopes: s.scopes,
  notes: s.notes,
});
const drop = ["bra", "swim-top", "swim-bottom", "swimsuit", "swim-short"];
const K = (d: PersonaDepartmentId, c: PersonaCategoryId) => leafKeysFor(d, c).filter((l) => !drop.includes(l.split(":").pop()!));
const upper = (d: PersonaDepartmentId, label: string): TableScope[] => [
  { group: "tops", variant: `${label} Tops`, leaves: K(d, "top") },
  { group: "outerwear", variant: `${label} Outerwear`, leaves: K(d, "outerwear") },
  { group: "dresses", variant: `${label} Full-body`, leaves: K(d, "full-body") },
];
const lower = (d: PersonaDepartmentId, label: string): TableScope[] => [{ group: "bottoms", variant: `${label} Bottoms`, leaves: K(d, "bottom") }];
const ALPHA = ["XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL"];

const MEN_TOPS = t({
  id: "mens-tops", page: "mens-tops", title: "Men's Tops", audience: "mens", sizes: ALPHA,
  bounds: { chest: ri("30-32", "34-36", "38-40", "42-44", "46-48", "50-52", "52-54", "54-56", "56-58"), waist: ri("26,5-27,5", "28-29", "30-32", "34-36", "38-40", "42-44", "44-46", "46-48", "48-50") },
  scopes: upper("men", "Men"),
});
const MEN_BOTTOMS = t({
  id: "mens-bottoms", page: "mens-bottoms", title: "Men's Bottoms", audience: "mens", sizes: ALPHA,
  aliases: { us: ["26-27", "28-29", "30-32", "34-36", "38-40", "42-44", "46-48", "50-52", "54-56"] },
  bounds: { waist: ri("26.5-27.5", "28-29", "30-32", "34-36", "38-40", "42-44", "44-46", "46-48", "48-50"), hip: ri("32-33", "34-35½", "37-38½", "40-42½", "44-46", "48-50", "52-54", "56-58", "60-62") },
  scopes: lower("men", "Men"),
});
const W_TOPS = t({
  id: "womens-tops", page: "womens-tops", title: "Women's Tops", audience: "womens", sizes: ["XS", "S", "M", "L", "XL", "XXL"],
  aliases: { us: ["0-2", "4-6", "8-10", "12-14", "16", "18"] },
  bounds: { chest: ri("31-33", "33½-35½", "36-38", "38½-40½", "41-43", "44-46"), waist: ri("23-25", "25½-27½", "28-30", "30½-32½", "33-35", "36-38") },
  scopes: upper("women", "Women"),
  notes: ["Bust stored as chest."],
});
const W_TOPS_PLUS = t({
  id: "womens-tops-plus", page: "womens-tops", title: "Women's Tops (1X-3X)", audience: "womens", sizes: ["1X", "2X", "3X"],
  aliases: { us: ["16W-18W", "20W-22W", "24W-26W"] },
  bounds: { chest: ri("44-47", "48-51", "52-55"), waist: ri("39-43", "44-48", "49-53") },
  applicability: { fitClass: "Plus" },
  scopes: upper("women", "Women Plus"),
  notes: ["The 1X-3X rows (US 16W-26W) are the plus range of the same table; stored as a Plus chart."],
});
const W_BOTTOMS = t({
  id: "womens-bottoms", page: "womens-bottoms", title: "Women's Bottoms", audience: "womens", sizes: ["XS", "S", "M", "L", "XL", "XXL"],
  aliases: { us: ["0-2", "4-6", "8-10", "12-14", "16", "18"] },
  bounds: { waist: ri("23-25", "25½-27½", "28-30", "30½-32½", "33-35", "36-38"), hip: ri("33-35", "35½-37½", "38-40", "40½-42½", "43-45", "46-48") },
  scopes: lower("women", "Women"),
});
const YOUTH = ["YXS", "YSM", "YMD", "YLG", "YXL"];
const YUS = ["7", "8", "10-12", "14-16", "18-20"];
const HEIGHT = ri("48-50", "50-54", "54-59", "59-63", "63-67");
const kids = (d: "kids-boys" | "kids-girls", a: Audience, n: string, hip: string[]) => [
  t({ id: `${d}-tops`, page: `${a}-tops`, title: `${n}' Tops`, audience: a, sizes: YOUTH, aliases: { us: YUS }, bounds: { chest: ri("25-26", "26-28", "28-30", "30-32", "32-34"), waist: ri("22-23", "23-24", "25-26", "26-27", "28-29"), height: HEIGHT }, scopes: upper(d, n) }),
  t({ id: `${d}-bottoms`, page: `${a}-bottoms`, title: `${n}' Bottoms`, audience: a, sizes: YOUTH, aliases: { us: YUS }, bounds: { waist: ri("22-23", "23-24", "25-26", "26-27", "28-29"), hip: ri(...hip), height: HEIGHT }, scopes: lower(d, n) }),
];
const foot = (d: PersonaDepartmentId) => leafKeysFor(d, "footwear").filter((l) => !l.endsWith(":sock"));
const MEN_FOOT = t({
  id: "mens-footwear", page: "mens-footwear", title: "Men's Footwear", audience: "mens",
  sizes: ["7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13", "13.5", "14", "14.5", "15", "15.5", "16"],
  aliases: { eu: ["40", "40.5", "41", "42", "42.5", "43", "44", "44.5", "45", "45.5", "46", "47", "47.5", "48", "48.5", "49", "49.5", "50", "50.5"], uk: ["6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13", "13.5", "14", "14.5", "15"] },
  bounds: { foot_length: p(25, 25.5, 26, 26.5, 27, 27.5, 28, 28.5, 29, 29.5, 30, 30.5, 31, 31.5, 32, 32.5, 33, 33.5, 34) },
  points: true, scopes: [{ group: "footwear", variant: "Men Footwear", leaves: foot("men") }], notes: ["Sizes are US men's; CM column stored as foot length."],
});
const W_FOOT = t({
  id: "womens-footwear", page: "womens-footwear", title: "Women's Footwear", audience: "womens",
  sizes: ["5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12"],
  aliases: { eu: ["35.5", "36", "36.5", "37.5", "38", "38.5", "39", "40", "40.5", "41", "42", "42.5", "43", "44", "44.5"], uk: ["2.5", "3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5"] },
  bounds: { foot_length: p(22, 22.5, 23, 23.5, 24, 24.5, 25, 25.5, 26, 26.5, 27, 27.5, 28, 28.5, 29) },
  points: true, scopes: [{ group: "footwear", variant: "Women Footwear", leaves: foot("women") }], notes: ["Sizes are US women's; CM column stored as foot length."],
});

const TABLES = [MEN_TOPS, MEN_BOTTOMS, W_TOPS, W_TOPS_PLUS, W_BOTTOMS, ...kids("kids-boys", "boys", "Boys", ["25-26", "26½-28", "29-30½", "32-33½", "35-36½"]), ...kids("kids-girls", "girls", "Girls", ["25-26", "26½-28", "30-32", "34-36", "38-40"]), MEN_FOOT, W_FOOT];
const DEPTS = ["men", "women", "kids-boys", "kids-girls"] as const;
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = (cats: PersonaCategoryId[]) => DEPTS.flatMap((d) => cats.flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const UNDER_ARMOUR: BrandSeed = {
  brandKey: BRAND,
  brandName: "Under Armour",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex", "kids-unisex"], reason: "Under Armour's size guide has Men, Women, Boys' and Girls' sections only." }],
    gaps: [
      { leaves: rest(["top", "bottom", "full-body", "outerwear"]), reason: "Swimwear has no table; bras/underwear are not carried in Persona." },
      { leaves: rest(["footwear"]), reason: "Socks are shoe-size ranges only. Kids' footwear CM column is not a foot length (8 cm printed for EU 17.5), so it is not stored." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: "https://www.underarmour.co.uk/en-gb/t/size-guide/", result: "Index: Men / Women / Boys' / Girls' x Tops, Bottoms, Footwear, Gloves, Headwear, Socks (+ Women's Bras)." },
    { url: URL("mens-tops"), result: "Chest/waist XS-5XL (in). Same layout for the other apparel pages; kids add height." },
    { url: URL("boys-footwear"), result: "CM/EU/UK/US youth from 2K; CM column inconsistent with EU sizes for toddlers; not stored." },
  ],
};
