import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Nocturne (Turkey, womenswear), transcribed from the "Beden Tablosu" block on the brand's own product pages
 * (identical on every PDP checked: crop t-shirt, dress, sweatshirt; captured 2026-12-06):
 *
 *   https://www.nocturne.com.tr/bisiklet-yaka-crop-tisort_125475
 *
 * Two tables, cm, "full body circumference": 34-44 (XS-2XL) single values, and 0-4 (XS-S ... XL-2XL) ranges.
 * Evidence: evidence/nocturne/pdp.html (#size-tables)
 */

const BRAND = "nocturne";
const URL = "https://www.nocturne.com.tr/bisiklet-yaka-crop-tisort_125475";
const VER = { verifiedAt: "2026-12-06", status: "verified" as const, locale: "tr-TR", evidenceLocator: "nocturne.com.tr PDP #size-tables 'Beden Tablosu' (evidence/nocturne/pdp.html)" };
const R = (rows: string[]): SeedBound[] => rows.map((r) => { const [a, b] = r.split("/").map(Number); return [a, b] as const; });
const EX = /:(bra|swim-top|swim-bottom|swimsuit|sleep-top|sleep-bottom|sleepwear-set)$/;
const scopes = (variant: string) => ([["top", "tops"], ["bottom", "bottoms"], ["full-body", "dresses"], ["outerwear", "outerwear"]] as const)
  .map(([c, g]) => ({ group: g, variant, leaves: leafKeysFor("women", c).filter((l) => !EX.test(l)) }));

const NUMERIC: OfficialTable = {
  brandKey: BRAND, sourceTableId: "beden-tablosu-34-44", title: "Beden Tablosu (34-44)", url: URL, audience: "womens", verification: VER,
  sizes: ["34", "36", "38", "40", "42", "44"],
  aliases: { alpha: ["XS", "S", "M", "L", "XL", "2XL"] },
  bounds: { chest: exact([84, 88, 92, 96, 100, 106]), waist: exact([64, 68, 72, 76, 80, 86]), hip: exact([92, 96, 100, 104, 108, 114]) },
  points: true, notes: ["GÖĞÜS stored as chest, BEL waist, BASEN hip; one value per size."],
  scopes: scopes("Women"),
};
const DUAL: OfficialTable = {
  brandKey: BRAND, sourceTableId: "beden-tablosu-0-4", title: "Beden Tablosu (0-4)", url: URL, audience: "womens", verification: VER,
  sizes: ["0", "1", "2", "3", "4"],
  aliases: { alpha: ["XS-S", "S-M", "M-L", "L-XL", "XL-2XL"] },
  bounds: { chest: R(["84/88", "89/92", "93/96", "97/100", "101/104"]), waist: R(["64/67", "68/71", "72/75", "76/79", "80/83"]), hip: R(["92/95", "96/99", "100/103", "104/107", "108/111"]) },
  notes: ["Dual-size range (0-4 = XS-S ... XL-2XL), printed as min/max cm."],
  scopes: scopes("Women Dual Sizes 0-4"),
};
const OTHER = ["men", "unisex", "kids-boys", "kids-girls", "kids-unisex"] as const;

export const NOCTURNE: BrandSeed = {
  brandKey: BRAND,
  brandName: "Nocturne",
  charts: [NUMERIC, DUAL].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: [...OTHER], reason: "Nocturne is a womenswear-only brand." }],
    gaps: [
      { leaves: (["top", "bottom", "full-body"] as const).flatMap((c) => leafKeysFor("women", c)).filter((l) => EX.test(l)), reason: "No swim, sleepwear or bra table; bras are not carried in Persona." },
      { leaves: leafKeysFor("women", "footwear"), reason: "Nocturne publishes no footwear size table." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: URL, result: "Beden Tablosu: 34-44 (XS-2XL) chest/waist/hip; 0-4 (XS-S...XL-2XL) ranges. Same block on dress and sweatshirt PDPs." },
    { url: "https://www.nocturne.com.tr/beden-tablosu", result: "404 (no standalone page)." },
  ],
};
