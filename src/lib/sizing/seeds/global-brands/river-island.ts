import { leafKeysFor, type PersonaCategoryId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import type { SizingGroup } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * River Island, transcribed from the brand's own size guides (one page per department):
 *
 *   https://www.riverisland.com/how-can-we-help/size-guides/womens
 *   https://www.riverisland.com/how-can-we-help/size-guides/mens
 *   https://www.riverisland.com/how-can-we-help/size-guides/girls
 *   https://www.riverisland.com/how-can-we-help/size-guides/boys
 *   https://www.riverisland.com/how-can-we-help/size-guides/baby
 *   https://www.riverisland.com/how-can-we-help/size-guides/teens
 *
 * All captured in a real browser on 2026-12-04 (the cm rows are stored; the inch rows are not).
 *
 * Label sets are kept disjoint between charts that share a leaf, because the resolver refuses a
 * product two charts both fully match: the women's alpha tables carry no UK/EU aliases (the numeric
 * charts already hold those sizes, with the same values).
 */

const BRAND = "river_island";
const BASE = "https://www.riverisland.com/how-can-we-help/size-guides";
const PAGES = {
  womens: { url: `${BASE}/womens`, sha: "2b5feecde438b211" },
  mens: { url: `${BASE}/mens`, sha: "7e35a6d48b12a824" },
  girls: { url: `${BASE}/girls`, sha: "7b3f764227682bfc" },
  boys: { url: `${BASE}/boys`, sha: "5b457bafb0571dd5" },
  baby: { url: `${BASE}/baby`, sha: "9328edc726de54e7" },
  teens: { url: `${BASE}/teens`, sha: "d5f1844d40c99488" },
} as const;
type Page = keyof typeof PAGES;

const verified = (page: Page, table: string) => ({
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: `River Island ${page} size guide, table '${table}' (capture sha256 prefix ${PAGES[page].sha})`,
});

const without = (leaves: string[], ...drop: string[]) => leaves.filter((leaf) => !drop.includes(leaf.split(":")[2]));
const only = (dept: "women" | "men", category: PersonaCategoryId, ...keep: string[]) =>
  leafKeysFor(dept, category).filter((leaf) => keep.includes(leaf.split(":")[2]));
const ranges = (...values: (number | [number, number])[]): SeedBound[] =>
  values.map((value) => (Array.isArray(value) ? value : [value, value]));
const same = (count: number, value: number) => exact(Array(count).fill(value));

function table(
  page: Page,
  sourceTableId: string,
  title: string,
  audience: Audience,
  rest: Pick<OfficialTable, "sizes" | "bounds" | "scopes"> & Partial<OfficialTable>,
): OfficialTable {
  return {
    brandKey: BRAND,
    sourceTableId,
    title,
    url: PAGES[page].url,
    audience,
    verification: verified(page, title),
    ...rest,
  };
}

/* ---------------------------------------------------------------- women */

const W_UK = ["6", "8", "10", "12", "14", "16", "18", "20", "22"];
const W_EU = ["34", "36", "38", "40", "42", "44", "46", "48", "50"];
const W_IT = ["38", "40", "42", "44", "46", "48", "50", "52", "54"];
const W_US = ["2", "4", "6", "8", "10", "12", "14", "16", "18"];
const W_EU_SHORTS = ["32", "34", "36", "38", "40", "42", "44", "46", "48"];
const W_WAIST = [63, 67, 71, 75, 80, 86, 92, 98, 104];
const W_HIP = [90, 94, 98, 102, 107, 113, 119, 125, 131];
const W_ALPHA = ["XS", "S", "M", "L", "XL"];
const W_ALPHA_CHEST = ranges(81, [85, 89], [93, 98], [104, 110], 116);
const W_ALPHA_WAIST = ranges(63, [67, 71], [75, 80], [86, 92], 98);
const W_ALPHA_HIP = ranges(90, [94, 98], [102, 107], [113, 119], 125);

const W_TOPS = only("women", "top", "t-shirt", "shirt", "knit", "hoodie", "activewear-top");
const W_FULL = only("women", "full-body", "dress", "jumpsuit", "kaftan", "set");
const W_OUTER = leafKeysFor("women", "outerwear");
const W_SLEEP_TOP = ["women:top:sleep-top"];
const W_SLEEP_SET = ["women:full-body:sleepwear-set"];

