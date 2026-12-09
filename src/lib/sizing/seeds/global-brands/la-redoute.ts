import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * La Redoute (La Redoute Collections and its collaborations), from the brand's own size guide.
 *
 *   https://www.laredoute.com/sizeguide.aspx
 *
 * Captured in a real browser on 2026-12-04. The laredoute.fr and laredoute.co.uk guides and every
 * product/category page answered with a bot challenge (403, "Country challenge"); this international
 * guide is the one official La Redoute size page that could be read. Its tabs (Women / Men / Children
 * / Footwear) were mapped to their tables through the page's `sizeguide-bloc-N-M` containers, and
 * the column spans of every misaligned-looking row were read from the rendered `colSpan` attributes.
 *
 * The page is old and has several printing faults; each is recorded in the chart notes, and anything
 * that cannot be read with certainty is withheld rather than guessed.
 */

const BRAND = "la_redoute";
const URL = "https://www.laredoute.com/sizeguide.aspx";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en",
  evidenceLocator: "laredoute.com size guide, rendered tables + colSpans (capture sha256 prefix 61beb2d89962699f)",
};

/** "70/74" or "65-68" → [70, 74]; "88" → [88, 88]; "29/" (a printing fault, see notes) → [29, 29]. */
const cells = (values: string[]): SeedBound[] =>
  values.map((value) => {
    const [min, max] = value.split(/[/-]/).filter(Boolean).map((part) => Number(part.replace(",", ".")));
    return [min, max ?? min] as const;
  });

const without = (leaves: string[], ...drop: string[]) => leaves.filter((leaf) => !drop.includes(leaf.split(":")[2]));

// ---------------------------------------------------------------------------------------------
// Women — "Ready to wear"
// ---------------------------------------------------------------------------------------------

const W_UK = ["2", "4", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24", "26", "28", "30", "32", "34", "36", "38", "40"];
const WOMEN: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "women-ready-to-wear",
  title: "Women — ready to wear",
  url: URL,
  audience: "womens",
  verification: VERIFIED,
  sizes: W_UK,
  aliases: {
    uk: W_UK,
    us: ["0", "2", "4", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24", "26", "28", "30", "32", "34", "36", "38"],
    alpha: ["XXS", "XXS", "XS", "XS", "S", "S", "M", "M", "L", "L", "XL", "XL", "XXL", "XXL", "3XL", "3XL", "4XL", "4XL", "5XL", "5XL"],
  },
  bounds: {
    chest: cells(["70/74", "74/78", "78/82", "82/86", "86/90", "90/94", "94/98", "98/102", "102/106", "106/110", "110/116", "116/122", "122/128", "128/134", "134/140", "140/146", "146/154", "154/162", "162/170", "170/178"]),
    waist: cells(["50/54", "54/58", "58/62", "62/66", "66/70", "70/74", "74/78", "78/82", "82/86", "86/90", "90/98", "98/106", "106/114", "114/122", "122/130", "130/138", "138/146", "146/156", "156/166", "166/176"]),
    hip: [
      ...cells(["76/80", "80/84", "84/88", "88/92", "92/96", "96/100", "100/104"]),
      null,
      ...cells(["108/112", "112/116", "116/122", "122/128", "128/134", "134/140", "140/146", "146/152", "152/160", "160/168", "168/176", "176/184"]),
    ],
  },
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: without(leafKeysFor("women", "top"), "bra") },
    { group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom") },
    { group: "dresses", variant: "Women Dresses", leaves: leafKeysFor("women", "full-body") },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: [
    "The table prints two blocks (UK 2-20 and UK 22-40) with centimetre and inch rows; the centimetre rows are stored.",
    "UK 16 hips: the cm row prints '108/112', the same as UK 18 (the inch row's 40.5-42 in is 103-107 cm). The cell is withheld (null) rather than corrected.",
    "French sizes are not stored. The first block prints FR 30-48 against UK 2-20 (FR = UK + 28), but the second block's FR row has nine values (52 ... 68) for ten columns with no span, so whether UK 22 is FR 52 or unprinted cannot be read with certainty; FR is recorded here only: UK 2-20 = FR 30-48.",
    "Alpha ('General size') spans two UK sizes each, as printed (XXS = UK 2 and 4 ...).",
  ],
};

// ---------------------------------------------------------------------------------------------
// Men
// ---------------------------------------------------------------------------------------------

const M_ALPHA = ["XS", "S", "M", "L", "XL", "XXL", "XXXL", "XXXXL"];
const M_CHEST = cells(["76-79", "80-88", "89-97", "98-106", "107-115", "116-124", "125-133", "134-142"]);
const MEN_TOPS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "men-knitwear-tshirts-pyjamas",
  title: "Men — Knitwears / T-Shirts / Pyjamas",
  url: URL,
  audience: "mens",
  verification: VERIFIED,
  sizes: M_ALPHA,
  bounds: { chest: M_CHEST },
  scopes: [
    { group: "tops", variant: "Men Tops", leaves: ["men:top:t-shirt", "men:top:polo-shirt", "men:top:knit", "men:top:hoodie", "men:top:activewear-top", "men:top:sleep-top"] },
    { group: "outerwear", variant: "Men Knit Outerwear", leaves: ["men:outerwear:cardigan"] },
    { group: "dresses", variant: "Men Pyjama Sets", leaves: ["men:full-body:sleepwear-set"] },
  ],
  notes: [
    "The Knitwears, T-Shirts and Pyjamas tabs each print this same chest table (XS-XXXXL).",
    "Cardigans are knitwear; pyjama sets use the Pyjamas tab.",
  ],
};

