import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Apricot (UK womenswear), transcribed from the brand's own size guide.
 *
 *   https://www.apricotonline.co.uk/on/demandware.store/Sites-apricot-uk-Site/en_GB/Product-SizeChart?cid=size-guide
 *
 * The "Size guide" link on every product page opens this content slot. Captured on 2026-12-04.
 * It prints an International conversion (UK 6-28 to XXS-5X / US / Europe / FR-ES / Italy / AUS-NZ /
 * Russia / Japan), a Jeans size guide (26-36 to UK 8-18), a Body Measurement table (UK 6-28 with
 * bust/waist/hips in cm and inches), a Shoe size guide (UK 3-8 with foot length in cm) and a Belt
 * size guide.
 */

const BRAND = "apricot";
const SOURCE_URL =
  "https://www.apricotonline.co.uk/on/demandware.store/Sites-apricot-uk-Site/en_GB/Product-SizeChart?cid=size-guide";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "Product-SizeChart cid=size-guide content slot (capture sha256 prefix 944fae32e4636fc0)",
};
const base = (sourceTableId: string, title: string) => ({
  brandKey: BRAND,
  sourceTableId,
  title,
  url: SOURCE_URL,
  audience: "womens" as const,
  verification: VERIFIED,
});

const BODY: OfficialTable = {
  ...base("body-measurement", "Body Measurement (UK 6-28)"),
  sizes: ["6", "8", "10", "12", "14", "16", "18", "20", "22", "24", "26", "28"],
  aliases: {
    alpha: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "1X", "2X", "3X", "4X", "5X"],
    us: ["2", "4", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24"],
    eu: ["32", "34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54"],
    fr: ["34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56"],
    es: ["34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56"],
    it: ["38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58", "60"],
    au: ["6", "8", "10", "12", "14", "16", "18", "20", "22", "24", "26", "28"],
    ru: ["40", "42", "44", "46", "48", "50", "52", "54", "56", "58", "60", "62"],
    jp: ["7", "9", "11", "13", "15", "17", "19", "21", "22", "24", "26", "28"],
  },
  bounds: {
    chest: exact([77, 82, 87, 92, 97, 102, 108, 114, 120, 125, 130, 135]),
    waist: exact([60, 65, 70, 75, 80, 85, 91, 97, 103, 108, 113, 118]),
    hip: exact([85, 90, 95, 100, 105, 110, 116, 122, 128, 133, 138, 143]),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Women Clothing", leaves: leafKeysFor("women", "top").filter((leaf) => leaf !== "women:top:bra") },
    { group: "bottoms", variant: "Women Clothing", leaves: leafKeysFor("women", "bottom").filter((leaf) => leaf !== "women:bottom:jean") },
    { group: "dresses", variant: "Women Clothing", leaves: leafKeysFor("women", "full-body") },
    { group: "outerwear", variant: "Women Clothing", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: [
    "Sizes are UK; bust/waist/hips are single cm values per size (inches also printed). 'Bust' is stored as chest.",
    "Aliases come from the International table on the same page: Standard (XXS-5X), US, Europe, FR/ES, Italy, AUS/NZ, Russia, Japan. Japan prints 21 then 22 for UK 20 and 22; stored as printed.",
    "Jeans are excluded here: they are labelled 26-36 on the Jeans size guide, and '26'/'28' would otherwise collide with UK 26/28.",
  ],
};

const JEANS: OfficialTable = {
  ...base("jeans", "Jeans Size Guide (26-36)"),
  sizes: ["26", "28", "30", "32", "34", "36"],
  aliases: {
    uk: ["8", "10", "12", "14", "16", "18"],
    alpha: ["XS", "S", "M", "L", "XL", "XXL"],
    us: ["4", "6", "8", "10", "12", "14"],
  },
  bounds: {
    waist: exact([65, 70, 75, 80, 85, 91]),
    hip: exact([90, 95, 100, 105, 110, 116]),
  },
  points: true,
  scopes: [{ group: "bottoms", variant: "Women Jeans", leaves: ["women:bottom:jean"] }],
  notes: [
    "The Jeans size guide prints jeans size 26-36 against UK 8-18, 'EU XS'-'EU XXL' (stored as alpha) and US 4-14, with no measurements of its own.",
    "Waist and hips are the Body Measurement table's values for the UK size each jeans size is printed against (26 = UK 8 ... 36 = UK 18).",
  ],
};

const SHOES: OfficialTable = {
  ...base("shoes", "Shoe Size Guide (UK 3-8)"),
  sizes: ["3", "4", "5", "6", "7", "8"],
  aliases: {
    eu: ["36", "37", "38", "39", "40", "41"],
    us: ["5.5", "6.5", "7.5", "8.5", "9.5", "10.5"],
  },
  bounds: { foot_length: exact([23, 23, 23.8, 24.6, 25.4, 26.2]) },
  points: true,
  scopes: [{ group: "footwear", variant: "Women Shoes", leaves: leafKeysFor("women", "footwear").filter((leaf) => leaf !== "women:footwear:sock") }],
  notes: ["Sizes are UK. 'Foot length/cms' prints 23 for both UK 3 and UK 4; stored as printed."],
};

export const APRICOT: BrandSeed = {
  brandKey: BRAND,
  brandName: "Apricot",
  charts: [BODY, JEANS, SHOES].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["men", "unisex"], reason: "Apricot is a womenswear brand; the size guide covers women only." },
      { departments: ["kids-girls", "kids-boys", "kids-unisex"], reason: "Apricot sells no kidswear; no kids table is published." },
    ],
    gaps: [
      { leaves: ["women:top:bra"], reason: "No bra table is published, and Persona does not carry lingerie." },
      { leaves: ["women:footwear:sock"], reason: "No sock table is published." },
    ],
  },
  unmodelledTables: [
    {
      sourceTableId: "belts",
      sourceTitle: "Belt Size Guide",
      sourceUrl: SOURCE_URL,
      audience: "womens",
      sizingCategory: "bottoms",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: {},
      verification: VERIFIED,
      state: "unsupported",
      reason: "Belts (XS 4-6 / S 8-10 / M 12-14 by waist and top-hip) are an accessory with no Persona leaf.",
    },
  ],
  sourcesChecked: [
    { url: SOURCE_URL, result: "International conversion, Jeans size guide, Body Measurement (UK 6-28), Shoe size guide (UK 3-8 foot length), Belt size guide." },
    { url: "https://www.apricotonline.co.uk/wide-leg-woven-tailored-trousers/J045625-Dark-GreyCharcoal.html", result: "Product page 'Size guide' link points at the content slot above." },
  ],
};