const WOMEN_MAIN = table("womens", "womens-tops-dresses-outerwear", "TOPS, DRESSES, OUTERWEAR, LOUNGE, KNITWEAR, JERSEY", "womens", {
  sizes: W_UK,
  aliases: { eu: W_EU, it: W_IT, us: W_US, au: W_UK },
  bounds: { chest: exact([81, 85, 89, 93, 98, 104, 110, 116, 122]), waist: exact(W_WAIST), hip: exact(W_HIP) },
  points: true,
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: [...W_TOPS, ...W_SLEEP_TOP] },
    { group: "dresses", variant: "Women Dresses", leaves: [...W_FULL, ...W_SLEEP_SET] },
    { group: "outerwear", variant: "Women Outerwear", leaves: W_OUTER },
  ],
  notes: [
    "Bust, waist and hips are printed as one number per UK size.",
    "The table names lounge among its garments, so it also serves sleep/lounge tops and sets.",
  ],
});

const WOMEN_ALPHA = table("womens", "womens-tops-dresses-outerwear-alpha", "TOPS, DRESSES, COATS & JACKETS , LOUNGE, NIGHTWEAR, KNITWEAR, JERSEY", "womens", {
  sizes: W_ALPHA,
  bounds: { chest: W_ALPHA_CHEST, waist: W_ALPHA_WAIST, hip: W_ALPHA_HIP },
  points: true,
  scopes: [
    { group: "tops", variant: "Women Alpha Tops", leaves: W_TOPS },
    { group: "dresses", variant: "Women Alpha Dresses", leaves: W_FULL },
    { group: "outerwear", variant: "Women Alpha Outerwear", leaves: W_OUTER },
  ],
  notes: [
    "XS and XL are printed as one number, S-L as ranges across two UK sizes (S = UK 8-10 ...); stored as printed.",
    "The UK/EU/IT/US/AU conversion rows (XS = UK 6, S = UK 8-10 ... XL = UK 20-22) are not stored: the numeric chart on the same leaves already answers those labels with the same body values, and two charts matching one label would make the product ambiguous.",
    "Nightwear and lounge sleepwear use the dedicated 'Lingerie, loungewear & nightwear' table instead.",
  ],
});

const WOMEN_NIGHTWEAR = table("womens", "womens-lingerie-loungewear-nightwear", "Lingerie, loungewear & nightwear", "womens", {
  sizes: W_ALPHA,
  bounds: {
    chest: ranges([80, 85], [86, 91], [92, 97], [98, 105], [106, 113]),
    waist: ranges([61, 66], [67, 72], [73, 78], [79, 86], [87, 94]),
    hip: ranges([87, 92], [93, 98], [99, 104], [105, 112], [113, 120]),
  },
  scopes: [
    { group: "tops", variant: "Women Nightwear Tops", leaves: W_SLEEP_TOP },
    { group: "bottoms", variant: "Women Nightwear Bottoms", leaves: ["women:bottom:sleep-bottom"] },
    { group: "dresses", variant: "Women Nightwear Sets", leaves: W_SLEEP_SET },
  ],
  notes: [
    "Used for nightwear and loungewear only; lingerie is outside Persona's catalogue.",
    "L hips are printed '105112' (the dash dropped); stored as 105-112, between M's 99-104 and XL's 113-120.",
    "The UK row has no XL value, and the 'EUROPEAN' row is a 1-5 code, so neither is stored as an alias.",
  ],
});

const WOMEN_SWIM = table("womens", "womens-swimwear", "Swimwear", "womens", {
  sizes: W_UK,
  aliases: { eu: W_EU, fr: W_EU, us: W_US },
  bounds: {
    chest: exact([80, 84, 88, 92, 97, 103, 109, 116, 122]),
    waist: exact([61, 65, 69, 73, 78, 84, 90, 98, 104]),
    hip: exact([86, 90, 94, 99, 104, 110, 116, 125, 131]),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Women Swim Tops", leaves: ["women:top:swim-top"] },
    { group: "bottoms", variant: "Women Swim Bottoms", leaves: ["women:bottom:swim-bottom"] },
    { group: "dresses", variant: "Women Swimsuits", leaves: ["women:full-body:swimsuit"] },
  ],
  notes: ["Bikini tops sold in band/cup sizes use the bra tables, which are not modelled."],
});

function womenJeans(length: "Short" | "Regular" | "Long" | "Extra Long", inseam: number): OfficialTable {
  const regular = length === "Regular";
  return table("womens", regular ? "womens-jeans-trousers" : `womens-jeans-trousers-${length.toLowerCase().replace(" ", "-")}`, "Jeans & Trousers", "womens", {
    sizes: W_UK,
    aliases: { eu: W_EU, it: W_IT, us: W_US, au: W_UK },
    bounds: { waist: exact(W_WAIST), hip: exact(W_HIP), inseam: same(9, inseam) },
    points: true,
    ...(regular ? {} : { applicability: { fitClass: length } }),
    scopes: [
      {
        group: "bottoms",
        variant: regular ? "Women Jeans & Trousers" : `Women ${length} Leg Jeans & Trousers`,
        leaves: only("women", "bottom", "jean", "trouser"),
      },
    ],
    notes: [`Inseam is the table's 'inside leg ${length.toLowerCase()}' row: one length (${inseam} cm) for every size.`],
  });
}

