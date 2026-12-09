import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import type { SizingGroup } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Sweaty Betty (womenswear), transcribed from the brand's own size guide (captured 2026-12-06):
 *
 *   https://www.sweatybetty.com/size-guide
 *
 * Anchored sections: #leggings-chart (waist/hips + inseam), #trousers-chart (waist/hips + per-style inseams),
 * #general-chart (bust/waist/hips), #bras-chart (band x cup -> letter grid), #shoes-chart (Saucony and Merrell tables),
 * #international-conversions-chart. cm and inches printed; cm stored. Evidence: evidence/sweaty_betty/sec.json
 */

const BRAND = "sweaty_betty";
const URL = "https://www.sweatybetty.com/size-guide";
const VER = (s: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-GB", evidenceLocator: `sweatybetty.com/size-guide ${s} (evidence/sweaty_betty/sec.json)` });
const SIZES = ["XXS", "XS", "S", "M", "L", "XL", "XXL"];
const ALIASES = { uk: ["6", "8", "10", "12", "14", "16-18", "18-20"], us: ["2", "4", "6", "8", "10", "12", "14"], eu: ["34", "36", "38", "40", "42", "44", "46"], au: ["6", "8", "10", "12", "14", "16", "18"] };
const WAIST = exact([59, 64, 69, 74, 79, 84, 91]);
const HIP = exact([86, 91, 96, 101, 106, 111, 118]);
const NOTES = ["Sizes printed as 'UK / letter' (6 / XXS ... 18-20 / XXL); letter stored as primary, UK and US/EU/AU (International Conversions) as aliases.", "cm stored (inches also printed)."];
const W = (c: "top" | "bottom" | "full-body" | "outerwear", subs: string[]) => leafKeysFor("women", c).filter((l) => subs.includes(l.split(":")[2]));

const GENERAL: OfficialTable = {
  brandKey: BRAND, sourceTableId: "general", title: "General Size Guide", url: URL, audience: "womens", verification: VER("#general-chart"),
  sizes: SIZES, aliases: ALIASES, bounds: { chest: exact([77, 82, 87, 92, 97, 102, 109]), waist: WAIST, hip: HIP }, points: true, notes: [...NOTES, "Bust stored as chest."],
  scopes: [
    { group: "tops", variant: "Women", leaves: W("top", ["t-shirt", "shirt", "knit", "hoodie", "activewear-top", "sleep-top"]) },
    { group: "dresses", variant: "Women", leaves: W("full-body", ["dress", "jumpsuit", "set", "sleepwear-set"]) },
    { group: "outerwear", variant: "Women", leaves: leafKeysFor("women", "outerwear") },
  ],
};
const LEGGINGS: OfficialTable = {
  brandKey: BRAND, sourceTableId: "leggings", title: "Leggings Size Guide", url: URL, audience: "womens", verification: VER("#leggings-chart"),
  sizes: SIZES, aliases: ALIASES, bounds: { waist: WAIST, hip: HIP }, points: true, notes: [...NOTES, "Inseam by length (Capri/Crop/7/8/Full) is constant across sizes; not stored."],
  scopes: [{ group: "bottoms", variant: "Women Leggings", leaves: W("bottom", ["legging", "short"]) }],
};
const TROUSERS: OfficialTable = {
  brandKey: BRAND, sourceTableId: "trousers", title: "Trousers Size Guide", url: URL, audience: "womens", verification: VER("#trousers-chart"),
  sizes: SIZES, aliases: ALIASES, bounds: { waist: WAIST, hip: HIP }, points: true, notes: [...NOTES, "Per-style inseam tables (Short/Regular/Capri) are length options; not stored."],
  scopes: [{ group: "bottoms", variant: "Women Trousers", leaves: W("bottom", ["trouser", "jean", "skirt", "sleep-bottom"]) }],
};
const TABLES = [GENERAL, LEGGINGS, TROUSERS];
const claimed = new Set(TABLES.flatMap((t) => t.scopes.flatMap((s) => s.leaves)));
const um = (id: string, title: string, g: SizingGroup, reason: string) => ({ sourceTableId: id, sourceTitle: title, sourceUrl: URL, audience: "womens" as const, sizingCategory: g, applicability: {}, decidingMeasurements: [], coversLeaves: [], expectedLabels: {}, verification: VER(`#${id}`), state: "unsupported" as const, reason });

export const SWEATY_BETTY: BrandSeed = {
  brandKey: BRAND,
  brandName: "Sweaty Betty",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "The Sweaty Betty size guide covers womenswear only." }],
    gaps: [
      { leaves: (["top", "bottom", "full-body"] as const).flatMap((c) => leafKeysFor("women", c)).filter((l) => !claimed.has(l)), reason: "Bra table is a band x cup grid (lingerie, not carried); no swimwear or kaftan table." },
      { leaves: leafKeysFor("women", "footwear"), reason: "Shoe tables are for third-party brands (Saucony, Merrell) sold by Sweaty Betty, not Sweaty Betty's own sizing." },
    ],
  },
  unmodelledTables: [
    um("bras-chart", "Bras Size Guide", "tops", "UK band x cup grid mapping to XS-XXXL sports-bra letters; bras are not carried in Persona."),
    um("shoes-chart-saucony", "Saucony Size Guide", "footwear", "Third-party brand table (Saucony) on Sweaty Betty's page."),
    um("shoes-chart-merrell", "Merrell Size Guide", "footwear", "Third-party brand table (Merrell) on Sweaty Betty's page."),
  ],
  sourcesChecked: [{ url: URL, result: "Leggings, Trousers (+inseams), General, Bras, Shoes (Saucony, Merrell), International Conversions." }],
};
