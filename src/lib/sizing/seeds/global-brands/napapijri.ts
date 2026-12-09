import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Napapijri, transcribed from the "Size chart" drawer on the brand's own product pages (CM view).
 *
 * Captured in a real browser on 2026-12-05. The drawer differs by category (the women's drawer links
 * /pages/jackets_tops_women); pages/size-chart renders no table. Captured drawers: men's tops (Salis
 * t-shirt), men's bottoms (Kiene jeans), women's jackets and tops (Glane puffer), women's bottoms (Halide
 * chino), kids (Acadia hoodie and Nook chino, identical). The Prime sneakers page has no chart.
 */

const BRAND = "napapijri";
const P = "https://www.napapijri.com/en-gb/products/";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "product page Size chart drawers, CM view (capture sha256 prefix 17b2e87bb0e96ca9)",
};
const cm = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map(Number);
    return [lo, hi] as [number, number];
  });
const noBra = (dept: PersonaDepartmentId) => leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra"));

const MEN_TOPS: OfficialTable = {
  brandKey: BRAND, sourceTableId: "men-tops", title: "Size chart (men's tops)", url: P + "salis-jersey-short-sleeve-t-shirt-np0a4h8d002", audience: "mens", verification: VERIFIED,
  sizes: ["XS", "S", "M", "L", "XL", "XXL", "3XL"],
  bounds: {
    chest: cm("88-92", "92-96", "96-100", "100-104", "104-111", "111-118", "118-125"),
    waist: cm("78-82", "82-86", "86-90", "90-94", "94-101", "101-108", "108-115"),
    hip: cm("86-90", "90-94", "94-98", "98-102", "102-109", "109-116", "116-123"),
    neck: exact([38.3, 39.7, 41.1, 42.5, 43.9, 45.3, 46.7]),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Men Tops", leaves: leafKeysFor("men", "top") },
    { group: "outerwear", variant: "Men Outerwear", leaves: leafKeysFor("men", "outerwear") },
  ],
  notes: ["Sizes print as 'Xl', 'Xxl', '3xl'; stored in capitals. Neck prints one value per size. The UK row (36-54) is a chest size and is not stored. The men's jacket drawer was not captured; outerwear uses this table."],
};

const MEN_BOTTOMS: OfficialTable = {
  brandKey: BRAND, sourceTableId: "men-bottoms", title: "Size chart (men's bottoms)", url: P + "kiene-regular-jeans-np0a4g5rd1d", audience: "mens", verification: VERIFIED,
  sizes: ["XS", "S", "M", "L", "XL", "XL-XXL", "XXL", "3XL"],
  bounds: {
    waist: cm("75-77", "78-82", "82.5-89.5", "90-94.5", "95-97", "100-102", "105-107", "110-117"),
    hip: cm("94.5-96.5", "97-101.5", "102-109", "109-114", "114-116.5", "116.5-121.5", "121.5-126.5", "126.5-136.5"),
  },
  scopes: [{ group: "bottoms", variant: "Men Bottoms", leaves: leafKeysFor("men", "bottom") }],
  notes: ["'International Size' labels stored (XL-XXL is its own column). The UK row (10-24/26) and the inseam rows (garment leg options) are not stored."],
};

const WOMEN_TOPS: OfficialTable = {
  brandKey: BRAND, sourceTableId: "women-jackets-tops", title: "Jackets and Tops (women)", url: P + "glane-puffer-jacket-np0a8ahowt3", audience: "womens", verification: VERIFIED,
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL"],
  aliases: { uk: [["4", "6"], ["8"], ["10"], ["12"], ["14", "16"], ["18"], ["20", "22"]] },
  bounds: {
    chest: cm("74-82", "78-86", "86-90", "90-94", "94-100", "100-106", "106-112"),
    waist: cm("54-62", "58-66", "66-70", "70-74", "74-80", "80-86", "86-92"),
    hip: [...cm("82-90", "86-94", "94-98", "98-102", "102-108", "108-114"), [114, null]],
  },
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: noBra("women") },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
    { group: "dresses", variant: "Women Full-body", leaves: leafKeysFor("women", "full-body") },
  ],
  notes: [
    "UK prints 4-6, 6-8, 10, 12, 14-16, 18, 20-22; XS's '6-8' overlaps XXS, so XS keeps only 8. XXL hip prints '114-112'; stored as 114 and up.",
    "Neck is printed (35.5-45.5) but not stored for women. Full-body uses this table (no dress table).",
  ],
};