const WOMEN_ALPHA_TROUSERS = table("womens", "womens-trousers-leggings-alpha", "Trousers & Leggings", "womens", {
  sizes: W_ALPHA,
  bounds: { waist: W_ALPHA_WAIST, hip: W_ALPHA_HIP, inseam: same(5, 81) },
  points: true,
  scopes: [{ group: "bottoms", variant: "Women Alpha Trousers & Leggings", leaves: only("women", "bottom", "trouser", "legging") }],
  notes: [
    "XS and XL are printed as one number, S-L as ranges; inside leg regular is 81 cm for every size.",
    "The table prints no conversion rows (its first row, headed 'UK', is the alpha labels).",
  ],
});

const shortsOrSkirts = (id: string, title: string, leaf: "short" | "skirt") =>
  table("womens", id, title, "womens", {
    sizes: W_UK,
    aliases: { eu: W_EU_SHORTS, fr: W_EU, us: W_US },
    bounds: { waist: exact([61, 65, 69, 73, 78, 84, 90, 98, 104]), hip: exact([86, 90, 94, 99, 104, 110, 116, 125, 131]) },
    points: true,
    scopes: [{ group: "bottoms", variant: `Women ${title}`, leaves: [`women:bottom:${leaf}`] }],
    notes: ["The 'EUROPEAN' row (32-48) and the 'FRANCE' row (34-50) differ by one step; each is stored as printed under its own system."],
  });

const PETITE = { fitClass: "Petite" };
const W_PETITE_UK = ["4", "6", "8", "10", "12", "14", "16"];
const W_PETITE_WAIST = [61, 63, 67, 71, 75, 80, 86];
const W_PETITE_HIP = [88, 90, 94, 98, 102, 107, 113];

const WOMEN_PETITE = table("womens", "womens-petite-clothing-4-16", "Womens Petite Clothing 4-16", "womens", {
  sizes: W_PETITE_UK,
  bounds: { chest: exact([79, 81, 85, 89, 93, 98, 104]), waist: exact(W_PETITE_WAIST), hip: exact(W_PETITE_HIP) },
  points: true,
  applicability: PETITE,
  scopes: [
    { group: "tops", variant: "Women Petite Tops", leaves: W_TOPS },
    { group: "dresses", variant: "Women Petite Dresses", leaves: W_FULL },
    { group: "outerwear", variant: "Women Petite Outerwear", leaves: W_OUTER },
  ],
  notes: [
    "Conversions are not stored: EU, IT and US are blank for UK 4, and the AU row (6, 10, 12 ... 18 for UK 6-16) skips a size and does not match the AU = UK rule of every other River Island table.",
  ],
});

const WOMEN_PETITE_ALPHA = table("womens", "womens-petite-clothing-xs-l", "Womens Petite Clothing - To Fit Sizes XS – L", "womens", {
  sizes: ["XS", "S", "M", "L"],
  aliases: {
    eu: ["34", ["36", "38"], ["40", "42"], ["44", "46"]],
    it: ["38", ["40", "42"], ["44", "46"], ["48", "50"]],
    us: ["2", ["4", "6"], ["8", "10"], ["12", "14"]],
    au: ["6", ["8", "10"], ["12", "14"], ["16", "18"]],
  },
  bounds: {
    chest: ranges(81, [85, 89], [93, 98], [104, 110]),
    waist: ranges(63, [67, 71], [75, 80], [86, 92]),
    hip: ranges(90, [94, 98], [102, 107], [113, 119]),
  },
  points: true,
  applicability: PETITE,
  scopes: [
    { group: "tops", variant: "Women Petite Alpha Tops", leaves: W_TOPS },
    { group: "dresses", variant: "Women Petite Alpha Dresses", leaves: W_FULL },
    { group: "outerwear", variant: "Women Petite Alpha Outerwear", leaves: W_OUTER },
  ],
  notes: ["XS is printed as one number, S-L as ranges across two sizes; the table's first row, headed 'UK', is the alpha labels."],
});

const WOMEN_PETITE_BOTTOMS = table("womens", "womens-petite-4-16", "Womens Petite 4-16", "womens", {
  sizes: W_PETITE_UK,
  aliases: {
    eu: ["32", "34", "36", "38", "40", "42", "44"],
    it: ["36", "38", "40", "42", "44", "46", "48"],
    us: ["0", "2", "4", "6", "8", "10", "12"],
    au: W_PETITE_UK,
  },
  bounds: { waist: exact(W_PETITE_WAIST), hip: exact(W_PETITE_HIP), inseam: same(7, 71) },
  points: true,
  applicability: PETITE,
  scopes: [{ group: "bottoms", variant: "Women Petite Jeans & Trousers", leaves: only("women", "bottom", "jean", "trouser") }],
  notes: ["Inseam is the table's 'Inside leg Extra Short' row: 71 cm for every size."],
});

