import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Trendyol (Trendyol Collection and its lines: Trendyol Man, Modest, Curve, Kids), from the brand's
 * own size charts.
 *
 * Two official sources, both captured in a real browser on 2026-12-04 from trendyol.ae (UAE):
 *
 * 1. The size chart image Trendyol attaches to its own product pages ("Size guide" on the PDP). A
 *    crawl opened one Trendyol Collection product per Persona leaf and recorded which image each
 *    showed (evidence/trendyol/leafcharts-trendyol-jobs.json):
 *    - every women's product: one image (`.../product/other/fa5dcde9-...png`; the per-category URLs
 *      `.../charts/.../categories/597|526/brands/40/...` serve a byte-identical copy);
 *    - every men's product, tops to swim shorts to pyjama sets: one image
 *      (`.../product/other/6638e400-...png`).
 * 2. The general "Trendyol Size Guide" page, https://www.trendyol.ae/s/trendyol-size-guide. Its
 *    women's clothing tables are identical, cell for cell, to the women's PDP image, which is what
 *    identifies the page as the brand's own guide. It is the only source for footwear with foot
 *    length and for kidswear, and is used for those.
 *
 * The general page's men's clothing tables (XS-6XL, chest 90/94/98 ... as single numbers) disagree
 * with the men's PDP image. The PDP image is what Trendyol shows on the products themselves, so it is
 * the one stored; the general page's men's tables are inventoried as unmodelled.
 */

const BRAND = "trendyol";
const GUIDE_URL = "https://www.trendyol.ae/s/trendyol-size-guide";
const WOMEN_PDP_URL =
  "https://www.trendyol.ae/trendyol-collection/white-black-2-piece-package-100-cotton-basic-mock-neck-knitted-t-shirt-twoss20ts1500-p-38495447";
const MEN_PDP_URL =
  "https://www.trendyol.ae/trendyol-collection/navy-oversized-wide-cut-embroidered-knit-t-shirt-with-ribbed-details-100-cotton-tmnss25ts00019-p-873370128";

const verified = (evidenceLocator: string) => ({
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-AE",
  evidenceLocator,
});
const WOMEN_PDP = verified(
  "PDP size chart image cdn.dsmcdn.com/ty967/product/other/fa5dcde9-c0f4-4b69-a367-f7ea15586b5f.png (sha256 prefix b5706e9cead356c2); identical to the general guide's women's tables",
);
const MEN_PDP = verified(
  "PDP size chart image cdn.dsmcdn.com/ty964/product/other/6638e400-90e5-4e2e-a82d-c9b10572d3ac.png (sha256 prefix 58d1ee6cba248598)",
);
const GUIDE = verified("General 'Trendyol Size Guide' page, rendered tables (evidence/trendyol/www-trendyol-com-en-s-trendyol-size-guide.json)");

const ranges = (cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [min, max] = cell.split("-").map(Number);
    return [min, max ?? min] as const;
  });

const without = (leaves: string[], ...drop: string[]) => leaves.filter((leaf) => !drop.includes(leaf.split(":")[2]));

// ---------------------------------------------------------------------------------------------
// Women — PDP image / general guide (identical)
// ---------------------------------------------------------------------------------------------

