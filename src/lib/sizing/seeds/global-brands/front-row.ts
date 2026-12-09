import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Front Row (PenCarrie's own rugby-shirt brand, "EST. 1991"), transcribed from the Front Row branded
 * product spec sheets published on PenCarrie's catalogue.
 *
 *   https://www.pencarrie.com/catalogue/products/fr100/specsheet  (Men's Long Sleeved Plain Rugby Shirt)
 *   https://www.pencarrie.com/catalogue/products/fr101/specsheet  (Ladies' Long Sleeved Plain Rugby Shirt)
 *   https://www.pencarrie.com/catalogue/products/fr7/specsheet    (Panelled Rugby Shirt)
 *
 * Fetched on 2026-12-05 (PDFs saved as evidence). Each sheet prints Garment Measurements and a separate
 * "To Fit Guide" (body chest in inches and cm); only the To Fit Guide is stored, in cm as printed.
 */

const BRAND = "front_row";
const FR100 = "https://www.pencarrie.com/catalogue/products/fr100/specsheet";
const FR101 = "https://www.pencarrie.com/catalogue/products/fr101/specsheet";
const FR7 = "https://www.pencarrie.com/catalogue/products/fr7/specsheet";
const verified = (sha: string) => ({
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: `spec sheet PDF, To Fit Guide row (sha256 prefix ${sha})`,
});
const r = (...cells: string[]): SeedBound[] =>
  cells.map((c) => {
    const [lo, hi = lo] = c.split("-").map(Number);
    return [lo, hi] as [number, number];
  });

const MEN: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "fr100-to-fit",
  title: "FR100 Men's Long Sleeved Plain Rugby Shirt - To Fit Guide",
  url: FR100,
  audience: "mens",
  verification: verified("6c5d6290230eb6ff"),
  sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"],
  bounds: { chest: r("88-91", "91-96", "96-101", "107", "112-117", "122", "127-132", "132-137", "137-140") },
  points: true,
  scopes: [{ group: "tops", variant: "Men Tops", leaves: leafKeysFor("men", "top") }],
  notes: [
    "Chest-cms row of the To Fit Guide, as printed: L and 2XL print one value (107, 122) while neighbours print ranges.",
    "The FR007 Panelled Rugby Shirt sheet prints the same values for S-2XL.",
  ],
};

const WOMEN: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "fr101-to-fit",
  title: "FR101 Ladies' Long Sleeved Plain Rugby Shirt - To Fit Guide",
  url: FR101,
  audience: "womens",
  verification: verified("4c3162d55162c8d3"),
  sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"],
  bounds: { chest: r("78-81", "81-87", "87-91", "91-96", "96-101", "101-107", "107-112", "112-114") },
  scopes: [{ group: "tops", variant: "Women Tops", leaves: leafKeysFor("women", "top").filter((leaf) => !leaf.endsWith(":bra")) }],
  notes: ["Chest-cms row of the To Fit Guide, as printed."],
};

const ALL: PersonaDepartmentId[] = ["men", "women"];

export const FRONT_ROW: BrandSeed = {
  brandKey: BRAND,
  brandName: "Front Row",
  charts: [MEN, WOMEN].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex", "kids-girls", "kids-boys", "kids-unisex"], reason: "Only men's and ladies' Front Row spec sheets with a To Fit Guide were found." }],
    gaps: [
      { leaves: ["women:top:bra"], reason: "Persona does not carry lingerie." },
      { leaves: ALL.flatMap((dept) => [...leafKeysFor(dept, "bottom"), ...leafKeysFor(dept, "full-body"), ...leafKeysFor(dept, "footwear")]), reason: "Front Row is a rugby-shirt range; no bottoms, full-body or footwear sizing." },
      { leaves: ALL.flatMap((dept) => leafKeysFor(dept, "outerwear")), reason: "Only rugby-shirt spec sheets were checked; no outerwear To Fit Guide found." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: FR100, result: "Garment measurements and To Fit chest XS-5XL." },
    { url: FR101, result: "Garment measurements and To Fit chest XS-4XL (ladies)." },
    { url: FR7, result: "To Fit chest S-2XL, same as FR100." },
    { url: "https://www.pencarrie.com/catalogue/products/fr100", result: "Product page renders no size content without an account." },
  ],
};
