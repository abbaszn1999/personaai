import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Gildan (men's, women's and boys' basics), transcribed from the brand's own retail size chart page.
 *
 *   https://retail.gildan.com/size-chart/
 *
 * The page is two chart images: one tall image (men's underwear bottoms, men's activewear tops, men's
 * underwear tops, men's activewear pants, women's activewear top, women's activewear pants) and one
 * boys' image (briefs, t-shirts). Captured in a real browser on 2026-12-04; the images were downloaded
 * and read at full resolution. gildan.com/size-chart answered with a Cloudflare 522.
 */

const BRAND = "gildan";
const SOURCE_URL = "https://retail.gildan.com/size-chart/";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-US",
  evidenceLocator:
    "retail.gildan.com/size-chart chart images: adult image (i.shgcdn.com e2b59b75…, sha256 prefix a2e14f49269b3e9b, plus page screenshot for the women's tables) and boys' image (i.shgcdn.com 9dd0db1e…, sha256 prefix 67c781daa8a3a684)",
};
/** Inches as printed -> cm (x 2.54, two decimals). */
const inch = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map((v) => Math.round(Number(v) * 254) / 100);
    return [lo, hi] as [number, number];
  });
/** Pounds as printed -> kg (one decimal). */
const lbs = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map((v) => Math.round(Number(v) * 4.5359237) / 10);
    return [lo, hi] as [number, number];
  });
const cm = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map(Number);
    return [lo, hi] as [number, number];
  });
const base = (sourceTableId: string, title: string, audience: Audience) => ({ brandKey: BRAND, sourceTableId, title, url: SOURCE_URL, audience, verification: VERIFIED });

const MEN_BOTTOM_LEAVES = ["men:bottom:trouser", "men:bottom:short", "men:bottom:activewear-bottom", "men:bottom:sleep-bottom"];
const WOMEN_BOTTOM_LEAVES = ["women:bottom:trouser", "women:bottom:short", "women:bottom:legging", "women:bottom:sleep-bottom"];

const MEN_TOPS: OfficialTable = {
  ...base("mens-activewear-tops", "MEN'S ACTIVEWEAR TOPS SIZE CHART", "mens"),
  sizes: ["S", "M", "L", "XL", "2XL"],
  bounds: { chest: cm("86-91", "97-102", "107-112", "117-122", "127-132") },
  scopes: [{ group: "tops", variant: "Men Activewear Tops", leaves: leafKeysFor("men", "top") }],
  notes: [
    "Chest (cm) column stored. L prints '107-122cm' beside 42\"-44\"; 42-44 in is 107-112 cm and every other row spans 5 cm, so L is stored as 107-112.",
  ],
};

const MEN_PANTS: OfficialTable = {
  ...base("mens-activewear-pants", "MEN'S ACTIVEWEAR PANTS SIZE CHART", "mens"),
  sizes: ["S", "M", "L", "XL", "2XL"],
  bounds: {
    waist: inch("24-26", "28-29", "30-31", "32-33", "36-37"),
    inseam: inch("29", "29.5", "30", "30.5", "31"),
  },
  scopes: [{ group: "bottoms", variant: "Men Activewear Pants", leaves: MEN_BOTTOM_LEAVES }],
  notes: [
    "Printed in inches only; converted at 2.54 cm per inch. The waist ranges are printed identically to the women's activewear pants table; stored as printed.",
  ],
};

const WOMEN_PANTS: OfficialTable = {
  ...base("womens-activewear-pants", "WOMEN'S ACTIVEWEAR PANTS SIZE CHART", "womens"),
  sizes: ["S", "M", "L", "XL", "2XL"],
  bounds: { waist: inch("24-26", "28-29", "30-31", "32-33", "36-37") },
  scopes: [{ group: "bottoms", variant: "Women Activewear Pants", leaves: WOMEN_BOTTOM_LEAVES }],
  notes: [
    "Printed in inches only; converted at 2.54 cm per inch.",
    "'Inseam Length' prints 29\" for every size, a single garment leg length rather than a per-size body value, so no inseam is stored.",
  ],
};