const W_TR = ["32", "34", "36", "38", "40", "42", "44", "46", "48", "50", "52"];
const W_ALIASES = {
  alpha: ["XXS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL"],
  eu: W_TR,
  uk: ["4", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24"],
  us: ["0", "2", "4", "6", "8", "10", "12", "14", "16", "18", "20"],
  it: ["38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58"],
  fr: ["34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54"],
  ru: ["38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58"],
};
const W_BUST = ranges(["75-79", "79-83", "83-87", "87-91", "91-96", "97-102", "102-108", "108-114", "115-123", "123-131", "131-139"]);
const W_WAIST = ranges(["58-62", "62-66", "66-70", "70-74", "74-79", "80-85", "85-91", "91-97", "98-106", "106-114", "114-121"]);
const W_HIP = ranges(["84-88", "88-92", "92-96", "96-100", "100-105", "106-111", "111-117", "117-123", "124-132", "132-140", "140-148"]);
const W_NOTES = [
  "Primary labels are the TR size (TR = EU); alpha, UK, US, IT, FR and RU come from the image's 'International Conversions for Woman' table.",
  "Outerwear: Trendyol attaches this same image to its coats, jackets, blazers and cardigans; it is the only body table those products carry.",
];

const WOMEN_TOPS_DRESSES: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "women-shirt-tshirt-sweater-dress",
  title: "Shirt/ T-Shirt/ Sweater/ Dress",
  url: WOMEN_PDP_URL,
  audience: "womens",
  verification: WOMEN_PDP,
  sizes: W_TR,
  aliases: W_ALIASES,
  bounds: { chest: W_BUST, waist: W_WAIST, hip: W_HIP },
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: without(leafKeysFor("women", "top"), "bra") },
    { group: "dresses", variant: "Women Dresses", leaves: leafKeysFor("women", "full-body") },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: W_NOTES,
};

const WOMEN_BOTTOMS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "women-jeans-trousers-shorts-sweatpants",
  title: "Jeans/ Trousers/ Shorts/ Sweatpants",
  url: WOMEN_PDP_URL,
  audience: "womens",
  verification: WOMEN_PDP,
  sizes: W_TR,
  aliases: W_ALIASES,
  bounds: { waist: W_WAIST, hip: W_HIP },
  scopes: [{ group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom") }],
  notes: [
    ...W_NOTES.slice(0, 1),
    "The 'INSEAM CM' column (75-79, 79-83 ... 131-139) repeats the bust column of the tops table cell for cell on both the PDP image and the general guide; an inside leg of 131-139 cm is not a body measurement, so the column is withheld as a source copy error.",
  ],
};

const WOMEN_SHOES: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "women-shoe-sizes",
  title: "2.2. Women’s Shoe Sizes",
  url: GUIDE_URL,
  audience: "womens",
  verification: GUIDE,
  sizes: ["35", "36", "37", "38", "39", "40", "41", "42"],
  aliases: {
    eu: ["35", "36", "37", "38", "39", "40", "41", "42"],
    uk: ["3", "3.5", "4", "5", "6", "6.5", "7.5", "8.5"],
    us: ["4", "5", "6", "7.5", "8.5", "9", "10", "11"],
    fr: ["35", "36", "37", "38", "39", "40", "41", "42"],
    it: ["35", "36", "37", "38", "39", "40", "41", "42"],
    ru: ["34", "35", "36", "37", "38", "39", "40", "41"],
  },
  bounds: { foot_length: ranges(["22.5-23", "23.1-23.6", "23.7-24.3", "24.4-25", "25.1-25.7", "25.8-26.3", "26.4-27", "27.1-27.7"]) },
  scopes: [{ group: "footwear", variant: "Women Shoes", leaves: without(leafKeysFor("women", "footwear"), "sock") }],
  notes: ["Primary labels are the 'TR-EU Size' column."],
};

// ---------------------------------------------------------------------------------------------
// Men — PDP image
// ---------------------------------------------------------------------------------------------

const M_ALPHA = ["XXS", "XS", "S", "M", "L", "XL", "2XL", "3XL"];
const M_BUST = ranges(["88-92", "92-96", "96-100", "100-104", "104-108", "108-114", "114-122", "122-130"]);
const M_TOP_WAIST = ranges(["72-76", "76-80", "80-84", "84-88", "88-92", "92-96", "96-100", "100-104"]);
const M_NOTES = [
  "The image stops at 3XL. Trendyol's plus-size men's products (3XL-6XL) carry the same image, so 4XL-6XL have no published body values.",
];

