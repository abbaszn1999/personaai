import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { SizingGroup } from "@/lib/sizing/measurements";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Calvin Klein (Calvin Klein, Calvin Klein Jeans, Calvin Klein Underwear, kids), transcribed from the
 * brand's own UK size guides:
 *
 *   https://www.calvinklein.co.uk/womens-size-guide
 *   https://www.calvinklein.co.uk/mens-size-guide
 *   https://www.calvinklein.co.uk/kids-size-guide
 *   https://www.calvinklein.co.uk/underwear-swimwear-size-guide
 *
 * Captured in a real browser on 2026-12-04 (CM tabs). Several of the guide's own tables are size
 * conversions only (women's tops/dresses and jackets/coats; men's tops, trousers and shorts,
 * jackets/coats); they print no body value, so those garments are recorded as gaps rather than
 * borrowing another table's numbers. Every chart below is a table that prints body measurements.
 */

const BRAND = "calvin_klein";
const URL = {
  women: "https://www.calvinklein.co.uk/womens-size-guide",
  men: "https://www.calvinklein.co.uk/mens-size-guide",
  kids: "https://www.calvinklein.co.uk/kids-size-guide",
  under: "https://www.calvinklein.co.uk/underwear-swimwear-size-guide",
};
const verified = (page: string, sha: string) => ({
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: `${page}, CM tab (capture sha256 prefix ${sha})`,
});
const V = {
  women: verified("Women's size guide", "7c15f9905d1c6f69"),
  men: verified("Men's size guide", "7f7c4eb1daf5a90f"),
  kids: verified("Kids size guide", "e5d9d6fe9d03fd73"),
  under: verified("Underwear & Swimwear size guide", "20558f7ec6c6e1f7"),
};
type Verification = ReturnType<typeof verified>;

/** "72.5 - 75" -> [72.5, 75]; "91" -> [91, 91]. */
const r = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map((part) => Number(part.trim()));
    return [lo, hi] as [number, number];
  });
/** "44 - 46" -> ["44", "46"]; "46" -> "46". */
const pair = (...cells: string[]) =>
  cells.map((cell) => {
    const parts = cell.split("-").map((part) => part.trim());
    return parts.length === 1 ? parts[0] : parts;
  });

const leaves = (dept: PersonaDepartmentId, category: "top" | "bottom" | "full-body" | "outerwear" | "footwear", ...keep: string[]) =>
  leafKeysFor(dept, category).filter((leaf) => keep.includes(leaf.split(":")[2]));
const except = (dept: PersonaDepartmentId, category: "top" | "bottom" | "full-body" | "outerwear" | "footwear", ...drop: string[]) =>
  leafKeysFor(dept, category).filter((leaf) => !drop.includes(leaf.split(":")[2]));

const table = (sourceTableId: string, title: string, url: string, audience: Audience, verification: Verification) => ({
  brandKey: BRAND,
  sourceTableId,
  title,
  url,
  audience,
  verification,
});
const PLUS = { fitClass: "Plus" };
const BIG_TALL = { fitClass: "Big & Tall" };

// ================================================================ women

const W_JEANS: OfficialTable = {
  ...table("women-ck-jeans-bottoms", "Calvin Klein Jeans Bottoms", URL.women, "womens", V.women),
  sizes: ["24", "25", "26", "27", "28", "29", "30", "31", "32", "33", "34"],
  aliases: { us: ["00", "0", "2", "4", "6", "8", "10", "12", "14", "16", "18"] },
  bounds: {
    waist: r("59.7-62.23", "62.23-64.77", "64.77-67.31", "67.31-69.85", "69.85-72.39", "72.39-74.39", "74.39-77.47", "77.47-81.28", "81.28-85.09", "85.09-88.9", "88.9-92.71"),
    hip: r("83.82-86.36", "86.36-88.9", "88.9-91.44", "91.44-93.98", "93.98-96.52", "96.52-99.06", "99.06-101.6", "101.6-105.41", "105.41-109.22", "109.22-113.03", "113.03-116.84"),
    thigh: r("49.21-50.8", "50.8-52.39", "52.39-53.98", "53.98-55.56", "55.56-57.15", "57.15-58.74", "58.74-60.33", "60.33-62.55", "62.55-64.77", "64.77-67", "67-69.22"),
  },
  scopes: [{ group: "bottoms", variant: "Women Jeans", leaves: leaves("women", "bottom", "jean") }],
  notes: [
    "Sizes are the waist size (inches). Waist sizes 35 and 36 are printed with no body values and are not stored.",
    "The 'International' row prints in-between sizes (XXS-XS ...) and the EU/UK/FR/IT rows print '< 32' style cells and blanks; only the complete US row is stored as an alias.",
  ],
};

