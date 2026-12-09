import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import type { SizingGroup } from "@/lib/sizing/measurements";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Jack & Jones (menswear), JJXX (its womenswear line) and Jack & Jones Junior / JJXX Kids, transcribed
 * from the brand's own size guide pages:
 *
 *   https://www.jackjones.com/en-gb/content/size-guide          men (tops, bottoms, tailoring)
 *   https://www.jackjones.com/en-gb/plus-size/plus-size-fit-guide  men plus (2XL-8XL)
 *   https://www.jackjones.com/en-gb/jjxx/jjxx-size-guide         women (JJXX)
 *   https://www.jackjones.com/en-gb/kids/boys/size-guide-junior  boys (Junior)
 *   https://www.jackjones.com/en-gb/kids/girls/jjxx-kids-size-guide  girls (JJXX Kids)
 *
 * Captured in a real browser on 2026-12-04. Every table is headed "BODY MEASUREMENTS (CM)" and prints
 * one number per size, so values are stored as points.
 */

const BRAND = "jack_jones";
const URL = {
  men: "https://www.jackjones.com/en-gb/content/size-guide",
  plus: "https://www.jackjones.com/en-gb/plus-size/plus-size-fit-guide",
  women: "https://www.jackjones.com/en-gb/jjxx/jjxx-size-guide",
  boys: "https://www.jackjones.com/en-gb/kids/boys/size-guide-junior",
  girls: "https://www.jackjones.com/en-gb/kids/girls/jjxx-kids-size-guide",
};
const verified = (page: string, sha: string) => ({
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: `${page} body measurement tables (capture sha256 prefix ${sha})`,
});
const V = {
  men: verified("Size guide", "d6b3c9af6207f3db"),
  plus: verified("Size guide men plus", "92e1412db9391b1f"),
  women: verified("JJXX size guide women", "9cbdfb48b69bd597"),
  boys: verified("Junior size guide", "08f61e49dd207866"),
  girls: verified("JJXX Kids size guide", "cf580171e12a647a"),
};

const ranges = (...values: (number | [number, number])[]): SeedBound[] =>
  values.map((value) => (Array.isArray(value) ? value : [value, value]));
const noBra = (leaves: string[]) => leaves.filter((leaf) => !leaf.endsWith(":bra"));
const menOnly = (category: "top" | "bottom" | "full-body" | "outerwear", ...keep: string[]) =>
  leafKeysFor("men", category).filter((leaf) => keep.includes(leaf.split(":")[2]));

const table = (sourceTableId: string, title: string, url: string, audience: Audience, verification: ReturnType<typeof verified>) => ({
  brandKey: BRAND,
  sourceTableId,
  title,
  url,
  audience,
  verification,
});

// ---------------------------------------------------------------- men

const MEN_TOPS: OfficialTable = {
  ...table("men-tops", "Tops", URL.men, "mens", V.men),
  sizes: ["XS", "S", "M", "L", "XL", "XXL"],
  aliases: { neck: ["39", "40", "41", "42", "44", "46"] },
  bounds: {
    chest: exact([92, 96, 100, 104, 112, 120]),
    shoulder: exact([40.3, 41.5, 42.8, 44, 46.5, 49]),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Men Tops", leaves: leafKeysFor("men", "top") },
  ],
  notes: [
    "The guide's only alpha table for the upper body is 'TOPS'; it is the table the site links for jackets and knitwear too.",
    "The 'Height 182' row is the same for every size (a reference height, not a size key) and is not stored.",
    "Collar is the 'SHIRTS' conversion's EU collar size in cm (XS 39 ... XXL 46), stored as the neck label; its UK/US inch collar (15 ... 18) is not stored.",
  ],
};

/** The same TOPS table on jackets and knitwear, without the shirt collar (a tops-only label). */
const MEN_OUTERWEAR: OfficialTable = {
  ...MEN_TOPS,
  sourceTableId: "men-tops-outerwear",
  aliases: undefined,
  scopes: [{ group: "outerwear", variant: "Men Outerwear", leaves: leafKeysFor("men", "outerwear") }],
  notes: MEN_TOPS.notes?.filter((note) => !note.startsWith("Collar")),
};

