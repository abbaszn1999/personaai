import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Wrangler (US), transcribed from the brand's own size charts page.
 *
 *   https://www.wrangler.com/size-charts.html
 *
 * Captured in a real browser on 2026-12-05. Every table says "All measurements listed in inches" and the
 * page's how-to-measure notes describe body measurements. Sections: Men's (belts, bottoms, knit tops,
 * woven tops, legacy bottoms, EU bottoms, EU tops, sleepwear, socks), Women's (bottoms 00-15, belts,
 * general, t-shirts, plus bottoms, sleepwear, socks), hats, Boys' (bottoms by fit, student bottoms,
 * tops & one-pieces), Girls' (general by fit), Infant & Toddler, and pet tables. Inches are converted at
 * 2.54 cm per inch and pounds at 0.4536 kg.
 */

const BRAND = "wrangler";
const SOURCE_URL = "https://www.wrangler.com/size-charts.html";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-US",
  evidenceLocator: "size charts page tables (capture sha256 prefix 521117b6d8de5388)",
};
const FRACTIONS: Record<string, number> = { "¼": 0.25, "½": 0.5, "¾": 0.75, "⅛": 0.125, "⅜": 0.375, "⅝": 0.625, "⅞": 0.875, "⅕": 0.2 };
const num = (v: string) => {
  const m = v.trim().match(/^(\d+)?([¼½¾⅛⅜⅝⅞⅕])?$/);
  if (!m) throw new Error(`bad cell ${v}`);
  return Number(m[1] ?? 0) + (m[2] ? FRACTIONS[m[2]] : 0);
};
/** Inch cells ("34½-36" or "37½") -> cm, two decimals. */
const inch = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map((v) => Math.round(num(v) * 254) / 100);
    return [lo, hi] as [number, number];
  });
const lbs = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map((v) => Math.round(num(v) * 4.5359237) / 10);
    return [lo, hi] as [number, number];
  });
const base = (sourceTableId: string, title: string, audience: Audience) => ({ brandKey: BRAND, sourceTableId, title, url: SOURCE_URL, audience, verification: VERIFIED });
const INCHES = "Printed in inches; converted at 2.54 cm per inch.";
const noBra = (dept: PersonaDepartmentId) => leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra"));