const W_SHOE_LEAVES = without(leafKeysFor("women", "footwear"), "sock");
const WOMEN_SHOES = table("womens", "womens-shoe-size-conversion", "SHOE SIZE CONVERSION CHART", "womens", {
  sizes: ["2", "3", "4", "5", "6", "7", "8", "9", "10"],
  aliases: {
    eu: ["35", "36", "37", "38", "39", "40", "41", "42", "43"],
    us: ["4", "5", "6", "7", "8", "9", "10", "11", "12"],
  },
  bounds: { foot_length: exact([21.2, 22.0, 22.9, 23.7, 24.6, 25.4, 26.2, 27.0, 27.9]) },
  points: true,
  scopes: [{ group: "footwear", variant: "Women Shoes", leaves: W_SHOE_LEAVES }],
  notes: [
    "Foot length is printed in millimetres (212 ... 279) and stored in cm.",
    "The table's width, calf and wide-fit columns are misaligned in its first rows (e.g. UK 2 foot width '6', UK 3 '39') and are not stored; wide-fit lengths come from the separate 'Wide fit shoes' table.",
  ],
});

const WOMEN_WIDE_SHOES = table("womens", "womens-wide-fit-shoes", "Wide fit shoes", "womens", {
  sizes: ["2", "3", "4", "5", "6", "7", "8", "9"],
  aliases: { eu: ["35", "36", "37", "38", "39", "40", "41", "42"] },
  bounds: { foot_length: exact([21.2, 22.1, 22.9, 23.7, 24.6, 25.4, 26.3, 27.2]) },
  points: true,
  applicability: { fitClass: "Wide Fit" },
  scopes: [{ group: "footwear", variant: "Women Wide Fit Shoes", leaves: W_SHOE_LEAVES }],
  notes: ["Foot width (220-262 mm) and calf (353-395 mm) are printed too; Persona stores foot length only."],
});

/* ---------------------------------------------------------------- men */

const M_ALPHA = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL", "XXXXL", "5XL", "6XL"];
const M_CHEST = ranges([73, 79], [81, 87], [89, 94], [96, 102], [104, 109], [113, 117], [119, 124], [127, 132], [134, 140], [142, 148], [150, 155]);
const M_WAIST = ranges([61, 66], [68, 74], [76, 82], [84, 89], [91, 97], [99, 104], [106, 112], [114, 120], [122, 127], [129, 135], [137, 142]);
const M_ALPHA_NOTES = [
  "The 'EUROPEAN' row is a 0-10 code (XXS = 0 ... 6XL = 10), not an EU garment size, and the 'US' row repeats the alpha labels; neither is stored as an alias.",
];
const M_SLEEP = ["men:top:sleep-top", "men:bottom:sleep-bottom", "men:full-body:sleepwear-set"];

const MEN_TOPS = table("mens", "mens-tops-shirts", "Tops & Shirts", "mens", {
  sizes: M_ALPHA,
  bounds: { chest: M_CHEST },
  scopes: [{ group: "tops", variant: "Men Tops", leaves: without(leafKeysFor("men", "top"), "sleep-top") }],
  notes: M_ALPHA_NOTES,
});

const MEN_JACKETS = table("mens", "mens-jackets", "Jackets", "mens", {
  sizes: M_ALPHA,
  bounds: { chest: M_CHEST },
  scopes: [{ group: "outerwear", variant: "Men Jackets", leaves: without(leafKeysFor("men", "outerwear"), "blazer") }],
  notes: [...M_ALPHA_NOTES, "Cardigans sit in Persona's outerwear group; the Tops & Shirts table prints the same chest values."],
});

const MEN_FORMAL = table("mens", "mens-formal-jackets", "Formal Jackets", "mens", {
  sizes: ["34", "36", "38", "40", "42", "44", "46", "48", "50", "52"],
  aliases: {
    eu: ["44", "46", "48", "50", "52", "54", "56", "58", "60", "62"],
    us: ["34", "36", "38", "40", "42", "44", "46", "48", "50", "52"],
  },
  bounds: { chest: exact([86, 92, 97, 101, 106, 112, 117, 123, 127, 132]) },
  points: true,
  scopes: [{ group: "outerwear", variant: "Men Formal Jackets", leaves: ["men:outerwear:blazer"] }],
});

const M_LENGTHS = [
  ["Extra Short", 70],
  ["Short", 75],
  ["Regular", 80],
  ["Long", 85],
  ["Extra Long", 90],
  ["Extra Extra Long", 95],
] as const;
type MenLength = (typeof M_LENGTHS)[number][0];
const slug = (length: MenLength) => length.toLowerCase().replace(/ /g, "-");

