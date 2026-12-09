import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Diadora, transcribed from the brand's own size charts page (Men / Women / Kids tabs).
 *
 *   https://www.diadora.com/en/gb/sizechart
 *
 * Captured in a real browser on 2026-12-05. Apparel tables print body measurements as "88 | 92" ranges
 * in cm (with a parallel inch table); shoe tables are keyed on foot length in mm.
 */

const BRAND = "diadora";
const SOURCE_URL = "https://www.diadora.com/en/gb/sizechart";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "size chart page tables, Men/Women/Kids tabs, cm view (capture sha256 prefix 4a13b3836ea11202)",
};
const r = (...cells: string[]): SeedBound[] =>
  cells.map((c) => {
    const [lo, hi = lo] = c.split("/").map(Number);
    return [lo, hi] as [number, number];
  });
const mm = (...v: number[]) => exact(v.map((x) => x / 10));
const base = (sourceTableId: string, title: string, audience: Audience) => ({ brandKey: BRAND, sourceTableId, title, url: SOURCE_URL, audience, verification: VERIFIED });
const noBra = (dept: PersonaDepartmentId) => leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra"));
const shoes = (dept: PersonaDepartmentId) => leafKeysFor(dept, "footwear").filter((leaf) => !leaf.endsWith(":sock"));
const EU_NOTE = "The Size (EU) row prints a pair per size (e.g. 42 | 44) with overlapping ends between neighbours, so it is not stored as an alias.";

const MEN_APPAREL: OfficialTable = {
  ...base("men-apparel", "Men's apparel size chart", "mens"),
  sizes: ["S", "M", "L", "XL", "XXL", "XXXL"],
  bounds: {
    chest: r("88/92", "92/96", "96/102", "102/110", "110/116", "116/120"),
    waist: r("76/80", "80/84", "84/92", "92/100", "100/106", "106/112"),
    hip: r("92/96", "96/100", "100/106", "106/114", "114/120", "120/124"),
  },
  scopes: [
    { group: "tops", variant: "Men Tops", leaves: leafKeysFor("men", "top") },
    { group: "outerwear", variant: "Men Outerwear", leaves: leafKeysFor("men", "outerwear") },
  ],
  notes: [EU_NOTE],
};

const MEN_TROUSERS: OfficialTable = {
  ...base("men-trousers", "Men's trousers size chart", "mens"),
  sizes: ["S", "M", "L", "XL", "XXL", "XXXL"],
  bounds: {
    waist: r("76/80", "80/84", "84/92", "92/100", "100/106", "106/112"),
    hip: r("92/96", "96/100", "100/106", "106/114", "114/120", "120/124"),
    inseam: r("80/81", "82/83", "84/85", "86/87", "88/89", "90/91"),
  },
  scopes: [{ group: "bottoms", variant: "Men Bottoms", leaves: leafKeysFor("men", "bottom") }],
  notes: [EU_NOTE],
};

const WOMEN_APPAREL: OfficialTable = {
  ...base("women-apparel", "Women's apparel size chart", "womens"),
  sizes: ["XS", "S", "M", "L", "XL", "XXL"],
  bounds: {
    chest: r("72/78", "78/84", "84/92", "92/96", "96/100", "100/104"),
    waist: r("60/64", "64/72", "72/78", "78/84", "84/88", "88/96"),
    hip: r("84/88", "88/96", "96/102", "102/108", "108/112", "112/116"),
  },
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: noBra("women") },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
    { group: "dresses", variant: "Women Full-body", leaves: leafKeysFor("women", "full-body") },
  ],
  notes: [EU_NOTE],
};

