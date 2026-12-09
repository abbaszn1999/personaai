import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Kariban (corporate wear), transcribed from the Kariban Brands sizing guide.
 *
 *   https://www.karibanbrands.com/en/sizing-guide
 *
 * Captured in a real browser on 2026-12-05. The page says to take the measurements on the body. Tabs:
 * Men / Unisex (Tops, Trousers & shorts), Ladies (Tops, Trousers & shorts), Kids & Babies (one body
 * table, Boys' chinos, Girls' chinos) and Shoes (EU/UK only). Each table prints in CM and IN; CM is
 * stored.
 */

const BRAND = "kariban";
const SOURCE_URL = "https://www.karibanbrands.com/en/sizing-guide";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "sizing guide page text (capture sha256 prefix 4d44ee95429c2a38)",
};
/** "78/84" or "34,5/36" -> [78, 84]. */
const cm = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("/").map((v) => Number(v.replace(",", ".")));
    return [lo, hi] as [number, number];
  });
const base = (sourceTableId: string, title: string, audience: Audience) => ({ brandKey: BRAND, sourceTableId, title, url: SOURCE_URL, audience, verification: VERIFIED });
const noBra = (dept: PersonaDepartmentId) => leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra"));
const FR_EN = "The page also prints FR and EN sizes (e.g. M = FR 48/50, EN 38/40); neighbouring rows share values (42/44 after 40/42), so they are not stored as aliases.";

const ADULT_UNISEX: [PersonaDepartmentId, Audience, string][] = [
  ["men", "mens", "Men"],
  ["unisex", "unisex", "Unisex"],
];
const KIDS: [PersonaDepartmentId, Audience, string][] = [
  ["kids-girls", "girls", "Girls"],
  ["kids-boys", "boys", "Boys"],
  ["kids-unisex", "kids", "Kids"],
];
const ADULT_SIZES = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL", "6XL", "7XL", "8XL"];
const MEN_WAIST = cm("62/68", "68/74", "74/80", "80/86", "86/91", "91/98", "98/106", "106/113", "113/121", "121/128", "128/136", "136/143", "143/151");

const menTops = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  ...base(`men-unisex-tops-${dept}`, "Men / Unisex: Tops (CM)", audience),
  sizes: ADULT_SIZES,
  bounds: {
    chest: cm("78/84", "84/90", "90/96", "96/102", "102/106", "106/112", "112/118", "118/124", "124/130", "130/136", "136/142", "142/148", "148/154"),
    waist: MEN_WAIST,
    neck: cm("33/34,5", "34,5/36", "36/37,5", "37,5/39", "39/40", "40/41,5", "41,5/43", "43/44,5", "44,5/46", "46/47,5", "47,5/49", "49/50,5", "50,5/52"),
  },
  scopes: [
    { group: "tops", variant: `${name} Tops`, leaves: noBra(dept) },
    { group: "outerwear", variant: `${name} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
  ],
  notes: [FR_EN, "The guide has no separate outerwear table; fleeces, softshells and jackets use the Tops table.", "The tab is headed 'Men / Unisex', so it serves both departments."],
});

const menBottoms = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  ...base(`men-unisex-trousers-${dept}`, "Men / Unisex: Trousers & shorts (CM)", audience),
  sizes: ADULT_SIZES,
  bounds: {
    waist: MEN_WAIST,
    hip: cm("83/88", "88/92", "92/96", "96/99", "99/102", "102/105", "105/108", "108/111", "111/114", "114/117", "117/120", "120/123", "123/126"),
  },
  scopes: [{ group: "bottoms", variant: `${name} Trousers & Shorts`, leaves: leafKeysFor(dept, "bottom") }],
  notes: [FR_EN.replace("M = FR 48/50, EN 38/40", "M = FR 40/42, EN 30/32").replace("42/44 after 40/42", "34/36 after 32/34")],
});

const WOMEN_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL"];
const WOMEN_WAIST = cm("55/62", "62/70", "70/75", "75/82", "82/90", "90/97", "97/105", "105/112", "112/120");
const WOMEN_TOPS: OfficialTable = {
  ...base("ladies-tops", "Ladies: Tops (CM)", "womens"),
  sizes: WOMEN_SIZES,
  bounds: {
    chest: cm("76/82", "82/88", "88/92", "92/98", "98/104", "104/110", "110/116", "116/122", "122/128"),
    waist: WOMEN_WAIST,
    neck: cm("29/30,5", "30,5/32", "32/33", "33/34", "34/35,5", "35,5/37", "37/38", "38/39,5", "39,5/41"),
  },
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: noBra("women") },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: ["'Chest size' is the bust (the page says to measure the breasts at the fullest part).", FR_EN.replace("M = FR 48/50, EN 38/40", "S = FR 34/36, EN 8/10").replace("42/44 after 40/42", "34/36 after 32/34"), "Outerwear uses the Tops table."],
};

const WOMEN_BOTTOMS: OfficialTable = {
  ...base("ladies-trousers", "Ladies: Trousers & shorts (CM)", "womens"),
  sizes: WOMEN_SIZES,
  bounds: { waist: WOMEN_WAIST, hip: cm("84/89", "89/94", "94/98", "98/103", "103/108", "108/114", "114/119", "119/124", "124/129") },
  scopes: [{ group: "bottoms", variant: "Women Trousers & Shorts", leaves: leafKeysFor("women", "bottom") }],
  notes: ["FR and EN sizes are printed as in the Ladies Tops table and are not stored as aliases."],
};

const kidsApparel = (dept: PersonaDepartmentId, name: string) => [
  { group: "tops" as const, variant: `${name} Tops`, leaves: noBra(dept) },
  { group: "bottoms" as const, variant: `${name} Bottoms`, leaves: leafKeysFor(dept, "bottom") },
  { group: "dresses" as const, variant: `${name} Full-body`, leaves: leafKeysFor(dept, "full-body") },
  { group: "outerwear" as const, variant: `${name} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
];

const kids = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  ...base(`kids-${dept}`, "Kids & Babies (CM): 2/4 Y to 12/14 Y", audience),
  sizes: ["2/4 Y", "4/6 Y", "6/8 Y", "8/10 Y", "10/12 Y", "12/14 Y"],
  bounds: {
    height: cm("86/104", "104/116", "116/128", "128/140", "140/152", "152/164"),
    chest: cm("54/58", "58/62", "62/66", "66/70", "70/74", "74/76"),
    waist: cm("46/51", "51/56", "56/61", "61/66", "66/71", "71/76"),
    hip: cm("61,5/65", "65/68,5", "68,5/72", "72/75,5", "75,5/79", "79/82,5"),
  },
  scopes: kidsApparel(dept, `${name} Kids`),
  notes: ["One Kids & Babies table with no boys/girls split, so it serves every kids department. The table's baby columns (3 M to 36 M, height only) are stored as a separate chart because 2/4 Y restarts height at 86 cm."],
});