const WOMEN_BOTTOMS: OfficialTable = {
  brandKey: BRAND, sourceTableId: "women-bottoms", title: "Size chart (women's bottoms)", url: P + "halide-chino-trousers-np0a4hr6wt3", audience: "womens", verification: VERIFIED,
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL"],
  bounds: {
    waist: cm("67-71", "71-75", "75-78", "78-83", "83-88", "85.5-90.5", "90.5-98", "93-103"),
    hip: cm("87-91", "91-95", "95-98", "98-103", "103-108", "105.5-110.5", "110.5-118", "113-123"),
  },
  scopes: [{ group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom") }],
  notes: ["The second Size row (26 ... 36-38) and UK row overlap between columns and are not stored. Inseam prints garment leg lengths and is not stored."],
};

const kids = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: `kids-${dept}`, title: "Size chart (kids)", url: P + "acadia-full-zip-hoodie-np0a8baan5e", audience, verification: VERIFIED,
  sizes: ["4", "6", "8", "10", "12", "14", "16"],
  aliases: { age: ["4", "6", "8", "10", "12", "14", "16"] },
  bounds: {
    height: cm("98-104", "110-116", "122-128", "134-140", "146-152", "158-164", "168-172"),
    chest: cm("54-58", "59-62", "63-68", "69-74", "75-80", "81-84", "85-88"),
    waist: cm("54-56", "57-60", "61-64", "65-68", "69-71", "72-74", "75-77"),
    hip: cm("60-64", "65-68", "69-73", "74-79", "80-82", "83-86", "87-90"),
  },
  scopes: [
    { group: "tops", variant: `${name} Tops`, leaves: noBra(dept) },
    { group: "bottoms", variant: `${name} Bottoms`, leaves: leafKeysFor(dept, "bottom") },
    { group: "outerwear", variant: `${name} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
  ],
  notes: ["'Size/Age' 4-16 stored with age aliases. Tops and bottoms pages print the same table, with no boys/girls split. Inseam (one value) is not stored."],
});
const KIDS: [PersonaDepartmentId, Audience, string][] = [["kids-girls", "girls", "Girls"], ["kids-boys", "boys", "Boys"], ["kids-unisex", "kids", "Kids"]];
const ALL: PersonaDepartmentId[] = ["women", "men", "kids-girls", "kids-boys", "kids-unisex"];

export const NAPAPIJRI: BrandSeed = {
  brandKey: BRAND,
  brandName: "Napapijri",
  charts: [MEN_TOPS, MEN_BOTTOMS, WOMEN_TOPS, WOMEN_BOTTOMS, ...KIDS.map(kids)].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "The size charts are printed for men's, women's and kids' products; no unisex chart." }],
    gaps: [
      { leaves: ["women:top:bra", "kids-girls:top:bra"], reason: "Persona does not carry lingerie." },
      { leaves: [...leafKeysFor("men", "full-body"), ...KIDS.flatMap(([d]) => leafKeysFor(d, "full-body"))], reason: "No full-body chart is printed for men or kids." },
      { leaves: ALL.flatMap((d) => leafKeysFor(d, "footwear")), reason: "The footwear product pages (e.g. Prime sneakers) show no size chart." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: "https://www.napapijri.com/en-gb/pages/size-chart", result: "Renders no table." },
    { url: P + "prime-sneakers-np0a8ah6941", result: "No size chart in the drawer." },
  ],
};
