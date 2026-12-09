import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Panço (Turkish kidswear), transcribed from the brand's own product-page "BEDEN REHBERİ" modal (captured 2026-12-06):
 *
 *   Çocuk (4-14 Yaş): https://www.panco.com.tr/krem-ceket-2621gk22011/          "KIZ / ERKEK ÇOCUK"
 *   Bebek (0-5 Yaş):  https://www.panco.com.tr/kirmizi-tutu-etek-2621gb13016-2/ "KIZ / ERKEK BEBEK"
 *
 * Each prints Yaş (age) against Boy (body height, cm): one value per age, or a range for combined ages.
 */

const BRAND = "panco";
const BASE = "https://www.panco.com.tr/";
const drop = /:(bra|swim-top|swim-bottom|swim-short|swimsuit|sleep-top|sleep-bottom|sleepsuit|bathrobe|sock)$/;
const K = (d: PersonaDepartmentId, c: PersonaCategoryId) => leafKeysFor(d, c).filter((l) => !drop.test(l));
const GROUP = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear" } as const;
const sc = (d: PersonaDepartmentId, n: string): TableScope[] => (Object.keys(GROUP) as (keyof typeof GROUP)[]).map((c) => ({ group: GROUP[c], variant: n, leaves: K(d, c) }));
const h = (...xs: (number | [number, number])[]): SeedBound[] => xs.map((x) => (Array.isArray(x) ? x : [x, x]));
const D = [["kids-boys", "boys", "Boys"], ["kids-girls", "girls", "Girls"], ["kids-unisex", "kids", "Kids"]] as const;
const mk = (id: string, title: string, slug: string, ev: string, audience: Audience, d: PersonaDepartmentId, n: string, sizes: string[], height: SeedBound[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: `${id}-${d}`, title, url: BASE + slug, audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "tr-TR", evidenceLocator: `panco.com.tr PDP 'BEDEN REHBERİ' modal, '${title}' (evidence/panco/${ev})` },
  sizes, bounds: { height }, points: true,
  notes: ["Yaş = age (Ay = months), Boy = body height in cm; single values stored as points, combined ages as the printed range."],
  scopes: sc(d, n),
});

const TABLES = D.flatMap(([d, a, n]) => [
  mk("bebek", "KIZ / ERKEK BEBEK", "kirmizi-tutu-etek-2621gb13016-2/", "bebek-beden-rehberi.png", a, d, `${n} Bebek 0-5 Yaş`,
    ["0-6 Ay", "6-12 Ay", "12-18 Ay", "2 Yaş", "3 Yaş", "4 Yaş", "5 Yaş"], h([56, 62], [68, 74], [80, 86], 92, 98, 104, 110)),
  mk("cocuk", "KIZ / ERKEK ÇOCUK", "krem-ceket-2621gk22011/", "cocuk-beden-rehberi.png", a, d, `${n} Çocuk 4-14 Yaş`,
    ["4 Yaş", "5 Yaş", "6 Yaş", "7 Yaş", "8 Yaş", "9 Yaş", "10 Yaş", "10-11 Yaş", "11 Yaş", "12 Yaş", "12-14 Yaş", "13-14 Yaş"],
    h(104, 110, 116, 122, 128, 134, 140, [140, 146], 146, 152, [152, 160], 160)),
]);

const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = D.flatMap(([d]) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const PANCO: BrandSeed = {
  brandKey: BRAND,
  brandName: "Panço",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "women", "unisex"], reason: "Panço is a kidswear-only brand." }],
    gaps: [{ leaves: rest, reason: "No footwear, swimwear, sleepwear or sock size table; bras not carried." }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: BASE + "krem-ceket-2621gk22011/", result: "BEDEN REHBERİ modal: KIZ / ERKEK ÇOCUK, Yaş 4-14 vs Boy cm (image modal)." },
    { url: BASE + "kirmizi-tutu-etek-2621gb13016-2/", result: "BEDEN REHBERİ modal: KIZ / ERKEK BEBEK, 0-6 Ay to 5 Yaş vs Boy cm." },
  ],
};
