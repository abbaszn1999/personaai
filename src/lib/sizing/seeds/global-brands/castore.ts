import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Castore, transcribed from the brand's own size guide page.
 *
 *   https://castore.com/pages/size-guide
 *
 * Captured in a real browser on 2026-12-05. Three tables, each headed "(Body Measurements)": Men's,
 * Women's and Junior. The cm columns are stored as printed.
 */

const BRAND = "castore";
const SOURCE_URL = "https://castore.com/pages/size-guide";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "size guide page tables Men's / Women's / Junior (Body Measurements) (capture sha256 prefix 24cc9e615b256034)",
};
const r = (...cells: string[]): SeedBound[] =>
  cells.map((c) => {
    const [lo, hi = lo] = c.split("-").map(Number);
    return [lo, hi] as [number, number];
  });
const base = (sourceTableId: string, title: string, audience: Audience) => ({ brandKey: BRAND, sourceTableId, title, url: SOURCE_URL, audience, verification: VERIFIED });
const noBra = (dept: PersonaDepartmentId) => leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra"));

const MEN: OfficialTable = {
  ...base("mens", "Men's (Body Measurements)", "mens"),
  sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"],
  bounds: {
    chest: r("86-91", "91-96", "96-102", "102-107", "107-112", "112-117", "117-122", "122-127", "127-132"),
    waist: r("72-77", "77-82", "82-88", "88-93", "93-98", "98-102", "102-107", "107-112", "112-117"),
    hip: r("86-91", "91-96", "96-102", "102-107", "107-112", "112-117", "117-122", "122-127", "127-132"),
  },
  scopes: [
    { group: "tops", variant: "Men Tops", leaves: leafKeysFor("men", "top") },
    { group: "bottoms", variant: "Men Bottoms", leaves: leafKeysFor("men", "bottom") },
    { group: "outerwear", variant: "Men Outerwear", leaves: leafKeysFor("men", "outerwear") },
  ],
};

const WOMEN: OfficialTable = {
  ...base("womens", "Women's (Body Measurements)", "womens"),
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "2XL", "3XL"],
  aliases: { uk: ["6", "8", "10", "12", "14", "16", "18", "20"] },
  bounds: {
    chest: r("79", "84", "89", "94", "99", "104", "109", "114"),
    waist: r("61", "66", "71", "76", "81", "86", "91", "96"),
    hip: r("86", "91", "96", "101", "106", "111", "116", "121"),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: noBra("women") },
    { group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom") },
    { group: "dresses", variant: "Women Full-body", leaves: leafKeysFor("women", "full-body") },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: ["Sizes print as 'XXS-6' ... '3XL-20'; the number is stored as the UK alias. One value per size."],
};

const junior = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  ...base(`junior-${dept}`, "Junior (Body Measurements)", audience),
  sizes: ["JS", "JM", "JL", "JXL"],
  bounds: {
    chest: r("66-69", "69-75", "75-81.5", "81.5-88.5"),
    waist: r("61.5-65", "65-69", "69-72.5", "72.5-75.5"),
    hip: r("71-74.5", "74.5-79.5", "79.5-84.5", "84.5-89.5"),
    height: r("128-137", "137-147", "147-158", "158-170"),
  },
  applicability: { ageBand: { minMonths: 96, maxMonths: 179, label: "8-14 years" } },
  scopes: [
    { group: "tops", variant: `${name} Tops`, leaves: noBra(dept) },
    { group: "bottoms", variant: `${name} Bottoms`, leaves: leafKeysFor(dept, "bottom") },
    { group: "outerwear", variant: `${name} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
  ],
  notes: ["Labels print with ages: JS (8-9), JM 10-11), JL (12-13), JXL (14). No boys/girls split, so it serves every kids department."],
});

const KIDS: [PersonaDepartmentId, Audience, string][] = [
  ["kids-girls", "girls", "Girls"],
  ["kids-boys", "boys", "Boys"],
  ["kids-unisex", "kids", "Kids"],
];
const ALL: PersonaDepartmentId[] = ["women", "men", "kids-girls", "kids-boys", "kids-unisex"];

export const CASTORE: BrandSeed = {
  brandKey: BRAND,
  brandName: "Castore",
  charts: [MEN, WOMEN, ...KIDS.map(junior)].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "The size guide is split into men's, women's and junior; no unisex table." }],
    gaps: [
      { leaves: ["women:top:bra", "kids-girls:top:bra"], reason: "Persona does not carry lingerie." },
      { leaves: [...leafKeysFor("men", "full-body"), ...KIDS.flatMap(([dept]) => leafKeysFor(dept, "full-body"))], reason: "Castore sells no men's or junior full-body garments; none is covered by the guide." },
      { leaves: ALL.flatMap((dept) => leafKeysFor(dept, "footwear")), reason: "No footwear table on the size guide." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: SOURCE_URL, result: "Men's, Women's and Junior body-measurement tables (in and cm)." }],
};
