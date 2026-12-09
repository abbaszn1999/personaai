import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Touché Privé (womenswear), transcribed from the brand's own size chart.
 *
 *   https://int.toucheprive.com/products/oversized-knitted-cardigan  ("SIZE CHART" popup)
 *   https://int.toucheprive.com/cdn/shop/files/Size_Chart_b88d2d0c-e5fd-45e1-a8d2-6a7cc7807e07.jpg
 *
 * Captured on 2026-12-04. The site has no size guide page; every product's "SIZE CHART" button opens
 * the same image: an international conversion for women (TR/EU/UK/US/IT/FR/RU, XS-XL), a
 * "Shirt/T-Shirt/Sweater/Dress/Suit" body table and a "Jeans/Trousers/Shorts/Sweatpants/Skirts"
 * body table, with "How to measure yourself" (body, bare skin).
 */

const BRAND = "touche_prive";
const SOURCE_URL = "https://int.toucheprive.com/products/oversized-knitted-cardigan";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en",
  evidenceLocator: "Product 'SIZE CHART' popup image Size_Chart_b88d2d0c (image sha256 prefix aa604523910aedd1)",
};
const r = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi] = cell.split("-").map(Number);
    return [lo, hi] as [number, number];
  });
const pick = (dept: "women", category: "top" | "bottom" | "full-body" | "outerwear", ...keep: string[]) =>
  leafKeysFor(dept, category).filter((leaf) => keep.includes(leaf.split(":")[2]));

const SIZES = ["XS", "S", "M", "L", "XL"];
const ALIASES = {
  eu: ["34", "36", "38", "40", "42"],
  uk: ["6", "8", "10", "12", "14"],
  us: ["2", "4", "6", "8", "10"],
  it: ["40", "42", "44", "46", "48"],
  fr: ["36", "38", "40", "42", "44"],
  ru: ["40", "42", "44", "46", "48"],
};
const CONVERSION_NOTE = "Aliases come from the 'International Conversions For Women' table; its TR column equals EU and is stored as eu.";

const TOPS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "shirt-tshirt-sweater-dress-suit",
  title: "Shirt/T-Shirt/Sweater/Dress/Suit",
  url: SOURCE_URL,
  audience: "womens",
  verification: VERIFIED,
  sizes: SIZES,
  aliases: ALIASES,
  bounds: {
    chest: r("79-83", "83-87", "87-91", "91-96", "97-102"),
    waist: r("62-66", "66-70", "70-74", "74-79", "80-85"),
    hip: r("88-92", "92-96", "96-100", "100-105", "106-111"),
  },
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: pick("women", "top", "t-shirt", "shirt", "knit", "hoodie") },
    { group: "dresses", variant: "Women Dresses", leaves: pick("women", "full-body", "dress", "jumpsuit", "kaftan", "set") },
    { group: "outerwear", variant: "Women Suits & Knit Layers", leaves: pick("women", "outerwear", "blazer", "cardigan") },
  ],
  notes: [CONVERSION_NOTE, "The table names shirts, T-shirts, sweaters, dresses and suits; it is stored on those leaves (cardigans as knitwear, blazers as suits)."],
};

const BOTTOMS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "jeans-trousers-shorts-sweatpants-skirts",
  title: "Jeans/Trousers/Shorts/Sweatpants/Skirts",
  url: SOURCE_URL,
  audience: "womens",
  verification: VERIFIED,
  sizes: SIZES,
  aliases: ALIASES,
  bounds: {
    waist: r("62-66", "66-70", "70-74", "74-79", "80-85"),
    hip: r("88-92", "92-96", "96-100", "100-105", "106-111"),
    inseam: r("79-83", "83-87", "87-91", "91-96", "97-102"),
  },
  scopes: [{ group: "bottoms", variant: "Women Bottoms", leaves: pick("women", "bottom", "trouser", "jean", "short", "skirt", "legging") }],
  notes: [
    CONVERSION_NOTE,
    "The table's NUMERIC SIZE column (34-42) equals the EU column.",
    "Inseam is printed as a range per size (79-83 ... 97-102 cm, measured from the inside leg to the floor); stored as printed.",
  ],
};

export const TOUCHE_PRIVE: BrandSeed = {
  brandKey: BRAND,
  brandName: "Touché Privé",
  charts: [TOPS, BOTTOMS].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["men", "unisex"], reason: "Touché Privé is a womenswear brand; the chart covers women only." },
      { departments: ["kids-girls", "kids-boys", "kids-unisex"], reason: "Touché Privé sells no kidswear; no kids table is published." },
    ],
    gaps: [
      { leaves: ["women:top:bra"], reason: "No bra table is published, and Persona does not carry lingerie." },
      {
        leaves: [...pick("women", "top", "activewear-top", "swim-top", "sleep-top"), ...pick("women", "bottom", "swim-bottom", "sleep-bottom"), ...pick("women", "full-body", "swimsuit", "sleepwear-set")],
        reason: "The chart names shirts, T-shirts, sweaters, dresses, suits, jeans, trousers, shorts, sweatpants and skirts only; no activewear, swimwear or nightwear table.",
      },
      { leaves: pick("women", "outerwear", "jacket", "activewear-jacket"), reason: "No coat or jacket table is published." },
      { leaves: leafKeysFor("women", "footwear"), reason: "No footwear table is published." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: "https://int.toucheprive.com", result: "No size guide page (pages: about, FAQ, shipping, returns, contact); the chart is the product 'SIZE CHART' popup." },
    { url: SOURCE_URL, result: "SIZE CHART popup image: conversions, tops/dresses/suits and bottoms body tables." },
  ],
};