const MEN_BOTTOMS: OfficialTable = {
  ...table("men-bottoms", "Bottoms", URL.men, "mens", V.men),
  sizes: ["28", "29", "30", "31", "32", "33", "34", "36", "38"],
  bounds: {
    waist: exact([76, 78.5, 81, 83.5, 86, 88.5, 91, 96, 101]),
    hip: exact([87, 89.5, 92, 94.5, 97, 99.5, 102, 107, 112]),
  },
  points: true,
  scopes: [{ group: "bottoms", variant: "Men Jeans & Trousers", leaves: menOnly("bottom", "trouser", "jean", "short") }],
  notes: [
    "Sizes are the waist in inches.",
    "The 'Inseam - bottoms 32\"' row (81 cm for every size) is the 32-inch leg length only, not each product's length, so no inseam is stored.",
  ],
};

const MEN_SWEAT: OfficialTable = {
  ...table("men-sweat-pants-shorts", "Sweat Pants & Shorts", URL.men, "mens", V.men),
  sizes: ["XS", "S", "M", "L", "XL", "XXL"],
  bounds: {
    waist: exact([76, 81, 86, 91, 96, 101]),
    hip: exact([87, 92, 97, 102, 107, 112]),
    inseam: exact([78, 79, 80, 81, 82, 83]),
  },
  points: true,
  scopes: [{ group: "bottoms", variant: "Men Sweat Pants & Shorts", leaves: leafKeysFor("men", "bottom") }],
  notes: [
    "The 'SWEAT PANTS & SHORTS' row puts one alpha size under one waist column (XS 28, S 30, M 32, L 34, XL 36, XXL 38); each size takes that column's waist and hip.",
    "Inseam is the 'Inseam - sweat pants' row.",
  ],
};

function tailoring(length: "Regular" | "Long"): OfficialTable {
  const regular = length === "Regular";
  return {
    ...table(regular ? "men-tailoring-regular" : "men-tailoring-long", `Tailoring ${length} Length`, URL.men, "mens", V.men),
    sizes: regular ? ["44", "46", "48", "50", "52", "54", "56", "58", "60"] : ["86", "90", "94", "98", "102", "106", "110", "114", "118"],
    ...(regular
      ? {
          aliases: {
            uk: ["34R", "36R", "38R", "40R", "41R", "42R", "44R", "46R", "48R"],
            us: ["34R", "36R", "38R", "40R", "41R", "42R", "44R", "46R", "48R"],
          },
        }
      : { applicability: { fitClass: "Long" } }),
    bounds: {
      chest: exact([88, 92, 96, 100, 104, 108, 112, 116, 120]),
      shoulder: exact([39, 40.3, 41.5, 42.8, 44, 45.3, 46.5, 47.8, 49]),
      waist: exact([75, 79, 83, 87, 91, 95, 99, 103, 107]),
      hip: exact([86, 90, 94, 98, 102, 106, 110, 114, 117]),
      inseam: exact(regular ? [79, 79.5, 80, 80.5, 81, 81.5, 82, 82.5, 83] : [83, 83.5, 84, 84.5, 85, 85.5, 86, 86.5, 87]),
    },
    points: true,
    scopes: [
      { group: "outerwear", variant: regular ? "Men Tailoring" : "Men Long Tailoring", leaves: ["men:outerwear:blazer"] },
      { group: "dresses", variant: regular ? "Men Suits" : "Men Long Suits", leaves: ["men:full-body:suit"] },
      { group: "bottoms", variant: regular ? "Men Suit Trousers" : "Men Long Suit Trousers", leaves: ["men:bottom:trouser"] },
    ],
    notes: [
      "Tailoring sizes are the European suit sizes; the table prints chest, shoulder, waist, hip and inseam for jacket and trousers together.",
      ...(regular
        ? ["UK/US come from the 'TAILORING' conversion (44 = 34R ... 60 = 48R; 52 is printed 41R), stored as printed."]
        : ["Long sizes (86 ... 118) have no UK/US conversion on the page."]),
    ],
  };
}

// ---------------------------------------------------------------- men plus

const PLUS_TOPS: OfficialTable = {
  ...table("men-plus-tops", "Plus Tops", URL.plus, "mens", V.plus),
  sizes: ["2XL", "3XL", "4XL", "5XL", "6XL", "7XL", "8XL"],
  bounds: {
    chest: exact([120, 128, 136, 144, 152, 160, 168]),
    shoulder: exact([49, 51.5, 52.8, 54, 55.5, 56.5, 57.5]),
  },
  points: true,
  applicability: { fitClass: "Plus" },
  scopes: [
    { group: "tops", variant: "Men Plus Tops", leaves: leafKeysFor("men", "top") },
    { group: "outerwear", variant: "Men Plus Outerwear", leaves: leafKeysFor("men", "outerwear") },
  ],
  notes: ["2XL repeats the main guide's XXL (chest 120, shoulder 49)."],
};