const W_BOTTOMS: OfficialTable = {
  ...table("women-womenswear-bottoms", "Womenswear Bottoms", URL.women, "womens", V.women),
  sizes: ["XXS", "XS", "S", "M", "L", "XL"],
  aliases: {
    uk: pair("0 - 2", "4 - 6", "8 - 10", "12 - 14", "16 - 18", "20 - 22"),
    it: pair("32 - 34", "36 - 38", "40 - 42", "44 - 46", "46 - 48", "48 - 50"),
    us: pair("000-00", "0 - 2", "4 - 6", "8 - 10", "12 - 14", "16 - 18"),
  },
  bounds: {
    waist: r("59.7-62.23", "64.77-67.31", "69.85-72.39", "74.93-77.47", "80-85.09", "87.63-92.71"),
    hip: r("83.82-86.36", "89-91.44", "94-96.52", "99-101.6", "104.14-109.22", "111.76-119.38"),
    thigh: r("49.21-50.8", "50.8-54", "54-57.15", "57.15-60.33", "60.33-64.77", "64.77-69.22"),
  },
  scopes: [{ group: "bottoms", variant: "Women Trousers, Skirts & Shorts", leaves: leaves("women", "bottom", "trouser", "skirt", "short", "legging") }],
  notes: [
    "Keyed on the 'International' row (XXS ... XL). XXL is printed with no body values and is not stored.",
    "The table's 'SIZE' row (34 ... 46) and FR row disagree with the guide's own conversion table (which puts XXS at EU 28-30) and are not stored.",
  ],
};

const W_PLUS_TOPS: OfficialTable = {
  ...table("women-plus-tops-dresses", "Plus Size Tops And Dresses", URL.women, "womens", V.women),
  sizes: ["1XL", "2XL", "3XL", "4XL", "5XL"],
  aliases: {
    eu: pair("42 - 44", "44 - 46", "46 - 48", "48 - 50", "50 - 52"),
    uk: pair("14 - 16", "16 - 18", "18 - 20", "20 - 22", "22 - 24"),
    fr: pair("44 - 46", "46 - 48", "48 - 50", "50 - 52", "52 - 54"),
    it: pair("48 - 50", "50 - 52", "52 - 54", "54 - 56", "56 - 58"),
    us: pair("10 - 12", "12 - 14", "14 - 16", "16 - 18", "18 - 20"),
  },
  bounds: {
    chest: r("100-105", "105-110", "110-115", "115-120", "120-125"),
    waist: r("80-85", "85-90", "90-95", "95-100", "100-105"),
    hip: r("105-110", "110-115", "115-120", "120-125", "125-130"),
  },
  applicability: PLUS,
  scopes: [
    { group: "tops", variant: "Women Plus Tops", leaves: except("women", "top", "bra", "swim-top", "sleep-top") },
    { group: "dresses", variant: "Women Plus Dresses", leaves: leaves("women", "full-body", "dress", "jumpsuit", "kaftan", "set") },
  ],
};

const W_PLUS_DENIM: OfficialTable = {
  ...table("women-plus-denim-bottoms", "Plus Size Denim Bottoms (Jeans, Skirts, Shorts)", URL.women, "womens", V.women),
  sizes: ["1XL", "2XL", "3XL", "4XL", "5XL", "6XL"],
  aliases: {
    eu: pair("44 - 46", "46 - 48", "48 - 50", "50 - 52", "52 - 54", "54 - 56"),
    uk: pair("16 - 18", "18 - 20", "20 - 22", "22 - 24", "24 - 26", "26 - 28"),
    fr: pair("46 - 48", "48 - 50", "50 - 52", "52 - 54", "54 - 56", "56 - 58"),
    it: pair("50 - 52", "52 - 54", "54 - 56", "56 - 58", "58 - 60", "60 - 62"),
    us: pair("12 - 14", "14 - 16", "16 - 18", "18 - 20", "20 - 22", "22 - 24"),
  },
  bounds: {
    waist: r("93-97", "96.5-101.5", "101.5-106.5", "106.5-111.5", "111.5-116.5", "116.5-121.5"),
    hip: r("116-119", "119.5-124.5", "124.5-129.5", "129.5-134.5", "134.5-139.5", "139.5-144.5"),
    thigh: r("68.5-71", "71-73.5", "73.5-77", "77-80", "80-83", "83-86"),
  },
  applicability: PLUS,
  scopes: [{ group: "bottoms", variant: "Women Plus Jeans", leaves: leaves("women", "bottom", "jean") }],
  notes: [
    "The table also prints a waist size (34 ... 44) per size; it is not stored, since 34 is also a regular jeans size.",
    "Denim skirts and shorts share the skirt and short leaves with the 'Plus Size Trousers, Skirts, Shorts' table, which serves those leaves.",
  ],
};

const W_PLUS_BOTTOMS: OfficialTable = {
  ...table("women-plus-trousers-skirts-shorts", "Plus Size Trousers, Skirts, Shorts", URL.women, "womens", V.women),
  sizes: ["1XL", "2XL", "3XL", "4XL", "5XL"],
  aliases: {
    eu: pair("42 - 44", "44 - 46", "46 - 48", "48 - 50", "50 - 52"),
    uk: pair("14 - 16", "16 - 18", "18 - 20", "20 - 22", "22 - 24"),
    fr: pair("44 - 46", "46 - 48", "48 - 50", "50 - 52", "52 - 54"),
    it: pair("48 - 50", "50 - 52", "52 - 54", "54 - 56", "56 - 58"),
    us: pair("10 - 12", "12 - 14", "14 - 16", "16 - 18", "18 - 20"),
  },
  bounds: {
    waist: r("80-85", "85-90", "90-95", "95-100", "100-105"),
    hip: r("105-110", "110-115", "115-120", "120-125", "125-130"),
    thigh: r("64-67", "67-70", "70-73", "73-76", "76-79"),
  },
  applicability: PLUS,
  scopes: [{ group: "bottoms", variant: "Women Plus Trousers, Skirts & Shorts", leaves: leaves("women", "bottom", "trouser", "skirt", "short", "legging") }],
  notes: ["The table also prints a waist size (34 ... 42) per size; not stored, as on the denim table."],
};