const WOMEN_TROUSERS: OfficialTable = {
  ...base("women-trousers", "Women's trousers size chart", "womens"),
  sizes: ["XS", "S", "M", "L", "XL", "XXL"],
  bounds: {
    waist: r("60/64", "64/72", "72/78", "78/84", "84/88", "88/96"),
    hip: r("84/88", "88/96", "96/102", "102/108", "108/112", "112/116"),
    inseam: r("79/81", "81.5/82.5", "82.5/83.5", "83.5/84.5", "84.5/85.5", "85.5/86.5"),
  },
  scopes: [{ group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom") }],
  notes: [EU_NOTE],
};

const kidsApparel = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  ...base(`kids-apparel-${dept}`, "Kids' apparel size chart", audience),
  sizes: ["XS", "S", "M", "L", "XL", "XXL"],
  aliases: { numeric: ["4 years", "6 years", "8 years", "10 years", "12 years", "14 years"] },
  bounds: {
    height: r("101/106", "107/118", "119/130", "131/140", "141/152", "153/162"),
    chest: r("55/57", "59/60", "63/68", "70/74", "75/80", "81/86"),
    waist: r("54/55", "56/58", "57.5/61", "61/65", "65/69.5", "70/74"),
    hip: r("58/63", "63/68", "66/72", "73/79", "80/85", "89/91"),
  },
  scopes: [
    { group: "tops", variant: `${name} Tops`, leaves: noBra(dept) },
    { group: "bottoms", variant: `${name} Bottoms`, leaves: leafKeysFor(dept, "bottom") },
    { group: "outerwear", variant: `${name} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
  ],
  notes: ["The Size (EU) row prints ages (4 years ... 14 years), stored as a numeric alias.", "No boys/girls split, so it serves every kids department."],
});

// Adult shoe tables: labels are EU; foot length, EU, UK and JP are identical on the Lifestyle and the
// Running/Tennis/Football tables, only the US columns shift by half a size.
const ADULT_EU = ["35", "35.5", "36", "36.5", "37", "38", "38.5", "39", "40", "40.5", "41", "42", "42.5", "43", "44", "44.5", "45", "45.5", "46", "47", "47.5", "48", "49", "49.5"];
const ADULT_UK = ["2.5", "3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13", null, null];
const ADULT_JP = ["21", "21.5", "22", "22.5", "23", "23.5", "24", "24.5", "25", "25.5", "26", "26.5", "27", "27.5", "28", "28.5", "29", "29.5", "30", "30.5", "31", "31.5", "32", "32.5"];
const ADULT_MM = [210, 215, 220, 225, 230, 235, 240, 245, 250, 255, 260, 265, 270, 275, 280, 285, 290, 295, 300, 305, 310, 315, 320, 325];
const SHOE_NOTE = "Labels are the EU column; the Lifestyle and Running/Tennis/Football tables share foot length, EU, UK and JP and differ only in the US columns, which are not stored.";

const MEN_SHOES: OfficialTable = {
  ...base("men-unisex-shoes", "Size chart - Men & Unisex - Lifestyle sneakers", "mens"),
  sizes: ADULT_EU,
  aliases: { jp: ADULT_JP },
  bounds: { foot_length: mm(...ADULT_MM) },
  points: true,
  scopes: [{ group: "footwear", variant: "Men Shoes", leaves: shoes("men") }],
  notes: [SHOE_NOTE, "UK is blank for 49 and 49.5, so UK is not stored on this table."],
};
const UNISEX_SHOES: OfficialTable = { ...MEN_SHOES, sourceTableId: "unisex-shoes", audience: "unisex", scopes: [{ group: "footwear", variant: "Unisex Shoes", leaves: shoes("unisex") }] };

const WOMEN_SHOES: OfficialTable = {
  ...base("women-shoes", "Size chart - Women - Lifestyle sneakers", "womens"),
  sizes: ADULT_EU.slice(0, 15),
  aliases: { uk: ADULT_UK.slice(0, 15), jp: ADULT_JP.slice(0, 15) },
  bounds: { foot_length: mm(...ADULT_MM.slice(0, 15)) },
  points: true,
  scopes: [{ group: "footwear", variant: "Women Shoes", leaves: shoes("women") }],
  notes: [SHOE_NOTE, "The JP cell of the 280 mm row prints '280'; stored as 28."],
};

const KIDS_EU = ["20", "20.5", "21", "22", "22.5", "23", "23.5", "24", "24.5", "25", "26", "26.5", "27", "28", "28.5", "29", "29.5", "30", "31", "31.5", "32", "33", "33.5", "34", "35", "35.5", "36", "36.5", "37", "38", "38.5", "39"];
const kidsShoes = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  ...base(`kids-shoes-${dept}`, "Size chart - Kids - Lifestyle sneakers", audience),
  sizes: KIDS_EU,
  aliases: {
    uk: ["3.5C", "4C", "4.5C", "5C", "5.5C", "6C", "6.5C", "7C", "7.5C", "8C", "8.5C", "9C", "9.5C", "10C", "10.5C", "11C", "11.5C", "12C", "12.5C", "13C", "13.5C", "1", "1.5", "2", "2.5", "3", "3.5", "4", "4.5", "5", "5.5", "6"],
    us: ["4C", "4.5C", "5C", "5.5C", "6C", "6.5C", "7C", "7.5C", "8C", "8.5C", "9C", "9.5C", "10C", "10.5C", "11C", "11.5C", "12C", "12.5C", "13C", "13.5C", "1", "1.5", "2", "2.5", "3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5"],
  },
  bounds: { foot_length: mm(110, 115, 120, 125, 127.5, 130, 132.5, 135, 137.5, 140, 145, 150, 155, 160, 162.5, 165, 167.5, 170, 175, 180, 190, 195, 200, 205, 210, 215, 220, 225, 230, 235, 240, 245) },
  points: true,
  scopes: [{ group: "footwear", variant: `${name} Shoes`, leaves: shoes(dept) }],
  notes: ["Labels are the EU column. The Kids Lifestyle and Running/Tennis/Football/Soccer tables are identical. JP leaves some rows blank, so it is not stored.", "No boys/girls split, so it serves every kids department."],
});

const KIDS: [PersonaDepartmentId, Audience, string][] = [
  ["kids-girls", "girls", "Girls"],
  ["kids-boys", "boys", "Boys"],
  ["kids-unisex", "kids", "Kids"],
];
const ALL: PersonaDepartmentId[] = ["women", "men", "unisex", "kids-girls", "kids-boys", "kids-unisex"];

export const DIADORA: BrandSeed = {
  brandKey: BRAND,
  brandName: "Diadora",
  charts: [MEN_APPAREL, MEN_TROUSERS, WOMEN_APPAREL, WOMEN_TROUSERS, ...KIDS.map(kidsApparel), MEN_SHOES, UNISEX_SHOES, WOMEN_SHOES, ...KIDS.map(kidsShoes)].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [],
    gaps: [
      { leaves: ["women:top:bra", "kids-girls:top:bra"], reason: "Persona does not carry lingerie." },
      { leaves: [...leafKeysFor("men", "full-body"), ...KIDS.flatMap(([dept]) => leafKeysFor(dept, "full-body"))], reason: "No men's or kids' full-body table." },
      { leaves: [...leafKeysFor("unisex", "top"), ...leafKeysFor("unisex", "bottom"), ...leafKeysFor("unisex", "full-body"), ...leafKeysFor("unisex", "outerwear")], reason: "Apparel tables are men's, women's and kids' only; 'Unisex' appears only on the shoe table." },
      { leaves: ALL.flatMap((dept) => leafKeysFor(dept, "footwear").filter((leaf) => leaf.endsWith(":sock"))), reason: "The size charts have no sock table." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: SOURCE_URL, result: "Men, Women and Kids tabs: apparel and trousers (cm/in), alpha conversion, Lifestyle and Running/Tennis/Football shoe tables (foot length mm)." }],
};
