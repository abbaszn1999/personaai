import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Russell (Russell Athletic Europe, formerly Russell Europe / Russell Collection corporate wear),
 * transcribed from the brand's own size guide:
 *
 *   https://www.russellathleticeurope.com/size-guide   (MEN: Shirts / Trousers / Sweat Pants, WOMEN, YOUTH)
 *
 * Captured in a real browser on 2026-12-05 (every tab clicked; the product pages' 'Size guide' button
 * opens this page). russelleurope.com redirects to russellathleticeurope.com. All values are body
 * 'to fit' measurements in cm.
 */

const BRAND = "russell";
const URL = "https://www.russellathleticeurope.com/size-guide";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en",
  evidenceLocator: "Russell Athletic Europe size guide, MEN/WOMEN/YOUTH tabs (capture sha256 prefix 2665e2a0a2843252; tab tables d9955038c4ee9b0b)",
};
const base = (sourceTableId: string, title: string, audience: Audience) => ({ brandKey: BRAND, sourceTableId, title, url: URL, audience, verification: VERIFIED });
const MEN_ALPHA = ["S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL"];
const MEN_CHEST: SeedBound[] = [[92, 97], [97, 102], [102, 107], [107, 112], [112, 117], [117, 122], [122, 127], [127, 132], [132, 137]];

const MEN_TOPS: OfficialTable = {
  ...base("men-chest", "Men's Shirts - Chest to fit", "mens"),
  sizes: MEN_ALPHA,
  bounds: { chest: MEN_CHEST },
  scopes: [
    { group: "tops", variant: "Men Tops", leaves: leafKeysFor("men", "top").filter((leaf) => !leaf.endsWith(":shirt")) },
    { group: "outerwear", variant: "Men Outerwear", leaves: leafKeysFor("men", "outerwear") },
  ],
  notes: [
    "The men's tab prints one alpha chest table (under MEN'S SHIRTS); it is the only men's upper-body table, so it is used for all men's tops and outerwear.",
    "The European size equivalents (XXS 44 ... 6XL 70-72) are not stored: XL-6XL are printed as overlapping pairs (54-56, 56-58 ...).",
  ],
};

const MEN_SHIRTS: OfficialTable = {
  ...base("men-shirts", "Men's Shirts", "mens"),
  sizes: MEN_ALPHA,
  aliases: { neck: [["14.5", "15"], "15.5", ["16", "16.5"], ["17", "17.5"], "18", ["18.5", "19"], "19.5", "20", "21"] },
  bounds: {
    neck: [[37, 38], [39, 40], [41, 42], [43, 44], [45, 46], [47, 48], [49, 50], [51, 52], [53, 54]],
    chest: MEN_CHEST,
  },
  scopes: [{ group: "tops", variant: "Men Shirts", leaves: leafKeysFor("men", "top").filter((leaf) => leaf.endsWith(":shirt")) }],
  notes: ["Neck is 'Collar to fit' (cm); the 'Individual collar sizes' row (inches, e.g. '14.5 & 15') is the neck alias."],
};

const MEN_SWEATPANTS: OfficialTable = {
  ...base("men-sweat-pants", "Men's Sweat Pants", "mens"),
  sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL"],
  bounds: { waist: exact([71, 76, 81, 86.5, 91.5, 96.5, 101.5]) },
  points: true,
  scopes: [{ group: "bottoms", variant: "Men Sweat Pants & Shorts", leaves: leafKeysFor("men", "bottom").filter((leaf) => /:(activewear-bottom|short|sleep-bottom)$/.test(leaf)) }],
  notes: ["'Waist to fit' prints one number per size; stored as points."],
};

const WOMEN: OfficialTable = {
  ...base("women", "Women's", "womens"),
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL"],
  aliases: {
    uk: ["6", "8", "10", "12", "14", "16", "18", "20", "22", "24", "26"],
    fr: ["34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54"],
    it: ["38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58"],
    eu: ["32", "34", "36", "38", "40", "42", "44", "46", "48", "50", "52"],
  },
  bounds: { chest: [[72, 77], [77, 82], [82, 87], [87, 92], [92, 97], [97, 104], [104, 112], [112, 120], [120, 130], [130, 137], [137, 144]] },
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: leafKeysFor("women", "top").filter((leaf) => !leaf.endsWith(":bra")) },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
    { group: "dresses", variant: "Women Full-body", leaves: leafKeysFor("women", "full-body") },
  ],
  notes: ["The 'Dress size' rows (UK, France, Italy, Germany/Europe) are aliases."],
};