const MEN_TOPS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "men-body-shirt-tshirt-sweater",
  title: "Body Measurements Shirt/ T-Shirt/ Sweater",
  url: MEN_PDP_URL,
  audience: "mens",
  verification: MEN_PDP,
  sizes: M_ALPHA,
  aliases: {
    neck: [["33", "34"], ["35", "36"], ["37", "38"], ["39", "40"], ["41", "42"], ["43", "44"], ["45", "46"], ["47", "48"]],
  },
  bounds: { chest: M_BUST, waist: M_TOP_WAIST },
  scopes: [{ group: "tops", variant: "Men Tops", leaves: without(leafKeysFor("men", "top")) }],
  notes: [
    "Collar (33-34 ... 47-48 cm) is stored as the neck label each size answers, from the 'Shirt/T-Shirt/Sweater International Conversions' table's UK/US column; its TR/EU/FR/IT/RU columns repeat the alpha size.",
    ...M_NOTES,
  ],
};

const MEN_OUTERWEAR: OfficialTable = {
  ...MEN_TOPS,
  sourceTableId: "men-body-shirt-tshirt-sweater",
  aliases: undefined,
  scopes: [
    { group: "outerwear", variant: "Men Outerwear", leaves: without(leafKeysFor("men", "outerwear"), "blazer") },
    { group: "dresses", variant: "Men Sets", leaves: without(leafKeysFor("men", "full-body"), "jumpsuit", "thobe") },
  ],
  notes: [
    "Trendyol attaches this image to its jackets, coats, tracksuit/pyjama sets and suits; the shirt/T-shirt/sweater body table is the only upper-body table on it.",
    ...M_NOTES,
  ],
};

const MEN_BLAZERS: OfficialTable = {
  ...MEN_TOPS,
  sourceTableId: "men-body-shirt-tshirt-sweater+blazer-conversions",
  title: "Body Measurements Shirt/ T-Shirt/ Sweater + Blazer International Conversions",
  aliases: {
    eu: ["44", "46", "48", "50", "52", "54", "56", "58"],
    fr: ["44", "46", "48", "50", "52", "54", "56", "58"],
    it: ["44", "46", "48", "50", "52", "54", "56", "58"],
    ru: ["42", "44", "46", "48", "50", "52", "54", "56"],
  },
  scopes: [{ group: "outerwear", variant: "Men Blazers", leaves: ["men:outerwear:blazer"] }],
  notes: [
    "Blazers are sized on the image's upper-body table; their TR/EU/FR/IT (44-58) and RU (42-56) labels come from its 'Blazer International Conversions' table, joined on the printed SIZE column.",
    "The blazer table's UK/US column prints 26, 28, 30, 32, 34, 36, 40, 42 (no 38); it is not stored as an alias.",
    ...M_NOTES,
  ],
};

/**
 * The bottoms body table runs XXS-3XL; the image's 'Jeans/ Trousers/ Shorts/ Sweatpants International
 * Conversions' table (which gives the waist labels the products are sold in) runs XS-3XL and prints a
 * second '3XL' row (TR 52 / UK 42 / RU 60). The chart joins the two on the SIZE column for XS-3XL.
 */
