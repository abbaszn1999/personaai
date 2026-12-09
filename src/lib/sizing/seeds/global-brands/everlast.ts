import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import type { SizingGroup } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";

/**
 * Everlast, transcribed from the brand's own size chart page (captured 2026-12-06):
 *   https://www.everlast.com/pages/size-chart
 * Apparel tables print inches only; converted x2.54 to one decimal. Evidence: evidence/everlast/size-chart.{json,txt}
 */

const BRAND = "everlast";
const URL = "https://www.everlast.com/pages/size-chart";
const VER = (t: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-US", evidenceLocator: `everlast.com/pages/size-chart, '${t}' table (evidence/everlast/size-chart.json)` });
const L = (s: string) => s.trim().split(/\s+/);
const IN = (s: string) => L(s).map((p) => p.split("-").map((x) => Math.round(Number(x) * 25.4) / 10)).map(([a, b]) => [a, b ?? a] as const);
const INCH = "Printed in inches only; converted x2.54 to one decimal.";
const CAT: Record<string, "top" | "bottom" | "full-body" | "outerwear"> = { tops: "top", bottoms: "bottom", dresses: "full-body", outerwear: "outerwear" };
const X = /:(bra|swim-top|swim-bottom|swimsuit|swim-short|thobe|kaftan|suit|blazer|sleep-top|sleep-bottom|sleepwear-set|dress|skirt)$/;
const t = (id: string, title: string, a: Audience, d: PersonaDepartmentId, v: string, groups: SizingGroup[], body: Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes">): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience: a, verification: VER(title), ...body,
  scopes: groups.map((g) => ({ group: g, variant: v, leaves: leafKeysFor(d, CAT[g]).filter((l) => !X.test(l)) })),
});
const W_ALIAS = { numeric: L("0-2 4-6 8-10 12-14 16-18") };
const W_WAIST = IN("25.5-26.5 27.5-28.5 29.5-30.5 32-33.5 35-37");

const TABLES: OfficialTable[] = [
  t("mens-tops", "MEN'S TOPS", "mens", "men", "Men Tops", ["tops", "outerwear"], { sizes: L("S M L XL XXL"), bounds: { chest: IN("35-36.5 38-40.5 42-44.5 45-48.5 49-52.5") }, notes: [INCH] }),
  t("mens-bottoms", "MEN'S BOTTOMS", "mens", "men", "Men Bottoms", ["bottoms"], { sizes: L("S M L XL XXL"), bounds: { hip: IN("34-36 38-40 42-44 46-48 50-52") },
    notes: [INCH, "Waist row not stored: it prints M 31-39 and L and XL both 35-37 (misprinted, not monotonic). Hip decides."] }),
  t("womens-tops", "WOMEN'S TOPS", "womens", "women", "Women Tops", ["tops", "outerwear", "dresses"], { sizes: L("XS S M L XL"), aliases: W_ALIAS,
    bounds: { chest: IN("32-33 34-35 36-37 38.5-40 42-44"), waist: W_WAIST, hip: IN("35-36 37-38 39-40 41.5-43 44.5-46.5") },
    notes: [INCH, "Printed 'XS (0-2)' ... 'XXL (20)'; the bracketed US sizes are the numeric alias. Bust stored as chest. XXL (20) row not stored: it prints single values (bust 46, waist 39, hip 48.5), not a range."] }),
  t("womens-bottoms", "WOMEN'S BOTTOMS", "womens", "women", "Women Bottoms", ["bottoms"], { sizes: L("XS S M L XL"), aliases: W_ALIAS, bounds: { waist: W_WAIST },
    notes: [INCH, "Printed 'XS (0-2)' ... 'XXL (20)'. Hip row not stored: S prints 39-40, the same as M (the women's tops table prints S 37-38). Thigh row not stored. XXL (20) row (single values) not stored. Waist decides."] }),
];

const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const all = (d: PersonaDepartmentId) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c));

export const EVERLAST: BrandSeed = {
  brandKey: BRAND,
  brandName: "Everlast",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["unisex"], reason: "Apparel tables are men's and women's only." },
      { departments: ["kids-boys", "kids-girls", "kids-unisex"], reason: "Everlast publishes no kids size chart." },
    ],
    gaps: [{ leaves: (["men", "women"] as PersonaDepartmentId[]).flatMap(all).filter((l) => !claimed.has(l)), reason: "No swim, sleepwear, tailoring, dress/skirt or set-specific table; sports bra table is a band/cup conversion and Persona carries no lingerie; boxing shoe tables print a shoe 'full length' identical for men and women (not a foot measurement)." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Gloves/wraps/headgear/bags/groin protectors (equipment); boxing shoes US 8-15 full length/width cm; men's tops (chest), men's bottoms (waist misprinted, hip), women's tops (bust/waist/hip), women's bottoms (waist/thigh/hip), sports bras (band/cup), boxing trunks (waist). Inches." }],
};
