import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Blade & Rose, transcribed from the brand's own size guide (captured 2026-12-06):
 *
 *   https://bladeandrose.co.uk/pages/size-guide
 *
 * Tabs: Leggings, Tops, Hoodies, Muslin Shorts, Rompers, Dresses, Socks, Booties, Hats, Knitted Jumpers,
 * Adult Jumpers, Dog Jumpers. Only the Rompers tab is a body table (Age 0-3M ... 18-24M, Height and
 * Weight ranges); every other garment tab prints garment dimensions (waist flat, total length, rise, cuff,
 * chest width, sleeve). Height ranges stored in cm; weight is not stored.
 */

const BRAND = "blade_rose";
const URL = "https://bladeandrose.co.uk/pages/size-guide";
const r = (...cells: string[]): SeedBound[] => cells.map((c) => { const [lo, hi] = c.split("-").map(Number); return [lo, hi] as [number, number]; });
const DEPTS = [["kids-girls", "girls", "Girls"], ["kids-boys", "boys", "Boys"], ["kids-unisex", "kids", "Kids"]] as const;

const TABLES = DEPTS.map(([d, a, n]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: `rompers-${d}`, title: "Size Guide: Rompers", url: URL, audience: a as Audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-GB", evidenceLocator: "bladeandrose.co.uk/pages/size-guide, Rompers tab (evidence/blade-rose)" },
  sizes: ["0-3M", "3-6M", "6-12M", "12-18M", "18-24M"],
  bounds: { height: r("50-62", "62-68", "68-80", "80-86", "86-92") },
  scopes: [{ group: "dresses", variant: `${n} Rompers`, leaves: leafKeysFor(d, "full-body").filter((l) => /:(romper|sleepsuit)$/.test(l)) }],
  notes: ["Weight (kg) column not stored."],
}));

const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = DEPTS.flatMap(([d]) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const BLADE_ROSE: BrandSeed = {
  brandKey: BRAND,
  brandName: "Blade & Rose",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["women", "men", "unisex"], reason: "The only adult table (Adult Jumpers) is garment length/chest width/sleeve, not a body chart." }],
    gaps: [{ leaves: rest, reason: "Leggings, Tops, Hoodies, Muslin Shorts, Dresses, Knitted Jumpers tabs are garment measurements; Booties/Socks tabs give product length and conversions; no swimwear chart." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "12 tabs; Rompers height/weight 0-3M-18-24M is the only body table; all others garment or accessory." }],
};