const YOUTH = (dept: "kids-girls" | "kids-boys" | "kids-unisex"): OfficialTable => {
  const audience: Audience = dept === "kids-girls" ? "girls" : dept === "kids-boys" ? "boys" : "kids";
  const name = dept === "kids-girls" ? "Girls" : dept === "kids-boys" ? "Boys" : "Kids";
  return {
    ...base(`youth-${dept}`, "Youth", audience),
    sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"],
    aliases: { age: ["1-2", "3-4", "5-6", "7-8", "9-10", "12-13", "13-14", "15-16"] },
    bounds: {
      height: exact([90, 104, 116, 128, 140, 152, 164, 176]),
      chest: [[51, 56], [56, 63], [63, 71], [71, 76], [76, 81], [81, 86], [86, 91], [91, 96]],
    },
    points: true,
    scopes: [
      { group: "tops", variant: `${name} Tops`, leaves: leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra")) },
      { group: "outerwear", variant: `${name} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
      { group: "bottoms", variant: `${name} Bottoms`, leaves: leafKeysFor(dept, "bottom") },
    ],
    notes: [
      "One youth table, stored once per kids department. Height prints one number per size (stored as a point); chest to fit is a range.",
      "Ages are printed as 1-2 ... 9-10, 12-13, 13-14, 15-16 (no 11; 13 appears twice) and stored as printed.",
    ],
  };
};
const KIDS = ["kids-girls", "kids-boys", "kids-unisex"] as const;

export const RUSSELL: BrandSeed = {
  brandKey: BRAND,
  brandName: "Russell",
  charts: [MEN_TOPS, MEN_SHIRTS, MEN_SWEATPANTS, WOMEN, ...KIDS.map(YOUTH)].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "The guide is split into Men, Women and Youth; no unisex table." }],
    gaps: [
      { leaves: ["women:top:bra", "kids-girls:top:bra"], reason: "Persona does not carry lingerie." },
      {
        leaves: leafKeysFor("men", "bottom").filter((leaf) => !/:(activewear-bottom|short|sleep-bottom)$/.test(leaf)),
        reason: "Men's TROUSERS is a UK waist-inch (28-48) to Europe (44-64) conversion with Short/Regular/Long leg lengths; no body measurement is printed.",
      },
      { leaves: leafKeysFor("women", "bottom"), reason: "The women's tab prints no bottoms table." },
      { leaves: leafKeysFor("men", "full-body"), reason: "No men's full-body table." },
      { leaves: KIDS.flatMap((dept) => leafKeysFor(dept, "full-body")), reason: "The youth table names no dresses, rompers or sets." },
      {
        leaves: (["men", "women", ...KIDS] as PersonaDepartmentId[]).flatMap((dept) => leafKeysFor(dept, "footwear")),
        reason: "Russell Athletic Europe makes apparel only; no footwear table.",
      },
    ],
  },
  unmodelledTables: [
    {
      sourceTableId: "men-trousers",
      sourceTitle: "Men's Trousers (UK / Europe, leg length)",
      sourceUrl: URL,
      audience: "mens",
      sizingCategory: "bottoms",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: {},
      verification: VERIFIED,
      state: "unsupported",
      reason: "UK 28-48 to Europe 44-64 conversion; leg length Short 76 / Regular 81 / Long 86 cm. No waist measurement.",
    },
  ],
  sourcesChecked: [
    { url: URL, result: "Men shirts (collar + chest), European equivalents, trousers conversion, sweat pants waist; women chest + dress sizes; youth age/height/chest." },
    { url: "https://www.russellathleticeurope.com/p/men-s-authentic-hooded-sweat/0R265M0", result: "Product 'Size guide' button opens /size-guide." },
  ],
};