const MEN_BOTTOMS: OfficialTable = {
  ...base("mens-bottoms", "Men's Bottoms", "mens"),
  sizes: ["27", "28", "29", "30", "31", "32", "33", "34", "35", "36", "37", "38", "39", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58", "60", "62", "64", "66", "68"],
  bounds: {
    waist: inch("27-28", "28-29", "29-30", "30-31", "31-32", "32-33", "33-34", "34-35", "35-36", "36-37", "37-38", "38-39", "39-40", "40-41", "42-43", "44-45", "45-46", "47-48", "49-50", "51-52", "53-54", "55-56", "57-58", "59-60", "61-62", "63-64", "65-66", "67-68"),
    hip: inch("33-34", "34-35", "35-36", "36-37", "37-38", "38-39", "39-40", "40-41", "41-42", "42-43", "43-44", "44-45", "45-46", "46-47", "47-48", "48-49", "49-50", "50-51", "51-52", "52-53", "53-54", "54-55", "55-56", "56-57", "57-58", "58-59", "59-60", "60-61"),
  },
  scopes: [{ group: "bottoms", variant: "Men Bottoms", leaves: leafKeysFor("men", "bottom") }],
  notes: [INCHES, "The Alpha column (XXS-4X) labels only some waist sizes, so it is not stored as an alias. The Legacy and EU bottoms tables are listed as unmodelled."],
};

const MEN_KNIT_TOPS: OfficialTable = {
  ...base("mens-knit-tops", "Men's Knit Tops", "mens"),
  sizes: ["XS", "S", "M", "L", "XL", "2X", "3X", "4X", "5X"],
  bounds: {
    neck: inch("14-14½", "14½-15", "15-15½", "16-16½", "17-17½", "18-18½", "19-19½", "20-20½", "21-21½"),
    chest: inch("34½-36", "36½-38", "38½-40", "41½-43½", "45-47", "49-51", "53-55", "57-59", "61-63"),
    sleeve: inch("32½-33", "33-33½", "33½-34", "34¼-34¾", "35-35½", "35½-36", "36¼-36¾", "37-37¼", "37½-38"),
  },
  scopes: [
    { group: "tops", variant: "Men Tops", leaves: leafKeysFor("men", "top") },
    { group: "outerwear", variant: "Men Outerwear", leaves: leafKeysFor("men", "outerwear") },
  ],
  notes: [INCHES, "The page has no outerwear table; outerwear uses the knit tops table. Woven tops (regular, tall and big), EU tops and sleepwear are listed as unmodelled."],
};

const WOMEN_BOTTOMS: OfficialTable = {
  ...base("womens-bottoms", "Women's Bottoms (00-15)", "womens"),
  sizes: ["00", "0", "1", "3", "5", "7", "9", "11", "13", "15"],
  bounds: {
    waist: inch("23½-24", "24½-25", "25½-26", "26½-27", "27½-28½", "29-30", "30½-31", "31½-32½", "33-34", "34½-35½"),
    hip: inch("33½-34", "34½-35", "35½-36", "36½-37", "37½-38½", "39-40", "40½-41", "41½-42½", "43-44", "44½-45½"),
  },
  scopes: [{ group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom") }],
  notes: [INCHES],
};

const WOMEN_PLUS_BOTTOMS: OfficialTable = {
  ...base("womens-plus-bottoms", "Women's Plus Bottoms", "womens"),
  sizes: ["18W", "20W", "22W", "24W", "26W"],
  bounds: { waist: inch("39½-41", "41½-43", "43½-45", "45½-47½", "47½-49½"), hip: inch("47½-49", "49½-51", "51½-53", "53½-55", "55½-57") },
  scopes: [{ group: "bottoms", variant: "Women Plus Bottoms", leaves: leafKeysFor("women", "bottom") }],
  notes: [INCHES],
};

const WOMEN_TSHIRTS: OfficialTable = {
  ...base("womens-t-shirts", "Women's T-Shirts", "womens"),
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "2X", "3X", "4X", "5X"],
  bounds: {
    neck: inch("13½-14¼", "14¼-15", "15-15¾", "15¾-16½", "16½-17¼", "17¼-18", "18-18¾", "18¾-19½", "19½-20¼", "20¼-21"),
    chest: inch("33½-35½", "35½-37½", "37½-39½", "39½-42½", "42½-46", "46-50", "50-54", "54-58", "58-62", "62-66"),
    sleeve: inch("31¼-31½", "31½-32", "32-32½", "32½-33", "33-33¾", "33¾-34½", "34½-35½", "35½-36½", "36½-37¼", "37¼-38"),
  },
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: noBra("women") },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: [INCHES, "Chest stored as printed. The Women's General table is listed as unmodelled; outerwear uses this table."],
};

const BOYS_BOTTOMS: OfficialTable = {
  ...base("boys-bottoms-regular", "Boys' Bottoms (REGULAR fit)", "boys"),
  sizes: ["2T", "3T", "4", "5", "6", "7", "8", "9", "10", "11", "12", "14", "16", "18", "20"],
  bounds: {
    height: inch("35-37", "38-40", "41-43", "44-46", "46½-48½", "48-51", "51-53", "51-53", "55-58", "56-58", "59-62", "63-66½", "68-71", "69-71", "70-72"),
    weight: lbs("29-31", "31-34", "30-36", "36-41", "40-45", "49-55", "53-65", "60-72", "65-78", "70-87", "77-100", "90-112", "105-125", "116-138", "127-158"),
    waist: inch("17½-19¾", "18-20½", "21½-23", "22-23½", "22½-24", "23-24½", "24-26", "24½-26", "25-28", "25½-26½", "26½-28", "28-29", "29-30½", "30½-32", "32-33½"),
    hip: inch("19¾-21½", "20½-22½", "21-23", "22-24½", "24½-26", "26-27½", "27-28½", "27½-29", "29½-31", "30-31½", "31-33", "33-35", "35-37", "36-38", "37-39"),
  },
  scopes: [{ group: "bottoms", variant: "Boys Bottoms (Regular)", leaves: leafKeysFor("kids-boys", "bottom") }],
  notes: [INCHES, "The table prints SLIM, REGULAR and HUSKY rows per size; the REGULAR rows are stored. Slim and husky are listed as unmodelled."],
};

const BOYS_STUDENT: OfficialTable = {
  ...base("boys-student-bottoms", "Boys' Student Bottoms", "boys"),
  sizes: ["25", "26", "27", "28", "29", "30"],
  bounds: { waist: inch("24-25", "25-26", "26-27", "27-28", "28-29", "29-30"), hip: inch("29-30", "30-31", "32-33", "33-34", "35-36", "36-37") },
  scopes: [{ group: "bottoms", variant: "Boys Student Bottoms", leaves: leafKeysFor("kids-boys", "bottom") }],
  notes: [INCHES],
};

const GIRLS: OfficialTable = {
  ...base("girls-general-regular", "Girls' General (REGULAR fit)", "girls"),
  sizes: ["2T", "3T", "4", "5", "6", "6X", "7", "8", "10", "12", "14", "16", "18", "20"],
  bounds: {
    height: inch("33-35", "35-38", "40-42", "43-44", "46-48", "46-48", "49-51", "51-53", "54-55", "56-58", "56-61", "61-62", "62-63", "62-63"),
    weight: lbs("29-34", "29-34", "34-38", "39-43", "42-48", "47-53", "52-58", "61-68", "71-87", "85-95", "99-110", "109-120", "120-140", "140-180"),
    chest: inch("20½-21", "20½-21", "22-23", "22-23", "24-26", "24-26", "24-26", "27-28½", "27-28½", "30-31½", "30-31½", "33½-35½", "33½-35½", "37½"),
    waist: inch("20-22", "20-22", "21½-22½", "22-23", "22½-23½", "23-23½", "23½-24¼", "23½-25", "24¼-26", "25-28", "26-30", "28-32", "30-32", "32-34"),
    hip: inch("21-22", "21-22", "22-24", "23-25", "24-25¾", "25-27½", "25¾-28½", "27½-30", "28½-32", "30-34", "32-36", "34-38", "35¾-37¾", "37¾-39¾"),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Girls Tops (Regular)", leaves: noBra("kids-girls") },
    { group: "bottoms", variant: "Girls Bottoms (Regular)", leaves: leafKeysFor("kids-girls", "bottom") },
    { group: "dresses", variant: "Girls Full-body (Regular)", leaves: leafKeysFor("kids-girls", "full-body") },
    { group: "outerwear", variant: "Girls Outerwear (Regular)", leaves: leafKeysFor("kids-girls", "outerwear") },
  ],
  notes: [
    INCHES,
    "The table prints REGULAR and SLIM rows per size; REGULAR is stored. 6X waist prints '23 23½' (no dash), read as 23-23½. Size 20 chest prints one value (37½). Neck and sleeve are printed too; neck is not stored for the shared kids chart, sleeve is omitted.",
  ],
};

const infant = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  ...base(`infant-toddler-${dept}`, "Infant & Toddler", audience),
  sizes: ["0-3 Months", "3-6 Months", "6-9 Months", "12 Months", "18 Months", "24 Months/2T", "3T", "4T"],
  bounds: {
    height: inch("20½-24", "24-27", "27-29", "29-30½", "30½-33", "33-35", "35-38", "38-41"),
    weight: lbs("8-12½", "12½-16½", "16½-20½", "20½-24½", "24½-27½", "29-31", "31-34", "34-38"),
  },
  scopes: [
    { group: "tops", variant: `${name} Infant & Toddler Tops`, leaves: noBra(dept) },
    { group: "bottoms", variant: `${name} Infant & Toddler Bottoms`, leaves: leafKeysFor(dept, "bottom") },
    { group: "dresses", variant: `${name} Infant & Toddler Full-body`, leaves: leafKeysFor(dept, "full-body") },
  ],
  notes: [INCHES + " Weight (printed 'IBS') converted at 0.4536 kg per pound.", "No boys/girls split, so it serves every kids department."],
});