function menBottoms(fit: "Standard" | "Short" | "Long", inseam: number): OfficialTable {
  return {
    brandKey: BRAND,
    sourceTableId: fit === "Standard" ? "men-body-jeans-trousers-shorts-sweatpants" : `men-body-jeans-trousers-shorts-sweatpants-${fit.toLowerCase()}`,
    title: "Body Measurements Jeans/ Trousers/ Shorts/ Sweatpants",
    url: MEN_PDP_URL,
    audience: "mens",
    verification: MEN_PDP,
    sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL"],
    aliases: {
      uk: [["28", "29"], ["30", "31"], ["32", "33"], "34", "36", "38", "40"],
      us: [["28", "29"], ["30", "31"], ["32", "33"], "34", "36", "38", "40"],
    },
    bounds: {
      waist: ranges(["76-80", "80-84", "84-88", "88-92", "92-98", "98-106", "106-114"]),
      hip: ranges(["94-98", "98-102", "102-106", "106-110", "110-116", "116-122", "122-130"]),
      inseam: exact(Array(7).fill(inseam)),
    },
    ...(fit === "Standard" ? {} : { applicability: { fitClass: fit } }),
    scopes: [
      {
        group: "bottoms",
        variant: fit === "Standard" ? "Men Bottoms" : `Men ${fit} Leg Bottoms`,
        leaves: fit === "Standard" ? leafKeysFor("men", "bottom") : ["men:bottom:jean", "men:bottom:trouser"],
      },
    ],
    notes: [
      `Inseam is the image's '${fit === "Standard" ? "STANDART" : fit.toUpperCase()}' column: one length (${inseam} cm) for every size.`,
      "The body table's XXS row (waist 72-76, hips 90-94) is withheld: the conversions table, which gives the waist sizes the products are labelled in, has no XXS.",
      "The conversions table prints a second '3XL' row (TR 52, UK/US 42, RU 60), a duplicated label; it has no body row and is not stored.",
      "TR/EU/FR/IT (38-50) are not stored as aliases: they collide with the UK/US waist labels (e.g. EU 38 = XS but waist 38 = 2XL). RU (44/46 ... 58) overlaps between rows and is not stored either.",
      ...M_NOTES,
    ],
  };
}

const MEN_SHOES: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "men-shoe-sizes",
  title: "3.2. Men’s Shoe Sizes",
  url: GUIDE_URL,
  audience: "mens",
  verification: GUIDE,
  sizes: ["6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "13", "14", "15", "16"],
  aliases: {
    us: ["6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "13", "14", "15", "16"],
    eu: ["39", "39", "40", ["40", "41"], "41", ["41", "42"], "42", ["42", "43"], "43", ["43", "44"], "44", ["44", "45"], "45", "46", "47", "48", "49"],
    uk: ["5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12.5", "13.5", "14.5", "15.5"],
  },
  bounds: { foot_length: exact([23.5, 24.1, 24.4, 24.8, 25.4, 25.7, 26.0, 26.7, 27.0, 27.3, 27.9, 28.3, 28.6, 29.4, 30.2, 31.0, 31.8]) },
  points: true,
  scopes: [{ group: "footwear", variant: "Men Shoes", leaves: without(leafKeysFor("men", "footwear"), "sock") }],
  notes: [
    "Primary labels are the table's 'Size' column, which equals its US column. TR and Euro print the same values, several twice (39, 39) or as a pair (40-41); stored as printed under eu.",
    "Foot length is one cm figure per size, as printed.",
  ],
};

// ---------------------------------------------------------------------------------------------
// Kids — general guide
// ---------------------------------------------------------------------------------------------

const GIRL_HEIGHTS = [104, 110, 116, 122, 128, 134, 140, 146, 152, 156, 160];
const KIDS_CLOTHING_NOTES = [
  "Sizes are height in cm (the EU kids size); height is stored as that one point per size.",
  "Inseam is one cm figure per size, as printed.",
];

function kidsLeaves(dept: "kids-girls" | "kids-boys") {
  return {
    tops: without(leafKeysFor(dept, "top"), "bra"),
    bottoms: leafKeysFor(dept, "bottom"),
    dresses: leafKeysFor(dept, "full-body"),
    outerwear: leafKeysFor(dept, "outerwear"),
  };
}

const GIRLS_LEAVES = kidsLeaves("kids-girls");
const GIRLS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "girls-size-chart",
  title: "Girls' Size Chart",
  url: GUIDE_URL,
  audience: "girls",
  verification: GUIDE,
  sizes: GIRL_HEIGHTS.map(String),
  aliases: {
    age: ["3-4 Yrs", "4-5 Yrs", "5-6 Yrs", "6-7 Yrs", "7-8 Yrs", "8-9 Yrs", "9-10 Yrs", "10-11 Yrs", "11-12 Yrs", "12-13 Yrs", "13-14 Yrs"],
    us: ["4T", "5T", "6", "6X", "7", "8", "10", "12", "14", "16", "18"],
    fr: ["4A", "5A", "6A", "7A", "8A", "9A", "10A", "11A", "12A", "13A", "14A"],
  },
  bounds: {
    height: exact(GIRL_HEIGHTS),
    chest: ranges(["56-58", "58-60", "60-63", "63-65", "65-68", "68-70", "70-73", "73-77", "77-80", "80-82", "82-85"]),
    waist: ranges(["54-55", "55-56", "56-57", "57-58", "58-60", "60-62", "62-64", "64-65", "65-66", "66-67", "67-68"]),
    hip: ranges(["60-62", "62-64", "64-66", "66-68", "68-71", "71-74", "74-77", "80-84", "84-86", "86-88", "88-90"]),
    inseam: exact([42.5, 46, 49.5, 52.5, 56, 59, 62, 65, 68, 71, 74]),
  },
  scopes: [
    { group: "tops", variant: "Girls Tops", leaves: GIRLS_LEAVES.tops },
    { group: "bottoms", variant: "Girls Bottoms", leaves: GIRLS_LEAVES.bottoms },
    { group: "dresses", variant: "Girls Dresses", leaves: GIRLS_LEAVES.dresses },
    { group: "outerwear", variant: "Girls Outerwear", leaves: GIRLS_LEAVES.outerwear },
  ],
  notes: [
    ...KIDS_CLOTHING_NOTES,
    "Age, US and FR labels come from the 'International Kids' Clothing Size Conversion Chart', whose EU column (104 ... 160) matches these heights row for row. Bust is the table's own word.",
    "Hips jump from 74-77 (140) to 80-84 (146) as printed.",
  ],
};

