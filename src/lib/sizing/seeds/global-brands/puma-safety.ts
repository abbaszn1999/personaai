import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * PUMA SAFETY (ISM), transcribed from the "Size chart" on the brand's own product pages
 * (puma-safety.com/en, captured 2026-12-06; RIDER LOW SB and TANAMI MID S3 print identical tables).
 * Two tables: Men's shoe sizes EU 36-50 and Women's shoe sizes EU 35-42, each EU / UK / US /
 * Foot length (cm, range) / Normal width / Extra wide (width fittings, not stored).
 */

const BRAND = "puma_safety";
const URL = "https://puma-safety.com/en/products/puma-safety-rider-low-safety-shoe-sb-1";
const r = (...c: string[]): SeedBound[] => c.map((x) => { const [lo, hi] = x.split("-").map(Number); return [lo, hi] as [number, number]; });
const foot = (d: PersonaDepartmentId) => leafKeysFor(d, "footwear").filter((l) => !l.endsWith(":sock"));
const MEN_FL = r("22.3-22.9", "23.0-23.5", "23.6-24.2", "24.3-24.9", "25.0-25.6", "25.7-26.2", "26.3-26.9", "27.0-27.5", "27.6-28.2", "28.3-28.9", "29.0-29.6", "29.7-30.2", "30.3-30.9", "31.0-31.5", "31.6-32.2");
const t = (id: string, title: string, audience: Audience, d: PersonaDepartmentId, label: string, sizes: string[], uk: string[], us: string[], fl: SeedBound[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: `${id}-${d}`, title, url: URL, audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-GB", evidenceLocator: `puma-safety.com product page Size chart, ${title}` },
  sizes, aliases: { uk, us }, bounds: { foot_length: fl },
  scopes: [{ group: "footwear", variant: `${label} Safety Footwear`, leaves: foot(d) }],
  notes: ["Sizes are EU; foot length printed as a cm range with decimal commas."],
});
const MEN_SIZES = ["36", "37", "38", "39", "40", "41", "42", "43", "44", "45", "46", "47", "48", "49", "50"];
const MEN_UK = ["3", "4", "5", "6", "6.5", "7", "8", "9", "10", "10.5", "11", "12", "13", "14", "15"];
const MEN_US = ["4", "5", "6", "7", "7.5", "8", "9", "10", "11", "11.5", "12", "13", "14", "15", "16"];
const TABLES = [
  t("mens", "Men's shoe sizes", "mens", "men", "Men", MEN_SIZES, MEN_UK, MEN_US, MEN_FL),
  t("mens", "Men's shoe sizes", "unisex", "unisex", "Unisex", MEN_SIZES, MEN_UK, MEN_US, MEN_FL),
  t("womens", "Women's shoe sizes", "womens", "women", "Women", ["35", "36", "37", "38", "39", "40", "41", "42"], ["2", "3", "4", "5", "6", "6.5", "7", "8"], ["3", "4", "5", "6", "7", "7.5", "8", "9"],
    r("21.6-22.2", "22.3-22.9", "23.0-23.5", "23.6-24.2", "24.3-24.9", "25.0-25.6", "25.7-26.2", "26.3-26.9")),
];
const DEPTS = ["men", "women", "unisex"] as const;

export const PUMA_SAFETY: BrandSeed = {
  brandKey: BRAND,
  brandName: "Puma Safety",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["kids-boys", "kids-girls", "kids-unisex"], reason: "PUMA SAFETY makes adult safety footwear only." }],
    gaps: [
      { leaves: DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c))), reason: "PUMA SAFETY sells footwear; no apparel size table." },
      { leaves: DEPTS.flatMap((d) => leafKeysFor(d, "footwear").filter((l) => l.endsWith(":sock"))), reason: "PUMA SAFETY publishes no sock size table." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: URL, result: "Men's EU 36-50 and Women's EU 35-42 foot length (cm) + width fittings." },
    { url: "https://puma-safety.com/en/products/puma-safety-tanami-mid-safety-shoe-s3-1", result: "Identical tables." },
  ],
};