const W_PLUS_OUTER: OfficialTable = {
  ...W_PLUS_TOPS,
  sourceTableId: "women-plus-outerwear",
  title: "Plus Size Outerwear, Excl. Denim Jackets",
  scopes: [{ group: "outerwear", variant: "Women Plus Outerwear", leaves: leafKeysFor("women", "outerwear") }],
  notes: ["Prints the same values and conversions as 'Plus Size Tops And Dresses'. Denim jackets have their own table (not modelled: no separate leaf)."],
};

const W_SHOES: OfficialTable = {
  ...table("women-shoes", "Shoes", URL.women, "womens", V.women),
  sizes: ["35", "36", "37", "38", "39", "40", "41", "42"],
  aliases: {
    uk: ["2.5", "3.5", "4", "5", "6", "6.5", "7", "7.5"],
    us: ["5", "6", "6.5", "7.5", "8.5", "9", "9.5", "10"],
  },
  bounds: { foot_length: exact([22, 23, 23.5, 24, 25, 25.5, 26, 27]) },
  points: true,
  scopes: [{ group: "footwear", variant: "Women Shoes", leaves: except("women", "footwear", "sock") }],
  notes: ["Sizes are EU; the 'Cm' column is stored as foot length."],
};

const W_SWIM_TOP: OfficialTable = {
  ...table("women-bras-bikini-tops-alpha", "Bras And Bikini Tops - Alpha Sizes", URL.under, "womens", V.under),
  sizes: ["XS", "S", "M", "L", "XL", "1XL", "2XL", "3XL"],
  bounds: { chest: r("79-84", "84-89", "89-94", "94-99", "99-104", "105-110", "111-115", "116-121") },
  scopes: [{ group: "tops", variant: "Women Bikini Tops", leaves: leaves("women", "top", "swim-top") }],
  notes: ["Stored for bikini tops only; bras are not carried (Persona has no lingerie)."],
};

const W_LOUNGE_TOP: OfficialTable = {
  ...table("women-loungewear-tops", "Loungewear Tops", URL.under, "womens", V.under),
  sizes: ["XS", "S", "M", "L", "XL"],
  bounds: {
    chest: r("84-86", "89-91", "94-97", "99-102", "107-109"),
    waist: r("62-65", "67-70", "72-75", "77-80", "85-98"),
  },
  scopes: [{ group: "tops", variant: "Women Loungewear Tops", leaves: leaves("women", "top", "sleep-top") }],
  notes: ["XL waist is printed 85-98 (a wider span than the other sizes); stored as printed."],
};

const W_LOUNGE_BOTTOM: OfficialTable = {
  ...table("women-panties-loungewear-bottoms", "Panties And Loungewear Bottoms", URL.under, "womens", V.under),
  sizes: ["XS", "S", "M", "L", "XL"],
  bounds: {
    waist: r("62-65", "67-70", "72-75", "77-80", "85-98"),
    hip: r("88-90", "93-95", "98-100", "102-105", "110-113"),
  },
  scopes: [{ group: "bottoms", variant: "Women Loungewear Bottoms", leaves: leaves("women", "bottom", "sleep-bottom") }],
  notes: ["Stored for loungewear bottoms only; panties are not carried (Persona has no lingerie)."],
};

const W_BIKINI_BOTTOM: OfficialTable = {
  ...table("women-bikini-bottoms", "Bikini Bottoms", URL.under, "womens", V.under),
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL"],
  bounds: {
    waist: r("61-63", "64-66", "67-69", "70-72", "74-76", "78-80", "82-84"),
    hip: r("88-90", "91-93", "94-96", "97-99", "100-102", "104-106", "108-110"),
  },
  scopes: [{ group: "bottoms", variant: "Women Bikini Bottoms", leaves: leaves("women", "bottom", "swim-bottom") }],
};

const W_PLUS_BIKINI_BOTTOM: OfficialTable = {
  ...table("women-plus-bikini-bottoms", "Plus Size Bikini Bottoms", URL.under, "womens", V.under),
  sizes: ["1XL", "2XL", "3XL"],
  bounds: {
    waist: r("93-98", "99-104", "105-110"),
    hip: r("117-121", "122-127", "128-133"),
  },
  applicability: PLUS,
  scopes: [{ group: "bottoms", variant: "Women Plus Bikini Bottoms", leaves: leaves("women", "bottom", "swim-bottom") }],
};

// ================================================================ men

const M_TAILORED_SHIRTS: OfficialTable = {
  ...table("men-tailored-shirts", "Tailored Shirts", URL.men, "mens", V.men),
  sizes: ["37", "38", "39", "40", "41", "42", "43", "44", "45", "46"],
  aliases: { neck: ["14.5", "15", "15.5", "15.75", "16", "16.5", "17", "17.5", "17.75", "18"] },
  bounds: {
    neck: exact([37, 38, 39, 40, 41, 42, 43, 44, 45, 46]),
    chest: exact([97, 100, 103, 107, 111, 116, 121, 127, 132, 137]),
    waist: exact([87, 90, 93, 97, 101, 106, 111, 117, 121, 125]),
  },
  points: true,
  scopes: [{ group: "tops", variant: "Men Tailored Shirts", leaves: leaves("men", "top", "shirt") }],
  notes: [
    "Sizes are the EU/FR/IT collar in cm; the UK/US collar in inches is stored as the neck alias.",
    "The 'International' row (S, M, M, L, L ... 3XL) repeats letters across collar sizes and is not stored: alpha-sized casual shirts are not sized by collar.",
  ],
};

