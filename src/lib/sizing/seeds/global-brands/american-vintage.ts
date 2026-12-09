import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * American Vintage, transcribed from the brand's own size guide pages (Women / Men / Kids / Unisex tabs).
 *
 *   https://www.americanvintage-store.com/en/women-size-guide/
 *   https://www.americanvintage-store.com/en/men-size-guide/
 *
 * Captured in a real browser on 2026-12-05. Body measurements in cm printed as "69/74" ranges.
 */

const BRAND = "american_vintage";
const SOURCE_URL = "https://www.americanvintage-store.com/en/women-size-guide/";
const MEN_URL = "https://www.americanvintage-store.com/en/men-size-guide/";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en",
  evidenceLocator: "size guide page tables, Women/Men/Kids/Unisex tabs (capture sha256 prefix 555b70543d06b3dc / 56f16d1f1a30bbfd)",
};
const r = (...cells: string[]): SeedBound[] =>
  cells.map((c) => {
    const [lo, hi = lo] = c.split("/").map(Number);
    return [lo, hi] as [number, number];
  });
const base = (sourceTableId: string, title: string, audience: Audience, url = SOURCE_URL) => ({ brandKey: BRAND, sourceTableId, title, url, audience, verification: VERIFIED });
const noBra = (dept: PersonaDepartmentId) => leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra"));
const noJean = (dept: PersonaDepartmentId) => leafKeysFor(dept, "bottom").filter((leaf) => !leaf.endsWith(":jean"));

const WOMEN: OfficialTable = {
  ...base("women", "Women", "womens"),
  sizes: ["XXS", "XS", "S", "M", "L"],
  aliases: { eu: ["32", "34", "36", "38", "40"], it: ["36", "38", "40", "42", "44"], us: ["2", "4", "6", "8", "10"], uk: ["6", "8", "10", "12", "14"] },
  bounds: {
    shoulder: r("32/33", "34/35", "36/37", "38/39", "40/41"),
    chest: r("69/74", "75/80", "81/86", "87/92", "93/98"),
    waist: r("51/56", "57/62", "63/68", "69/74", "75/80"),
    hip: r("80/85", "86/91", "92/97", "98/103", "104/109"),
  },
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: noBra("women") },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
    { group: "dresses", variant: "Women Full-body", leaves: leafKeysFor("women", "full-body") },
    { group: "bottoms", variant: "Women Bottoms", leaves: noJean("women") },
  ],
  notes: ["A second label row prints the combined sizes XS/S and M/L under the columns; those are not stored as labels."],
};

const WOMEN_JEANS: OfficialTable = {
  ...base("women-jeans", "Women's Jeans", "womens"),
  sizes: ["24", "25", "26", "27", "28", "29", "30"],
  aliases: { eu: ["34", "34/36", "36", "36/38", "38", "38/40", "40"], it: ["38", "38/40", "40", "40/42", "42", "42/44", "44"] },
  bounds: { waist: r("57/62", "59/64", "63/68", "65/70", "69/74", "71/76", "75/80"), hip: r("86/91", "88/93", "92/97", "94/99", "98/103", "100/105", "104/109") },
  scopes: [{ group: "bottoms", variant: "Women Jeans", leaves: ["women:bottom:jean"] }],
  notes: ["US and UK rows repeat the AMV waist label, so they are not stored."],
};

const MEN: OfficialTable = {
  ...base("men", "Men", "mens", MEN_URL),
  sizes: ["XS", "S", "M", "L", "XL", "XXL"],
  aliases: { eu: ["36", "40", "42", "44", "46", "48"], it: ["44", "46", "48", "50", "52", "54"], us: ["28", "30", "32", "34", "36", "38"], uk: ["8", "10", "12", "14", "16", "18"] },
  bounds: {
    shoulder: r("42", "43", "44", "45", "46", "47"),
    chest: r("87/90", "91/94", "95/98", "99/102", "103/106", "107/110"),
    waist: r("74/77", "78/81", "82/85", "86/89", "90/93", "94/97"),
    hip: r("89/92", "93/96", "97/100", "101/104", "105/108", "109/112"),
  },
  scopes: [
    { group: "tops", variant: "Men Tops", leaves: leafKeysFor("men", "top") },
    { group: "outerwear", variant: "Men Outerwear", leaves: leafKeysFor("men", "outerwear") },
    { group: "bottoms", variant: "Men Bottoms", leaves: noJean("men") },
  ],
  notes: ["Aliases stored as printed (EU 36 then 40; UK 8-18). Extra label rows (S, M/L, XL and S/M, L/XL) printed under the columns are not stored."],
};

