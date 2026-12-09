import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import type { ChartApplicability } from "@/lib/sizing/chart-schema";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * VILA (Bestseller womenswear), transcribed from the brand's own size guide (captured 2026-12-06):
 *
 *   https://www.vila.com/en-gb/folders/pd_pages/fullpagesizeguide.html
 *
 * Tabs Regular / Curve / Petite / Converting Table. Each body table prints one cm value per size under
 * "Chest width / Waist width / Hip width" (values are full girths: 83/64/90 at 34). Curve has a numeric
 * (44-56) and an alphanumeric (M-XXL) table. The Converting Table tab is two images: Regular & Petite
 * (EU 34-46 / XS-XXL / double size / UK/AU / US/CA) and Curve (EU 44-56 / UK/AU / "UK/CA", read as US/CA).
 */

const BRAND = "vila";
const URL = "https://www.vila.com/en-gb/folders/pd_pages/fullpagesizeguide.html";
const p = (...xs: (number | null)[]): SeedBound[] => xs.map((x) => (x === null ? null : ([x, x] as [number, number])));
const leaves = { top: leafKeysFor("women", "top").filter((l) => !l.endsWith(":bra")), bottom: leafKeysFor("women", "bottom"), "full-body": leafKeysFor("women", "full-body"), outerwear: leafKeysFor("women", "outerwear") };
const GROUP = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear" } as const;
const scopes = (label: string): TableScope[] => (Object.keys(leaves) as (keyof typeof leaves)[]).map((c) => ({ group: GROUP[c], variant: `Women ${label}`, leaves: leaves[c] }));
const t = (id: string, tab: string, o: Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes">, label: string, applicability?: ChartApplicability): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title: `Size Guide: ${tab}`, url: URL, audience: "womens",
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-GB", evidenceLocator: `vila.com/en-gb full-page size guide, ${tab} tab (evidence/vila)` },
  ...o, points: true, applicability, scopes: scopes(label),
});

const TABLES = [
  t("regular", "Regular", {
    sizes: ["34", "36", "38", "40", "42", "44", "46"],
    aliases: {
      alpha: ["XS", "S", "M", ["M", "L"], "L", "XL", "XXL"],
      uk: ["6", "8", "10", "12", "14", "16", "18"],
      us: ["2", "4", "6", "8", "10", "12", "14"],
    },
    bounds: { chest: p(83, 87, 91, 96, 101, 106, 111), waist: p(64, 68, 72, 77, 82, 88.5, 95), hip: p(90, 94, 98, 103, 108, null, 118) },
    notes: [
      "Sizes are EU. Size 44 prints hip 118, the same as 46 and out of the 5 cm step (108 -> 118 -> 118); dropped as a misprint (no inch column to fall back on).",
      "Alpha alias read off the conversion image, whose XS-XXL cells sit offset against the EU rows (M spans 38-40); 40 given both M and L.",
    ],
  }, "Regular"),
  t("curve-numeric", "Curve - numeric", {
    sizes: ["44", "46", "48", "50", "52", "54", "56"],
    aliases: { uk: ["16", "18", "20", "22", "24", "26", "28"], us: ["12", "14", "16", "18", "20", "22", "24"] },
    bounds: { chest: p(107, 112, 117, 122, 128, 134, 140), waist: p(92, 97, 102, 107, 113, 119, 125), hip: p(113, 118, 123, 128, 134, 140, 146) },
    notes: ["Sizes are EU. The Curve conversion image heads its US column 'UK/CA'; values 12-24 are US/CA and stored as us."],
  }, "Curve (Plus) Numeric", { fitClass: "Plus" }),
  t("curve-alpha", "Curve - alphanumeric", {
    sizes: ["M", "L", "XL", "XXL"],
    bounds: { chest: p(111, 117, 125, 133), waist: p(96, 102, 110, 118), hip: p(117, 123, 131, 139) },
  }, "Curve (Plus) Alpha", { fitClass: "Plus" }),
  t("petite", "Petite", {
    sizes: ["34", "36", "38", "40", "42", "44"],
    aliases: { uk: ["6", "8", "10", "12", "14", "16"], us: ["2", "4", "6", "8", "10", "12"] },
    bounds: { chest: p(79, 83, 87, 91, 95, 99), waist: p(60, 64, 68, 72, 76, 80), hip: p(86, 90, 94, 98, 102, 106) },
    notes: ["Sizes are EU; UK/US from the Regular & Petite conversion image."],
  }, "Petite", { fitClass: "Petite" }),
];

export const VILA: BrandSeed = {
  brandKey: BRAND,
  brandName: "VILA",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "VILA is womenswear only." }],
    gaps: [
      { leaves: leafKeysFor("women", "footwear"), reason: "The VILA size guide has no footwear or sock table." },
      { leaves: ["women:top:bra"], reason: "Bras not carried in Persona." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Regular 34-46, Curve 44-56 + M-XXL, Petite 34-44 chest/waist/hip cm; conversion images (Regular & Petite, Curve)." }],
};
