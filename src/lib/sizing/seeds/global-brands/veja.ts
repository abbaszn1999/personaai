import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * VEJA (footwear), transcribed from the brand's own size guide page.
 *
 *   https://www.veja-store.com/en_gb/sizeguide
 *
 * Captured in a real browser on 2026-12-05. The page prints one table per model (Adult: Cateyes, GT,
 * Jitsu, Esplar, Venturi, Salar, Sandals, A.R.M.D., Panenka, Volley, V-10, V-12, Urca, V-15, Atlas,
 * Campo, V-90, Recife, Wata, Paulistana, Rio Branco, SDU, Dekkan, V-95, Minotaur ...; Running: Condor,
 * Condor 3 Advanced/Off Road, Harpie Trail, Impala, Marlin, Fitz Roy; Kids: Mini Etna and the K range),
 * columns UK | EU | US | JP | Length (CM), where length is "an estimate of the length of your foot".
 * All adult lifestyle tables give the same foot length per EU size (each model lists a subset of sizes);
 * the running tables use a different, consistent mapping. One chart each is stored, labelled by EU.
 */

const BRAND = "veja";
const SOURCE_URL = "https://www.veja-store.com/en_gb/sizeguide";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "size guide page per-model tables, CM view (capture sha256 prefix 1370210d12509748)",
};
const base = (sourceTableId: string, title: string, audience: Audience) => ({ brandKey: BRAND, sourceTableId, title, url: SOURCE_URL, audience, verification: VERIFIED });
const shoes = (dept: PersonaDepartmentId) => leafKeysFor(dept, "footwear").filter((leaf) => !leaf.endsWith(":sock"));
const SCALES = "UK, US and JP print combined women/men cells (e.g. W6/M5.5) on some rows, so only the EU label is stored. Per-model 'runs small/large' advice is not stored.";

const ADULT: [PersonaDepartmentId, Audience, string][] = [
  ["women", "womens", "Women"],
  ["men", "mens", "Men"],
  ["unisex", "unisex", "Unisex"],
];

const lifestyle = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  ...base(`adult-${dept}`, "Size guide - Adult (V-90 table, the fullest size run)", audience),
  sizes: ["35", "36", "37", "37.5", "38", "38.5", "39", "40", "41", "42", "42.5", "43", "43.5", "44", "45", "46", "47", "48", "49", "50"],
  bounds: { foot_length: exact([22, 22.6, 23.3, 23.7, 24, 24.3, 24.6, 25.3, 26, 26.6, 27, 27.3, 27.7, 28, 28.6, 29.3, 30, 30.6, 31.3, 32]) },
  points: true,
  scopes: [{ group: "footwear", variant: `${name} Shoes`, leaves: shoes(dept) }],
  notes: ["The V-90 table carries every adult size; the other lifestyle model tables print the same length per EU size on a subset of sizes.", SCALES],
});

const running = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  ...base(`running-${dept}`, "Size guide - Running (Condor table)", audience),
  sizes: ["36", "37", "38", "38.5", "39", "39.5", "40", "40.5", "41", "42", "43", "43.5", "44", "44.5", "45", "46", "47", "48", "49", "50"],
  bounds: { foot_length: exact([22.8, 23.2, 24, 24.4, 24.9, 25.3, 25.7, 26, 26.2, 27, 27.4, 27.9, 28.3, 28.7, 29.1, 29.6, 30, 30.6, 31.3, 31.9]) },
  points: true,
  applicability: { productLine: "Running" },
  scopes: [{ group: "footwear", variant: `${name} Running Shoes`, leaves: [`${dept}:footwear:sneaker`] }],
  notes: ["Condor, Condor 3 Advanced, Condor 3 Off Road, Harpie Trail, Impala, Marlin and Fitz Roy print the same lengths (Impala/Marlin stop at 48).", SCALES],
});

const KIDS: [PersonaDepartmentId, Audience, string][] = [
  ["kids-girls", "girls", "Girls"],
  ["kids-boys", "boys", "Boys"],
  ["kids-unisex", "kids", "Kids"],
];
const kids = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  ...base(`kids-${dept}`, "Size guide - Kids (K: Babies, Toddlers & Children)", audience),
  sizes: ["21", "22", "23", "24", "25", "26", "27", "28", "29", "30", "31", "32", "33", "34", "35", "36", "37", "38", "39"],
  aliases: {
    uk: ["4.5K", "5.5K", "6.5K", "7.5K", "8K", "9K", "9.5K", "10.5K", "11.5K", "12K", "13K", "13.5K", "1.5", "2.5", "3", "4", "5", "5.5", "6"],
    us: ["5", "6", "7", "8", "8.5", "9.5", "10", "11", "12", "12.5", "13.5", "1", "2", "3", "4", "5", "6", "6.5", "7"],
    jp: ["11", "12", "13", "13.5", "14", "15", "16", "17", "17.5", "18", "19", "20", "21", "21.5", "22", "23", "24", "24.5", "25"],
  },
  bounds: { foot_length: exact([12.6, 13.3, 14, 14.6, 15.3, 16, 16.6, 17.3, 18, 18.6, 19.3, 20, 20.6, 21.3, 22, 22.6, 23.3, 24, 24.6]) },
  points: true,
  scopes: [{ group: "footwear", variant: `${name} Shoes`, leaves: shoes(dept) }],
  notes: ["Labels are EU. The K-range tables share these lengths (some stop at 35); Mini Etna starts at 22. No boys/girls split, so it serves every kids department."],
});

const ALL: PersonaDepartmentId[] = ["women", "men", "unisex", "kids-girls", "kids-boys", "kids-unisex"];

export const VEJA: BrandSeed = {
  brandKey: BRAND,
  brandName: "VEJA",
  charts: [...ADULT.map(lifestyle), ...ADULT.map(running), ...KIDS.map(kids)].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [],
    gaps: [
      { leaves: ALL.flatMap((dept) => leafKeysFor(dept, "footwear").filter((leaf) => leaf.endsWith(":sock"))), reason: "The size guide has no sock table." },
      { leaves: ALL.flatMap((dept) => [...leafKeysFor(dept, "top"), ...leafKeysFor(dept, "bottom"), ...leafKeysFor(dept, "full-body"), ...leafKeysFor(dept, "outerwear")]), reason: "VEJA's size guide covers footwear only; no clothing table." },
    ],
  },
  unmodelledTables: [
    {
      sourceTableId: "kids-baby-age", sourceTitle: "K: Babies (AGE table)", sourceUrl: SOURCE_URL, audience: "kids", sizingCategory: "footwear", applicability: {}, decidingMeasurements: [], coversLeaves: [],
      expectedLabels: { primary: ["17/18", "19/20"] }, verification: VERIFIED, state: "unsupported" as const,
      reason: "Two baby rows (0-6 and 6-12 months) with paired EU labels that do not fit the kids EU scale.",
    },
  ],
  sourcesChecked: [{ url: SOURCE_URL, result: "43 per-model tables (Adult, Running, Kids) in cm and inches, foot length." }],
};
