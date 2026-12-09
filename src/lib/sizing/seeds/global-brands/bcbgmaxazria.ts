import { leafKeysFor, type PersonaCategoryId } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * BCBGMAXAZRIA, transcribed from the brand's own size guide (captured 2026-12-05):
 *
 *   https://bcbg.com/pages/size-guide   ("Size Charts", linked as SIZE GUIDE in the footer)
 *
 * One table, "BCBG: Body Measurements Size Chart (Inches)": US 0-18 with alpha XS-XL spanning two
 * numeric sizes each, and Bust / Waist / High Hips / Low Hips. Inches are converted to cm (x 2.54,
 * one decimal). Bust stored as chest, Low Hips as hip; High Hips is not a Persona measurement.
 */

const BRAND = "bcbgmaxazria";
const URL = "https://bcbg.com/pages/size-guide";
const inch = (...xs: number[]): SeedBound[] => xs.map((x) => { const c = Math.round(x * 25.4) / 10; return [c, c] as [number, number]; });
const drop = ["bra", "swim-top", "swim-bottom", "swimsuit"];
const keep = (c: PersonaCategoryId) => leafKeysFor("women", c).filter((l) => !drop.includes(l.split(":").pop()!));

const W: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "body-measurements",
  title: "BCBG: Body Measurements Size Chart (Inches)",
  url: URL,
  audience: "womens",
  verification: { verifiedAt: "2026-12-05", status: "verified", locale: "en-US", evidenceLocator: "bcbg.com/pages/size-guide, Body Measurements Size Chart (Inches)" },
  sizes: ["0", "2", "4", "6", "8", "10", "12", "14", "16", "18"],
  aliases: { alpha: ["XS", "XS", "S", "S", "M", "M", "L", "L", "XL", "XL"] },
  bounds: {
    chest: inch(32.5, 33.5, 34.5, 35.5, 36.5, 38, 39.5, 41, 43, 45),
    waist: inch(25.5, 26.5, 27.5, 28.5, 29.5, 31, 32.5, 34, 36, 38),
    hip: inch(35.5, 36.5, 37.5, 38.5, 39.5, 41, 42.5, 44, 46, 48),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: keep("top") },
    { group: "outerwear", variant: "Women Outerwear", leaves: keep("outerwear") },
    { group: "dresses", variant: "Women Dresses & Full-body", leaves: keep("full-body") },
    { group: "bottoms", variant: "Women Bottoms", leaves: keep("bottom") },
  ],
  notes: ["Sizes are US numeric; the alpha header spans two numeric sizes each and is stored as an alias. Inches converted to cm. High Hips not stored."],
};

const rest = (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor("women", c)).filter((l) => drop.includes(l.split(":").pop()!));

export const BCBGMAXAZRIA: BrandSeed = {
  brandKey: BRAND,
  brandName: "BCBGMAXAZRIA",
  charts: tableCharts(W),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "BCBGMAXAZRIA is womenswear only; the guide has one women's table." }],
    gaps: [
      { leaves: rest, reason: "Swimwear has no table; bras are not carried in Persona." },
      { leaves: leafKeysFor("women", "footwear"), reason: "No footwear size table in the guide." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "One women's body table, US 0-18 / XS-XL, bust, waist, high hips, low hips (inches)." }],
};
