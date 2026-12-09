import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Saucony, transcribed from the brand's own "All Size Charts" page (captured 2026-12-06):
 *
 *   https://www.saucony.com/en/content?caid=sizechart-universal
 *
 * Shoes (Men's / Women's / Unisex): US sizes with Foot Length in inches (fractions), UK, EU and JPN (cm)
 * columns. Foot length is printed in inches only; it is converted to cm (x 2.54, one decimal). The JPN
 * column is a size label and kept as an alias. Apparel: Men's S-3XL chest/waist, Women's XXS-2XL
 * chest/waist/hip, Unisex XXS-3XL chest/waist (cm ranges stored). Inseam and sleeve rows are one number
 * per size (reference lengths) and are not stored. Bras, socks and gloves are not modelled; the kids'
 * page is a printable ruler with no table.
 */

const BRAND = "saucony";
const URL = "https://www.saucony.com/en/content?caid=sizechart-universal";
const r = (...cells: string[]): SeedBound[] => cells.map((c) => { const [lo, hi] = c.split("-").map(Number); return [lo, hi] as [number, number]; });
const inch = (s: string) => { const [w, f] = s.split(" "); const [n, d] = (f ?? "0/1").split("/").map(Number); return Math.round((Number(w) + n / d) * 2.54 * 10) / 10; };
const FOOT_IN = ["8 5/8", "8 3/4", "9", "9 1/8", "9 3/8", "9 1/2", "9 5/8", "9 3/4", "10", "10 1/8", "10 1/4", "10 1/2", "10 5/8", "10 3/4", "11", "11 1/8", "11 1/4", "11 1/2", "11 5/8", "11 3/4", "12", "12 1/8", "12 1/4", "12 1/2", "12 5/8", "13", "13 1/4"];
const FOOT = exact(FOOT_IN.map(inch));
const UK = ["2", "2.5", "3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13", "13.5", "14", "15", "16"];
const EU = ["35", "35.5", "36", "37", "37.5", "38", "38.5", "39", "40", "40.5", "41", "42", "42.5", "43", "44", "44.5", "45", "46", "46.5", "47", "48", "48.5", "49", "49.5", "50", "51.5", "53"];
const JP = ["21", "21.5", "22", "22.5", "23", "23.5", "24", "24.5", "25", "25.5", "26", "26.5", "27", "27.5", "28", "28.5", "29", "29.5", "30", "30.5", "31", "31.5", "32", "32.5", "33", "34", "35"];
const US_MEN = ["3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13", "13.5", "14", "14.5", "15", "16", "17"];
const US_WOMEN = ["4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13", "13.5", "14", "14.5", "15", "15.5", "16", "16.5", "17", "17.5"];
const drop = /:(bra|swim-top|swim-bottom|swimsuit|swim-short|sleep-top|sleep-bottom|sleepwear-set|kaftan|thobe|suit|sock)$/;
const K = (d: PersonaDepartmentId, c: PersonaCategoryId) => leafKeysFor(d, c).filter((l) => !drop.test(l));
const GROUP = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear" } as const;
const apparel = (d: PersonaDepartmentId, n: string): TableScope[] => (["top", "bottom", "full-body", "outerwear"] as const).map((c) => ({ group: GROUP[c], variant: `${n} Clothing`, leaves: K(d, c) }));
const t = (id: string, title: string, audience: Audience, o: Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes">, scopes: TableScope[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-US", evidenceLocator: `saucony.com All Size Charts, ${title} (evidence/saucony)` },
  ...o, scopes,
});
const shoeNote = ["Foot length printed in inches only (8 5/8 ... 13 1/4 in); converted to cm. JPN (cm) column kept as the jp alias."];

const TABLES = [
  t("shoes-men", "Men's Shoes Size Chart", "mens", { sizes: US_MEN, aliases: { uk: UK, eu: EU, jp: JP }, bounds: { foot_length: FOOT }, notes: ["Sizes are US Men.", ...shoeNote] },
    [{ group: "footwear", variant: "Men Shoes", leaves: K("men", "footwear") }]),
  t("shoes-women", "Women's Shoes Size Chart", "womens", { sizes: US_WOMEN, aliases: { uk: UK, eu: EU, jp: JP }, bounds: { foot_length: FOOT }, notes: ["Sizes are US Women.", ...shoeNote] },
    [{ group: "footwear", variant: "Women Shoes", leaves: K("women", "footwear") }]),
  t("shoes-unisex", "Unisex Shoes Size Chart", "unisex", { sizes: US_MEN, aliases: { uk: UK, eu: EU, jp: JP }, bounds: { foot_length: FOOT }, notes: ["Sizes are US Men/Unisex.", ...shoeNote] },
    [{ group: "footwear", variant: "Unisex Shoes", leaves: K("unisex", "footwear") }]),
  t("clothing-men", "Men's Clothing Size Chart", "mens", {
    sizes: ["S", "M", "L", "XL", "2XL", "3XL"],
    bounds: { chest: r("89-96", "96-104", "104-112", "112-119", "122-132", "132-142"), waist: r("75-79", "79-86", "86-94", "94-104", "104-114", "114-124") },
    notes: ["Inseam 80-86 cm (one value per size) not stored."],
  }, apparel("men", "Men")),
  t("clothing-women", "Women's Clothing Size Chart", "womens", {
    sizes: ["XXS", "XS", "S", "M", "L", "XL", "2XL"],
    aliases: { us: ["0", "0-2", "4-6", "8-10", "12-14", "16-18", "20-22"] },
    bounds: {
      chest: r("74-76", "76-81", "81-89", "89-94", "94-102", "102-112", "112-119"),
      waist: r("58-61", "61-66", "66-71", "71-76", "79-86", "86-94", "96-104"),
      hip: r("81-84", "84-89", "89-96", "96-102", "102-109", "109-119", "119-127"),
    },
    notes: ["US Women's Numeric Size kept as the us alias. Inseam 74-78 cm (one value per size) not stored."],
  }, apparel("women", "Women")),
  t("clothing-unisex", "Unisex Apparel Size", "unisex", {
    sizes: ["XXS", "XS", "S", "M", "L", "XL", "2XL", "3XL"],
    bounds: { chest: r("76-81", "81-89", "89-96", "96-104", "104-112", "112-119", "122-132", "132-142"), waist: r("61-66", "66-71", "75-79", "79-86", "86-94", "94-104", "104-114", "114-124") },
    notes: ["Inseam and sleeve length rows (one value per size) not stored."],
  }, apparel("unisex", "Unisex")),
];

const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = (["men", "women", "unisex"] as const).flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const SAUCONY: BrandSeed = {
  brandKey: BRAND,
  brandName: "Saucony",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["kids-boys", "kids-girls", "kids-unisex"], reason: "Kids' size page is a printable foot ruler with no size table." }],
    gaps: [{ leaves: rest, reason: "Sock chart maps to shoe sizes only; no swimwear, sleepwear, suit/thobe/kaftan range; bras not carried." }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: URL, result: "Men/Women/Unisex shoes (US, foot length in, UK, EU, JPN); Men, Women, Unisex clothing; Women's bras; socks; gloves." },
    { url: "https://www.saucony.com/en/kids-size-chart/", result: "Printable kids' size guide and growth-rate table only." },
  ],
};