const BOYS_HEIGHTS = [104, 110, 116, 122, 128, 134, 140, 146, 152, 158, 164];
const BOYS_LEAVES = kidsLeaves("kids-boys");
const BOYS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "boys-size-chart",
  title: "Boys' Size Chart",
  url: GUIDE_URL,
  audience: "boys",
  verification: GUIDE,
  sizes: BOYS_HEIGHTS.map(String),
  bounds: {
    height: exact(BOYS_HEIGHTS),
    chest: ranges(["56-58", "58-60", "60-63", "63-65", "64-67", "67-71", "71-74", "74-78", "78-82", "82-86", "86-89"]),
    waist: ranges(["54-55", "55-56", "56-57", "57-58", "58-61", "61-63", "63-66", "66-68", "68-70", "70-73", "73-75"]),
    hip: ranges(["60-62", "62-64", "64-66", "66-68", "68-71", "71-74", "74-77", "77-81", "81-85", "85-89", "89-91"]),
    inseam: exact([42.5, 46, 49.5, 52.5, 56, 59, 62, 65, 68, 71, 74]),
  },
  scopes: [
    { group: "tops", variant: "Boys Tops", leaves: BOYS_LEAVES.tops },
    { group: "bottoms", variant: "Boys Bottoms", leaves: BOYS_LEAVES.bottoms },
    { group: "dresses", variant: "Boys Sets", leaves: BOYS_LEAVES.dresses },
    { group: "outerwear", variant: "Boys Outerwear", leaves: BOYS_LEAVES.outerwear },
  ],
  notes: [
    ...KIDS_CLOTHING_NOTES,
    "No age/US/FR aliases: the boys' table ends at 158 and 164 cm, which the kids conversion chart (ending 156, 160) does not list, so the conversions do not cover every row.",
  ],
};

function kidsShoes(input: {
  id: string;
  title: string;
  audience: "kids" | "girls" | "boys";
  variant: string;
  leaves: string[];
  us: string[];
  eu: string[];
  uk: string[];
  cm: number[];
}): OfficialTable {
  return {
    brandKey: BRAND,
    sourceTableId: input.id,
    title: input.title,
    url: GUIDE_URL,
    audience: input.audience,
    verification: GUIDE,
    sizes: input.us,
    aliases: { us: input.us, eu: input.eu, uk: input.uk },
    bounds: { foot_length: exact(input.cm) },
    points: true,
    scopes: [{ group: "footwear", variant: input.variant, leaves: input.leaves }],
    notes: [
      "Primary labels are the table's US column; EUROPE and UK repeat some sizes on adjacent rows (e.g. EU 16, 16), stored as printed.",
      "Foot length is the table's CM column, one figure per size.",
    ],
  };
}

