import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * MICAS (womenswear), transcribed from the brand's own size guide page.
 *
 *   https://shopmicas.com/pages/sizing-guide
 *
 * Captured in a real browser on 2026-12-04. One table, printed in IN and CM tabs, with "How To
 * Measure" instructions for the body (shoulder, bust, waist, hip); the CM tab is stored. The page
 * says the guide is general and exact measurements vary by style.
 */

const BRAND = "micas";
const SOURCE_URL = "https://shopmicas.com/pages/sizing-guide";
const UK = ["4", "6", "8", "10", "12", "14", "16"];

const CHART: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "size-guide-cm",
  title: "Size Guide (CM)",
  url: SOURCE_URL,
  audience: "womens",
  verification: {
    verifiedAt: "2026-12-04",
    status: "verified",
    locale: "en-US",
    evidenceLocator: "Size Guide page, CM tab (capture sha256 prefix b2217176d7f1e236)",
  },
  sizes: ["2XS", "XS", "S", "M", "L", "XL", "2XL"],
  aliases: {
    uk: UK,
    au: UK,
    us: ["00", "0", "2", "4", "6", "8", "10"],
    eu: ["32", "34", "36", "38", "40", "42", "44"],
  },
  bounds: {
    shoulder: exact([36, 37, 38, 39, 40, 41, 42]),
    chest: exact([80, 83, 86, 91, 96, 101, 106]),
    waist: exact([61, 64, 67, 72, 77, 82, 87]),
    hip: exact([89, 90, 95, 102, 105, 110, 115]),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: leafKeysFor("women", "top").filter((leaf) => leaf !== "women:top:bra") },
    { group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom") },
    { group: "dresses", variant: "Women Full-body", leaves: leafKeysFor("women", "full-body") },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: [
    "AU/UK is one printed column, stored for both.",
    "The page states: 'This guide provides general sizing information only. Exact measurements vary with each style.'",
  ],
};

export const MICAS: BrandSeed = {
  brandKey: BRAND,
  brandName: "MICAS",
  charts: tableCharts(CHART),
  audit: {
    unsupportedDepartments: [
      { departments: ["men", "unisex"], reason: "MICAS is a womenswear brand; the size guide covers women only." },
      { departments: ["kids-girls", "kids-boys", "kids-unisex"], reason: "MICAS sells no kidswear; no kids table is published." },
    ],
    gaps: [
      { leaves: ["women:top:bra"], reason: "No bra table is published, and Persona does not carry lingerie." },
      { leaves: leafKeysFor("women", "footwear"), reason: "MICAS sells shoes, but the size guide (the only one the site links) has no footwear table." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: SOURCE_URL, result: "One women's table (2XS-2XL) with AU/UK, US, EU, shoulder, bust, waist, hip, in IN and CM tabs." },
    { url: "https://www.micas.com", result: "Domain does not resolve; the brand's store is shopmicas.com." },
  ],
};