const M_JEANS: OfficialTable = {
  ...table("men-jeans-denim-shorts", "Jeans And Denim Shorts", URL.men, "mens", V.men),
  sizes: ["28", "29", "30", "31", "32", "33", "34", "36", "37", "38"],
  bounds: {
    waist: r("72.5-75", "75-77.5", "77.5-80", "80-82.5", "82.5-85", "85-87.5", "87.5-90", "91-95", "95-98", "98-100"),
    hip: r("89-91.5", "91.5-94", "94-96.5", "96.5-99", "99-101.5", "101.5-104", "104-106.5", "109-112", "112-114", "114-116.5"),
    thigh: r("53.5-56", "54.5-57", "56-58.5", "58.5-61", "59.5-62", "61-61.5", "62-64.5", "66-68.5", "68.5-71", "70-72.5"),
  },
  scopes: [{ group: "bottoms", variant: "Men Jeans & Denim Shorts", leaves: leaves("men", "bottom", "jean", "short") }],
  notes: [
    "Sizes are the waist size (inches); 35 is not printed.",
    "The 'International' row prints in-between sizes (S-M, M-L ...) and the EU/FR/IT and UK/US rows map to the tops scale (44-46 ...); none is stored as a jeans alias.",
  ],
};

const M_TAILORED_TROUSERS: OfficialTable = {
  ...table("men-tailored-trousers", "Tailored Trousers", URL.men, "mens", V.men),
  sizes: ["44", "46", "48", "50", "52", "54", "56", "58", "60"],
  bounds: {
    waist: exact([80, 84, 88, 92, 96, 101, 106, 111, 116]),
    hip: exact([97, 100.5, 103.5, 107, 110.5, 115, 119.5, 124, 129]),
  },
  points: true,
  scopes: [{ group: "bottoms", variant: "Men Tailored Trousers", leaves: leaves("men", "bottom", "trouser") }],
  notes: [
    "Sizes are EU/FR/IT. The UK (28 ... 44) and US (34 ... 50) rows are not stored: casual trousers are labelled with the same waist numbers but are sized on the conversion-only 'Trousers And Shorts' table, so a casual '32' would wrongly read this tailored chart.",
    "The 'International' row repeats letters (S, S, M, M ...) and is not stored.",
  ],
};

const M_SUITS: OfficialTable = {
  ...table("men-suits-blazers", "Suits And Blazers", URL.men, "mens", V.men),
  sizes: ["44", "46", "48", "50", "52", "54", "56", "58"],
  aliases: {
    uk: ["34", "36", "38", "40", "42", "44", "46", "48"],
    us: ["34", "36", "38", "40", "42", "44", "46", "48"],
  },
  bounds: {
    chest: exact([91, 94, 97, 101, 105, 110, 115, 120]),
    waist: exact([78, 81, 84, 88, 92, 97, 102, 107]),
    hip: exact([91, 94, 97, 101, 105, 110, 115, 120]),
  },
  points: true,
  scopes: [
    { group: "outerwear", variant: "Men Blazers", leaves: leaves("men", "outerwear", "blazer") },
    { group: "dresses", variant: "Men Suits", leaves: leaves("men", "full-body", "suit") },
  ],
  notes: [
    "Waist is the 'Natural Waist' row; the 'LOW WAIST' row (2 cm more) is not stored.",
    "The 'International' row repeats letters (XS, S, M, M, L, L, XL, XL) and is not stored.",
  ],
};

const M_TAILORED_OUTER: OfficialTable = {
  ...table("men-tailored-outerwear", "Tailored Outerwear", URL.men, "mens", V.men),
  sizes: ["46", "48", "50", "52", "54", "56", "58"],
  aliases: {
    uk: ["36", "38", "40", "42", "44", "46", "48"],
    us: ["36", "38", "40", "42", "44", "46", "48"],
  },
  bounds: {
    chest: exact([93, 97, 101, 106, 111, 117, 117]),
    sleeve: exact([85.5, 87.5, 89, 90.5, 92, 94, 94]),
  },
  points: true,
  scopes: [{ group: "outerwear", variant: "Men Tailored Coats", leaves: leaves("men", "outerwear", "jacket") }],
  notes: [
    "56 and 58 are printed with the same chest (117) and sleeve (94); stored as printed.",
    "Casual jackets and coats are on the conversion-only 'Jackets & Coats' table, so this is the only measured table on the jacket leaf.",
  ],
};

const M_SHOES: OfficialTable = {
  ...table("men-shoes", "Shoes", URL.men, "mens", V.men),
  sizes: ["39", "40", "41", "42", "43", "44", "45", "46", "47", "48"],
  aliases: {
    uk: ["5.5", "6.5", "7", "8", "9", "10", "10.5", "11", "12", "13"],
    us: ["6.5", "7.5", "8", "9", "10", "11", "11.5", "12", "13", "14"],
  },
  bounds: { foot_length: exact([24, 25, 26, 26.5, 27.5, 28, 29, 29.5, 30.5, 31.5]) },
  points: true,
  scopes: [{ group: "footwear", variant: "Men Shoes", leaves: except("men", "footwear", "sock") }],
  notes: ["Sizes are EU; the 'Cm' column is stored as foot length."],
};

