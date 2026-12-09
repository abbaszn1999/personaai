import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Sporty & Rich, transcribed from the "Size & Fit" drawer on the brand's own product pages
 * (sportyandrich.com, captured 2026-12-05). Every adult product carries the same two tables: an
 * XS-XL -> US/EU/UK conversion and a "WOMEN" body table (BUST / CHEST / HIP, cm), followed by a
 * per-product garment table (flat chest, length, sleeve, shoulder) that is not a chart.
 *
 * The body table's middle column is headed "CHEST" but prints 61-81 cm, i.e. waist-like values
 * below the bust column; it is not stored (ambiguous heading). Bust is stored as chest, plus hip.
 * Kids products print only garment measurements.
 */

const BRAND = "sporty_rich";
const URL = "https://sportyandrich.com/products/idali-s-logo-cashmere-cardigan-chalk-fw26-sporty-spice";
const r = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map((part) => Number(part.trim()));
    return [lo, hi] as [number, number];
  });

const SWIM = ["swim-top", "swim-bottom", "swimsuit"];
const leaves = (cat: "top" | "full-body" | "outerwear", drop: string[]) =>
  leafKeysFor("women", cat).filter((l) => !drop.includes(l.split(":").pop()!));

const WOMEN: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "women-body",
  title: "Size & Fit: WOMEN (Bust / Hip)",
  url: URL,
  audience: "womens",
  verification: {
    verifiedAt: "2026-12-05",
    status: "verified",
    locale: "en-US",
    evidenceLocator: "sportyandrich.com product page, 'Size & Fit' drawer, WOMEN table (same on tee and cardigan PDPs)",
  },
  sizes: ["XS", "S", "M", "L", "XL"],
  aliases: { us: ["0", "2-4", "6-8", "10-12", "14"], eu: ["32-34", "34-36", "38-40", "40-42", "42-44"], uk: ["4", "6-8", "10-12", "14-16", "18"] },
  bounds: {
    chest: r("81.3-83.8", "85.1-86.4", "88.9-91.4", "94-96.5", "102"),
    hip: r("88.9-91.4", "92.7-94", "96.5-99.1", "102-104", "107"),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: leaves("top", ["bra", ...SWIM]) },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
    { group: "dresses", variant: "Women Full-body", leaves: leaves("full-body", SWIM) },
  ],
  notes: [
    "Bust stored as chest. XL prints single values (102 / 107), so the table is flagged point-valued.",
    "The middle column headed 'CHEST' (61-81.3 cm) is not stored: its heading contradicts its values (waist-like).",
  ],
};

const claimed = new Set(WOMEN.scopes.flatMap((s) => s.leaves));
const womenRest = (["top", "bottom", "full-body", "outerwear"] as const)
  .flatMap((c) => leafKeysFor("women", c))
  .filter((l) => !claimed.has(l));

export const SPORTY_RICH: BrandSeed = {
  brandKey: BRAND,
  brandName: "Sporty & Rich",
  charts: tableCharts(WOMEN),
  audit: {
    unsupportedDepartments: [
      {
        departments: ["men", "unisex", "kids-boys", "kids-girls", "kids-unisex"] as PersonaDepartmentId[],
        reason: "Sporty & Rich prints only a WOMEN body table; kids products print garment measurements only.",
      },
    ],
    gaps: [
      { leaves: womenRest, reason: "No waist in the body table (bottoms need waist); swimwear and bras have no table; lingerie is not carried in Persona." },
      { leaves: leafKeysFor("women", "footwear"), reason: "No footwear size table." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: "https://sportyandrich.com/pages/size-guide", result: "404; no standalone size guide." },
    { url: URL, result: "Size & Fit drawer: XS-XL US/EU/UK conversion, WOMEN bust/'chest'/hip body table (cm), per-product garment table." },
    { url: "https://sportyandrich.com/products/karen-wellness-ivy-kids-tshirt-heather-gray-fw26-kids", result: "Kids: garment measurements only (2/4-12/14 yrs)." },
  ],
};
