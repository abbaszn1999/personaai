import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Ben Sherman, transcribed from the brand's own size guide (captured 2026-12-06):
 *
 *   https://www.bensherman.com/help/sizeguide   ("measurements ... refer to body size")
 *
 * Visible tables: TOP HALF chest XS-4XL and BOTTOM HALF waist XS-4XL (cm rows stored), plus inside-leg
 * S/R/L length options (not stored). The page source also carries numeric tables (chest 36-50",
 * waist 30-44") that are stored as numeric-size charts, and two hidden tables (men XS-5XL chest
 * ranges; women UK 6-18 bust) that conflict with the visible men's table and are not stored.
 */

const BRAND = "ben_sherman";
const URL = "https://www.bensherman.com/help/sizeguide";
const p = (...xs: number[]): SeedBound[] => xs.map((x) => [x, x] as [number, number]);
const MTOP = leafKeysFor("men", "top");
const MOTW = leafKeysFor("men", "outerwear");
const MBOT = leafKeysFor("men", "bottom").filter((l) => !l.endsWith(":swim-short"));
const t = (id: string, title: string, sizes: string[], bounds: OfficialTable["bounds"], scopes: TableScope[], aliases?: OfficialTable["aliases"], notes?: string[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience: "mens",
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-GB", evidenceLocator: `bensherman.com/help/sizeguide, ${title} (CMS row)` },
  sizes, aliases, bounds, points: true, scopes, notes,
});
const ALPHA = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"];
const TABLES = [
  t("top-half-alpha", "TOP HALF (alpha)", ALPHA, { chest: p(86, 95, 102, 109, 117, 126, 133.5, 140.5) }, [
    { group: "tops", variant: "Men Tops (alpha)", leaves: MTOP },
    { group: "outerwear", variant: "Men Outerwear (alpha)", leaves: MOTW },
  ]),
  t("top-half-numeric", "TOP HALF (chest sizes)", ["36", "38", "40", "42", "44", "46", "48", "50"], { chest: p(91.5, 96.5, 102, 107, 112, 117, 122, 127) }, [
    { group: "tops", variant: "Men Tops (chest sizes)", leaves: MTOP },
    { group: "outerwear", variant: "Men Outerwear (chest sizes)", leaves: MOTW },
  ], { eu: ["46", "48", "50", "52", "54", "56", "58", "60"] }, ["Neck sizes 14.5-18\" printed alongside; not stored."]),
  t("bottom-half-alpha", "BOTTOM HALF (alpha)", ALPHA, { waist: p(72, 79, 86, 94, 101, 109, 117, 124.5) }, [{ group: "bottoms", variant: "Men Bottoms (alpha)", leaves: MBOT }], undefined, ["Inside leg S/R/L (76/81/86 cm) are length options; not stored."]),
  t("bottom-half-numeric", "BOTTOM HALF (waist sizes)", ["30", "32", "34", "36", "38", "40", "42", "44"], { waist: p(76, 81, 86, 91.5, 96.5, 102, 107, 112) }, [{ group: "bottoms", variant: "Men Bottoms (waist sizes)", leaves: MBOT }], { eu: ["46", "48", "50", "52", "54", "56", "58", "60"] }),
];
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor("men", c)).filter((l) => !claimed.has(l));

export const BEN_SHERMAN: BrandSeed = {
  brandKey: BRAND,
  brandName: "Ben Sherman",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["women", "unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "Ben Sherman's visible guide is menswear only; a hidden women's bust table is not part of the live guide." }],
    gaps: [{ leaves: rest, reason: "No footwear, swimwear or full-body table in Ben Sherman's guide." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Visible: chest XS-4XL, waist XS-4XL, inside leg S/R/L. In source: chest 36-50, neck, waist 30-44, hidden men XS-5XL ranges and women 6-18 bust." }],
};