const M_PLUS_TOPS: OfficialTable = {
  ...table("men-plus-tops-shirts", "Plus Size Tops And Shirts", URL.men, "mens", V.men),
  sizes: ["2XL", "3XL", "4XL", "5XL", "6XL"],
  aliases: {
    eu: ["58", "60", "62", "64", "66"],
    uk: ["48", "50", "52", "54", "56"],
    us: ["48", "50", "52", "54", "56"],
  },
  bounds: {
    chest: r("114-119", "120-125", "126-131", "132-137", "138-143"),
    waist: r("98-103", "104-109", "110-115", "116-121", "122-127"),
  },
  applicability: PLUS,
  scopes: [{ group: "tops", variant: "Men Plus Tops", leaves: except("men", "top", "sleep-top") }],
};

const M_PLUS_OUTER: OfficialTable = {
  ...table("men-plus-outerwear", "Plus Size Outerwear, Excl. Denim Jackets", URL.men, "mens", V.men),
  sizes: ["2XL", "3XL", "4XL", "5XL", "6XL"],
  aliases: {
    eu: ["58", "60", "62", "64", "66"],
    uk: ["48", "50", "52", "54", "56"],
    us: ["48", "50", "52", "54", "56"],
  },
  bounds: {
    chest: r("114-119", "120-125", "126-131", "132-137", "138-143"),
    waist: r("98-103", "104-109", "110-115", "116-121", "122-127"),
    hip: r("114-119", "120-125", "126-131", "132-137", "138-143"),
  },
  applicability: PLUS,
  scopes: [{ group: "outerwear", variant: "Men Plus Outerwear", leaves: leafKeysFor("men", "outerwear") }],
  notes: ["Denim jackets have their own plus table (not modelled: no separate leaf)."],
};

const M_BT_TOPS: OfficialTable = {
  ...table("men-big-tall-tops-outerwear", "Big And Tall Tops, Shirts And Outerwear", URL.men, "mens", V.men),
  sizes: ["1XLT", "2XLT", "3XLT", "4XLT", "5XLT", "6XLT"],
  aliases: {
    eu: ["56", "58", "60", "62", "64", "66"],
    uk: ["48", "50", "52", "54", "56", "58"],
    us: ["48", "50", "52", "54", "56", "58"],
  },
  bounds: {
    chest: r("123-127", "128-132", "133-137", "138-142", "143-147", "148-152"),
    waist: r("108-113", "114-119", "120-125", "126-131", "132-137", "138-143"),
    hip: r("119-123", "124-128", "129-133", "134-138", "139-143", "144-148"),
  },
  applicability: BIG_TALL,
  scopes: [
    { group: "tops", variant: "Men Big & Tall Tops", leaves: except("men", "top", "sleep-top") },
    { group: "outerwear", variant: "Men Big & Tall Outerwear", leaves: leafKeysFor("men", "outerwear") },
  ],
};

const M_PLUS_JEANS: OfficialTable = {
  ...table("men-plus-jeans-denim-shorts", "Plus Size Jeans And Denim Shorts", URL.men, "mens", V.men),
  sizes: ["40", "42", "44", "46", "48"],
  bounds: {
    waist: r("116-119.5", "119.5-124.5", "124.5-129.5", "129.5-134.5", "134.5-139.5"),
    hip: r("114-119", "120-125", "126-131", "132-137", "138-143"),
    thigh: r("68.5-71.5", "72-75", "75.5-78.5", "79-82", "82.5-85.5"),
  },
  applicability: PLUS,
  scopes: [{ group: "bottoms", variant: "Men Plus Jeans & Denim Shorts", leaves: leaves("men", "bottom", "jean", "short") }],
  notes: [
    "Sizes are the waist size (inches). The 'International' row (2XL ... 6XL) is not stored, to keep the labels apart from the plus trousers table on the short leaf; the EU and UK/US rows (UK/US 46-48 ... with '52 - 52' printed for 46) are not stored.",
  ],
};

const M_PLUS_TROUSERS: OfficialTable = {
  ...table("men-plus-trousers-shorts", "Plus Size Trousers And Shorts", URL.men, "mens", V.men),
  sizes: ["2XL", "3XL", "4XL", "5XL", "6XL"],
  bounds: {
    waist: r("98-103", "104-109", "110-115", "116-121", "122-127"),
    hip: r("114-119", "120-125", "126-131", "132-137", "138-143"),
    thigh: r("73-76", "77-80", "81-83", "84-87", "88-91"),
  },
  applicability: PLUS,
  scopes: [{ group: "bottoms", variant: "Men Plus Trousers & Shorts", leaves: leaves("men", "bottom", "trouser", "short") }],
  notes: ["The waist-size (40-42 ...), EU and UK/US rows are printed as spans and not stored."],
};

const M_BT_BOTTOMS: OfficialTable = {
  ...table("men-big-tall-bottoms", "Big And Tall Bottoms", URL.men, "mens", V.men),
  sizes: ["1XLT", "2XLT", "3XLT", "4XLT", "5XLT", "6XLT"],
  aliases: {
    eu: ["56", "58", "60", "62", "64", "66"],
    uk: ["48", "50", "52", "54", "56", "58"],
    us: ["48", "50", "52", "54", "56", "58"],
  },
  bounds: {
    waist: r("108-113", "114-119", "120-125", "126-131", "132-137", "138-143"),
    hip: r("119-123", "124-128", "129-133", "134-138", "139-143", "144-148"),
  },
  applicability: BIG_TALL,
  scopes: [{ group: "bottoms", variant: "Men Big & Tall Bottoms", leaves: leaves("men", "bottom", "jean", "short") }],
  notes: ["The trouser leaf carries the 'Big And Tall Tailored Trousers' table."],
};