const M_TROUSER_COLUMNS = {
  uk: ["26", "28", "29", "30", "31", "32", "33", "34", "36", "38", "39", "40", "42", "43", "44", "46", "48"],
  us: ["25W", "27W", "29W", "31W", "31W", "32W", "34W", "34W", "35W", "37W", "38W", "40W", "42W", "43W", "45W", "46W", "48W"],
  fr: ["34", "34", "36", "38", "38", "40", "42", "42", "44", "46", "48", "50", "52", "54", "56", "58", "60"],
};
const MEN_TROUSERS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "men-jeans-trousers",
  title: "Men — Jeans, Trousers (and Swimwear)",
  url: URL,
  audience: "mens",
  verification: VERIFIED,
  sizes: M_TROUSER_COLUMNS.uk,
  aliases: M_TROUSER_COLUMNS,
  bounds: {
    waist: cells(["65-68", "69-72", "73-76", "77-80", "79-80", "81-84", "85-86", "85-88", "89-92", "93-96", "97-100", "101-104", "105-108", "109-112", "113-116", "117-120", "121-124"]),
    hip: exact([88, 91, 94, 97, 98, 100, 101, 103, 106, 107, 112, 115, 118, 119, 120, 121, 124]),
  },
  points: true,
  scopes: [{ group: "bottoms", variant: "Men Bottoms", leaves: ["men:bottom:trouser", "men:bottom:jean", "men:bottom:swim-short"] }],
  notes: [
    "Primary labels are the 'SIZE CODE UK' row (one per column). The US row (31W, 34W) and FR row (34, 38, 42) each span two columns (colSpan 2), so those labels answer two rows, as printed.",
    "Hips are printed as one number per size; waists as ranges, some overlapping (77-80 / 79-80, 85-86 / 85-88) as printed.",
    "The Swimwear tab prints the same table, so swim shorts are sized on it.",
  ],
};