const INFANT = { us: ["0.5", "1", "1.5", "2", "2.5", "3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7"], eu: ["16", "16", "17", "17", "18", "18", "19", "19", "20", "20", "21", "22", "22", "23"], uk: ["0", "0.5", "1", "1", "1.5", "2.5", "3", "3.5", "4", "4.5", "5", "5.5", "5.5", "6"], cm: [8.3, 8.9, 9.5, 10.2, 10.5, 10.8, 11.4, 11.7, 12.1, 12.7, 13.0, 13.3, 14.0, 14.3] };
const TODDLER = { us: ["7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12"], eu: ["23", "24", "25", "25", "26", "27", "27", "28", "29", "30"], uk: ["7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5"], cm: [14.2, 14.6, 15.2, 15.6, 16.0, 16.5, 16.8, 17.1, 18.1, 18.1] };
const YOUTH = { us: ["12.5", "13", "13.5", "1", "1.5", "2", "2.5", "3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7"], eu: ["30", "31", "31", "32", "33", "33", "34", "34", "35", "36", "36", "37", "37", "38", "38", "39"], uk: ["12", "12.5", "13", "13.5", "1", "1.5", "2", "2.5", "3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5"], cm: [18.4, 19.1, 19.4, 20.0, 20.6, 21.1, 21.6, 22.1, 22.9, 23.3, 23.5, 24.1, 24.4, 24.8, 25.4, 25.9] };

const KIDS_FOOTWEAR = (dept: "kids-unisex" | "kids-girls" | "kids-boys") => without(leafKeysFor(dept, "footwear"), "sock");

const TABLES: OfficialTable[] = [
  WOMEN_TOPS_DRESSES,
  WOMEN_BOTTOMS,
  WOMEN_SHOES,
  MEN_TOPS,
  MEN_OUTERWEAR,
  MEN_BLAZERS,
  menBottoms("Standard", 81),
  menBottoms("Short", 71),
  menBottoms("Long", 85),
  MEN_SHOES,
  GIRLS,
  BOYS,
  kidsShoes({ id: "infant-shoes", title: "Infant (0–24 Months)", audience: "kids", variant: "Infant Shoes", leaves: KIDS_FOOTWEAR("kids-unisex"), ...INFANT }),
  kidsShoes({ id: "toddler-shoes", title: "Toddler (2–4 Years)", audience: "kids", variant: "Toddler Shoes", leaves: KIDS_FOOTWEAR("kids-unisex"), ...TODDLER }),
  kidsShoes({ id: "youth-shoes-girls", title: "Youth (4–12 Years)", audience: "girls", variant: "Girls Youth Shoes", leaves: KIDS_FOOTWEAR("kids-girls"), ...YOUTH }),
  kidsShoes({ id: "youth-shoes-boys", title: "Youth (4–12 Years)", audience: "boys", variant: "Boys Youth Shoes", leaves: KIDS_FOOTWEAR("kids-boys"), ...YOUTH }),
];

const unmodelled = (sourceTableId: string, sourceTitle: string, audience: "mens" | "womens" | "kids", sizingCategory: "tops" | "bottoms" | "footwear", reason: string) => ({
  sourceTableId,
  sourceTitle,
  sourceUrl: GUIDE_URL,
  audience,
  sizingCategory,
  applicability: {},
  decidingMeasurements: [],
  coversLeaves: [],
  expectedLabels: {},
  verification: GUIDE,
  state: "unsupported" as const,
  reason,
});