const baby = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  ...base(`babies-${dept}`, "Kids & Babies (CM): 3 M to 36 M", audience),
  sizes: ["3 M", "6 M", "9 M", "12 M", "18 M", "24 M", "36 M"],
  bounds: { height: exact([59, 68, 71, 74, 80, 86, 98]) },
  points: true,
  scopes: kidsApparel(dept, `${name} Baby`),
  notes: ["Baby columns print height only (chest, waist and hips are '-'). One value per size."],
});

const chinos = (dept: PersonaDepartmentId, audience: Audience, title: string, height: number[], waist: string[], hip: string[]): OfficialTable => ({
  ...base(`${dept}-chinos`, `${title} (CM)`, audience),
  sizes: ["5 Y", "6 Y", "7 Y", "8 Y", "9 Y", "10 Y", "12 Y", "14 Y", "16 Y", "18 Y"],
  aliases: { age: ["5", "6", "7", "8", "9", "10", "12", "14", "16", "18"] },
  bounds: { height: exact(height), waist: cm(...waist), hip: cm(...hip) },
  scopes: [{ group: "bottoms", variant: title, leaves: leafKeysFor(dept, "bottom").filter((leaf) => leaf.endsWith(":trouser")) }],
  notes: ["Height prints one value per size."],
});

const BOYS_CHINOS = chinos(
  "kids-boys",
  "boys",
  "Boys' chinos",
  [110, 116, 122, 128, 134, 140, 152, 164, 176, 178],
  ["52,5/54", "54/55,5", "55,5/56,5", "56,5/58,5", "58,5/60,5", "60,5/63", "63/67", "67/71,5", "71,5/76", "76/80,5"],
  ["59/61,5", "61,5/64", "64/66,5", "66,5/69,5", "69,5/72,5", "72,5/76", "76/82,5", "82,5/89", "89/92", "92/94"],
);
const GIRLS_CHINOS = chinos(
  "kids-girls",
  "girls",
  "Girls' chinos",
  [110, 116, 122, 128, 134, 140, 152, 158, 164, 166],
  ["54/56", "56/58", "58/60", "60/62", "62/64", "64/66,5", "66,5/71", "71/73,5", "73,5/76", "76/79"],
  ["57,5/61", "61/64", "64/67", "67/71", "71/74,5", "74,5/78,5", "78,5/86", "86/90", "90/94", "94/98"],
);

const FOOTWEAR = [...ADULT_UNISEX.map(([d]) => d), "women" as const, ...KIDS.map(([d]) => d)].flatMap((d) => leafKeysFor(d, "footwear"));

export const KARIBAN: BrandSeed = {
  brandKey: BRAND,
  brandName: "Kariban",
  charts: [
    ...ADULT_UNISEX.map(menTops),
    ...ADULT_UNISEX.map(menBottoms),
    WOMEN_TOPS,
    WOMEN_BOTTOMS,
    ...KIDS.map(kids),
    ...KIDS.map(baby),
    BOYS_CHINOS,
    GIRLS_CHINOS,
  ].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [],
    gaps: [
      { leaves: ["women:top:bra", "kids-girls:top:bra"], reason: "Persona does not carry lingerie." },
      { leaves: [...leafKeysFor("men", "full-body"), ...leafKeysFor("unisex", "full-body"), ...leafKeysFor("women", "full-body")], reason: "The adult tabs have tops and trousers tables only; no full-body table." },
      { leaves: FOOTWEAR, reason: "The Shoes tab is an EU/UK conversion only, with no foot length." },
    ],
  },
  unmodelledTables: [
    {
      sourceTableId: "shoes",
      sourceTitle: "Shoes",
      sourceUrl: SOURCE_URL,
      audience: "unisex",
      sizingCategory: "footwear",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: { primary: ["36", "37", "38", "39", "40", "41", "42", "43", "44", "45", "46", "47", "48", "49", "50"] },
      verification: VERIFIED,
      state: "unsupported",
      reason: "EU 36-50 to UK 3.5-15 conversion only; no foot length.",
    },
  ],
  sourcesChecked: [{ url: SOURCE_URL, result: "Men/Unisex tops and trousers XXS-8XL, Ladies tops and trousers XS-5XL, Kids & Babies 3 M-12/14 Y, boys' and girls' chinos 5-18 Y, shoes EU/UK." }],
};
