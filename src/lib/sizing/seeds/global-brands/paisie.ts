import { leafKeysFor, type PersonaCategoryId } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Paisie, transcribed from the brand's own size guide (captured 2026-12-06):
 *
 *   https://www.paisie.com/pages/size-guide-1
 *
 * One women's body table: UK 6-18 (alpha S-XL / S/M-L/XL headers above) with BUST / WAIST / HIPS (cm),
 * plus a UK/US/EU/IT/AU conversion. The HIPS row prints 116 for UK 16 and 115 for UK 18 (a misprint,
 * no inch column to resolve it), so hips are not stored; bust (as chest) and waist are.
 */

const BRAND = "paisie";
const URL = "https://www.paisie.com/pages/size-guide-1";
const p = (...xs: number[]): SeedBound[] => xs.map((x) => [x, x] as [number, number]);
const drop = /:(bra|swim-top|swim-bottom|swimsuit)$/;
const K = (c: PersonaCategoryId) => leafKeysFor("women", c).filter((l) => !drop.test(l));

const W: OfficialTable = {
  brandKey: BRAND, sourceTableId: "womens", title: "Size guide (UK 6-18)", url: URL, audience: "womens",
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-GB", evidenceLocator: "paisie.com/pages/size-guide-1, body table + international conversion" },
  sizes: ["6", "8", "10", "12", "14", "16", "18"],
  aliases: { us: ["2", "4", "6", "8", "10", "12", "14"], eu: ["34", "36", "38", "40", "42", "44", "46"], it: ["38", "40", "42", "44", "46", "48", "50"], au: ["6", "8", "10", "12", "14", "16", "18"] },
  bounds: { chest: p(84, 88, 94, 98, 102, 106, 110), waist: p(66, 70, 74, 78, 82, 86, 90) },
  points: true,
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: K("top") },
    { group: "outerwear", variant: "Women Outerwear", leaves: K("outerwear") },
    { group: "dresses", variant: "Women Full-body", leaves: K("full-body") },
    { group: "bottoms", variant: "Women Bottoms", leaves: K("bottom") },
  ],
  notes: ["Sizes are UK. Bust stored as chest. Hips not stored (UK 16 prints 116, UK 18 115)."],
};
const rest = (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor("women", c)).filter((l) => !W.scopes.some((s) => s.leaves.includes(l)));

export const PAISIE: BrandSeed = {
  brandKey: BRAND,
  brandName: "Paisie",
  charts: tableCharts(W),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "Paisie is womenswear only; one women's table." }],
    gaps: [{ leaves: rest, reason: "No footwear or swimwear table; bras are not carried in Persona." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Women UK 6-18 bust/waist/hips (cm) + conversion; /pages/size-guide 404." }],
};