const MEN_SHOES: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "men-footwear",
  title: "Size guide man (footwear)",
  url: URL,
  audience: "mens",
  verification: VERIFIED,
  sizes: ["39", "39.5", "40", "40.5", "41", "41.5", "42", "42.5", "43", "43.5", "44", "44.5", "45", "45.5", "46", "46.5", "47", "47.5", "48", "48.5", "49"],
  aliases: {
    eu: ["39", "39.5", "40", "40.5", "41", "41.5", "42", "42.5", "43", "43.5", "44", "44.5", "45", "45.5", "46", "46.5", "47", "47.5", "48", "48.5", "49"],
    uk: ["5.5", "6", "6.5", "7", "7.5", "7.5", "8", "8.5", "9", "9.5", "9.5", "10", "10.5", "11", "11", "11.5", "12", "12.5", "13", "13.5", "14"],
    us: ["6", "6.5", "7", "7.5", "8", "8", "8.5", "9", "9.5", "9.5", "10", "10.5", "11", "11.5", "11.5", "12", "12.5", "13", "13.5", "14", "14.5"],
  },
  bounds: { foot_length: exact([25, 25.4, 25.7, 26, 26.4, 26.7, 27, 27.4, 27.7, 28, 28.4, 28.7, 29, 29.4, 29.7, 30, 30.4, 30.7, 31, 31.4, 31.7]) },
  points: true,
  scopes: [{ group: "footwear", variant: "Men Shoes", leaves: without(leafKeysFor("men", "footwear"), "sock") }],
  notes: [
    "Primary labels are the FR (continental) column; decimal commas written as points.",
    "FR 38 and 38.5 are listed with no cm, inch, UK or US value and are not stored.",
    "Printing faults read from the table's own inch column and sequence: FR 45 cm '29/' is 29 (11.41 in = 28.98 cm); FR 46 US '115' and FR 46.5 UK '115' are 11.5 (between 11 and 12 on rows printed as 11 / 12).",
  ],
};

const WOMEN_SHOES: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "women-footwear",
  title: "Size guide woman (footwear)",
  url: URL,
  audience: "womens",
  verification: VERIFIED,
  sizes: ["35", "35.5", "36", "36.5", "37", "37.5", "38", "38.5", "39", "39.5", "40", "40.5", "41", "41.5", "42", "42.5", "43"],
  aliases: {
    eu: ["35", "35.5", "36", "36.5", "37", "37.5", "38", "38.5", "39", "39.5", "40", "40.5", "41", "41.5", "42", "42.5", "43"],
    uk: ["2.5", "3", "3.5", "4", "4", "4.5", "5", "5.5", "5.5", "6", "6.5", "7", "7.5", "7.5", "8", "8.5", "9"],
    us: ["4", "4.5", "5", "5.5", "5.5", "6", "6.5", "7", "7.5", "7.5", "8", "8.5", "9", "9.5", "9.5", "10", "10.5"],
  },
  bounds: { foot_length: exact([22.4, 22.7, 23, 23.4, 23.7, 24, 24.4, 24.7, 25, 25.4, 25.7, 26, 26.4, 26.7, 27, 27.4, 27.7]) },
  points: true,
  scopes: [{ group: "footwear", variant: "Women Shoes", leaves: without(leafKeysFor("women", "footwear"), "sock") }],
  notes: ["Primary labels are the FR (continental) column; decimal commas written as points. UK/US repeat on adjacent rows as printed."],
};

// ---------------------------------------------------------------------------------------------
// Children
// ---------------------------------------------------------------------------------------------

const KIDS_NOTES = [
  "Sizes are keyed on height in cm (stored as the one point per size); the age row ('Ages USA/UK/FR') is the age alias.",
  "Every body value is printed as one number per size. The inch rows are not stored.",
];