const KIDS: [PersonaDepartmentId, Audience, string][] = [
  ["kids-girls", "girls", "Girls"],
  ["kids-boys", "boys", "Boys"],
  ["kids-unisex", "kids", "Kids"],
];

const um = (sourceTableId: string, sourceTitle: string, audience: Audience, sizingCategory: "tops" | "bottoms" | "dresses", primary: string[], reason: string) => ({
  sourceTableId,
  sourceTitle,
  sourceUrl: SOURCE_URL,
  audience,
  sizingCategory,
  applicability: {},
  decidingMeasurements: [],
  coversLeaves: [],
  expectedLabels: { primary },
  verification: VERIFIED,
  state: "unsupported" as const,
  reason,
});

const ALL: PersonaDepartmentId[] = ["women", "men", "kids-girls", "kids-boys", "kids-unisex"];

export const WRANGLER: BrandSeed = {
  brandKey: BRAND,
  brandName: "Wrangler",
  charts: [MEN_BOTTOMS, MEN_KNIT_TOPS, WOMEN_BOTTOMS, WOMEN_PLUS_BOTTOMS, WOMEN_TSHIRTS, BOYS_BOTTOMS, BOYS_STUDENT, GIRLS, ...KIDS.map(infant)].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "The size charts are split into men's, women's, boys', girls' and infant; no unisex table." }],
    gaps: [
      { leaves: ["women:top:bra", "kids-girls:top:bra"], reason: "Persona does not carry lingerie." },
      { leaves: [...leafKeysFor("men", "full-body"), ...leafKeysFor("women", "full-body")], reason: "No adult full-body table on the size charts page." },
      { leaves: ALL.flatMap((dept) => leafKeysFor(dept, "footwear")), reason: "The page has sock-to-shoe-size tables only; no footwear table." },
      { leaves: leafKeysFor("kids-boys", "outerwear"), reason: "No boys' outerwear table; Boys' Tops & One-Pieces is not usable as printed (see unmodelled table)." },
      { leaves: [...leafKeysFor("kids-unisex", "outerwear")], reason: "The only kids-unisex table is Infant & Toddler, which covers tops, bottoms and one-pieces." },
    ],
  },
  unmodelledTables: [
    um("mens-woven-tops", "Men's Woven Tops", "mens", "tops", ["XXS", "XS", "S", "M", "L", "XL", "XXL", "MT", "LT", "XLT", "2XT", "3XT", "1X", "2X", "3X", "4X", "5X", "6X"], "Regular, tall and big rows in one table conflict with the knit tops chart on the same leaves (e.g. 2X chest 53-55 vs knit 49-51); kept out rather than guessing which product line uses which."),
    um("mens-legacy-bottoms", "Men's Legacy Bottoms", "mens", "bottoms", ["27", "28", "29", "30", "31", "32", "33", "34", "35", "36", "37", "38", "39", "40", "42", "44", "46", "48", "50", "52", "54", "56"], "Same waist labels as Men's Bottoms with waist one inch lower; the page does not say which products use it."),
    um("mens-eu-bottoms", "Men's EU Bottoms", "mens", "bottoms", ["22", "23", "24", "25", "26", "27", "28", "29", "30", "31", "32", "33", "34", "35", "36", "37", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58", "60"], "EU-line table sharing labels with Men's Bottoms; product applicability unknown."),
    um("mens-eu-tops", "Men's EU Tops", "mens", "tops", ["XXXS", "XXS", "XS", "S", "M", "L", "XL", "2X", "3X", "4X", "5X", "6X"], "EU-line tops sharing labels with knit tops; product applicability unknown. 3X chest prints '50½-52⅕'."),
    um("mens-sleepwear", "Men's Sleepwear", "mens", "tops", ["S", "M", "L", "XL", "XXL"], "One chest and waist value per size, different from the knit tops chart on shared labels."),
    um("womens-general", "Women's General", "womens", "tops", ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"], "Header has 7 columns but rows print 10 cells (size, numeric sizes, chest, neck, ...); columns cannot be aligned without guessing."),
    um("womens-sleepwear", "Women's Sleepwear", "womens", "tops", ["XS", "S", "M", "L", "XL"], "Conflicts with the women's t-shirt chest values on shared labels; product applicability unknown."),
    um("boys-bottoms-slim-husky", "Boys' Bottoms (SLIM and HUSKY rows)", "boys", "bottoms", ["4", "5", "6", "7", "8", "9", "10", "11", "12", "14", "16", "18", "20"], "Fit variants sharing labels with the regular rows; no fit qualifier is available to separate them."),
    um("boys-tops-onepiece", "Boys' Tops & One-Pieces", "boys", "tops", ["2T", "3T", "4", "5", "6", "7", "8", "9", "10", "11", "12", "14", "16", "18", "20"], "Rows repeat 2-3 times per size with no fit column and different waist/hip/height (8 prints height '59-51'), so no row can be chosen per size."),
    um("girls-general-slim", "Girls' General (SLIM rows)", "girls", "dresses", ["4", "5", "6", "6X", "7", "8", "10", "12", "14", "16", "18", "20"], "Slim fit rows sharing labels with the regular rows."),
  ],
  sourcesChecked: [{ url: SOURCE_URL, result: "Men's, women's, boys', girls', infant & toddler, hat, belt, sock and pet tables (inches)." }],
};