function menJeans(length: MenLength, inseam: number): OfficialTable {
  const regular = length === "Regular";
  const uk = ["24", "26", "28", "30", "32", "34", "36", "38", "40", "42", "44", "46", "48"];
  return table("mens", regular ? "mens-jeans-trousers" : `mens-jeans-trousers-${slug(length)}`, "Jeans & Trousers", "mens", {
    sizes: uk,
    aliases: { eu: ["44", "46", "48", "50", "52", "54", "56", "58", "60", "62", "64", "66", "68"], us: uk },
    bounds: { waist: exact([61, 66, 71, 76, 81, 86, 92, 97, 102, 107, 112, 117, 122]), inseam: same(13, inseam) },
    points: true,
    ...(regular ? {} : { applicability: { fitClass: length } }),
    scopes: [
      {
        group: "bottoms",
        variant: regular ? "Men Jeans & Trousers" : `Men ${length} Leg Jeans & Trousers`,
        leaves: only("men", "bottom", "jean", "trouser"),
      },
    ],
    notes: [
      `Inseam is the table's ${length} leg row: one length (${inseam} cm) for every size.`,
      "UK 24's waist is printed '31' cm; its inch row gives 24 in (61 cm) and UK 26 is 66 cm, so it is stored as 61.",
    ],
  });
}

function menAlphaBottoms(length: MenLength, inseam: number): OfficialTable {
  const regular = length === "Regular";
  return table("mens", regular ? "mens-bottoms" : `mens-bottoms-${slug(length)}`, "Bottoms", "mens", {
    sizes: M_ALPHA,
    bounds: { waist: M_WAIST, inseam: same(11, inseam) },
    points: true,
    ...(regular ? {} : { applicability: { fitClass: length } }),
    scopes: [
      {
        group: "bottoms",
        variant: regular ? "Men Bottoms" : `Men ${length} Leg Bottoms`,
        leaves: regular
          ? without(leafKeysFor("men", "bottom"), "sleep-bottom")
          : only("men", "bottom", "jean", "trouser", "activewear-bottom"),
      },
    ],
    notes: [...M_ALPHA_NOTES, `Inseam is the table's ${length} leg row: one length (${inseam} cm) for every size.`],
  });
}

const MEN_PYJAMAS = table("mens", "mens-pyjamas-loungewear", "Pyjamas & Loungewear", "mens", {
  sizes: M_ALPHA.slice(0, 7),
  bounds: { chest: M_CHEST.slice(0, 7), waist: M_WAIST.slice(0, 7) },
  scopes: [
    { group: "tops", variant: "Men Pyjama Tops", leaves: ["men:top:sleep-top"] },
    { group: "bottoms", variant: "Men Pyjama Bottoms", leaves: ["men:bottom:sleep-bottom"] },
    { group: "dresses", variant: "Men Pyjama Sets", leaves: ["men:full-body:sleepwear-set"] },
  ],
  notes: [
    ...M_ALPHA_NOTES,
    "XS waist is printed '88 - 74' cm; its inch row (27-29 in) and the Bottoms and Underwear tables give 68-74, which is stored.",
  ],
});

/* ---------------------------------------------------------------- kids */

