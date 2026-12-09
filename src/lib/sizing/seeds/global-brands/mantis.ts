import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";

/**
 * Mantis (blank organic apparel), transcribed from the brand's own size chart page (captured 2026-12-06):
 *
 *   https://mantisworld.com/size-charts/
 *
 * HTML tables "Women's / Men's / Children's / Babies' TO FIT SIZES" printing body chest ranges (in and cm,
 * written 75/81cm) and, for children and babies, height ranges. Hats and bibs are one size.
 */

const BRAND = "mantis";
const URL = "https://mantisworld.com/size-charts/";
const tops = (d: PersonaDepartmentId) => leafKeysFor(d, "top").filter((l) => !/:(bra|swim-top|sleep-top)$/.test(l));
const t = (id: string, title: string, audience: Audience, o: Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes">, d: PersonaDepartmentId, variant: string): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-GB", evidenceLocator: `mantisworld.com/size-charts, '${title}' table (evidence/mantis/size-charts.html)` },
  ...o, scopes: [{ group: "tops", variant, leaves: tops(d) }],
});

const WOMEN = t("womens", "Women's To Fit Sizes", "womens", {
  sizes: ["XS", "S", "M", "L", "XL", "XXL"],
  aliases: { uk: ["8", "10", "12", "14", ["16", "18"], ["18", "20"]], eu: ["36", "38", "40", "42", "44", "46"] },
  bounds: { chest: [[75, 81], [81, 86], [88, 94], [96, 101], [104, 109], [112, 117]] },
  notes: ["Chest printed as '75/81cm' (range). UK column prints 16-18 and 18-20 for XL/XXL."],
}, "women", "Women Tops");
const MEN = t("mens", "Men's To Fit Sizes", "mens", {
  sizes: ["XS", "S", "M", "L", "XL", "XXL", "XXXL"],
  bounds: { chest: [[84, 88], [91, 96], [99, 104], [106, 111], [114, 119], [121.9, 124.5], [127, 132]] },
  notes: ["XXL prints a single '124cm' beside '48/49in'; the inch range is converted (x 2.54) to 121.9-124.5 cm."],
}, "men", "Men Tops");
const KID_SIZES = ["2-3", "4-5", "6-7", "8-9", "10-12", "12+"];
const KID_B: OfficialTable["bounds"] = { height: [[92, 98], [104, 110], [116, 122], [128, 134], [140, 152], [158, 164]], chest: [[51, 53], [56, 58], [61, 66], [68, 71], [76, 81], [83, 87]] };
const kids = (d: "kids-boys" | "kids-girls" | "kids-unisex", audience: Audience, n: string) =>
  t(`children-${d}`, "Children's To Fit Sizes", audience, { sizes: KID_SIZES, bounds: KID_B, notes: ["Sizes are ages (years)."] }, d, `${n} Tops`);
const BABIES = t("babies", "Babies' To Fit Sizes", "kids", {
  sizes: ["0-3", "3-6", "6-12", "12-18", "18-24", "2-3 YRS", "4-5 YRS"],
  bounds: { height: [[53, 60], [60, 66], [66, 76], [76, 86], [86, 92], [92, 98], [104, 110]] },
  notes: ["Sizes 0-3 ... 18-24 are months. Height only."],
}, "kids-unisex", "Baby Tops");

const TABLES = [WOMEN, MEN, kids("kids-boys", "boys", "Boys"), kids("kids-girls", "girls", "Girls"), kids("kids-unisex", "kids", "Kids"), BABIES];
const DEPTS = ["men", "women", "kids-boys", "kids-girls", "kids-unisex"] as const;
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const MANTIS: BrandSeed = {
  brandKey: BRAND,
  brandName: "Mantis",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "Mantis publishes Women's, Men's, Children's and Babies' charts only." }],
    gaps: [{ leaves: rest, reason: "Mantis charts are chest/height 'to fit' sizes for tops; no waist/hip, bottoms, dress, outerwear, footwear, swim or sleepwear chart; bras not carried." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Women's XS-XXL, Men's XS-XXXL chest; Children's 2-3..12+ height/chest; Babies' 0-3m..4-5y height; hats/bibs one size." }],
};