const MEN_JEANS: OfficialTable = {
  ...base("men-jeans", "Men's Jeans", "mens", MEN_URL),
  sizes: ["28", "29", "30", "31", "32", "33", "34", "36"],
  aliases: { eu: ["38", "38/40", "40", "42", "42/44", "44", "46", "48"], it: ["44", "44/46", "46", "48", "48/50", "50", "52", "54"] },
  bounds: { waist: r("74/77", "76/79", "78/81", "82/85", "84/87", "86/89", "90/93", "94/97"), hip: r("89/92", "91/94", "93/96", "97/100", "99/102", "101/104", "105/108", "109/112") },
  scopes: [{ group: "bottoms", variant: "Men Jeans", leaves: ["men:bottom:jean"] }],
  notes: ["US and UK rows repeat the AMV waist label, so they are not stored."],
};

const kids = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  ...base(`kids-${dept}`, "Kids", audience),
  sizes: ["3Y", "5Y", "7Y", "9Y", "11Y", "13Y"],
  aliases: { eu: ["98", "110", "122", "134", "146", "158"] },
  bounds: {
    height: r("86/98", "104/110", "116/122", "128/134", "140/146", "152/158"),
    chest: r("55", "59", "63", "67", "72", "77"),
    hip: r("59", "63", "67", "71", "75", "81"),
  },
  points: true,
  scopes: [
    { group: "tops", variant: `${name} Tops`, leaves: noBra(dept) },
    { group: "bottoms", variant: `${name} Bottoms`, leaves: leafKeysFor(dept, "bottom") },
    { group: "dresses", variant: `${name} Full-body`, leaves: leafKeysFor(dept, "full-body") },
    { group: "outerwear", variant: `${name} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
  ],
  notes: [
    "The Kids tab has no girls/boys split, so it serves every kids department.",
    "Between Chest and Hips the table prints a second 'Height (cm)' row (51-66), evidently a mislabelled waist; it is not stored.",
  ],
});

const KIDS: [PersonaDepartmentId, Audience, string][] = [
  ["kids-girls", "girls", "Girls"],
  ["kids-boys", "boys", "Boys"],
  ["kids-unisex", "kids", "Kids"],
];
const ALL: PersonaDepartmentId[] = ["women", "men", "kids-girls", "kids-boys", "kids-unisex"];

export const AMERICAN_VINTAGE: BrandSeed = {
  brandKey: BRAND,
  brandName: "American Vintage",
  charts: [WOMEN, WOMEN_JEANS, MEN, MEN_JEANS, ...KIDS.map(kids)].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "The Unisex tab prints two unlabelled size series side by side (XS, S/M, L/XL, XXL and S, M/L, XL) with conflicting aliases (US 8/32); not usable as printed." }],
    gaps: [
      { leaves: ["women:top:bra", "kids-girls:top:bra"], reason: "Persona does not carry lingerie." },
      { leaves: leafKeysFor("men", "full-body"), reason: "The men's guide has no full-body table." },
      { leaves: ALL.flatMap((dept) => leafKeysFor(dept, "footwear")), reason: "No footwear table; the kids tab maps socks to shoe size ranges only." },
    ],
  },
  unmodelledTables: [
    {
      sourceTableId: "unisex",
      sourceTitle: "Unisex",
      sourceUrl: SOURCE_URL,
      audience: "unisex",
      sizingCategory: "tops",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: { primary: ["XS", "S/M", "L/XL", "XXL", "S", "M/L", "XL"] },
      verification: VERIFIED,
      state: "unsupported" as const,
      reason: "Two size series in one header without a heading for either; US row prints '8/32'.",
    },
  ],
  sourcesChecked: [
    { url: SOURCE_URL, result: "Women, Women's Jeans, Men, Men's Jeans, Kids and Unisex tables (cm)." },
    { url: MEN_URL, result: "Same tabbed guide opened on Men." },
    { url: "https://www.americanvintage-store.com/en/denim-fit-women.html/", result: "Denim fit names only (linked, not a size table)." },
  ],
};
