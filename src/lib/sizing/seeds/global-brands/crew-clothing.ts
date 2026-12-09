import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Crew Clothing (women, men, boys, girls), transcribed from the brand's own fit and size guides.
 *
 *   https://www.crewclothing.co.uk/pages/sizeguide (index)
 *   https://www.crewclothing.co.uk/pages/womens-fit-and-size-guide
 *   https://www.crewclothing.co.uk/pages/mens-fit-style-guides
 *   https://www.crewclothing.co.uk/pages/boys-fit-style-guides
 *   https://www.crewclothing.co.uk/pages/girls-fit-style-guides
 *
 * Captured in a real browser on 2026-12-05. Each adult guide prints the same table in inches and CM;
 * the CM table is stored.
 */

const BRAND = "crew_clothing";
const BASE = "https://www.crewclothing.co.uk/pages/";
const verified = (page: string, sha: string) => ({
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: `${page} tables (capture sha256 prefix ${sha})`,
});
const cm = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    if (cell.startsWith("up to ")) return [null, Number(cell.slice(6))] as const;
    const [lo, hi = lo] = cell.split("-").map(Number);
    return [lo, hi] as [number, number];
  });
const apparel = (dept: PersonaDepartmentId, name: string) => [
  { group: "tops" as const, variant: `${name} Tops`, leaves: leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra")) },
  { group: "bottoms" as const, variant: `${name} Bottoms`, leaves: leafKeysFor(dept, "bottom") },
  { group: "dresses" as const, variant: `${name} Full-body`, leaves: leafKeysFor(dept, "full-body") },
  { group: "outerwear" as const, variant: `${name} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
];
const table = (page: string, sha: string, sourceTableId: string, title: string, audience: Audience) => ({
  brandKey: BRAND,
  sourceTableId,
  title,
  url: BASE + page,
  audience,
  verification: verified(page, sha),
});

const WOMEN: OfficialTable = {
  ...table("womens-fit-and-size-guide", "8db23c966f2f9488", "womens-cm", "Women's Fit and Size Guide (in CM)", "womens"),
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL"],
  aliases: { uk: ["6", "8", "10", "12", "14", "16", "18", "20", "22"] },
  bounds: {
    chest: cm("up to 84", "84-86.5", "87-89", "90-94", "95-99", "100-104", "105-109", "110-116", "117-123"),
    waist: cm("up to 66", "66-68.5", "69-71", "72-76", "77-81", "82-86", "87-91", "92-98", "99-107"),
    hip: cm("up to 89", "89-91.5", "92-94", "95-99", "100-104", "105-109", "110-114", "114-121", "122-128"),
  },
  scopes: apparel("women", "Women"),
  notes: ["Bust stored as chest. XXS prints 'up to' values, stored with an open lower bound."],
};

const MEN: OfficialTable = {
  ...table("mens-fit-style-guides", "8ca14ecc62c884dd", "mens-cm", "Men's Fit and Size Guide (in CM)", "mens"),
  sizes: ["XS", "S", "M", "L", "XL", "XXL"],
  bounds: {
    neck: cm("37-39", "39-41", "41-43", "44-46", "46-48", "49-51"),
    chest: cm("91-95", "96-101", "101-105", "106-110", "111-116", "116-122"),
    sleeve: cm("62", "63", "64.5", "66", "67", "68.5"),
    waist: cm("71-76", "77-83", "84-90", "91-99", "101-106", "106-112"),
  },
  scopes: apparel("men", "Men"),
  notes: ["Collar stored as neck. Sleeve length prints one value per size; stored as printed."],
};

const BOYS: OfficialTable = {
  ...table("boys-fit-style-guides", "278be3941329e8b6", "boys-body-cm", "Body Measurement (cm)", "boys"),
  sizes: ["3-4Y", "4-5Y", "5-6Y", "6-7Y", "7-8Y", "8-9Y", "9-10Y", "10-11Y", "11-12Y"],
  bounds: {
    height: cm("104", "110", "116", "122", "128", "134", "140", "146", "152"),
    chest: cm("56", "58", "60", "63", "64.5", "66.5", "71", "75", "78"),
    waist: cm("54", "55", "56", "57", "58.6", "60.5", "62", "63", "64"),
    hip: cm("60", "62", "64", "66", "69.5", "75.5", "77", "80", "84"),
  },
  points: true,
  scopes: apparel("kids-boys", "Boys"),
  notes: [
    "The boys' guide opens with a body-measurement table (inches and cm; cm stored). The guide's other tables (tees, sweats, shirts, knitwear, shorts, hats) are garment measurements.",
  ],
};

export const CREW_CLOTHING: BrandSeed = {
  brandKey: BRAND,
  brandName: "Crew Clothing",
  charts: [WOMEN, MEN, BOYS].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["kids-girls"], reason: "The girls' fit guide prints garment measurements only (length, chest/hem circumference, waist relaxed); no body table." },
      { departments: ["kids-unisex", "unisex"], reason: "The guides are split into women's, men's, boys' and girls'; no unisex table." },
    ],
    gaps: [
      { leaves: ["women:top:bra"], reason: "Persona does not carry lingerie." },
      { leaves: [...leafKeysFor("women", "footwear"), ...leafKeysFor("men", "footwear"), ...leafKeysFor("kids-boys", "footwear")], reason: "The fit guides have no footwear table." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: BASE + "sizeguide", result: "Index linking the women's, men's, boys' and girls' fit guides." },
    { url: BASE + "womens-fit-and-size-guide", result: "One table (inches and CM): UK 6-22 / XXS-4XL bust, waist, hip." },
    { url: BASE + "mens-fit-style-guides", result: "One table (inches and CM): XS-XXL collar, chest, sleeve, waist." },
    { url: BASE + "boys-fit-style-guides", result: "Body measurement table 3-4Y to 11-12Y (inches and cm) plus garment tables and hats." },
    { url: BASE + "girls-fit-style-guides", result: "Garment measurement tables only (tops, dresses, skirts, leggings, shorts, hats)." },
  ],
};
