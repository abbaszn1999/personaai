import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Needle & Thread (womenswear, kids, baby), transcribed from the brand's own size chart page.
 *
 *   https://www.needleandthread.com/pages/size-chart
 *
 * Captured in a real browser on 2026-12-05. Tabs: Ready-to-wear, Kids, Baby. Each tab prints a "Body
 * Measurements" table in CM and IN (CM stored); Ready-to-wear and Kids add garment dress-length notes.
 */

const BRAND = "needle_thread";
const SOURCE_URL = "https://www.needleandthread.com/pages/size-chart";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "Size Charts page tables (capture sha256 prefix 9940c610fa0897a7)",
};
const cm = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map(Number);
    return [lo, hi] as [number, number];
  });
const apparel = (dept: PersonaDepartmentId, name: string) => [
  { group: "tops" as const, variant: `${name} Tops`, leaves: leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra")) },
  { group: "bottoms" as const, variant: `${name} Bottoms`, leaves: leafKeysFor(dept, "bottom") },
  { group: "dresses" as const, variant: `${name} Full-body`, leaves: leafKeysFor(dept, "full-body") },
  { group: "outerwear" as const, variant: `${name} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
];
const KIDS_DEPTS: [PersonaDepartmentId, Audience, string][] = [
  ["kids-girls", "girls", "Girls"],
  ["kids-boys", "boys", "Boys"],
  ["kids-unisex", "kids", "Kids"],
];

const WOMEN: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "ready-to-wear",
  title: "Ready-to-wear: Body Measurements (CM)",
  url: SOURCE_URL,
  audience: "womens",
  verification: VERIFIED,
  sizes: ["4", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24"],
  aliases: {
    us: ["0", "2", "4", "6", "8", "10", "12", "14", "16", "18", "20"],
    eu: ["32", "34", "36", "38", "40", "42", "44", "46", "48", "50", "52"],
  },
  bounds: {
    chest: exact([78, 80.5, 83, 88, 93, 98, 103, 110, 117, 126, 135]),
    waist: exact([60, 62.5, 65, 70, 75, 80, 85, 92, 99, 108, 117]),
    hip: exact([87, 89.5, 92, 97, 102, 107, 112, 119, 126, 135, 144]),
  },
  points: true,
  scopes: apparel("women", "Women"),
  notes: ["Sizes print as '4UK' ... '24UK' (US '0US', EU '32EU'); stored without the suffix. Bust stored as chest; one value per size."],
};

const kids = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  brandKey: BRAND,
  sourceTableId: `kids-${dept}`,
  title: "Kids: Body Measurements (CM)",
  url: SOURCE_URL,
  audience,
  verification: VERIFIED,
  sizes: ["AGE 3", "AGE 4", "AGE 5", "AGE 6", "AGE 7", "AGE 8", "AGE 9", "AGE 10", "AGE 11", "AGE 12"],
  aliases: { age: ["3", "4", "5", "6", "7", "8", "9", "10", "11", "12"] },
  bounds: {
    height: exact([98, 104, 110, 116, 122, 128, 134, 140, 146, 152]),
    chest: exact([55, 57, 59, 61, 63, 66, 69, 72, 75, 78]),
    waist: exact([53, 54, 55, 56, 57, 59, 61, 62, 65, 68]),
    hip: exact([58, 60, 62, 64, 66, 70, 74, 77, 80, 83]),
  },
  points: true,
  scopes: apparel(dept, name),
  notes: ["The Kids tab prints one table with no boys/girls split, so it serves every kids department. One value per age."],
});

const baby = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  brandKey: BRAND,
  sourceTableId: `baby-${dept}`,
  title: "Baby: Body Measurements (CM)",
  url: SOURCE_URL,
  audience,
  verification: VERIFIED,
  sizes: ["3-6M", "6-12M", "12-18M", "18-24M"],
  bounds: {
    height: exact([68, 80, 86, 92]),
    chest: cm("43-45", "45-49", "49-51", "51-53"),
    waist: cm("47-48", "48-50", "50-51", "51-52"),
    hip: cm("44-48", "48-52", "52-54", "54-56"),
  },
  scopes: apparel(dept, `Baby ${name}`),
  notes: ["The Baby tab prints one table with no boys/girls split, so it serves every kids department. Height prints one value per size."],
});

export const NEEDLE_THREAD: BrandSeed = {
  brandKey: BRAND,
  brandName: "Needle & Thread",
  charts: [WOMEN, ...KIDS_DEPTS.map(kids), ...KIDS_DEPTS.map(baby)].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "unisex"], reason: "The size chart covers Ready-to-wear (women), Kids and Baby only." }],
    gaps: [
      { leaves: ["women:top:bra", "kids-girls:top:bra"], reason: "Persona does not carry lingerie." },
      {
        leaves: [...leafKeysFor("women", "footwear"), ...leafKeysFor("kids-girls", "footwear"), ...leafKeysFor("kids-boys", "footwear"), ...leafKeysFor("kids-unisex", "footwear")],
        reason: "The size chart page has no footwear table.",
      },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: SOURCE_URL, result: "Ready-to-wear UK 4-24 bust/waist/hip; Kids age 3-12 height/chest/waist/hips; Baby 3-24M; dress-length garment notes." }],
};
