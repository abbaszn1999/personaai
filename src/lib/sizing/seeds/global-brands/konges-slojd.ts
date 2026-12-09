import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Konges Sløjd, transcribed from the brand's own size guide (captured 2026-12-06):
 *
 *   https://kongessloejd.com/pages/size-guide
 *
 * CLOTHING table: AGE (PRE ... 11-12 Y) with height in cm and inches; heights stored from the cm
 * column. Footwear tables are per style (Sumi sneakers, sandals, wellies, swimshoes) with an
 * unlabelled "CM" per size (shoe length; the welly inch column even dips 6.5 -> 5.8), so they are not
 * stored. Adult beachwear/swim tables are garment measurements.
 */

const BRAND = "konges_slojd";
const URL = "https://kongessloejd.com/pages/size-guide";
const r = (...c: string[]): SeedBound[] => c.map((x) => { const [lo, hi = lo] = x.split("-").map(Number); return [lo, hi] as [number, number]; });
const GROUP = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear" } as const;
const CATS = ["top", "bottom", "full-body", "outerwear"] as const;
const KIDS = [["kids-boys", "boys", "Boys"], ["kids-girls", "girls", "Girls"], ["kids-unisex", "kids", "Kids"]] as const;
const keep = (d: PersonaDepartmentId, c: PersonaCategoryId) => leafKeysFor(d, c).filter((l) => !/:(bra)$/.test(l));

const TABLES: OfficialTable[] = KIDS.map(([d, a, n]) => ({
  brandKey: BRAND, sourceTableId: `clothing-${d}`, title: "Size guide: CLOTHING", url: URL, audience: a as Audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-GB", evidenceLocator: "kongessloejd.com/pages/size-guide, CLOTHING (cm)" },
  sizes: ["PRE", "0-1 m", "3 m", "6 m", "9 m", "12 m", "18 m", "2 Y", "3 Y", "4 Y", "5-6 Y", "7-8 Y", "9-10 Y", "11-12 Y"],
  bounds: { height: r("44", "50-56", "62", "68", "74", "80", "86", "92", "98", "104", "110-116", "122-128", "134-140", "146-152") },
  points: true,
  scopes: CATS.map((c) => ({ group: GROUP[c], variant: `${n} ${GROUP[c]}`, leaves: keep(d, c) })),
  notes: ["Height per age size; single values for single sizes."],
}));
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = KIDS.flatMap(([d]) => [...CATS, "footwear" as const].flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const KONGES_SLOJD: BrandSeed = {
  brandKey: BRAND,
  brandName: "Konges Slojd",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "women", "unisex"], reason: "Konges Sløjd's adult pieces (beachwear) only have garment measurement tables." }],
    gaps: [{ leaves: rest, reason: "Footwear tables are per style with an unlabelled shoe-length CM column; no foot-length chart. Bras not carried." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Clothing age/height chart PRE-11-12 Y; per-style footwear cm; sun hat; adult beachwear garment tables." }],
};