const M_BT_TAILORED: OfficialTable = {
  ...table("men-big-tall-tailored-trousers", "Big And Tall Tailored Trousers", URL.men, "mens", V.men),
  sizes: ["90", "94", "98", "102", "106", "110"],
  bounds: {
    waist: exact([83, 87, 91, 95, 100, 105]),
    hip: exact([100, 103, 107, 110, 115, 119]),
  },
  points: true,
  applicability: BIG_TALL,
  scopes: [{ group: "bottoms", variant: "Men Big & Tall Tailored Trousers", leaves: leaves("men", "bottom", "trouser") }],
  notes: ["Sizes are the EU/FR/IT tall sizes. The UK/US row (80 ... 100) and 'International' row (1XL ... 6XL) are not stored."],
};

const M_LOUNGE_BOTTOM: OfficialTable = {
  ...table("men-underwear-loungewear-bottoms", "Underwear And Loungewear Bottoms", URL.under, "mens", V.under),
  sizes: ["XS", "S", "M", "L", "XL", "XXL"],
  bounds: { waist: r("60-66", "71-76", "81-86", "91-97", "102-107", "112-117") },
  scopes: [{ group: "bottoms", variant: "Men Loungewear Bottoms", leaves: leaves("men", "bottom", "sleep-bottom") }],
  notes: ["Stored for loungewear bottoms only; underwear is not carried by Persona."],
};

const M_SWIM: OfficialTable = {
  ...table("men-swimwear-bottoms", "Swimwear Bottoms", URL.under, "mens", V.under),
  sizes: ["S", "M", "L", "XL", "XXL"],
  bounds: { waist: r("83-86", "87-90", "91-94", "95-98", "99-102") },
  scopes: [{ group: "bottoms", variant: "Men Swim Shorts", leaves: leaves("men", "bottom", "swim-short") }],
};

const M_LOUNGE_TOP: OfficialTable = {
  ...table("men-loungewear-tops", "Loungewear Tops", URL.under, "mens", V.under),
  sizes: ["S", "M", "L", "XL", "XXL"],
  bounds: { chest: r("91", "96-101", "106-111", "116-122", "127-132") },
  points: true,
  scopes: [{ group: "tops", variant: "Men Loungewear Tops", leaves: leaves("men", "top", "sleep-top") }],
  notes: ["S is printed as a single chest value (91); stored as printed."],
};

// ================================================================ kids