const BOYS_TEES: OfficialTable = {
  ...base("boys-t-shirts", "Boys' size chart for t-shirts, v-necks, & a-shirts – sizes S-XL", "boys"),
  sizes: ["S", "M", "L", "XL"],
  aliases: { numeric: [["6", "8"], ["10", "12"], ["14", "16"], ["18", "20"]] },
  bounds: {
    chest: inch("22-26", "26-30", "30-34", "34-36"),
    weight: lbs("38-58", "58-86", "86-114", "115-138"),
  },
  scopes: [{ group: "tops", variant: "Boys T-shirts", leaves: ["kids-boys:top:t-shirt"] }],
  notes: [
    "Printed in inches and pounds; converted at 2.54 cm per inch and 0.4536 kg per pound.",
    "Labels print as 'S (6-8)', 'M (10-12)', 'L (14-16)', 'XL (18-20)'; the bracketed youth sizes are stored as numeric aliases.",
  ],
};

const UNDERWEAR = "Persona does not carry underwear.";
const unmodelled = (
  sourceTableId: string,
  sourceTitle: string,
  audience: Audience,
  sizingCategory: "tops" | "bottoms",
  primary: string[],
  reason: string,
) => ({
  sourceTableId,
  sourceTitle,
  sourceUrl: SOURCE_URL,
  audience,
  sizingCategory,
  applicability: {},
  decidingMeasurements: [],
  coversLeaves: [],
  expectedLabels: { primary },
  verification: VERIFIED,
  state: "unsupported" as const,
  reason,
});

const notIn = (leaves: string[], claimed: string[]) => leaves.filter((leaf) => !claimed.includes(leaf));

export const GILDAN: BrandSeed = {
  brandKey: BRAND,
  brandName: "Gildan",
  charts: [MEN_TOPS, MEN_PANTS, WOMEN_PANTS, BOYS_TEES].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["kids-girls", "kids-unisex"], reason: "The youth tables are printed for boys only." },
      { departments: ["unisex"], reason: "Every adult table is printed as men's or women's." },
    ],
    gaps: [
      { leaves: notIn(leafKeysFor("men", "bottom"), MEN_BOTTOM_LEAVES), reason: "Gildan publishes an activewear (fleece) pants table only; no jeans or swim table." },
      { leaves: [...leafKeysFor("men", "full-body"), ...leafKeysFor("men", "outerwear"), ...leafKeysFor("men", "footwear")], reason: "No full-body, outerwear or footwear table on the size chart page." },
      { leaves: leafKeysFor("women", "top"), reason: "'WOMEN'S ACTIVEWEAR TOP' prints garment waist and length (32-47 in, 25.25-29 in), not body measurements." },
      { leaves: notIn(leafKeysFor("women", "bottom"), WOMEN_BOTTOM_LEAVES), reason: "Gildan publishes an activewear pants table only; no jeans, skirt or swim table." },
      { leaves: [...leafKeysFor("women", "full-body"), ...leafKeysFor("women", "outerwear"), ...leafKeysFor("women", "footwear")], reason: "No full-body, outerwear or footwear table on the size chart page." },
      { leaves: notIn(leafKeysFor("kids-boys", "top"), ["kids-boys:top:t-shirt"]), reason: "The boys' tops table is for t-shirts, v-necks and a-shirts only." },
      { leaves: [...leafKeysFor("kids-boys", "bottom"), ...leafKeysFor("kids-boys", "full-body"), ...leafKeysFor("kids-boys", "outerwear"), ...leafKeysFor("kids-boys", "footwear")], reason: "The only boys' bottoms table is for briefs and boxers (underwear); no other boys' table." },
    ],
  },
  unmodelledTables: [
    unmodelled("mens-underwear-bottoms", "MEN'S UNDERWEAR BOTTOMS SIZE CHART", "mens", "bottoms", ["S", "M", "L", "XL", "2XL"], UNDERWEAR),
    unmodelled("mens-underwear-tops", "MEN'S UNDERWEAR TOPS SIZE CHART", "mens", "tops", ["S", "M", "L", "XL", "2XL"], UNDERWEAR),
    unmodelled("womens-activewear-top", "WOMEN'S ACTIVEWEAR TOP SIZE CHART", "womens", "tops", ["S", "M", "L", "XL", "2XL", "3XL"], "Garment waist and length, not body measurements."),
    unmodelled("boys-underwear", "Boys' size chart for briefs, boxer briefs, & boxers – sizes S-XL", "boys", "bottoms", ["S", "M", "L", "XL"], UNDERWEAR),
  ],
  sourcesChecked: [
    { url: SOURCE_URL, result: "Two chart images: men's underwear/activewear tops and bottoms, women's activewear top and pants, boys' underwear and t-shirts." },
    { url: "https://www.gildan.com/size-chart", result: "Cloudflare 522 (origin unreachable)." },
  ],
};
