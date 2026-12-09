import { leafKeysFor, type PersonaCategoryId } from "@/modules/store/mapping/persona-taxonomy";
import type { ChartApplicability } from "@/lib/sizing/chart-schema";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Lee (Kontoor Brands), transcribed from the brand's own size charts (captured 2026-12-06):
 *
 *   https://www.lee.com/size-charts.html   (Category tabs Men / Women / Children; inches)
 *
 * Stored: the bottoms tables (men's waist 26-60 with waist/hips ranges; women's misses 00-22 and
 * women's plus 14W-32W with waist/hips). Inches are converted to cm (x 2.54, one decimal); fractions
 * as printed (one cell prints "48⅕"). The tops tables are not stored: several rows are misaligned
 * (e.g. a men's shirt table whose "Neck" column prints 27-48 and repeats chest values; a women's plus
 * top table printing waist equal to hips) and VogaCloset carries Lee bottoms only. Kids' tables are
 * not stored (a misprinted chest "39" for girls' L).
 */

const BRAND = "lee";
const URL = "https://www.lee.com/size-charts.html";
const FR: Record<string, number> = { "½": 0.5, "¼": 0.25, "¾": 0.75, "⅕": 0.2, "⅛": 0.125, "⅜": 0.375 };
const n = (s: string) => { const m = s.trim().match(/^(\d+)(.*)$/)!; return Number(m[1]) + (FR[m[2]] ?? 0); };
const cm = (x: number) => Math.round(x * 25.4) / 10;
const ri = (...c: string[]): SeedBound[] => c.map((x) => { const [lo, hi = lo] = x.split("-").map(n); return [cm(lo), cm(hi)] as [number, number]; });
const bottoms = (d: "men" | "women") => leafKeysFor(d, "bottom" as PersonaCategoryId).filter((l) => !/:(swim-bottom|swim-short)$/.test(l));

const t = (id: string, title: string, audience: Audience, d: "men" | "women", sizes: string[], waist: string[], hip: string[], extra: { applicability?: ChartApplicability; aliases?: OfficialTable["aliases"]; notes?: string[] } = {}): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-US", evidenceLocator: `lee.com/size-charts.html, ${title} (inches)` },
  sizes, bounds: { waist: ri(...waist), hip: ri(...hip) },
  scopes: [{ group: "bottoms", variant: `${d === "men" ? "Men" : "Women"} ${title}`, leaves: bottoms(d) }],
  ...extra,
});

const MEN = t("mens-bottoms", "Bottoms (waist 26-60)", "mens", "men",
  ["26", "27", "28", "29", "30", "31", "32", "33", "34", "35", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58", "60"],
  ["26½-27", "27½-28", "28½-29", "29½-30", "30½-31", "31½-32", "32½-33", "33½-34", "34½-35", "35½-36", "36½-37", "37½-39", "39½-41", "41½-42¾", "43-44½", "45-46½", "47-48½", "49-50½", "51-52½", "53-54½", "55-56½", "57-58½", "59-60½"],
  ["32½-33", "33½-34", "34-34½", "35-35½", "36-36½", "37-37½", "38-38½", "39-39½", "40-40½", "41-41½", "42-42½", "43-44", "45-45½", "46-47", "47½-48⅕", "49-50", "50½-51½", "52-53", "53½-54½", "55-56", "56½-57½", "58-59", "59½-60½"],
  { notes: ["Size is the waist number; alpha XXS-6XL printed beside some rows is not stored (2XL appears on both 42 and 44). The two printed tables (to 42, and 44-60) are continuous and stored as one."] });
const W = t("womens-bottoms", "Bottoms (Misses 00-22)", "womens", "women",
  ["00", "0", "2", "4", "6", "8", "10", "12", "14", "16", "18", "20", "22"],
  ["25-25½", "26-26½", "27-27½", "28-28½", "29-29½", "30-30½", "31-31½", "32-33", "33½-34½", "35-36¼", "36¾-38½", "39-40¾", "41¼-43"],
  ["33½-34", "34½-35", "35½-36", "36½-37", "37½-38", "38½-39", "39½-40", "40½-41½", "42-43", "43½-44½", "45-46½", "47-48½", "49-50½"],
  { aliases: { alpha: ["XXS", "XS", "XS", "S", "S", "M", "M", "L", "L", "XL", "XL", "XXL", "XXL"] }, notes: ["Sizes are US misses; the waist-inch column (24-36) is a size label, not stored."] });
const WP = t("womens-bottoms-plus", "Bottoms (Plus 14W-32W)", "womens", "women",
  ["14W", "16W", "18W", "20W", "22W", "24W", "26W", "28W", "30W", "32W"],
  ["35½-37", "37½-39", "39½-41", "41½-43", "43½-45", "45½-47", "48-49½", "50-52", "52½-54", "54½-56½"],
  ["43½-45", "45½-47", "47½-49", "49½-51", "51½-53", "53½-55", "55½-57", "57½-59", "59½-61", "61½-63"],
  { applicability: { fitClass: "Plus" }, aliases: { alpha: ["0X", "0X", "1X", "1X", "2X", "2X", "3X", "3X", "4X", "4X"] } });

const TABLES = [MEN, W, WP];
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = (["men", "women"] as const).flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const LEE: BrandSeed = {
  brandKey: BRAND,
  brandName: "Lee",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["unisex"], reason: "Lee's charts are split Men / Women / Children; no unisex chart." },
      { departments: ["kids-boys", "kids-girls", "kids-unisex"], reason: "Lee's children's tables have misprints (girls' L chest 39 in) and Lee kids are not carried; not stored." },
    ],
    gaps: [{ leaves: rest, reason: "Lee tops tables have misaligned columns (neck/chest, waist=hips) and are not stored; no footwear or swim table." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "23 tables (inches): men bottoms 26-60, women misses/plus bottoms, men/women tops incl. plus and shirts, kids." }],
};
