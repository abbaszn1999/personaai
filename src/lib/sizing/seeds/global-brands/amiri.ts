import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import { exact } from "../types";

/**
 * AMIRI, transcribed from the "Size And Fit" panels on the brand's own product pages (amiri.com, captured 2026-12-06):
 *
 *   Men RTW:  /products/cny-goat-skate-tee-black (same on /products/mx1-dark-indigo-1): conversion table plus
 *             "TOP MEASUREMENTS" (shoulder width / chest width / arm length) and "BOTTOM MEASUREMENTS" (waist / hip /
 *             inseam), inches and cm, XS-XXXL.
 *   Kids RTW: /products/script-flannel-cropped-shirt-dark-brown: 4Y-12Y age / height / chest / waist / low hip / inseam (inches).
 *   Women RTW: garment "CHEST (FLAT)" measurements only (not stored). Footwear: US/IT/FR/JP/UK conversion only.
 */

const BRAND = "amiri";
const U = (h: string) => `https://amiri.com/en-lb/products/${h}`;
const drop = /:(bra|swim-top|swim-bottom|swim-short|swimsuit|kaftan|thobe|suit|sleep-top|sleep-bottom|sleepwear-set|sleepsuit|bathrobe|sock|snowsuit)$/;
const K = (d: PersonaDepartmentId, c: PersonaCategoryId) => leafKeysFor(d, c).filter((l) => !drop.test(l));
const GROUP = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear" } as const;
const sc = (d: PersonaDepartmentId, n: string, cats: (keyof typeof GROUP)[]): TableScope[] => cats.map((c) => ({ group: GROUP[c], variant: n, leaves: K(d, c) }));
const t = (id: string, title: string, h: string, ev: string, audience: Audience, o: Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes" | "points">, s: TableScope[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: U(h), audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en", evidenceLocator: `amiri.com PDP 'Size And Fit' panel, '${title}' (evidence/amiri/${ev})` },
  ...o, scopes: s,
});
const IN = (...xs: number[]) => exact(xs.map((x) => Math.round(x * 25.4) / 10));
const MEN_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];
const MEN_AL = { eu: ["44", "46", "48", "50", "52", "54", "56"], fr: ["40", "42", "44", "46", "48", "50", "52"], uk: ["34", "36", "38", "40", "42", "44", "46"] };
const MEN_NOTE = "The tables are headed 'TOP/BOTTOM MEASUREMENTS' without saying body or garment; the values (chest 90-116 cm, waist 70-94 cm for XS-XXXL) match body girths, not garment widths, so they are stored as body. An eighth unlabelled '*' column (chest 120.7 / waist 99.1) has no size name and is not stored.";
const KD = [["kids-boys", "boys", "Boys"], ["kids-girls", "girls", "Girls"], ["kids-unisex", "kids", "Kids"]] as const;

const TABLES = [
  t("mens-tops", "TOP MEASUREMENTS", "cny-goat-skate-tee-black", "pdp.tables.txt", "mens", {
    sizes: MEN_SIZES, aliases: MEN_AL, points: true,
    bounds: { chest: exact([90.2, 94, 97.8, 101.6, 105.4, 110.5, 115.6]), shoulder: exact([45.1, 46, 47, 47.9, 48.9, 50.2, 51.4]), sleeve: exact([61.6, 62.5, 63.5, 64.5, 65.4, 66.4, 67]) },
    notes: [MEN_NOTE, "'CHEST WIDTH' stored as chest, 'ARM LENGTH' as sleeve."],
  }, sc("men", "Men Tops", ["top", "outerwear"])),
  t("mens-bottoms", "BOTTOM MEASUREMENTS", "cny-goat-skate-tee-black", "pdp.tables.txt", "mens", {
    sizes: MEN_SIZES, aliases: { ...MEN_AL, numeric: [["28", "29"], ["30", "31"], ["32", "33"], "34", "36", "38", "40"] }, points: true,
    bounds: { waist: exact([69.9, 73.7, 77.5, 81.3, 85.1, 88.9, 94]), hip: exact([87.6, 91.4, 95.3, 99.1, 102.9, 108, 113]) },
    notes: [MEN_NOTE, "DENIM SIZE row kept as numeric alias. Inseam prints 86.4 cm for every size and is not stored."],
  }, sc("men", "Men Bottoms", ["bottom"])),
  ...KD.map(([d, a, n]) => t(`kids-${d}`, "Kids Size Chart", "script-flannel-cropped-shirt-dark-brown", "script-flannel-cropped-shirt-dark-brown.tables.txt", a, {
    sizes: ["4Y", "6Y", "8Y", "10Y", "12Y"], points: true,
    bounds: { height: IN(43.5, 47, 52, 57, 62), chest: IN(22.25, 23.75, 27, 29.5, 31.5), waist: IN(20.5, 22, 24, 25.5, 26.75), hip: IN(22.5, 25, 28, 31, 33), inseam: IN(17.5, 21, 23.75, 26.5, 29) },
    notes: ["Printed in inches only; converted x2.54 to one decimal. Ages 4-5 ... 12 years. Low hip stored as hip."],
  }, sc(d, `${n}`, ["top", "bottom", "full-body", "outerwear"]))),
];

const DEPTS = ["men", "kids-boys", "kids-girls", "kids-unisex"] as const;
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const AMIRI: BrandSeed = {
  brandKey: BRAND,
  brandName: "AMIRI",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["women"], reason: "Women's RTW PDPs publish garment measurements only (CHEST (FLAT), shoulder, length, sleeve) and footwear is a conversion table." },
      { departments: ["unisex"], reason: "AMIRI sizes as Men, Women or Kids." },
    ],
    gaps: [{ leaves: rest, reason: "Footwear tables are US/IT/FR/JP/UK conversions only; no men's full-body, sock, swim, sleep or bra chart." }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: U("cny-goat-skate-tee-black"), result: "Men conversion + TOP/BOTTOM MEASUREMENTS XS-XXXL (in + cm)." },
    { url: U("mx1-dark-indigo-1"), result: "Same men's tables on denim." },
    { url: U("micro-paisley-chiffon-shirt-black"), result: "Women: conversion + garment CHEST (FLAT)/shoulder/length/sleeve (not body)." },
    { url: U("metallic-stars-court-low-black"), result: "Men's footwear US/IT/FR/JP/UK conversion only." },
    { url: U("ma-pointy-stretch-boot-dark-earth"), result: "Women's footwear conversion only." },
    { url: U("script-flannel-cropped-shirt-dark-brown"), result: "Kids 4Y-12Y height/chest/waist/low hip/inseam (in)." },
  ],
};