type KidsDept = "kids-girls" | "kids-boys" | "kids-unisex";
function kidsScopes(dept: KidsDept, name: string) {
  return [
    { group: "tops" as const, variant: `${name} Tops`, leaves: without(leafKeysFor(dept, "top"), "bra") },
    { group: "bottoms" as const, variant: `${name} Bottoms`, leaves: leafKeysFor(dept, "bottom") },
    { group: "dresses" as const, variant: `${name} Full-body`, leaves: leafKeysFor(dept, "full-body") },
    { group: "outerwear" as const, variant: `${name} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
  ];
}
const KIDS_NOTE = "Sizes are keyed on height in cm (one point per size); the printed age label is the age alias.";

const BABY_HEIGHT = [62, 68, 75, 80, 86, 92, 98, 104, 110];
const BABY = table("baby", "baby-clothing", "Baby Clothing", "kids", {
  sizes: BABY_HEIGHT.map(String),
  aliases: { age: ["0-3 Mths", "3-6 Mths", "6-9 Mths", "9-12 Mths", "12-18 Mths", "18-24 Mths", "2-3 Yrs", "3-4 Yrs", "4-5 Yrs"] },
  bounds: {
    height: exact(BABY_HEIGHT),
    chest: exact([43, 45, 47, 49, 51, 53, 55, 57, 59]),
    waist: exact([43, 45, 49, 50, 51, 52, 53, 54, 55]),
    hip: exact([42, 45, 50, 52, 54, 56, 58, 60, 62]),
  },
  points: true,
  scopes: kidsScopes("kids-unisex", "Baby"),
  notes: [
    KIDS_NOTE,
    "The 92 cm column is printed '1 1/2-2 YRS' and is stored as 18-24 months, the same span (the girls' and boys' guides print it '18-24m').",
    "Weight (0-3 to 9-12 months) is printed too; it is not a chart measurement.",
  ],
});

function babyByDept(dept: "kids-girls" | "kids-boys"): OfficialTable {
  const girls = dept === "kids-girls";
  const height = [62, 68, 75, 80, 86];
  return table(girls ? "girls" : "boys", `${girls ? "girls" : "boys"}-baby-clothing`, "Baby Clothing", girls ? "girls" : "boys", {
    sizes: height.map(String),
    aliases: { age: ["0-3m", "3-6m", "6-9m", "9-12m", "12-18m"] },
    bounds: { height: exact(height) },
    points: true,
    scopes: kidsScopes(dept, girls ? "Girls Baby" : "Boys Baby"),
    notes: [
      KIDS_NOTE,
      "Height only (weight is printed too and is not a chart measurement). Its 12-18m column (86 cm) is also printed by the 'Mini' table with full measurements; both are stored as printed, since products are sold in each run.",
    ],
  });
}

function mini(dept: "kids-girls" | "kids-boys"): OfficialTable {
  const girls = dept === "kids-girls";
  const height = [86, 92, 98, 104, 110];
  const title = girls ? "Mini Girls" : "Mini Boys";
  return table(girls ? "girls" : "boys", girls ? "mini-girls" : "mini-boys", title, girls ? "girls" : "boys", {
    sizes: height.map(String),
    aliases: { age: ["12-18m", "18-24m", "2-3Yr", "3-4Yr", "4-5Yr"] },
    bounds: {
      height: exact(height),
      chest: exact([51, 53, 55, 56, 58]),
      waist: exact([51, 52, 53, 54.5, 55]),
      hip: exact([51.5, 53, 56, 60, 62]),
    },
    points: true,
    scopes: kidsScopes(dept, title),
    notes: [KIDS_NOTE, ...(girls ? ["The inch rows are mislabelled 'Height (In)' for chest, waist and hip; the cm rows are unaffected."] : [])],
  });
}

const OLDER_HEIGHT = [110, 116, 122, 128, 134, 140, 146, 152, 158, 164];
const OLDER_AGE = ["5", "6", "7", "8", "9", "10", "11", "12", "13", "14"].map((age) => `${age} Yrs`);
const DUAL_AGE = ["5-6 Yrs", "7-8 Yrs", "9-10 Yrs", "11-12 Yrs", "13-14 Yrs"];
const DUAL_HEIGHT = ranges([110, 116], [122, 128], [134, 140], [146, 152], [158, 164]);

const OLDER_GIRLS = table("girls", "older-girls-single", "Older Girls - Single Size Guide", "girls", {
  sizes: OLDER_HEIGHT.map(String),
  aliases: { age: OLDER_AGE },
  bounds: {
    height: exact(OLDER_HEIGHT),
    chest: exact([58, 60.5, 63, 65, 68, 71.5, 75, 78, 81.5, 85]),
    waist: exact([55, 56, 57, 58, 60, 62, 64, 65.5, 67.5, 69]),
    hip: exact([62, 64, 66, 70, 73.5, 77, 80.5, 84, 87, 90]),
  },
  points: true,
  scopes: kidsScopes("kids-girls", "Older Girls"),
  notes: [KIDS_NOTE, "The size row prints the age in years as a bare number (5 ... 14); stored as '5 Yrs' ... '14 Yrs'."],
});

const OLDER_GIRLS_DUAL = table("girls", "older-girls-dual", "Older Girls - Dual Size Guide", "girls", {
  sizes: ["110-116", "122-128", "134-140", "146-152", "158-164"],
  aliases: { age: DUAL_AGE },
  bounds: {
    height: DUAL_HEIGHT,
    chest: ranges([58, 60.5], [63, 65], [68, 71.5], [75, 78], [81.5, 85]),
    waist: ranges([55, 56], [57, 58], [60, 62], [64, 65.5], [67.5, 69]),
    hip: ranges([62, 64], [66, 70], [73.5, 77], [80.5, 84], [87, 90]),
  },
  scopes: kidsScopes("kids-girls", "Older Girls Dual"),
  notes: ["Every value is a range spanning the two single sizes; sizes are keyed on the height range."],
});

const OLDER_BOYS = table("boys", "older-boys-single", "Older Boys - Single Size Guide", "boys", {
  sizes: OLDER_HEIGHT.map(String),
  aliases: { age: OLDER_AGE },
  bounds: {
    height: exact(OLDER_HEIGHT),
    chest: exact([58, 60.5, 63, 64, 67.5, 71, 74.5, 78, 82, 86]),
    waist: exact([55, 56, 57, 59, 61, 63.5, 66, 68, 71.5, 75]),
    hip: exact([62, 64, 66, 68, 71, 74.5, 78, 81, 85, 89]),
  },
  points: true,
  scopes: kidsScopes("kids-boys", "Older Boys"),
  notes: [KIDS_NOTE, "The size row (headed 'Age') prints the age in years as a bare number (5 ... 14); stored as '5 Yrs' ... '14 Yrs'."],
});

const OLDER_BOYS_DUAL = table("boys", "older-boys-dual", "Older Boys - Dual Size Guide", "boys", {
  sizes: ["110-116", "122-128", "134-140", "146-152", "158-164"],
  aliases: { age: DUAL_AGE },
  bounds: {
    height: DUAL_HEIGHT,
    chest: ranges([58, 60.5], [63, 64], [67.5, 71], [74.5, 78], [82, 86]),
    waist: ranges([55, 56], [57, 58], [61, 63.5], [66, 68], [71.5, 75]),
    hip: ranges([62, 64], [66, 68], [71, 74.5], [78, 81], [86, 89]),
  },
  scopes: kidsScopes("kids-boys", "Older Boys Dual"),
  notes: [
    "Every value is a range spanning the two single sizes; sizes are keyed on the height range.",
    "Kept exactly as printed where it differs from the single-size table: 7-8 waist 57-58 (single 8 = 59) and 13-14 hips 86-89 (single 13 = 85).",
  ],
});

/* ---------------------------------------------------------------- seed */

const TABLES: OfficialTable[] = [
  WOMEN_MAIN,
  WOMEN_ALPHA,
  WOMEN_NIGHTWEAR,
  WOMEN_SWIM,
  womenJeans("Regular", 81),
  womenJeans("Short", 76),
  womenJeans("Long", 86),
  womenJeans("Extra Long", 91),
  WOMEN_ALPHA_TROUSERS,
  shortsOrSkirts("womens-shorts", "Shorts", "short"),
  shortsOrSkirts("womens-skirts", "Skirts", "skirt"),
  WOMEN_PETITE,
  WOMEN_PETITE_ALPHA,
  WOMEN_PETITE_BOTTOMS,
  WOMEN_SHOES,
  WOMEN_WIDE_SHOES,
  MEN_TOPS,
  MEN_JACKETS,
  MEN_FORMAL,
  ...M_LENGTHS.map(([length, inseam]) => menJeans(length, inseam)),
  ...M_LENGTHS.map(([length, inseam]) => menAlphaBottoms(length, inseam)),
  MEN_PYJAMAS,
  BABY,
  babyByDept("kids-girls"),
  babyByDept("kids-boys"),
  mini("kids-girls"),
  mini("kids-boys"),
  OLDER_GIRLS,
  OLDER_GIRLS_DUAL,
  OLDER_BOYS,
  OLDER_BOYS_DUAL,
];

const unmodelled = (
  page: Page,
  sourceTableId: string,
  sourceTitle: string,
  audience: Audience,
  sizingCategory: SizingGroup,
  reason: string,
) => ({
  sourceTableId,
  sourceTitle,
  sourceUrl: PAGES[page].url,
  audience,
  sizingCategory,
  applicability: {},
  decidingMeasurements: [],
  coversLeaves: [],
  expectedLabels: {},
  verification: verified(page, sourceTitle),
  state: "unsupported" as const,
  reason,
});

const KIDS_SHOE_REASON = "UK junior/EU/US conversion only; no foot length.";

export const RIVER_ISLAND: BrandSeed = {
  brandKey: BRAND,
  brandName: "River Island",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["unisex"], reason: "The size guides are Womens, Mens, Girls, Boys, Babies and Teens; there is no unisex table." },
    ],
    gaps: [
      { leaves: ["women:top:bra", "kids-girls:top:bra"], reason: "Bras use the band/cup tables, which are inventoried but not modelled because Persona does not carry lingerie." },
      {
        leaves: ["women:footwear:sock", "men:footwear:sock", "kids-girls:footwear:sock", "kids-boys:footwear:sock", "kids-unisex:footwear:sock"],
        reason: "No sock table is published.",
      },
      {
        leaves: without(leafKeysFor("men", "footwear"), "sock"),
        reason: "The men's shoe tables are UK/EU/US conversions (UK 5-13, and S-XL = UK 6-12) with no foot length.",
      },
      {
        leaves: [
          ...without(leafKeysFor("kids-girls", "footwear"), "sock"),
          ...without(leafKeysFor("kids-boys", "footwear"), "sock"),
          ...without(leafKeysFor("kids-unisex", "footwear"), "sock"),
        ],
        reason: "The girls', boys' and baby footwear tables are UK junior/EU/US conversions (with ages for baby sizes) and print no foot length.",
      },
      {
        leaves: ["men:full-body:suit", "men:full-body:jumpsuit", "men:full-body:thobe", "men:full-body:set"],
        reason: "No men's table covers these: the men's guide prints jackets, tops & shirts, collars, formal jackets, jeans & trousers, bottoms, underwear and pyjamas.",
      },
    ],
  },
  unmodelledTables: [
    unmodelled("womens", "womens-fuller-bust", "Fuller Bust Size Guide", "womens", "tops", "Band/cup grid (30-40, A-G); lingerie, not modelled."),
    unmodelled("womens", "womens-bras-bikini-tops", "BRAS AND BIKINI TOPS", "womens", "tops", "Band/cup grid (30-40, A-G; one 34 row prints '32F', '32G'); lingerie, not modelled."),
    unmodelled("womens", "womens-shoes-s-m-l", "Shoes S, M, L", "womens", "footwear", "S/M/L = UK 3-4 / 5-6 / 7-8 conversion; no foot length."),
    unmodelled("womens", "womens-belts", "Belts", "womens", "bottoms", "Belt sizes by waist; accessory."),
    unmodelled("mens", "mens-shirt-collar", "Shirt Collar Sizes", "mens", "tops", "Collar 32.5-57.5 cm per alpha size; collar only. Shirts are sized on the Tops & Shirts chest table."),
    unmodelled("mens", "mens-shoe-conversion", "Shoe Size Conversion Chart", "mens", "footwear", "UK 5-13 / EU 39-47 / US 6-14 conversion; no foot length."),
    unmodelled("mens", "mens-shoe-s-m-l-xl", "Shoe Size Conversion Chart (S-XL)", "mens", "footwear", "S-XL = UK 6-7 ... 11-12 conversion; no foot length."),
    unmodelled("mens", "mens-belts", "Belts", "mens", "bottoms", "Belt sizes by waist; accessory."),
    unmodelled("mens", "mens-underwear", "Underwear", "mens", "bottoms", "Underwear (two tables, one headed 'Belts'); Persona does not carry underwear."),
    unmodelled("girls", "girls-shoe-conversion", "shoe size conversion chart", "girls", "footwear", KIDS_SHOE_REASON),
    unmodelled("girls", "girls-baby-footwear", "Baby Footwear", "girls", "footwear", KIDS_SHOE_REASON),
    unmodelled("girls", "girls-hats", "Hats", "girls", "tops", "Head circumference by age; accessory."),
    unmodelled("girls", "girls-belts", "Belts", "girls", "bottoms", "Belt waist; accessory."),
    unmodelled("boys", "boys-shoe-conversion", "shoe size conversion chart", "boys", "footwear", KIDS_SHOE_REASON),
    unmodelled("boys", "boys-baby-footwear", "Baby Footwear", "boys", "footwear", KIDS_SHOE_REASON),
    unmodelled("boys", "boys-hats", "Hats", "boys", "tops", "Head circumference by age (printed twice, once headed 'Belts'); accessory."),
    unmodelled("boys", "boys-belts", "Belts", "boys", "bottoms", "Belt waist; accessory."),
    unmodelled("baby", "baby-footwear", "Baby Footwear", "kids", "footwear", KIDS_SHOE_REASON),
    unmodelled("teens", "teens-girls-11-14", "Girls 11-14 yrs", "girls", "tops", "Repeats the Older Girls 12 and 14 values; its '11-12 yrs' labels would collide with the dual-size chart, so it is not stored separately."),
    unmodelled("teens", "teens-boys-11-14", "Boys 11-14 yrs", "boys", "tops", "Repeats the Older Boys 12 and 14 values; its '11-12 yrs' labels would collide with the dual-size chart, so it is not stored separately."),
  ],
  sourcesChecked: [
    { url: PAGES.womens.url, result: "17 tables: tops (UK and alpha), jeans & trousers by leg length, shorts, skirts, swimwear, nightwear, petite (3), shoes with foot length, wide fit, bras, belts." },
    { url: PAGES.mens.url, result: "12 tables: jackets, tops & shirts, collars, formal jackets, jeans & trousers and bottoms by leg length, pyjamas, underwear, belts, shoe conversions." },
    { url: PAGES.girls.url, result: "Baby clothing, Mini Girls, Older Girls single and dual, shoe/hat/belt tables." },
    { url: PAGES.boys.url, result: "Baby clothing, Mini Boys, Older Boys single and dual, shoe/hat/belt tables." },
    { url: PAGES.baby.url, result: "Baby clothing 0-3 months to 4-5 years with chest/waist/hip; baby footwear conversion." },
    { url: PAGES.teens.url, result: "Girls and Boys 11-14: repeats of the older single-size values." },
    { url: "https://www.riverisland.com/size-guide", result: "404." },
  ],
};
