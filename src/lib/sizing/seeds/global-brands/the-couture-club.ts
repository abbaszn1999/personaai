import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { SizingGroup } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import { exact } from "../types";

/**
 * The Couture Club, transcribed from the "SIZE GUIDE" panel on the brand's own Shopify product pages (captured 2026-12-06):
 *   men:   https://www.thecoutureclub.com/products/copyright-tape-straight-leg-jogger-brown   (UK/EU/US XS-XXL: CHEST, WAIST)
 *   women: https://www.thecoutureclub.com/products/satin-straight-leg-trousers-black          (UK 6-16: BUST, WAIST, HIP + SIZE CONVERSION)
 * Inches only, one value per size; converted x2.54 to one decimal. Page: "Please allow a 2cm tolerance either side of the measurement."
 * Evidence: evidence/the_couture_club/{pdp,w-trousers-click}.txt
 */

const BRAND = "the_couture_club";
const P = "https://www.thecoutureclub.com/products/";
const VER = (f: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-GB", evidenceLocator: `thecoutureclub.com PDP 'SIZE GUIDE' panel (evidence/the_couture_club/${f}.txt)` });
const IN = (xs: number[]) => exact(xs.map((x) => Math.round(x * 25.4) / 10));
const EX = /:(bra|swim-top|swim-bottom|swimsuit|swim-short|thobe|kaftan|suit|sleep-top|sleep-bottom|sleepwear-set)$/;
const CAT: Record<string, PersonaCategoryId> = { tops: "top", bottoms: "bottom", dresses: "full-body", outerwear: "outerwear" };
const scopes = (d: PersonaDepartmentId, v: string, groups: SizingGroup[]): TableScope[] => groups.map((g) => ({ group: g, variant: v, leaves: leafKeysFor(d, CAT[g]).filter((l) => !EX.test(l)) }));
const NOTE = ["Printed in inches only, one value per size; converted x2.54 to one decimal. Source adds 'Please allow a 2cm tolerance either side of the measurement.'"];

const TABLES: OfficialTable[] = [
  {
    brandKey: BRAND, sourceTableId: "men-size-guide", title: "SIZE GUIDE (UK/EU/US | CHEST | WAIST)", url: P + "copyright-tape-straight-leg-jogger-brown", audience: "mens", verification: VER("pdp"),
    sizes: ["XS", "S", "M", "L", "XL", "XXL"], bounds: { chest: IN([34, 36, 38, 40, 42, 44]), waist: IN([28, 30, 32, 34, 36, 38]) }, points: true,
    notes: NOTE, scopes: scopes("men", "Men", ["tops", "bottoms", "outerwear", "dresses"]),
  },
  {
    brandKey: BRAND, sourceTableId: "women-size-guide", title: "SIZE GUIDE (UK | BUST | WAIST | HIP) + SIZE CONVERSION", url: P + "satin-straight-leg-trousers-black", audience: "womens", verification: VER("w-trousers-click"),
    sizes: ["6", "8", "10", "12", "14", "16"], aliases: { alpha: ["XS", "S", "M", "L", "XL", "XXL"], eu: ["34", "36", "38", "40", "42", "44"], us: ["2", "4", "6", "8", "10", "12"] },
    bounds: { chest: IN([32, 33, 35, 37, 39, 41]), waist: IN([25, 26, 27, 29, 31, 33]), hip: IN([34, 35, 37, 39, 41, 43]) }, points: true,
    notes: [...NOTE, "Bust column printed without the inch mark but on the same inch scale as waist/hip; stored as chest.", "alpha/EU/US aliases from the SIZE CONVERSION table on the same panel (UK 4/XXS/EU 32/US 0 has no body row and is dropped)."],
    scopes: scopes("women", "Women", ["tops", "bottoms", "dresses", "outerwear"]),
  },
];
const DEPTS: PersonaDepartmentId[] = ["men", "women"];

export const THE_COUTURE_CLUB: BrandSeed = {
  brandKey: BRAND,
  brandName: "The Couture Club",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["unisex"], reason: "The Couture Club publishes only men's and women's guides; no unisex chart." },
      { departments: ["kids-boys", "kids-girls", "kids-unisex"], reason: "The Couture Club sells no childrenswear." },
    ],
    gaps: [
      { leaves: DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => EX.test(l)), reason: "No swimwear, bra, sleepwear, suit, thobe or kaftan chart." },
      { leaves: DEPTS.flatMap((d) => leafKeysFor(d, "footwear")), reason: "No footwear size chart is published." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: P + "copyright-tape-straight-leg-jogger-brown", result: "Men SIZE GUIDE XS-XXL chest/waist in inches." },
    { url: P + "satin-straight-leg-trousers-black", result: "Women SIZE GUIDE UK 6-16 bust/waist/hip in inches + UK/alpha/EU/US conversion." },
  ],
};