function kidsClothing(dept: "kids-girls" | "kids-boys" | "kids-unisex") {
  const name = dept === "kids-girls" ? "Girls" : dept === "kids-boys" ? "Boys" : "Baby";
  return [
    { group: "tops" as const, variant: `${name} Tops`, leaves: without(leafKeysFor(dept, "top"), "bra") },
    { group: "bottoms" as const, variant: `${name} Bottoms`, leaves: leafKeysFor(dept, "bottom") },
    { group: "dresses" as const, variant: `${name} Full-body`, leaves: leafKeysFor(dept, "full-body") },
    { group: "outerwear" as const, variant: `${name} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
  ];
}

const BABY_HEIGHT = [50, 54, 60, 67, 71, 74, 81, 86];
const BABY: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "baby-0-2-years",
  title: "Baby 0-2 Years",
  url: URL,
  audience: "kids",
  verification: VERIFIED,
  sizes: BABY_HEIGHT.map(String),
  aliases: { age: ["New born", "1 month", "3 month", "6 month", "9 month", "12 month", "18 month", "2 years"] },
  bounds: { height: exact(BABY_HEIGHT) },
  points: true,
  scopes: kidsClothing("kids-unisex"),
  notes: [
    ...KIDS_NOTES,
    "The baby table prints height and weight only (weight 3.3-12 kg is not a chart measurement). Its inch row (7, 10, 12 ... 26) does not convert the cm heights and is ignored.",
  ],
};

const GIRLS_HEIGHT = [81, 86, 94, 102, 108, 114, 120, 126, 132, 138, 144, 150, 156, 162];
const GIRLS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "girls-2-16-years",
  title: "Girls 2-16 Years",
  url: URL,
  audience: "girls",
  verification: VERIFIED,
  sizes: GIRLS_HEIGHT.map(String),
  aliases: { age: ["18 months", "2 years", "3 years", "4 years", "5 years", "6 years", "7 years", "8 years", "9 years", "10 years", "11 years", "12 years", "14 years", "16 years"] },
  bounds: {
    height: exact(GIRLS_HEIGHT),
    chest: exact([49, 51, 53, 55, 56, 58, 60, 63, 66, 69, 73, 78, 83, 86]),
    waist: exact([47, 48, 50, 51, 52, 53, 54, 57, 58, 60, 61, 63, 65, 67]),
    hip: exact([50, 54, 56, 58, 60, 63, 66, 69, 73, 76, 79, 84, 89, 93]),
  },
  points: true,
  scopes: kidsClothing("kids-girls"),
  notes: KIDS_NOTES,
};

const BOYS_HEIGHT = [86, 94, 102, 108, 114, 120, 126, 132, 138, 144, 150, 162, 174];
const BOYS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "boys-2-16-years",
  title: "Boys 2-16 Years",
  url: URL,
  audience: "boys",
  verification: VERIFIED,
  sizes: BOYS_HEIGHT.map(String),
  aliases: { age: ["2 years", "3 years", "4 years", "5 years", "6 years", "7 years", "8 years", "9 years", "10 years", "11 years", "12 years", "14 years", "16 years"] },
  bounds: {
    height: exact(BOYS_HEIGHT),
    chest: exact([51, 53, 55, 56, 58, 60, 63, 66, 69, 72, 76, 84, 90]),
    waist: exact([48, 50, 51, 52, 53, 54, 57, 59, 61, 63, 66, 71, 76]),
    hip: exact([54, 56, 58, 60, 62, 65, 68, 71, 74, 77, 81, 88, 94]),
  },
  points: true,
  scopes: kidsClothing("kids-boys"),
  notes: KIDS_NOTES,
};

const CHILD_SHOE = {
  fr: ["16", "17", "18", "19", "20", "21", "22", "23", "24", "25", "26", "27", "28", "29", "30", "31", "32", "33", "34", "35", "36", "37", "38", "39", "40", "41"],
  uk: ["0.5", "1.5", "2", "3", "3.5", "4.5", "5.5", "6", "7", "7.5", "8.5", "9", "10", "11", "11.5", "12.5", "13", "1", "2", "2.5", "3.5", "4", "5", "6", "6.5", "7"],
  cm: [9.7, 10.4, 11, 11.7, 12.4, 13, 13.7, 14.4, 15, 15.7, 16.4, 17, 17.7, 18.4, 19, 19.7, 20.4, 21, 21.7, 22.4, 23, 23.7, 24.4, 25, 25.7, 26.4],
};
function childShoes(audience: "kids" | "girls" | "boys", dept: "kids-unisex" | "kids-girls" | "kids-boys", variant: string): OfficialTable {
  return {
    brandKey: BRAND,
    sourceTableId: `child-footwear-${audience}`,
    title: "Size guide child (footwear)",
    url: URL,
    audience,
    verification: VERIFIED,
    sizes: CHILD_SHOE.fr,
    aliases: { eu: CHILD_SHOE.fr, uk: CHILD_SHOE.uk },
    bounds: { foot_length: exact(CHILD_SHOE.cm) },
    points: true,
    scopes: [{ group: "footwear", variant, leaves: without(leafKeysFor(dept, "footwear"), "sock") }],
    notes: [
      "One children's footwear table (FR 16-41) for every child; primary labels are the FR column, decimal commas written as points.",
      "US sizes are not stored: FR 41 prints '-' for US, so the US column does not cover every row (US 1-12.5 then 1.5-8 as printed for FR 16-40).",
    ],
  };
}

const TABLES: OfficialTable[] = [
  WOMEN,
  WOMEN_SHOES,
  MEN_TOPS,
  MEN_TROUSERS,
  MEN_SHOES,
  BABY,
  GIRLS,
  BOYS,
  childShoes("kids", "kids-unisex", "Baby Shoes"),
  childShoes("girls", "kids-girls", "Girls Shoes"),
  childShoes("boys", "kids-boys", "Boys Shoes"),
];

const unmodelled = (sourceTableId: string, sourceTitle: string, audience: "mens" | "womens", sizingCategory: "tops" | "bottoms" | "outerwear", reason: string) => ({
  sourceTableId,
  sourceTitle,
  sourceUrl: URL,
  audience,
  sizingCategory,
  applicability: {},
  decidingMeasurements: [],
  coversLeaves: [],
  expectedLabels: {},
  verification: VERIFIED,
  state: "unsupported" as const,
  reason,
});

export const LA_REDOUTE: BrandSeed = {
  brandKey: BRAND,
  brandName: "La Redoute",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["unisex"], reason: "The guide has no unisex clothing table; its tabs are Women, Men, Children, Footwear and Bedding." },
    ],
    gaps: [
      { leaves: ["women:top:bra", "kids-girls:top:bra"], reason: "Bras use the separate band/cup table, which is inventoried but not modelled because Persona does not carry lingerie." },
      {
        leaves: ["women:footwear:sock", "men:footwear:sock", "kids-girls:footwear:sock", "kids-boys:footwear:sock", "kids-unisex:footwear:sock"],
        reason: "No sock table is published.",
      },
      { leaves: ["men:top:shirt"], reason: "The Shirts tab prints collar sizes only (35/36-55/56 cm = XS-7XL); there is no chest or other stored body measurement for shirts." },
      {
        leaves: ["men:outerwear:jacket", "men:outerwear:blazer", "men:outerwear:activewear-jacket", "men:full-body:suit"],
        reason:
          "The 'Jackets, suits' tab prints 14 chest columns (74-77 ... 124-128) under 7 alpha headers, with UK/FR/US code rows (US 0-26, FR 30-56) that are women's codes; the table is internally inconsistent and is not stored.",
      },
      {
        leaves: ["men:bottom:short", "men:bottom:activewear-bottom", "men:bottom:sleep-bottom", "men:full-body:jumpsuit", "men:full-body:thobe", "men:full-body:set"],
        reason: "No table covers these: the men's tabs are jackets/suits, knitwear, T-shirts, pyjamas (chest only), shirts, jeans/trousers, swimwear and underwear.",
      },
    ],
  },
  unmodelledTables: [
    unmodelled("women-bras", "Women — bras", "womens", "tops", "Band (under-bust 63-117 cm, FR 80-130 / UK-US 30-50) and cup A-H tables; lingerie, not modelled. Its second 'G Cup' heading is presumably H."),
    unmodelled("men-jackets-suits", "Men — Jackets, suits.", "mens", "outerwear", "14 chest columns under 7 alpha headers with women's UK/FR/US code rows; internally inconsistent (see gap)."),
    unmodelled("men-shirts", "Men — Shirts", "mens", "tops", "Collar 35/36-55/56 cm (FR) = XS-7XL (US/UK); collar only, no stored body measurement."),
    unmodelled("men-underwear", "Men — Underwear", "mens", "bottoms", "Underwear; Persona does not carry underwear."),
  ],
  sourcesChecked: [
    { url: URL, result: "International guide: women (ready to wear, bras), men (8 tabs), children (baby, girls, boys), footwear (women, men, child), bedding." },
    { url: "https://www.laredoute.fr/sizeguide.aspx", result: "403 bot challenge ('Just a moment...'), desktop and mobile." },
    { url: "https://www.laredoute.co.uk/", result: "403 'Country challenge'." },
    { url: "https://www.laredoute.com/pplp/100/cat-157878.aspx", result: "403 on category and product pages; no product-level size guide could be read." },
  ],
};
