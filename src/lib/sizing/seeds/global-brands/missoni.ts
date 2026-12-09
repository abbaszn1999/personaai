import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import { exact } from "../types";

/**
 * Missoni, transcribed from the brand's own clothing size guide (captured 2026-12-06):
 *
 *   https://www.missoni.com/en-gb/size-guide.html — Women's IT, Women's International, Men's IT, Men's International
 *
 * Body measurements in cm, one value per size. Evidence: evidence/missoni/size-guide.json
 */

const BRAND = "missoni";
const URL = "https://www.missoni.com/en-gb/size-guide.html";
const VER = { verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-GB", evidenceLocator: "missoni.com/en-gb/size-guide.html size charts (evidence/missoni/size-guide.json)" };
const SH = "SHOULDERS column (88.6-140.2) is not the across-back shoulder width this schema stores (the page's own instruction says across the back, but values are girth-sized); not stored.";
const EX = /:(bra|swim-top|swim-bottom|swimsuit|swim-short|thobe|kaftan|suit)$/;
const all = (d: PersonaDepartmentId, label: string): TableScope[] => ([["top", "tops"], ["bottom", "bottoms"], ["full-body", "dresses"], ["outerwear", "outerwear"]] as const).map(([c, g]) => ({ group: g, variant: label, leaves: leafKeysFor(d, c).filter((l) => !EX.test(l)) }));
const t = (id: string, title: string, a: Audience, d: PersonaDepartmentId, label: string, sizes: string[], ch: number[], w: number[], h: number[], note: string): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience: a, verification: VER, sizes,
  bounds: { chest: exact(ch), waist: exact(w), hip: exact(h) }, points: true, notes: [note, SH],
  scopes: all(d, label),
});
const A8 = ["2XS", "XS", "S", "M", "L", "XL", "2XL", "3XL"];
const TABLES = [
  t("women-it", "WOMEN'S SIZE CHART - IT", "womens", "women", "Women (IT sizes)", ["36", "38", "40", "42", "44", "46", "48", "50"], [72, 76, 80, 84, 88, 92, 96, 100], [58, 62, 66, 70, 74, 78, 82, 86], [84, 88, 92, 96, 100, 104, 108, 112], "Italian sizes; bust stored as chest."),
  t("women-international", "WOMEN'S SIZE CHART - INTERNATIONAL", "womens", "women", "Women (international sizes)", A8, [72, 76, 80, 84, 90, 96, 102, 108], [58, 62, 66, 70, 76, 82, 88, 94], [84, 88, 92, 96, 102, 108, 114, 120], "Letter sizes."),
  t("men-it", "MEN'S SIZE CHART - IT", "mens", "men", "Men (IT sizes)", ["44", "46", "48", "50", "52", "54", "56", "58"], [92, 96, 100, 104, 108, 112, 116, 120], [75, 79, 83, 87, 91, 95, 99, 103], [91, 95, 99, 103, 107, 111, 115, 119], "Italian sizes."),
  t("men-international", "MEN'S SIZE CHART - INTERNATIONAL", "mens", "men", "Men (international sizes)", A8, [88, 92, 96, 100, 106, 112, 118, 124], [71, 75, 79, 83, 89, 95, 101, 107], [87, 91, 95, 99, 105, 111, 117, 123], "Letter sizes."),
];
const DEPTS: PersonaDepartmentId[] = ["men", "women"];

export const MISSONI: BrandSeed = {
  brandKey: BRAND,
  brandName: "Missoni",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "missoni.com's size guide publishes women's and men's tables only; Missoni Kids is a licensed line with no official guide on the brand site." }],
    gaps: [
      { leaves: DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => EX.test(l)), reason: "The clothing guide is for ready-to-wear; no swimwear, bra, suit, thobe or kaftan table." },
      { leaves: DEPTS.flatMap((d) => leafKeysFor(d, "footwear")), reason: "The size guide has no footwear table." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Four tables (women IT / international, men IT / international): shoulders, chest, waist, hip in cm." }],
};