const PLUS_BOTTOMS: OfficialTable = {
  ...table("men-plus-bottoms", "Plus Bottoms", URL.plus, "mens", V.plus),
  sizes: ["40", "42", "44", "46", "48", "50", "52", "54", "56"],
  bounds: {
    waist: exact([106, 111, 116, 121, 126, 131, 136, 141, 146]),
    hip: exact([117, 122, 127, 132, 137, 142, 147, 152, 157]),
  },
  points: true,
  applicability: { fitClass: "Plus" },
  scopes: [{ group: "bottoms", variant: "Men Plus Bottoms", leaves: menOnly("bottom", "trouser", "jean", "short") }],
  notes: ["Sizes are the waist in inches."],
};

function plusTailoring(length: "Regular" | "Long"): OfficialTable {
  const regular = length === "Regular";
  return {
    ...table(regular ? "men-plus-tailoring-regular" : "men-plus-tailoring-long", `Plus Tailoring ${length} Length`, URL.plus, "mens", V.plus),
    sizes: regular
      ? ["64", "66", "68", "70", "72", "74", "76", "78", "80", "82", "84"]
      : ["126", "130", "134", "136", "142", "146", "150", "154", "158", "162", "166"],
    applicability: { fitClass: regular ? "Plus" : "Plus Long" },
    bounds: {
      chest: exact([128, 132, 136, 140, 144, 148, 152, 156, 160, 164, 168]),
      shoulder: exact([51.5, 52.8, 54, 55.3, regular ? 56.3 : 56.5, 57.8, 59, 60.3, 61.5, 62.8, 64]),
      waist: exact([115, 119, 123, 127, 131, 135, 139, 143, 147, 151, 155]),
      hip: exact([124, 128, 132, 136, 140, 144, 148, 152, 156, 160, 164]),
      inseam: exact(Array(11).fill(regular ? 79 : 83)),
    },
    points: true,
    scopes: [
      { group: "outerwear", variant: regular ? "Men Plus Tailoring" : "Men Plus Long Tailoring", leaves: ["men:outerwear:blazer"] },
      { group: "dresses", variant: regular ? "Men Plus Suits" : "Men Plus Long Suits", leaves: ["men:full-body:suit"] },
      { group: "bottoms", variant: regular ? "Men Plus Suit Trousers" : "Men Plus Long Suit Trousers", leaves: ["men:bottom:trouser"] },
    ],
    notes: [
      regular
        ? "The SIZE row prints 3XL ... 8XL under every second column only (3XL = 64, 4XL = 68 ... 8XL = 84), so no alpha alias is stored."
        : "The SIZE row prints T3XL ... T8XL under every second column only (T3XL = 126 ... T8XL = 166), so no alpha alias is stored.",
      ...(regular
        ? ["Fifth-column shoulder is printed 56.3 here and 56.5 in the long-length table; each is stored as printed."]
        : ["The fourth size is printed 136 (the series otherwise steps by 4: 126, 130, 134, -, 142); stored as printed."]),
    ],
  };
}

// ---------------------------------------------------------------- women (JJXX)

const WOMEN_TOPS: OfficialTable = {
  ...table("women-tops", "Tops", URL.women, "womens", V.women),
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL"],
  aliases: { eu: ["32", "34", "36", "38", ["40", "42"], "44", "46"] },
  bounds: {
    chest: exact([78, 82, 86, 90, 96, 102, 108]),
    waist: exact([60, 64, 68, 72, 78, 84, 90]),
    hip: exact([86, 90, 94, 98, 104, 110, 116]),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: noBra(leafKeysFor("women", "top")) },
    { group: "dresses", variant: "Women Full-body", leaves: leafKeysFor("women", "full-body") },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: [
    "The JJXX guide's only alpha body table is 'TOPS' (chest, waist and hip), so it also serves dresses, jumpsuits and outerwear.",
    "L is printed as EU 40-42.",
  ],
};

