import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import type { SizingGroup } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Kelme, transcribed from the brand's own Shopify pages (captured 2026-12-06):
 *
 *   https://kelme.com/en/pages/guia-de-tallas  (footwear: SENIOR and BABY/JUNIOR, US / European / Centimeters)
 *
 * The apparel guides (t-shirt, polo, long pants, shorts, sweatshirt, jacket, Warrior/Bosnia shirt) print garment
 * measurements only (length, chest/hip flat, hem) and are unmodelled. Evidence: evidence/kelme/*.json
 */

const BRAND = "kelme";
const URL = "https://kelme.com/en/pages/guia-de-tallas";
const VER = (t: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en", evidenceLocator: `kelme.com/en/pages/guia-de-tallas ${t} table (evidence/kelme/guia-de-tallas.json)` });
const foot = (d: PersonaDepartmentId) => leafKeysFor(d, "footwear").filter((l) => !l.endsWith(":sock"));

const senior = (d: PersonaDepartmentId, a: Audience, l: string): OfficialTable => ({
  brandKey: BRAND, sourceTableId: `senior-${d}`, title: "Size guide — SENIOR", url: URL, audience: a, verification: VER("SENIOR"),
  sizes: ["36.5", "37", "38", "39", "40", "40.5", "41", "42", "42.5", "43", "44", "44.5", "45", "46", "46.5"],
  aliases: { us: ["5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12"] },
  bounds: { foot_length: exact([24.4, 24.66, 25.33, 26, 26.66, 27, 27.33, 28, 28.3, 28.66, 29.33, 29.7, 30, 30.66, 31]) },
  points: true, notes: ["Sizes EU; US alias. 'Centimeters' column stored as foot length (one value per size). The guide prints one adult (SENIOR) table for all."],
  scopes: [{ group: "footwear", variant: `${l} Footwear`, leaves: foot(d) }],
});
const junior = (d: PersonaDepartmentId, a: Audience, l: string): OfficialTable => ({
  brandKey: BRAND, sourceTableId: `junior-${d}`, title: "Size guide — BABY/JUNIOR", url: URL, audience: a, verification: VER("BABY/JUNIOR"),
  sizes: ["25", "26", "27", "27.5", "28", "29", "30", "30.5", "31", "31.5", "32", "32.5", "33", "34", "34.5", "35", "36"],
  aliases: { us: ["9", "9.5", "10.5", "11", "11.5", "12", "12.5", "13", "13.5", "1", "1.5", "2", "2.5", "3", "3.5", "4", "4.5"] },
  bounds: { foot_length: exact([16.66, 17.33, 18, 18.33, 18.66, 19.33, 20, 20.33, 20.66, 21, 21.36, 21.6, 22, 22.66, 23, 23.33, 24]) },
  points: true, notes: ["Sizes EU; US alias. The row 'US 10 / EU 27.5 / 17.66 cm' repeats EU 27.5 out of order (misprint) and is dropped."],
  scopes: [{ group: "footwear", variant: `${l} Footwear`, leaves: foot(d) }],
});
const TABLES = [senior("men", "mens", "Men"), senior("women", "womens", "Women"), senior("unisex", "unisex", "Unisex"), junior("kids-boys", "boys", "Boys"), junior("kids-girls", "girls", "Girls"), junior("kids-unisex", "kids", "Kids")];
const DEPTS = ["men", "women", "unisex", "kids-boys", "kids-girls", "kids-unisex"] as const;
const P = "https://kelme.com/en/pages/";
const garment = (id: string, title: string, g: SizingGroup) => ({
  sourceTableId: id, sourceTitle: title, sourceUrl: P + id, audience: "unisex" as const, sizingCategory: g, applicability: {}, decidingMeasurements: [], coversLeaves: [], expectedLabels: {},
  verification: { ...VER(title), evidenceLocator: `kelme.com/en/pages/${id} (evidence/kelme/${id}.json)` }, state: "unsupported" as const,
  reason: "Garment measurements only (length, chest/hip flat, hem); kids 4/110-14/160 and adult XS-6XL. No body measurements.",
});

export const KELME: BrandSeed = {
  brandKey: BRAND,
  brandName: "Kelme",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [],
    gaps: [
      { leaves: DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c))), reason: "Kelme apparel guides publish garment measurements only (no body measurements)." },
      { leaves: DEPTS.flatMap((d) => leafKeysFor(d, "footwear").filter((l) => l.endsWith(":sock"))), reason: "Kelme publishes no sock size table." },
    ],
  },
  unmodelledTables: [
    garment("guia-de-tallas-de-camisetas", "T-Shirt Size Guide", "tops"), garment("guia-de-tallas-de-polos", "Polo Shirt Size Guide", "tops"),
    garment("guia-de-tallas-pantalones-largos", "Long pants size guide", "bottoms"), garment("guia-de-tallas-shorts", "Shorts size guide", "bottoms"),
    garment("guia-de-tallas-de-sudadera", "Sweatshirt Size Guide", "tops"), garment("guia-de-tallas-de-chaqueta", "Jacket size guide", "outerwear"),
    garment("guia-de-tallas-de-camiseta-warrior", "Bosnia Size Guide", "tops"),
  ],
  sourcesChecked: [
    { url: URL, result: "Footwear SENIOR US 5-12 / EU 36.5-46.5 / cm; BABY/JUNIOR US 9-4.5 / EU 25-36 / cm." },
    { url: P + "guia-de-tallas-de-camisetas", result: "Garment-only apparel guides (t-shirt, polo, long pants, shorts, sweatshirt, jacket, Warrior)." },
  ],
};
