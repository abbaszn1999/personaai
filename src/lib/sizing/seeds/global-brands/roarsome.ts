import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";

/**
 * Roarsome, transcribed from the "Full Height Guide" in the SIZE GUIDE panel on the brand's own product page
 * (roarsome.co.uk redirects to roarsome.ae, "Roarsome Middle East"; captured 2026-12-06):
 *   https://roarsome.ae/products/toy-story-woody-kids-snow-suit
 * Size (Age) | Dimensions (height range, cm). Evidence: evidence/roarsome/pdp.txt
 */

const BRAND = "roarsome";
const URL = "https://roarsome.ae/products/toy-story-woody-kids-snow-suit";
const VER = { verifiedAt: "2026-12-06", status: "verified" as const, locale: "en", evidenceLocator: "roarsome.ae PDP 'SIZE GUIDE' > Full Height Guide (evidence/roarsome/pdp.txt)" };
const EX = /:(bra)$/;
const KIDS: [PersonaDepartmentId, Audience, string][] = [["kids-boys", "boys", "Boys"], ["kids-girls", "girls", "Girls"], ["kids-unisex", "kids", "Kids"]];
const SIZES = ["Age 1-2", "Age 2-3", "Age 3-4", "Age 4-5", "Age 5-6", "Age 6-7", "Age 7-8", "Age 8-9", "Age 9-10"];
const H = [[80, 92], [92, 98], [98, 104], [104, 110], [110, 116], [116, 124], [124, 132], [132, 140], [140, 150]] as const;
const CATS = [["tops", "top"], ["bottoms", "bottom"], ["dresses", "full-body"], ["outerwear", "outerwear"]] as const;

const TABLES: OfficialTable[] = KIDS.map(([d, a, v]) => ({
  brandKey: BRAND, sourceTableId: `full-height-guide-${d}`, title: "Full Height Guide (Size (Age) | Dimensions)", url: URL, audience: a, verification: VER,
  sizes: SIZES, bounds: { height: H }, notes: ["Height-only guide; ages as printed. One guide for all Roarsome kidswear."],
  scopes: CATS.map(([g, c]) => ({ group: g, variant: `${v} Full Height Guide`, leaves: leafKeysFor(d, c).filter((l) => !EX.test(l)) })),
}));

export const ROARSOME: BrandSeed = {
  brandKey: BRAND,
  brandName: "Roarsome",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "women", "unisex"], reason: "Roarsome is a childrenswear brand; no adult sizing published." }],
    gaps: [
      { leaves: ["kids-girls:top:bra"], reason: "No bra chart; not supported in Persona." },
      { leaves: KIDS.flatMap(([d]) => leafKeysFor(d, "footwear")), reason: "No footwear size chart in the published guide." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "SIZE GUIDE panel: Full Height Guide, Age 1-2 to Age 9-10 with height ranges in cm." }],
};
