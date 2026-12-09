import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Burberry, transcribed from the brand's own product-page "Size & Fit > Size Chart" pop-ups
 * (int.burberry.com, captured 2026-12-06):
 *
 *   Women: https://int.burberry.com/check-cotton-shirt-dress-p81370151
 *   Men:   https://int.burberry.com/wool-tailored-coat-p81331221
 *
 * Each pop-up has a numeric table (Women UK/US/IT/CN, Men UK/IT/US/CN) and an alpha table (Size/CN),
 * with one Bust|Chest / Waist / Hip value per size printed in inches only; converted to cm (x 2.54, one
 * decimal). The CN code (165/68A...) is kept as the cn alias. The footwear product pages captured
 * (boots p81351951, sneakers p81310591) open no size chart.
 */

const BRAND = "burberry";
const W_URL = "https://int.burberry.com/check-cotton-shirt-dress-p81370151";
const M_URL = "https://int.burberry.com/wool-tailored-coat-p81331221";
const p = (...xs: number[]): SeedBound[] => xs.map((x) => { const c = Math.round(x * 2.54 * 10) / 10; return [c, c] as [number, number]; });
const drop = /:(bra|swim-top|swim-bottom|swimsuit|swim-short|sleep-top|sleep-bottom|sleepwear-set|kaftan|thobe)$/;
const K = (d: PersonaDepartmentId, c: PersonaCategoryId) => leafKeysFor(d, c).filter((l) => !drop.test(l));
const GROUP = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear" } as const;
const scopes = (d: PersonaDepartmentId, variant: string): TableScope[] => (["top", "bottom", "full-body", "outerwear"] as const).map((c) => ({ group: GROUP[c], variant, leaves: K(d, c) }));
const t = (id: string, title: string, url: string, audience: Audience, o: Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes">, s: TableScope[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url, audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en", evidenceLocator: `int.burberry.com product Size & Fit > Size Chart pop-up, ${title} (evidence/burberry)` },
  ...o, points: true, scopes: s,
});
const INCH = "Printed in inches only; converted to cm.";

const TABLES = [
  t("women-numeric", "Size Chart Women (UK/US/IT/CN)", W_URL, "womens", {
    sizes: ["0", "2", "4", "6", "8", "10", "12", "14", "16", "18"],
    aliases: {
      us: ["00", "0", "2", "4", "6", "8", "10", "12", "14", "16"],
      it: ["32", "34", "36", "38", "40", "42", "44", "46", "48", "50"],
      cn: ["165/68A", "165/72A", "165/76A", "170/80A", "170/84A", "170/88A", "175/92A", "175/96A", "175/100A", "175/104A"],
    },
    bounds: { chest: p(28.3, 29.1, 29.9, 31.5, 33.1, 34.6, 36.2, 38.2, 40.2, 42.1), waist: p(21.7, 22.4, 23.2, 24.8, 26.4, 28, 29.5, 31.5, 33.5, 35.4), hip: p(31.5, 32.3, 33.1, 34.6, 36.2, 37.8, 39.4, 41.3, 43.3, 45.3) },
    notes: ["Sizes are UK.", INCH, "Bust stored as chest."],
  }, scopes("women", "Women Numeric")),
  t("women-alpha", "Size Chart Women (Size/CN)", W_URL, "womens", {
    sizes: ["XXXS", "XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"],
    aliases: { cn: ["165/68A", "165/72A", "165/76A", "170/84A", "175/92A", "175/96A", "175/100A", "175/108A", "175/112A"] },
    bounds: { chest: p(26, 28.3, 30.7, 33.1, 35.4, 37.8, 40.2, 42.5, 44.9), waist: p(19.3, 21.7, 24, 26.4, 28.7, 31.1, 33.5, 35.8, 38.2), hip: p(29.1, 31.5, 33.9, 36.2, 38.6, 40.9, 43.3, 45.7, 48) },
    notes: [INCH, "Bust stored as chest."],
  }, scopes("women", "Women Alpha")),
  t("men-numeric", "Size Chart Men (UK/IT/US/CN)", M_URL, "mens", {
    sizes: ["42", "44", "46", "48", "50", "52", "54", "56", "58", "60"],
    aliases: {
      us: ["32", "34", "36", "38", "40", "42", "44", "46", "48", "50"],
      cn: ["175/84A", "180/88A", "180/92A", "180/96A", "180/100A", "180/104A", "185/108A", "185/112A", "185/116A", "185/120A"],
    },
    bounds: { chest: p(33.9, 35.4, 37, 38.6, 40.2, 41.7, 43.3, 44.9, 46.5, 48), waist: p(28, 29.5, 31.1, 32.7, 34.3, 35.8, 37.4, 39, 40.6, 42.1), hip: p(33.5, 35, 36.6, 38.2, 39.8, 41.3, 42.9, 44.5, 46.1, 47.6) },
    notes: ["Sizes are UK/IT (one column).", INCH],
  }, scopes("men", "Men Numeric")),
  t("men-alpha", "Size Chart Men (Size/CN)", M_URL, "mens", {
    sizes: ["XXXS", "XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"],
    aliases: { cn: ["175/76A", "175/80A", "180/88A", "180/92A", "180/96A", "180/104A", "180/108A", "185/116A", "185/120A"] },
    bounds: { chest: p(29.1, 31.5, 33.9, 36.2, 38.6, 41, 43.3, 45.7, 48), waist: p(23.2, 25.6, 28, 30.3, 32.7, 35, 37.4, 39.8, 42.1), hip: p(28.7, 31.1, 33.5, 35.8, 38.2, 40.6, 42.9, 45.3, 47.6) },
    notes: [INCH],
  }, scopes("men", "Men Alpha")),
];

const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = (["men", "women"] as const).flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const BURBERRY: BrandSeed = {
  brandKey: BRAND,
  brandName: "Burberry",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["unisex"], reason: "Burberry publishes women's and men's charts; no unisex chart found." },
      { departments: ["kids-boys", "kids-girls", "kids-unisex"], reason: "Children's listing pages rendered no product links headless, so no children's size pop-up could be captured; not verified." },
    ],
    gaps: [{ leaves: rest, reason: "Footwear product pages (boots, sneakers) open no size chart; swimwear, sleepwear, kaftan/thobe not modelled; bras not carried." }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: W_URL, result: "Women numeric UK 0-18 and alpha XXXS-XXXL, bust/waist/hip in." },
    { url: M_URL, result: "Men numeric UK/IT 42-60 and alpha XXXS-XXXL, chest/waist/hip in." },
    { url: "https://int.burberry.com/check-cavalier-outdoor-boots-p81351951", result: "No Size & Fit size chart." },
    { url: "https://uk.burberry.com/c/size-guide/", result: "Page not found." },
  ],
};
