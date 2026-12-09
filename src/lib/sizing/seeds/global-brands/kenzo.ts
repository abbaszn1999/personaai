import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import type { SizingGroup } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * KENZO, transcribed from the brand's own FAQ size chart (captured 2026-12-06):
 *   https://www.kenzo.com/en-gb/faq#eu_sizechart
 * Only the Kids (1 month - 12 years) BOY and GIRL tables are body measurements (Stature, Bust, Waist, Pelvis; cm stored).
 * Every adult table prints shoulder width, total length/height and sleeve length per size, i.e. garment measurements.
 * Evidence: evidence/kenzo/faq.json and faq.txt
 */

const BRAND = "kenzo";
const URL = "https://www.kenzo.com/en-gb/faq#eu_sizechart";
const VER = (t: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-GB", evidenceLocator: `kenzo.com/en-gb/faq, Size chart > Kids (1 month -12 years), '${t}' table, cm columns (evidence/kenzo/faq.json)` });
const L = (s: string) => s.trim().split(/\s+/);
const N = (s: string) => exact(L(s).map(Number));
const CAT: Record<string, "top" | "bottom" | "full-body" | "outerwear"> = { tops: "top", bottoms: "bottom", dresses: "full-body", outerwear: "outerwear" };
const X = /:(bra|swimsuit|swim-short|bathrobe)$/;
const SIZES = L("1M 3M 6M 9M 12M 18M 2A 3A 4A 6A 8A 10A 12A");
const NOTE = ["Single cm value per size; Pelvis stored as hip. Inch columns not stored.", "Sizes printed as months (M) and French years (A = ans)."];

const t = (id: string, title: string, a: Audience, d: PersonaDepartmentId, v: string, bounds: OfficialTable["bounds"]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience: a, verification: VER(title), sizes: SIZES, bounds, points: true, notes: NOTE,
  scopes: (["tops", "bottoms", "dresses", "outerwear"] as SizingGroup[]).map((g) => ({ group: g, variant: v, leaves: leafKeysFor(d, CAT[g]).filter((l) => !X.test(l)) })),
});

const TABLES: OfficialTable[] = [
  t("kids-boy", "BOY", "boys", "kids-boys", "Boys", {
    height: N("53 59 68 71 74 80 86 98 104 116 128 140 152"), chest: N("35 39 44 45 46 48 50 54 56 59 63 70 75"),
    waist: N("33 36 41 42 43 45 48 50 52 55 57 62 64"), hip: N("32 36 43 44 46 48 50 54 57 63 68 74 80"),
  }),
  t("kids-girl", "GIRL", "girls", "kids-girls", "Girls", {
    height: N("53 59 68 71 74 80 86 98 104 116 128 140 149"), chest: N("35 39 44 45 46 48 50 54 56 59 63 70 76"),
    waist: N("33 36 41 42 43 45 48 50 52 55 57 61 64"), hip: N("32 36 43 44 46 48 50 54 57 63 69 77 82"),
  }),
];

const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const all = (d: PersonaDepartmentId) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c));

export const KENZO: BrandSeed = {
  brandKey: BRAND,
  brandName: "KENZO",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["men", "women", "unisex"], reason: "Adult tables are garment measurements (shoulder width, total length, sleeve) or label conversions (clothes, shirts, suits, trousers, shoes); no adult body chart." },
      { departments: ["kids-unisex"], reason: "Kids body tables are split BOY and GIRL; no unisex table." },
    ],
    gaps: [{ leaves: (["kids-boys", "kids-girls"] as PersonaDepartmentId[]).flatMap(all).filter((l) => !claimed.has(l)), reason: "No kids footwear, swim or bathrobe table; Persona carries no lingerie." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Women/Men: label conversions (FR/UK/IT/US), shoe conversions (no foot length), garment tables for t-shirts/sweatshirts/polos/sweaters (shoulder, chest, waist, hip, length), belts/hats/gloves. Kids: BOY/GIRL body tables 1M-12A (stature/bust/waist/pelvis); baby garment tables (sweatshirts, t-shirts, bodysuits, pyjamas)." }],
};
