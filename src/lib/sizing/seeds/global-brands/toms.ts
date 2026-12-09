import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * TOMS (footwear), transcribed from the size chart drawer on the brand's own product pages.
 *
 *   https://www.toms.com/products/womens-alpargata-mary-jane-dark-burgundy-premium-velvet-10023597
 *   https://www.toms.com/products/mens-alp-fwd-dune-recycled-cotton-10023176
 *   https://www.toms.com/products/alpargata-classic-kids-shoe-pink-quartz-floral-10023410
 *
 * Captured in a real browser on 2026-12-05. Each drawer prints "Size Chart - Women's / Men's / Youth's
 * Shoes": Foot Length (mm), Foot Length (in), US/CA, UK, EU, JP. Foot length is stored in cm (mm / 10).
 * There is no standalone size chart page; the toddler product page has no chart.
 */

const BRAND = "toms";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-US",
  evidenceLocator: "product page size chart drawers (women's, men's, youth's; capture sha256 prefix 5b37da1083e78744)",
};
const P = "https://www.toms.com/products/";
const shoeLeaves = (dept: PersonaDepartmentId) => leafKeysFor(dept, "footwear").filter((leaf) => !leaf.endsWith(":sock"));
const mm = (...values: number[]) => exact(values.map((v) => Math.round(v) / 10));
const NOTE = "Labels are US/CA sizes. Foot length printed in mm (one value per size), stored in cm.";

const WOMEN: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "womens-shoes",
  title: "Size Chart - Women's Shoes",
  url: P + "womens-alpargata-mary-jane-dark-burgundy-premium-velvet-10023597",
  audience: "womens",
  verification: VERIFIED,
  sizes: ["5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "11", "12"],
  aliases: {
    us: ["5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "11", "12"],
    uk: ["3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "9", "10"],
    eu: ["35.5", "36", "36.5", "37", "37.5", "38", "38.5", "39", "40", "41", "42", "42.5", "43.5"],
    jp: ["22", "22.5", "23", "23.5", "24", "24.5", "25", "25.5", "26", "26.5", "27", "28", "29"],
  },
  bounds: { foot_length: mm(221.5, 225.8, 230, 234.2, 238.5, 242.7, 246.9, 251.2, 255.4, 259.6, 263.8, 272.3, 280.8) },
  points: true,
  scopes: [{ group: "footwear", variant: "Women Shoes", leaves: shoeLeaves("women") }],
  notes: [NOTE + " mm values are rounded to the nearest whole mm."],
};

const MEN: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "mens-shoes",
  title: "Size Chart - Men's Shoes",
  url: P + "mens-alp-fwd-dune-recycled-cotton-10023176",
  audience: "mens",
  verification: VERIFIED,
  sizes: ["7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "13", "14"],
  aliases: {
    us: ["7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "13", "14"],
    uk: ["6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "12", "13"],
    eu: ["39", "40", "40.5", "41", "42", "42.5", "43", "43.5", "44", "44.5", "45", "46", "47.5"],
    jp: ["25", "25.5", "26", "26.5", "27", "27.5", "28", "28.5", "29", "29.5", "30", "30.5", "31.5"],
  },
  bounds: { foot_length: mm(247.1, 251.3, 255.5, 259.7, 264, 268.2, 272.5, 276.7, 280.9, 285.2, 289.4, 297.8, 306.3) },
  points: true,
  scopes: [{ group: "footwear", variant: "Men Shoes", leaves: shoeLeaves("men") }],
  notes: [NOTE + " mm values are rounded to the nearest whole mm."],
};

const youth = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  brandKey: BRAND,
  sourceTableId: `youth-shoes-${dept}`,
  title: "Size Chart - Youth's Shoes",
  url: P + "alpargata-classic-kids-shoe-pink-quartz-floral-10023410",
  audience,
  verification: VERIFIED,
  sizes: ["12", "12.5", "13", "13.5", "1", "1.5", "2", "2.5", "3", "3.5", "4", "4.5", "5", "5.5", "6"],
  aliases: {
    us: ["12", "12.5", "13", "13.5", "1", "1.5", "2", "2.5", "3", "3.5", "4", "4.5", "5", "5.5", "6"],
    uk: ["11", "11.5", "12", "12.5", "13", "13.5", "1", "1.5", "2", "2.5", "3", "3.5", "4", "4.5", "5"],
    eu: ["30", "30.5", "31", "31.5", "32.5", "33", "34", "34.5", "35", "35.5", "36", "36.5", "37", "37.5", "38"],
    jp: ["18", "18.5", "19", "19.5", "20", "20.5", "21", "21.5", "22", "22.5", "23", "23.5", "24", "24.5", "25"],
  },
  bounds: { foot_length: mm(182.5, 186.8, 191, 195.2, 199.5, 203.7, 207.9, 212.2, 216.4, 220.6, 224.8, 229.1, 233.3, 237.5, 241.8) },
  points: true,
  scopes: [{ group: "footwear", variant: `${name} Youth Shoes`, leaves: shoeLeaves(dept) }],
  notes: [NOTE, "The youth chart has no boys/girls split, so it serves every kids department. Toddler sizes have no chart."],
});

const KIDS: [PersonaDepartmentId, Audience, string][] = [
  ["kids-girls", "girls", "Girls"],
  ["kids-boys", "boys", "Boys"],
  ["kids-unisex", "kids", "Kids"],
];
const DEPTS: PersonaDepartmentId[] = ["women", "men", "kids-girls", "kids-boys", "kids-unisex"];

export const TOMS: BrandSeed = {
  brandKey: BRAND,
  brandName: "TOMS",
  charts: [WOMEN, MEN, ...KIDS.map(youth)].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "The size charts are printed for women's, men's and youth's shoes; no unisex chart." }],
    gaps: [
      { leaves: DEPTS.flatMap((dept) => leafKeysFor(dept, "footwear").filter((leaf) => leaf.endsWith(":sock"))), reason: "No sock table is published." },
      { leaves: DEPTS.flatMap((dept) => [...leafKeysFor(dept, "top"), ...leafKeysFor(dept, "bottom"), ...leafKeysFor(dept, "full-body"), ...leafKeysFor(dept, "outerwear")]), reason: "TOMS publishes shoe size charts only; no clothing table." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: P + "womens-alpargata-mary-jane-dark-burgundy-premium-velvet-10023597", result: "Size Chart - Women's Shoes: US 5-12 with foot length mm/in, UK, EU, JP." },
    { url: P + "mens-alp-fwd-dune-recycled-cotton-10023176", result: "Size Chart - Men's Shoes: US 7-14." },
    { url: P + "alpargata-classic-kids-shoe-pink-quartz-floral-10023410", result: "Size Chart - Youth's Shoes: US 12-6." },
    { url: P + "alpargata-classic-toddler-shoe-pink-quartz-floral-10023419", result: "No size chart on the toddler product page." },
  ],
};