const WOMEN_BOTTOMS: OfficialTable = {
  ...table("women-bottoms", "Bottoms", URL.women, "womens", V.women),
  sizes: ["23", "24", "25", "26", "27", "28", "29", "30", "31", "32", "33", "34", "35"],
  bounds: {
    waist: exact([57, 59.5, 62, 64.5, 67, 69.5, 72, 74.5, 77, 79.5, 82, 84.5, 87]),
    hip: exact([83, 85.5, 88, 90.5, 93, 95.5, 98, 100.5, 103, 105.5, 108, 110.5, 113]),
  },
  points: true,
  scopes: [{ group: "bottoms", variant: "Women Jeans & Trousers", leaves: leafKeysFor("women", "bottom").filter((leaf) => /:(trouser|jean|short|skirt)$/.test(leaf)) }],
  notes: [
    "Sizes are the waist in inches.",
    "The 'Inseam - bottoms 32\"' row (80.5 cm for every size) is the 32-inch leg length only, so no inseam is stored.",
  ],
};

const WOMEN_ALPHA_BOTTOMS: OfficialTable = {
  ...table("women-bottoms-alpha", "Bottoms (XXS-XXL)", URL.women, "womens", V.women),
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL"],
  bounds: {
    waist: ranges([57, 59.5], [62, 64.5], [67, 69.5], [72, 74.5], [77, 79.5], [82, 84.5], 87),
    hip: ranges([83, 85.5], [88, 90.5], [93, 95.5], [98, 100.5], [103, 105.5], [108, 110.5], 113),
    inseam: exact([77.5, 78.5, 79.5, 80.5, 81.5, 82.5, 83.5]),
  },
  points: true,
  scopes: [{ group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom") }],
  notes: [
    "The alpha header spans two waist columns per size (XXS = 23-24, XS = 25-26 ... XL = 33-34) and one for XXL (35); each size's waist and hip run from its first column's value to its second's.",
    "Inseam is the 'Inseam - sweat pants' row, printed once per alpha size.",
  ],
};

// ---------------------------------------------------------------- kids

const JUNIOR_SIZES = ["134", "140", "146", "152", "158", "164", "170", "176"];
const JUNIOR_AGES = ["9", "10", "11", "12", "13", "14", "15", "16"];

const BOYS_TOPS: OfficialTable = {
  ...table("junior-tops-outerwear", "Tops & Outerwear", URL.boys, "boys", V.boys),
  sizes: JUNIOR_SIZES,
  aliases: { age: JUNIOR_AGES },
  bounds: { chest: exact([67.5, 71, 74.5, 78, 81.5, 85, 88.5, 92]) },
  points: true,
  scopes: [
    { group: "tops", variant: "Boys Tops", leaves: leafKeysFor("kids-boys", "top") },
    { group: "outerwear", variant: "Boys Outerwear", leaves: leafKeysFor("kids-boys", "outerwear") },
  ],
  notes: ["Sizes are the height-based EU kids sizes as printed; the table prints no body height, so none is stored."],
};

const BOYS_BOTTOMS: OfficialTable = {
  ...table("junior-bottoms", "Bottoms", URL.boys, "boys", V.boys),
  sizes: JUNIOR_SIZES,
  aliases: { age: JUNIOR_AGES },
  bounds: {
    waist: exact([63.5, 66, 68.5, 71, 73.5, 76, 78.5, 81]),
    hip: exact([72.1, 75, 77.9, 80.8, 84.9, 89, 91.5, 94]),
  },
  points: true,
  scopes: [{ group: "bottoms", variant: "Boys Bottoms", leaves: leafKeysFor("kids-boys", "bottom") }],
  notes: ["Sizes are the height-based EU kids sizes as printed; the table prints no body height, so none is stored."],
};

const GIRLS: OfficialTable = {
  ...table("jjxx-kids", "JJXX Kids", URL.girls, "girls", V.girls),
  sizes: ["128", "134", "140", "146", "152", "158", "164", "170", "176"],
  aliases: { age: ["8", "9", "10", "11", "12", "13", "14", "15", "16"] },
  bounds: {
    height: exact([128, 134, 140, 146, 152, 158, 164, 165, 166]),
    chest: exact([66, 69, 72, 75, 79, 82, 85, 87, 89]),
    waist: exact([59.5, 61.5, 63.5, 65.5, 67.5, 69.5, 71.5, 72.5, 73.5]),
    hip: exact([69.5, 73, 76.5, 80, 83.5, 87, 90, 92.5, 95]),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Girls Tops", leaves: noBra(leafKeysFor("kids-girls", "top")) },
    { group: "bottoms", variant: "Girls Bottoms", leaves: leafKeysFor("kids-girls", "bottom") },
    { group: "dresses", variant: "Girls Full-body", leaves: leafKeysFor("kids-girls", "full-body") },
    { group: "outerwear", variant: "Girls Outerwear", leaves: leafKeysFor("kids-girls", "outerwear") },
  ],
  notes: [
    "Sizes are the 'Size range' row; body height is its own row (170 and 176 are printed for heights 165 and 166).",
    "Decimal commas on the page (59,5) are stored as decimals.",
  ],
};

const TABLES: OfficialTable[] = [
  MEN_TOPS,
  MEN_OUTERWEAR,
  MEN_BOTTOMS,
  MEN_SWEAT,
  tailoring("Regular"),
  tailoring("Long"),
  PLUS_TOPS,
  PLUS_BOTTOMS,
  plusTailoring("Regular"),
  plusTailoring("Long"),
  WOMEN_TOPS,
  WOMEN_BOTTOMS,
  WOMEN_ALPHA_BOTTOMS,
  BOYS_TOPS,
  BOYS_BOTTOMS,
  GIRLS,
];

const unmodelled = (sourceTableId: string, sourceTitle: string, sourceUrl: string, audience: Audience, sizingCategory: SizingGroup, verification: ReturnType<typeof verified>, reason: string) => ({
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

export const JACK_JONES: BrandSeed = {
  brandKey: BRAND,
  brandName: "Jack & Jones",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["unisex"], reason: "The guides are split into men, women (JJXX), boys (Junior) and girls (JJXX Kids); no unisex table." },
      { departments: ["kids-unisex"], reason: "Kids are sized on the separate boys' (Junior) and girls' (JJXX Kids) guides, ages 8-16 only; no baby or unisex kids table." },
    ],
    gaps: [
      { leaves: menOnly("full-body", "jumpsuit", "thobe", "set", "sleepwear-set"), reason: "No jumpsuit, set or nightwear table; only suits are sized (tailoring)." },
      {
        leaves: [...leafKeysFor("men", "footwear"), ...leafKeysFor("women", "footwear"), ...leafKeysFor("kids-boys", "footwear"), ...leafKeysFor("kids-girls", "footwear")],
        reason: "'SHOES' is an EU 40-46 / UK 6-12 conversion with no foot length; the women's and kids' guides publish no shoe table.",
      },
      { leaves: ["women:top:bra", "kids-girls:top:bra"], reason: "No bra table is published, and Persona does not carry lingerie." },
      { leaves: leafKeysFor("kids-boys", "full-body"), reason: "The Junior guide prints tops/outerwear and bottoms tables only." },
    ],
  },
  unmodelledTables: [
    unmodelled("shoes", "Shoes", URL.men, "mens", "footwear", V.men, "EU 40-46 = UK 6-12 conversion; no foot length."),
    unmodelled("plus-trunks", "Trunks", URL.plus, "mens", "bottoms", V.plus, "3XL-6XL by waist 106-121 cm; underwear is not a Persona leaf."),
    unmodelled("plus-belts", "Belts", URL.plus, "mens", "bottoms", V.plus, "Belt length 105-150 cm; accessories are not a Persona leaf."),
  ],
  sourcesChecked: [
    { url: URL.men, result: "Tops, Bottoms + Sweat Pants & Shorts, Tailoring Regular and Long, Tailoring/Shirts/Shoes conversions." },
    { url: URL.plus, result: "Plus Tops 2XL-8XL, Bottoms 40-56, Tailoring Regular 64-84 and Long 126-166, Trunks, Belts." },
    { url: URL.women, result: "JJXX Tops XXS-XXL (EU), Bottoms 23-35 with alpha spans." },
    { url: URL.boys, result: "Junior Tops & Outerwear and Bottoms, 134-176 (age 9-16)." },
    { url: URL.girls, result: "JJXX Kids 128-176 (age 8-16) with height, chest, waist, hip." },
    { url: "https://www.jackjones.com/en-gb/content/size-guide/jeans-fit-guide", result: "Fit descriptions only; no measurements." },
    { url: "https://www.jackjones.com/en-gb/size-guide", result: "404; the guide lives at /content/size-guide." },
  ],
};
