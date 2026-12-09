import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Skinni Fit (now SF Clothing; SF/SK/SM style codes — Skinnifit men/women, Skinni Minni kids), transcribed from the
 * brand's own "SF TO FIT GUIDE 2025" page of its size-spec PDF (captured 2026-12-06):
 *
 *   https://sf-clothing.com/wp-content/uploads/2025/01/SF-SIZE-SPEC-SUMMARIES-2025-2.pdf
 *
 * To-fit body tables (cm and inches; cm stored): Unisex garments - tops (XXS-4XL chest), Unisex garments - bottoms
 * (XXS-3XL waist), Men's garments (XS-4XL chest + waist), Women's garments (XXS-3XL waist; chest column prints 7 values
 * for 8 sizes and is dropped), Kids' garments age 3/4-13 (height, chest, waist). The rest of the PDF is per-style
 * garment specs (unmodelled). Evidence: evidence/skinni_fit/size-spec-2025.{pdf,txt}
 */

const BRAND = "skinni_fit";
const URL = "https://sf-clothing.com/wp-content/uploads/2025/01/SF-SIZE-SPEC-SUMMARIES-2025-2.pdf";
const VER = (t: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-GB", evidenceLocator: `SF TO FIT GUIDE 2025 (PDF p.1) '${t}' (evidence/skinni_fit/size-spec-2025.txt)` });
const R = (rows: (string | number)[]): SeedBound[] => rows.map((r) => { if (typeof r === "number") return [r, r] as const; const [a, b] = r.split("-").map(Number); return [a, b] as const; });
type C = "top" | "bottom" | "full-body" | "outerwear";
const G = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear" } as const;
const sc = (d: PersonaDepartmentId, cats: C[], variant: string, ex: RegExp) => cats.map((c) => ({ group: G[c], variant, leaves: leafKeysFor(d, c).filter((l) => !ex.test(l)) })).filter((s) => s.leaves.length);
const CM = "cm values stored (inches also printed).";
const ADULT_EX = /:(swim-short|swim-top|swim-bottom|swimsuit|suit|thobe|blazer|jean|bra|kaftan)$/;

const UNI_TOP_SIZES = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL"];
const UNI_TOP_CHEST = R(["81-86", "86-91", "91-96", "96-101", 107, "112-117", 122, "127-132", 137]);
const uniTops = (d: PersonaDepartmentId, a: Audience, variant: string, cats: C[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: `unisex-tops-${d}`, title: "UNISEX GARMENTS - TOPS", url: URL, audience: a, verification: VER("UNISEX GARMENTS - TOPS"),
  sizes: UNI_TOP_SIZES,
  aliases: { uk: ["10", "12", "14", "16", "18", "20", "22", "24", "26"], eu: ["38", "40", "42", "44", "46", "48", "50", "52", "54"] },
  bounds: { chest: UNI_TOP_CHEST }, points: true,
  notes: [CM, "UK/EUR aliases are the printed UK/EUR women's to-fit sizes; EUR men's chest 42-44...64 not stored.", ...(d === "women" ? ["Women's garments chest column is unalignable (7 values for 8 sizes), so women's tops use the unisex tops table as printed."] : [])],
  scopes: sc(d, cats, variant, ADULT_EX),
});
const UNI_BOTTOMS: OfficialTable = {
  brandKey: BRAND, sourceTableId: "unisex-bottoms", title: "UNISEX GARMENTS - BOTTOMS", url: URL, audience: "unisex", verification: VER("UNISEX GARMENTS - BOTTOMS"),
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL"],
  aliases: { uk: ["10", "12", "14", "16", "18", "20", "22", "24"], eu: ["38", "40", "42", "44", "46", "48", "50", "52"] },
  bounds: { waist: exact([71, 76, 81, 86, 91, 96, 101, 106]) }, points: true,
  notes: [CM, "Inside leg (regular) 81 cm constant; not stored."],
  scopes: sc("unisex", ["bottom"], "Unisex Bottoms", ADULT_EX),
};
const MEN: OfficialTable = {
  brandKey: BRAND, sourceTableId: "mens-garments", title: "MEN'S GARMENTS", url: URL, audience: "mens", verification: VER("MEN'S GARMENTS"),
  sizes: ["XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL"],
  aliases: { eu: ["44-46", "46-48", "48-50", "52", "54-56", "58", "60-62", "64"] },
  bounds: { chest: R(["86-91", "91-96", "96-101", 107, "112-117", 122, "127-132", 137]), waist: exact([76, 81, 86, 91, 96, 101, 106, 111]) }, points: true,
  notes: [CM, "EUR alias is the printed EUR chest to-fit size; EUR waist 40-54 not stored. Inside leg 81 cm constant; not stored."],
  scopes: sc("men", ["top", "bottom", "full-body", "outerwear"], "Men", ADULT_EX),
};
const WOMEN_BOTTOMS: OfficialTable = {
  brandKey: BRAND, sourceTableId: "womens-garments", title: "WOMEN'S GARMENTS", url: URL, audience: "womens", verification: VER("WOMEN'S GARMENTS"),
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL"],
  aliases: { uk: ["6", "8", "10", "12", "14", "16", "18", "20"], eu: ["34", "36", "38", "40", "42", "44", "46", "48"] },
  bounds: { waist: exact([61, 66, 71, 76, 81, 86, 91, 96]) }, points: true,
  notes: [CM, "Chest column prints 7 values (71-76 ... 101-107) for 8 sizes and cannot be aligned; dropped. Inside leg 81 cm constant; not stored."],
  scopes: sc("women", ["bottom"], "Women Bottoms", ADULT_EX),
};
const KID_EX = /:(bodysuit|romper|sleepsuit|snowsuit|swim-short|swimsuit|bathrobe|bra)$/;
const kids = (d: PersonaDepartmentId, a: Audience, l: string): OfficialTable => ({
  brandKey: BRAND, sourceTableId: `kids-${d}`, title: "KIDS' GARMENTS - AGE", url: URL, audience: a, verification: VER("KIDS' GARMENTS"),
  sizes: ["3/4", "5/6", "7/8", "9/10", "11/12", "13"],
  bounds: { height: exact([104, 116, 128, 140, 152, 164]), chest: exact([56, 61, 66, 71, 78, 84]), waist: exact([54, 56, 58, 62, 66, 70]) }, points: true,
  notes: [CM, "Ages in years; 'height is a better indication of fit than age'."],
  scopes: sc(d, ["top", "bottom", "full-body", "outerwear"], l, KID_EX),
});
const TABLES = [
  uniTops("unisex", "unisex", "Unisex Tops", ["top", "full-body", "outerwear"]), UNI_BOTTOMS, MEN,
  uniTops("women", "womens", "Women Tops (Unisex Tops table)", ["top", "full-body", "outerwear"]), WOMEN_BOTTOMS,
  kids("kids-boys", "boys", "Boys"), kids("kids-girls", "girls", "Girls"), kids("kids-unisex", "kids", "Kids"),
];
const claimed = new Set(TABLES.flatMap((t) => t.scopes.flatMap((s) => s.leaves)));
const DEPTS = ["men", "women", "unisex", "kids-boys", "kids-girls", "kids-unisex"] as const;

export const SKINNI_FIT: BrandSeed = {
  brandKey: BRAND,
  brandName: "Skinni Fit (SF)",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [],
    gaps: [
      { leaves: DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l)), reason: "SF makes no swimwear, tailoring, jeans or babywear; bras are not carried in Persona." },
      { leaves: DEPTS.flatMap((d) => leafKeysFor(d, "footwear")), reason: "SF is an apparel blank brand; no footwear table." },
    ],
  },
  unmodelledTables: [{
    sourceTableId: "style-specs-2025", sourceTitle: "SF SPECIFICATION SUMMARIES 2025 (per style)", sourceUrl: URL, audience: "unisex", sizingCategory: "tops", applicability: {}, decidingMeasurements: [], coversLeaves: [], expectedLabels: {},
    verification: VER("SPECIFICATION SUMMARIES"), state: "unsupported", reason: "Per-style actual garment measurements (chest flat, length, sleeve); not body sizing.",
  }],
  sourcesChecked: [
    { url: URL, result: "SF TO FIT GUIDE 2025: unisex tops/bottoms, men's, women's, kids' to-fit tables + per-style garment specs." },
    { url: "https://sf-clothing.com/product/sk428-womens-fashion-flared-leggings/", result: "PDP 'Size Guide' tab links the size-spec PDF only." },
  ],
};
