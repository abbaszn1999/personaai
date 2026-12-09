import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * hummel, transcribed from the brand's own size guide:
 *
 *   https://hummel.net/pages/size-guide   (Men, Women, Unisex, Kids tabs)
 *
 * Captured in a real browser on 2026-12-05. Clothing tables are body measurements in cm, one number
 * per size (stored as points). Adult shoe tables print an "inner measurement" in cm and tell the
 * shopper to measure the foot heel-to-longest-toe and compare it with the chart, so the cm row is
 * stored as foot length. Kids' shoes are printed per model (Actus, Camden, Crosslite ...) with
 * growth room excluded, so they are not one chart.
 */

const BRAND = "hummel";
const URL = "https://hummel.net/pages/size-guide";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en",
  evidenceLocator: "hummel SIZE GUIDE, Men / Women / Unisex / Kids tabs (capture sha256 prefix 08dc486a18f57331)",
};
const ALPHA = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL"];
const noBraOrSock = (leaves: string[]) => leaves.filter((leaf) => !leaf.endsWith(":bra") && !leaf.endsWith(":sock"));
const clothing = (dept: PersonaDepartmentId, name: string) => [
  { group: "tops" as const, variant: `${name} Tops`, leaves: noBraOrSock(leafKeysFor(dept, "top")) },
  { group: "bottoms" as const, variant: `${name} Bottoms`, leaves: leafKeysFor(dept, "bottom") },
  { group: "dresses" as const, variant: `${name} Full-body`, leaves: leafKeysFor(dept, "full-body") },
  { group: "outerwear" as const, variant: `${name} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
];
const shoes = (dept: PersonaDepartmentId) => noBraOrSock(leafKeysFor(dept, "footwear"));
const base = (sourceTableId: string, title: string, audience: Audience) => ({ brandKey: BRAND, sourceTableId, title, url: URL, audience, verification: VERIFIED });

// Men's Standard sizes = the Unisex "Clothing" table (same values).
const MEN_STD = {
  sizes: ALPHA,
  bounds: {
    height: exact([172, 175, 178, 182, 186, 190, 194, 194, 194, 194]),
    chest: exact([86, 90, 94, 99, 104, 110, 116, 122, 130, 138]),
    waist: exact([74, 78, 82, 87, 92, 98, 104, 110, 118, 126]),
    hip: exact([89, 93, 97, 102, 107, 113, 119, 125, 131, 137]),
    inseam: exact([77, 79, 81, 83, 85, 87, 89, 89, 89, 89]),
  },
  points: true as const,
};

const MEN: OfficialTable = {
  ...base("men-standard", "Men's Clothing - Standard sizes", "mens"),
  ...MEN_STD,
  scopes: clothing("men", "Men"),
  notes: ["'INNER LEG' is stored as inseam. Height and inner leg stop rising at XXL (194 / 89)."],
};

const MEN_PLUS: OfficialTable = {
  ...base("men-plus", "Men's Clothing - Plus sizes", "mens"),
  applicability: { fitClass: "Plus" },
  sizes: ["XL", "XXL", "XXXL"],
  bounds: {
    height: [[184, 190], [184, 190], [184, 190]] as SeedBound[],
    chest: exact([126, 134, 144]),
    waist: exact([118, 126, 136]),
    hip: exact([122, 128, 136]),
  },
  points: true,
  scopes: clothing("men", "Men Plus"),
  notes: ["Height is printed as the range 184 - 190 for every plus size."],
};

const WOMEN: OfficialTable = {
  ...base("women-standard", "Women's Clothing - Standard sizes", "womens"),
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"],
  bounds: {
    height: exact([164, 167, 170, 173, 176, 179, 182, 182]),
    chest: exact([80, 84, 88, 92, 96, 101, 107, 113]),
    waist: exact([64, 68, 72, 76, 80, 85, 91, 97]),
    hip: exact([88, 92, 96, 100, 104, 109, 115, 121]),
    inseam: exact([76, 78, 80, 82, 84, 86, 86, 86]),
  },
  points: true,
  scopes: clothing("women", "Women"),
  notes: ["'INNER LEG' is stored as inseam. 'CHEST' is the bust."],
};

const WOMEN_PLUS: OfficialTable = {
  ...base("women-plus", "Women's Clothing - Plus sizes", "womens"),
  applicability: { fitClass: "Plus" },
  sizes: ["XL", "XXL", "XXXL"],
  bounds: {
    height: [[170, 174], [170, 174], [170, 174]] as SeedBound[],
    chest: exact([116, 122, 130]),
    waist: exact([100, 106, 114]),
    hip: exact([120, 126, 134]),
  },
  points: true,
  scopes: clothing("women", "Women Plus"),
  notes: ["Height is printed as the range 170 - 174 for every plus size."],
};

const UNISEX: OfficialTable = {
  ...base("unisex-clothing", "Unisex Clothing", "unisex"),
  ...MEN_STD,
  scopes: clothing("unisex", "Unisex"),
  notes: [
    "The Unisex 'Clothing' table prints the men's standard measurements with a MEN row (= SIZE) and a WOMEN row one size smaller (unisex XXS = women XS ... 4XL = women 5XL). The WOMEN row is not stored as an alias because it reuses the same letters on different rows.",
  ],
};

const shoeTable = (id: string, title: string, audience: Audience, dept: PersonaDepartmentId, name: string, eu: string[], uk: string[], cm: number[]): OfficialTable => ({
  ...base(id, title, audience),
  sizes: eu,
  aliases: { uk },
  bounds: { foot_length: exact(cm) },
  points: true,
  scopes: [{ group: "footwear", variant: `${name} Shoes`, leaves: shoes(dept) }],
  notes: ["Sizes are EU. The cm row is printed as the shoe's inner measurement and the guide says to compare your measured foot length with it, so it is stored as foot length."],
});

const ALL_EU = ["36", "37", "38", "39", "40", "41", "42", "43", "44", "45", "46", "47", "48", "48.5", "49.5", "50.5"];
const ALL_UK = ["3.5", "4", "5", "6", "6.5", "7.5", "8", "9", "9.5", "10.5", "11", "12", "12.5", "13", "14", "15"];
const ALL_CM = [22.5, 23, 24, 25, 25.5, 26.5, 27, 28, 28.5, 29.5, 30, 31, 31.5, 32, 32.5, 33];

const MEN_SHOES = shoeTable("men-shoes", "Men's shoes", "mens", "men", "Men", ALL_EU.slice(4), ALL_UK.slice(4), ALL_CM.slice(4));
const WOMEN_SHOES = shoeTable("women-shoes", "Women's Shoes", "womens", "women", "Women", ALL_EU.slice(0, 8), ALL_UK.slice(0, 8), ALL_CM.slice(0, 8));
const UNISEX_SHOES = shoeTable("unisex-shoes", "Unisex Shoes", "unisex", "unisex", "Unisex", ALL_EU, ALL_UK, ALL_CM);

// Babies clothing (56-92) + Kids Clothing (86-176); the 86 and 92 rows are printed identically in both.
const KIDS: [string, string, number, number, number][] = [
  ["56", "0 - 1 m", 41, 41, 41],
  ["62", "2 - 4 m", 43, 43, 43],
  ["68", "4 - 6 m", 45, 45, 45],
  ["74", "6 - 9 m", 47, 47, 47],
  ["80", "9 - 12 m", 49, 49, 49],
  ["86", "15 - 18 m", 51, 51, 51],
  ["92", "2 y", 53, 53, 53],
  ["98", "3 y", 55, 55, 55],
  ["104", "4 y", 57, 54, 58],
  ["110", "5 y", 59, 56, 61],
  ["116", "6 y", 61, 58, 64],
  ["122", "7 y", 64, 60, 67],
  ["128", "8 y", 67, 61.5, 70],
  ["134", "9 y", 70, 63, 73],
  ["140", "10 y", 73, 64.5, 76],
  ["146", "11 y", 76, 66, 79],
  ["152", "12 y", 79, 67.5, 82],
  ["164", "14 y", 83, 70.5, 87],
  ["176", "16 y", 88, 73.5, 92],
];

function kids(dept: "kids-girls" | "kids-boys" | "kids-unisex"): OfficialTable {
  const audience: Audience = dept === "kids-girls" ? "girls" : dept === "kids-boys" ? "boys" : "kids";
  const name = dept === "kids-girls" ? "Girls" : dept === "kids-boys" ? "Boys" : "Kids";
  return {
    ...base(`kids-${dept}`, "Babies clothing + Kids Clothing", audience),
    sizes: KIDS.map((row) => row[0]),
    aliases: { age: KIDS.map((row) => row[1]) },
    bounds: {
      height: exact(KIDS.map((row) => Number(row[0]))),
      chest: exact(KIDS.map((row) => row[2])),
      waist: exact(KIDS.map((row) => row[3])),
      hip: exact(KIDS.map((row) => row[4])),
    },
    points: true,
    scopes: clothing(dept, name),
    notes: [
      "One unisex kids scale (Babies clothing 56-92 joined with Kids Clothing 86-176 on the identical 86 and 92 rows), stored once per kids department. Sizes are the height in cm; AGE is the alias.",
      "Waist is printed falling from 55 (98) to 54 (104) and is stored as printed.",
    ],
  };
}

const KIDS_DEPTS = ["kids-girls", "kids-boys", "kids-unisex"] as const;

export const HUMMEL: BrandSeed = {
  brandKey: BRAND,
  brandName: "hummel",
  charts: [MEN, MEN_PLUS, WOMEN, WOMEN_PLUS, UNISEX, MEN_SHOES, WOMEN_SHOES, UNISEX_SHOES, ...KIDS_DEPTS.map(kids)].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [],
    gaps: [
      { leaves: ["women:top:bra", "kids-girls:top:bra"], reason: "Persona does not carry lingerie." },
      {
        leaves: ["women:footwear:sock", "men:footwear:sock", "unisex:footwear:sock", ...KIDS_DEPTS.map((dept) => `${dept}:footwear:sock`)],
        reason: "The Socks table maps sock sizes 6-14 to EU/UK shoe-size ranges only (no measurement).",
      },
      {
        leaves: KIDS_DEPTS.flatMap((dept) => shoes(dept)),
        reason: "Kids' shoes are printed per model (boots, sneakers, sport shoes, sandals, slippers) as inner length without growth room; there is no single kids shoe chart.",
      },
    ],
  },
  unmodelledTables: [
    {
      sourceTableId: "newline",
      sourceTitle: "Newline Sizes (men S-3XL, women XS-XXL)",
      sourceUrl: URL,
      audience: "unisex",
      sizingCategory: "tops",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: {},
      verification: VERIFIED,
      state: "unsupported",
      reason: "Sub-line (Newline running) with the same alpha labels as the standard tables and no distinguishing size label or product flag; not stored.",
    },
    {
      sourceTableId: "kids-shoes-per-model",
      sourceTitle: "Kids Boots / Sneakers / Sport shoes / Sandals / Home slippers",
      sourceUrl: URL,
      audience: "kids",
      sizingCategory: "footwear",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: {},
      verification: VERIFIED,
      state: "unsupported",
      reason: "One inner-length row per model (e.g. ACTUS EU 19-40, CAMDEN EU 26-40), growth room not included.",
    },
  ],
  sourcesChecked: [
    { url: URL, result: "Men/Women standard + plus + Newline body tables; Unisex clothing; adult shoes EU/UK/cm; kids and babies clothing; per-model kids shoes; socks and sports accessories." },
  ],
};
