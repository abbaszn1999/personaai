import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * EA7 Emporio Armani, transcribed from the size guide on the brand's own product pages at armani.com
 * (en-GB, captured 2026-12-06). Each PDP's "Fit Finder" opens a SIZE GUIDE panel; its "Measurements"
 * tab prints body Shoulders / Chest (cm) per Armani size for tops. Men's T-shirt, hoodie, polo and
 * sweatshirt PDPs and women's top, sweatshirt and tracksuit PDPs were opened (evidence ea7/*.json).
 *
 * Trousers PDPs show only the IT/US/UK/FR/EU/JP conversion (no Measurements table), and sneakers show
 * a size conversion whose JP column prints shoe sizes in cm (some as ranges "22.0-22.5cm"), so
 * bottoms and footwear are gaps. Shoulders is not a Persona measurement.
 */

const BRAND = "ea7";
const A = "https://www.armani.com/en-gb/ea7/";
const p = (...xs: number[]): SeedBound[] => xs.map((x) => [x, x] as [number, number]);
const SIZES = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL"];
const up = (d: PersonaDepartmentId) => ({
  tops: leafKeysFor(d, "top").filter((l) => !/:(bra|swim-top)$/.test(l)),
  otw: leafKeysFor(d, "outerwear"),
});
const table = (id: string, audience: "mens" | "womens", d: PersonaDepartmentId, label: string, slug: string, chest: number[]): OfficialTable => ({
  brandKey: BRAND,
  sourceTableId: id,
  title: `${label} Tops: Measurements`,
  url: A + slug + "/",
  audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-GB", evidenceLocator: `armani.com EA7 PDP Fit Finder > SIZE GUIDE > Measurements (${slug})` },
  sizes: SIZES,
  bounds: { chest: p(...chest) },
  points: true,
  scopes: [
    { group: "tops", variant: `${label} Tops`, leaves: up(d).tops },
    { group: "outerwear", variant: `${label} Outerwear`, leaves: up(d).otw },
  ],
  notes: ["Shoulders column (body shoulder width) not stored."],
});

const M = table("mens-tops", "mens", "men", "Men", "pure-cotton-t-shirt-with-print-cod-7M002917-AF13741-M0053", [87, 91, 95, 99, 103, 107, 111, 115]);
const W = table("womens-tops", "womens", "women", "Women", "slim-fit-jersey-top-tennis-pro-with-ventus7-technology-cod-7W001563-AF14524-UB097", [80, 83, 86, 89, 93, 97, 101, 105]);
const claimed = new Set([M, W].flatMap((t) => t.scopes.flatMap((s) => s.leaves)));
const rest = (["men", "women"] as const).flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const EA7: BrandSeed = {
  brandKey: BRAND,
  brandName: "EA7",
  charts: [M, W].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "armani.com EA7 lists men's and women's lines only (no kids listing found); no unisex chart." }],
    gaps: [{ leaves: rest, reason: "Trousers PDPs print only a size conversion, sneakers a conversion with JP shoe sizes; no body table for bottoms, full-body or footwear. Bras/swim not carried." }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: A + "men/", result: "Men's PDPs: T-shirt, hoodie, polo, sweatshirt -> Shoulders/Chest XXS-3XL (hoodie/polo opened conversion only in capture)." },
    { url: A + "women/", result: "Women's top, sweatshirt, tracksuit -> Shoulders/Chest XXS-3XL; trousers conversion only; padel sneakers conversion with JP cm." },
  ],
};