function kidsJeans(dept: "kids-girls" | "kids-boys"): OfficialTable {
  const girls = dept === "kids-girls";
  const name = girls ? "Girls" : "Boys";
  return {
    ...table(`ck-jeans-${girls ? "girls" : "boys"}`, `CK Jeans - ${name}`, URL.kids, girls ? "girls" : "boys", V.kids),
    sizes: ["4", "6", "8", "10", "12", "14", "16"],
    aliases: {
      fr: ["4A", "6A", "8A", "10A", "12A", "14A", "16A"],
      it: ["104", "116", "128", "140", "152", "164", "170"],
      uk: ["4Y", "6Y", "8Y", "10Y", "12Y", "14Y", "16Y"],
    },
    bounds: {
      height: [[104, 104], [116, 116], [128, 128], [140, 140], [152, 152], [164, 164], [166, 170]],
      chest: exact(girls ? [56, 60.5, 65, 71.5, 78, 80.5, 82.5] : [56, 60.5, 64, 71, 78, 82, 86]),
      waist: exact(girls ? [54.5, 56, 58, 61.75, 65.5, 66.5, 67.5] : [54.5, 56, 59, 63.5, 68, 72, 74]),
      hip: exact(girls ? [60, 64, 70, 77, 84, 86, 88] : [60, 64, 68, 74.25, 81, 85.5, 90]),
      shoulder: exact(girls ? [25.25, 27, 28, 30.5, 33, 34, 35] : [25.25, 27, 29, 30.75, 33.5, 36, 37]),
      sleeve: exact(girls ? [34.5, 38.5, 44.5, 49.5, 54.5, 57.5, 60] : [34.5, 38.5, 45, 50, 54, 58, 62]),
      inseam: exact(girls ? [45.5, 52, 59.75, 65.75, 71.5, 74, 78] : [45.5, 52, 59.25, 65, 70.5, 74, 78]),
    },
    points: true,
    scopes: [
      { group: "tops", variant: `${name} Tops`, leaves: except(dept, "top", "bra", "sleep-top") },
      { group: "bottoms", variant: `${name} Bottoms`, leaves: except(dept, "bottom", "sleep-bottom") },
      { group: "dresses", variant: `${name} Full-body`, leaves: leafKeysFor(dept, "full-body") },
      { group: "outerwear", variant: `${name} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
    ],
    notes: [
      "Sizes are the EU size in years. This 'CK Jeans' table is the guide's only kids' clothing table for ages 4-16, so it serves the whole kids range.",
      "16 is printed with height 166-170; 'Arm' is stored as sleeve. 'Inseam (Shorts)' (10.2 ... 18) is a garment length and is not stored.",
      "Nightwear leaves carry the 'Kids Loungewear & Underwear' table instead.",
    ],
  };
}

const BABY: OfficialTable = {
  ...table("babies-clothes", "Babies Clothes", URL.kids, "kids", V.kids),
  sizes: ["PRE44", "PRE50", "NB", "3M", "6M", "9M", "12M", "18M", "24M"],
  aliases: { eu: ["44", "50", "56", "62", "68", "74", "80", "86", "92"] },
  bounds: {
    shoulder: exact([13.75, 15.75, 17, 18.25, 19.25, 20.5, 21.5, 22.5, 23.75]),
    chest: exact([31.75, 36, 38.5, 43, 45.5, 47, 49.5, 50.75, 52.5]),
    neck: exact([17.25, 19.5, 21.25, 22, 22.5, 23.5, 24, 24.5, 25]),
    inseam: exact([15, 15, 17, 19.25, 21.75, 24.25, 27, 31.25, 34.5]),
    waist: exact([31.75, 36, 38.75, 43, 45, 46.5, 48.75, 49.75, 50.5]),
    hip: exact([30, 34, 37, 42, 44.75, 47.5, 50, 51.5, 53]),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Baby Tops", leaves: leafKeysFor("kids-unisex", "top") },
    { group: "bottoms", variant: "Baby Bottoms", leaves: leafKeysFor("kids-unisex", "bottom") },
    { group: "dresses", variant: "Baby Full-body", leaves: leafKeysFor("kids-unisex", "full-body") },
    { group: "outerwear", variant: "Baby Outerwear", leaves: leafKeysFor("kids-unisex", "outerwear") },
  ],
  notes: [
    "Sizes are the 'EU SIZE (YEARS)' row as printed (PRE44 ... 24M); the 'EU Size (Cm)' row is the eu alias. It prints 74.25 and 80.25 for the 74 and 80 sizes; the labels are stored as 74 and 80.",
    "Hip is the 'LOW HIP' row.",
  ],
};

const kidsShoes = (dept: "kids-unisex" | "kids-girls" | "kids-boys"): OfficialTable => ({
  ...table(`kids-shoes-${dept}`, "Shoes (Babies 15-27, Kids 27-41)", URL.kids, dept === "kids-girls" ? "girls" : dept === "kids-boys" ? "boys" : "kids", V.kids),
  sizes: ["15", "16", "17", "18", "19", "20", "21", "22", "23", "24", "25", "26", "27", "28", "29", "30", "31", "32", "33", "34", "35", "36", "37", "38", "39", "40", "41"],
  bounds: {
    foot_length: exact([9, 9.5, 10, 11, 11.5, 12.5, 13, 13.5, 14, 15, 15.5, 16, 17, 17.5, 18.5, 19.5, 20.5, 21, 21.5, 22, 22.5, 23, 23.5, 24, 25, 25.5, 26]),
  },
  points: true,
  scopes: [{ group: "footwear", variant: dept === "kids-girls" ? "Girls Shoes" : dept === "kids-boys" ? "Boys Shoes" : "Kids Shoes", leaves: except(dept, "footwear", "sock") }],
  notes: [
    "Joins the babies' (EU 15-27) and kids' (EU 27-41) shoe tables on the EU size; both print EU 27 = 17 cm. The babies' table prints EU 19 twice (11.5 cm, 6-9 and 9-12 months), stored once.",
    "UK is not stored: the babies' UK 1-9 and kids' UK 1-7 scales reuse the same numbers for different feet. The age ranges are not stored.",
  ],
});

function kidsLounge(dept: "kids-girls" | "kids-boys"): OfficialTable {
  const girls = dept === "kids-girls";
  return {
    ...table(`kids-loungewear-${girls ? "girls" : "boys"}`, "Kids Loungewear & Underwear", URL.under, girls ? "girls" : "boys", V.under),
    sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL"],
    aliases: {
      age: ["4", "6", "8", "10", "12", "14", "16"],
      fr: ["4A", "6A", "8A", "10A", "12A", "14A", "16A"],
      it: ["104", "116", "128", "140", "152", "164", "170"],
      us: ["4", "6", "8", "10", "12", "14", "16"],
    },
    bounds: { height: exact([104, 116, 128, 140, 152, 164, 170]) },
    points: true,
    scopes: [
      { group: "tops", variant: `${girls ? "Girls" : "Boys"} Loungewear Tops`, leaves: leaves(dept, "top", "sleep-top") },
      { group: "bottoms", variant: `${girls ? "Girls" : "Boys"} Loungewear Bottoms`, leaves: leaves(dept, "bottom", "sleep-bottom") },
    ],
    notes: ["Height is the only body value printed. The 'EU/UK (Years)' row is stored as the age alias."],
  };
}

const TABLES: OfficialTable[] = [
  W_JEANS, W_BOTTOMS, W_PLUS_TOPS, W_PLUS_DENIM, W_PLUS_BOTTOMS, W_PLUS_OUTER, W_SHOES,
  W_SWIM_TOP, W_LOUNGE_TOP, W_LOUNGE_BOTTOM, W_BIKINI_BOTTOM, W_PLUS_BIKINI_BOTTOM,
  M_TAILORED_SHIRTS, M_JEANS, M_TAILORED_TROUSERS, M_SUITS, M_TAILORED_OUTER, M_SHOES,
  M_PLUS_TOPS, M_PLUS_OUTER, M_BT_TOPS, M_PLUS_JEANS, M_PLUS_TROUSERS, M_BT_BOTTOMS, M_BT_TAILORED,
  M_LOUNGE_BOTTOM, M_SWIM, M_LOUNGE_TOP,
  kidsJeans("kids-girls"), kidsJeans("kids-boys"), BABY, kidsShoes("kids-unisex"), kidsShoes("kids-girls"), kidsShoes("kids-boys"), kidsLounge("kids-girls"), kidsLounge("kids-boys"),
];

const unmodelled = (sourceTableId: string, sourceTitle: string, sourceUrl: string, audience: Audience, sizingCategory: SizingGroup, verification: Verification, reason: string) => ({
  sourceTableId,
  sourceTitle,
  sourceUrl,
  audience,
  sizingCategory,
  applicability: {},
  decidingMeasurements: [],
  coversLeaves: [],
  expectedLabels: {},
  verification,
  state: "unsupported" as const,
  reason,
});
const CONVERSION = "XXS-XXL to EU/UK/FR/IT/US conversion only; no body measurements. Regular-sized women's tops, dresses and outerwear therefore have no measured chart; those leaves carry only the plus-size tables (fitClass Plus).";

export const CALVIN_KLEIN: BrandSeed = {
  brandKey: BRAND,
  brandName: "Calvin Klein",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["unisex"], reason: "The guides are split into women, men and kids; no unisex adult table." },
    ],
    gaps: [
      { leaves: leaves("women", "full-body", "swimsuit", "sleepwear-set"), reason: "No swimsuit or nightwear-set table is published." },
      { leaves: ["women:top:bra", "kids-girls:top:bra"], reason: "Persona does not carry lingerie." },
      { leaves: leaves("men", "full-body", "jumpsuit", "thobe", "set", "sleepwear-set"), reason: "No jumpsuit, set or nightwear-set table is published." },
      { leaves: ["men:bottom:activewear-bottom"], reason: "No sport or activewear bottoms table is published; 'Trousers And Shorts' is a conversion only." },
      {
        leaves: ["women:footwear:sock", "men:footwear:sock", "kids-girls:footwear:sock", "kids-boys:footwear:sock", "kids-unisex:footwear:sock"],
        reason: "No sock table is published; the shoe tables size shoes only.",
      },
    ],
  },
  unmodelledTables: [
    unmodelled("women-tops-dresses", "Tops And Dresses", URL.women, "womens", "tops", V.women, CONVERSION),
    unmodelled("women-jackets-coats", "Jackets And Coats", URL.women, "womens", "outerwear", V.women, CONVERSION),
    unmodelled("women-plus-denim-jackets", "Plus Size Denim Jackets", URL.women, "womens", "outerwear", V.women, "2XL-6XL chest/waist/hips; denim jackets have no Persona leaf apart from the jacket leaf, which carries 'Plus Size Outerwear'."),
    unmodelled("women-plus-bras-panties", "Plus Size Bras And Panties", URL.women, "womens", "tops", V.women, "Lingerie; Persona does not carry lingerie."),
    unmodelled("women-bras-bikini-tops-numeric", "Bras And Bikini Tops - Numeric Sizes", URL.under, "womens", "tops", V.under, "Cup-letter to IT/CS conversion; no body measurements."),
    unmodelled("women-accessories", "Bracelets, Bangles, Rings, Belts", URL.women, "womens", "bottoms", V.women, "Accessories are not Persona leaves."),
    unmodelled("men-tops-casual-shirts", "Tops And Casual Shirts", URL.men, "mens", "tops", V.men, "XS-XXL to EU/FR/IT 44-54 and UK/US 34-44 conversion only; no body measurements. Regular-sized T-shirts, polos, knitwear and hoodies therefore have no measured chart; those leaves carry only the plus and big & tall tables (fitClass)."),
    unmodelled("men-trousers-shorts", "Trousers And Shorts", URL.men, "mens", "bottoms", V.men, "Waist size to International/EU/UK conversion only; no body measurements."),
    unmodelled("men-jackets-coats", "Jackets & Coats", URL.men, "mens", "outerwear", V.men, "XS-XXL to EU/FR/IT and UK/US conversion only; no body measurements."),
    unmodelled("men-plus-denim-jackets", "Plus Size Denim Jackets", URL.men, "mens", "outerwear", V.men, "2XL-6XL chest/waist/hips; denim jackets have no Persona leaf apart from the jacket leaf, which carries the tailored-outerwear and plus-outerwear tables."),
    unmodelled("men-plus-underwear-bottoms", "Plus Size Underwear Bottoms", URL.under, "mens", "bottoms", V.under, "Underwear only; not a Persona leaf."),
    unmodelled("men-accessories", "Bracelets, Bangles, Rings, Belts", URL.men, "mens", "bottoms", V.men, "Accessories are not Persona leaves."),
  ],
  sourcesChecked: [
    { url: URL.women, result: "Tops/dresses and jackets/coats (conversions), CK Jeans bottoms, womenswear bottoms, plus tops/dresses, plus denim, plus trousers, plus outerwear, plus denim jackets, plus bras, shoes, accessories." },
    { url: URL.men, result: "Tops (conversion), tailored shirts, jeans, trousers (conversion), tailored trousers, jackets (conversion), suits and blazers, tailored outerwear, plus and big & tall tables, shoes, accessories." },
    { url: URL.kids, result: "CK Jeans girls and boys (4-16), babies clothes (PRE44-24M), kids and baby shoes." },
    { url: URL.under, result: "Women's bras/bikini tops, loungewear, panties, bikini bottoms; men's underwear/loungewear, swimwear; kids loungewear." },
    { url: "https://www.calvinklein.us/en/size-guide", result: "Page not found." },
  ],
};