export const TRENDYOL: BrandSeed = {
  brandKey: BRAND,
  brandName: "Trendyol",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      {
        departments: ["unisex"],
        reason: "No unisex size table is published; Trendyol's charts are split women / men / girls / boys / infant-toddler-youth shoes.",
      },
    ],
    gaps: [
      { leaves: ["women:top:bra", "kids-girls:top:bra"], reason: "Bras use Trendyol's separate band/cup image; Persona does not carry lingerie." },
      {
        leaves: ["women:footwear:sock", "men:footwear:sock", "kids-girls:footwear:sock", "kids-boys:footwear:sock", "kids-unisex:footwear:sock"],
        reason: "Socks are sold in shoe-size bands (e.g. '41–45 Standard') and no sock table is published.",
      },
      { leaves: ["men:full-body:jumpsuit", "men:full-body:thobe"], reason: "Trendyol's men's chart has no one-piece or thobe table, and the crawl found no such Trendyol products carrying a chart." },
      {
        leaves: [
          ...leafKeysFor("kids-unisex", "top"),
          ...leafKeysFor("kids-unisex", "bottom"),
          ...leafKeysFor("kids-unisex", "full-body"),
          ...leafKeysFor("kids-unisex", "outerwear"),
        ],
        reason: "No baby/infant clothing table is published: the kids clothing charts start at 104 cm (3-4 years). Only infant and toddler shoe tables exist for this age.",
      },
    ],
  },
  unmodelledTables: [
    unmodelled("men-clothing-conversion", "International Men’s Clothing Size Conversion Chart", "mens", "tops", "TR 40-60 ↔ US/UK/AU, Italy, Japan, alpha conversion only; no body measurement."),
    unmodelled("men-shirt-jacket", "Men’s Shirt and Jacket Size Chart", "mens", "tops", "XS-6XL chest/waist single numbers (chest 90, 94 ...) that disagree with the PDP chart Trendyol attaches to its men's products; the PDP chart is stored instead."),
    unmodelled("men-pants", "Men’s Pants Size Chart", "mens", "bottoms", "XS-6XL waist single numbers (78, 82 ...) that disagree with the PDP chart's bottoms body table; the PDP chart is stored instead."),
    unmodelled("men-boxer", "Boxer (PDP image)", "mens", "bottoms", "Underwear table (waist/hips/'standart' 8-10); Persona does not carry underwear."),
    unmodelled("women-belt", "Women’s Belt Sizes", "womens", "bottoms", "Accessory (belt length / waist fit)."),
    unmodelled("belt", "Belt Sizes", "mens", "bottoms", "Accessory (belt length / waist fit)."),
    unmodelled("ring", "International Ring Size Conversion Chart", "womens", "tops", "Jewellery."),
    unmodelled("hats", "Women’s Hat Size Chart / Men’s Hat Sizes", "womens", "tops", "Accessory (head circumference)."),
    unmodelled("bracelets", "Women’s / Men’s Bracelet Size Chart", "womens", "tops", "Jewellery."),
  ],
  sourcesChecked: [
    { url: GUIDE_URL, result: "General guide: women's conversion + body tables (= PDP), women's/men's/kids' shoes with cm, men's conversion/shirt/pants (conflict with PDP), girls'/boys' height charts, accessories." },
    { url: WOMEN_PDP_URL, result: "Women's PDP image fa5dcde9: conversions, Shirt/T-Shirt/Sweater/Dress and Jeans/Trousers/Shorts/Sweatpants body tables. Same image on every women's leaf crawled." },
    { url: MEN_PDP_URL, result: "Men's PDP image 6638e400: bottoms/tops/blazer conversions, tops and bottoms body tables (Standart/Short/Long inseam), boxer. Same image on every men's leaf crawled." },
    { url: "https://www.trendyol.ae/trendyol-collection/brown-strappy-extra-padded-push-up-balconette-knit-bra-thmaw21su0058-p-866205148", result: "Bra image cbb9eca8 (lingerie, not modelled)." },
  ],
};
