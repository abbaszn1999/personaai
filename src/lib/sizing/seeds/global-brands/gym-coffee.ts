import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import type { SizingGroup } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";

/**
 * Gym+Coffee, transcribed from the brand's own clothing size guide page (captured 2026-12-06):
 *   https://gympluscoffee.com/en-int/pages/clothing-size-guide
 * Women's (with G+C/UK/US/EU conversion), Men's and Unisex tops/bottoms; cm ranges as printed (inch columns ignored).
 * Evidence: evidence/gym_coffee/{tables.json,tc.txt}
 */

const BRAND = "gym_coffee";
const URL = "https://gympluscoffee.com/en-int/pages/clothing-size-guide";
const VER = (t: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en", evidenceLocator: `gympluscoffee.com clothing size guide, '${t}' (evidence/gym_coffee/tables.json)` });
const R = (s: string) => s.trim().split(/\s+/).map((p) => p.split("-").map(Number)).map(([a, b]) => [a, b] as const);
const L = (s: string) => s.trim().split(/\s+/);
const EX = /:(bra|swim-top|swim-bottom|swimsuit|swim-short|thobe|kaftan|suit|blazer|sleep-top|sleep-bottom|sleepwear-set)$/;
const CAT: Record<string, PersonaCategoryId> = { tops: "top", bottoms: "bottom", dresses: "full-body", outerwear: "outerwear" };
const t = (id: string, title: string, a: Audience, d: PersonaDepartmentId, v: string, groups: SizingGroup[], body: Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes">): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience: a, verification: VER(title), ...body,
  scopes: groups.map((g) => ({ group: g, variant: v, leaves: leafKeysFor(d, CAT[g]).filter((l) => !EX.test(l)) })),
});
const W = L("XXS XS S M L XL XXL XXXL");
const WAL = { uk: L("6 8 10 12 14 16 18 20"), us: L("3 4 6 8 10 12 14 16"), eu: L("34 36 38 40 42 44 46 48") };
const WWAIST = R("59-63 64-68 69-73 74-78 79-84 85-90 91-96 97-102");
const M = L("XS S M L XL XXL XXXL");
const MWAIST = R("74-78 79-83 84-88 89-94 95-100 101-106 107-112");
const UWAIST = R("67-71 72-76 77-81 82-86 87-92 93-98 99-104 105-110");
const AL = "UK/US/EU aliases from the Women's Size Guide conversion table (G+C Size | UK | US | EU).";

const TABLES: OfficialTable[] = [
  t("womens-tops", "Women's tops", "womens", "women", "Women Tops", ["tops", "outerwear", "dresses"], { sizes: W, aliases: WAL, bounds: { chest: R("78-82 83-87 88-92 93-97 98-103 104-109 110-115 116-121"), waist: WWAIST }, notes: ["Bust stored as chest.", AL] }),
  t("womens-bottoms", "Women's bottoms", "womens", "women", "Women Bottoms", ["bottoms"], { sizes: W, aliases: WAL, bounds: { waist: WWAIST, hip: R("86-90 91-95 96-100 101-105 106-111 112-117 118-123 124-129") }, notes: [AL] }),
  t("mens-tops", "Men's tops", "mens", "men", "Men Tops", ["tops", "outerwear"], { sizes: M, bounds: { chest: R("90-94 95-99 100-104 105-110 111-116 117-122 123-128"), waist: MWAIST } }),
  t("mens-bottoms", "Men's bottoms", "mens", "men", "Men Bottoms", ["bottoms"], { sizes: M, bounds: { waist: MWAIST, hip: R("88-92 93-97 98-102 103-108 109-114 115-120 121-126") } }),
  t("unisex-tops", "Unisex Tops", "unisex", "unisex", "Unisex Tops", ["tops", "outerwear", "dresses"], { sizes: W, bounds: { chest: R("83-87 88-92 93-97 98-102 103-108 109-114 115-120 121-126"), waist: UWAIST }, notes: ["XXS chest printed '83m-87cm' (typo for cm)."] }),
  t("unisex-bottoms", "Unisex Bottoms", "unisex", "unisex", "Unisex Bottoms", ["bottoms"], { sizes: W, bounds: { waist: UWAIST, hip: R("81-85 86-90 91-95 96-100 101-106 107-112 113-118 119-124") } }),
];
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const DEPTS: PersonaDepartmentId[] = ["men", "women", "unisex"];

export const GYM_COFFEE: BrandSeed = {
  brandKey: BRAND,
  brandName: "Gym+Coffee",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["kids-boys", "kids-girls", "kids-unisex"], reason: "Gym+Coffee publishes no kids size guide." }],
    gaps: [
      { leaves: DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l)), reason: "No bra, swim, sleepwear, tailoring or one-piece chart for men on the guide." },
      { leaves: DEPTS.flatMap((d) => leafKeysFor(d, "footwear")), reason: "Clothing size guide only; no footwear chart is published." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Women's conversion + tops (bust/waist) + bottoms (waist/hips) XXS-XXXL; Men's tops/bottoms XS-XXXL; Unisex tops/bottoms XXS-XXXL. cm and inch columns." }],
};
