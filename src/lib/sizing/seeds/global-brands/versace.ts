import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import type { SizingGroup } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Versace, transcribed from the brand's own size guide drawers (captured 2026-12-06). Product pages open
 * "/on/demandware.store/Sites-US-Site/en_US/SizeGuide-Show?cid=<id>" (the id is in the product's sizeChartId).
 * cm tabs stored, one value per size. Evidence: evidence/versace/{mensshoes,womenshoes,mensclothing,womenclothing,junior,baby,mensshirts}.txt
 */

const BRAND = "versace";
const SG = (cid: string) => `https://www.versace.com/on/demandware.store/Sites-US-Site/en_US/SizeGuide-Show?cid=${cid}`;
const VER = (cid: string, t: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-US", evidenceLocator: `versace.com SizeGuide-Show?cid=${cid}, '${t}' cm tab (evidence/versace)` });
const L = (s: string) => s.trim().split(/\s+/);
const N = (s: string) => exact(L(s).map(Number));
const CAT: Record<string, "top" | "bottom" | "full-body" | "outerwear"> = { tops: "top", bottoms: "bottom", dresses: "full-body", outerwear: "outerwear" };
type Body = Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes">;
const t = (id: string, cid: string, title: string, a: Audience, scopes: [SizingGroup, string, string[]][], body: Body): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: SG(cid), audience: a, verification: VER(cid, title), points: true, ...body,
  scopes: scopes.map(([group, variant, leaves]) => ({ group, variant, leaves })),
});
const app = (d: PersonaDepartmentId, v: string, groups: SizingGroup[], x: RegExp): [SizingGroup, string, string[]][] =>
  groups.map((g) => [g, v, leafKeysFor(d, CAT[g]).filter((l) => !x.test(l))]);
const fw = (d: PersonaDepartmentId, subs: string[]) => leafKeysFor(d, "footwear").filter((l) => subs.some((s) => l.endsWith(":" + s)));
const KIDS: [PersonaDepartmentId, Audience, string][] = [["kids-boys", "boys", "Boys"], ["kids-girls", "girls", "Girls"], ["kids-unisex", "kids", "Kids"]];
const KX = /:(bra|swimsuit|swim-short|bathrobe|sleep-top|sleep-bottom|sleepsuit)$/;

const MEN_TOP: Body = {
  sizes: L("44 46 48 50 52 54 56 58 60 62"),
  aliases: { alpha: L("XS S M L XL 2XL 3XL 4XL 5XL 6XL"), uk: L("34 36 38 40 42 44 46 48 50 52"), us: L("34 36 38 40 42 44 46 48 50 52"), fr: L("40 42 44 46 48 50 52 54 56 58"), eu: L("44 46 48 50 52 54 56 58 60 62") },
  bounds: { chest: N("88 92 96 100 104 108 112 116 120 124") },
  notes: ["IT size primary (printed '44 / XS'); letter, UK/US, FR, EU rows as aliases (AU row repeats the letters).", "Sleeve length and shoulders rows not stored."],
};
const WOMEN: Body = {
  sizes: L("36 38 40 42 44 46 48 50 52"),
  aliases: { alpha: L("XXS XS S M L XL XXL 3XL 4XL"), uk: L("4 6 8 10 12 14 16 18 20"), us: L("0 2 4 6 8 10 12 14 16"), fr: L("32 34 36 38 40 42 44 46 48"), de: L("32 34 36 38 40 42 44 46 48") },
  bounds: { chest: N("81 84 87 90 94 98 103 108 113"), waist: N("63 66 69 72 76 80 86 92 98"), hip: N("87 90 93 96 100 104 109 115 121") },
  notes: ["IT size primary (printed '36 / XXS'); letter, UK/AU, US, FR, DE rows as aliases. Bust stored as chest.", "Under bust, sleeve length and shoulders rows not stored."],
};
const JUNIOR: Body = {
  sizes: L("4A 5A 6A 8A 10A 12A 14A"), aliases: { age: L("4 5 6 8 10 12 14") },
  bounds: { height: N("104 110 116 128 140 152 164"), chest: N("56 58 60 65 71 77 83"), waist: N("53 54 55 58 62 66 71"), hip: N("60 62 64 70 78 86 94") },
  notes: ["Size label printed '4 A' (A = years); AGE row as age alias. SIZE (S, M, L) row (repeating letters) and outer seam not stored."],
};
const BABY: Body = {
  sizes: L("6M 12M 18M 2Y 3Y"),
  bounds: { height: N("68 80 86 92 98"), chest: N("45 49 51 53 55"), waist: N("45 47 48.5 50 51"), hip: N("50 54 56 57 58") },
  notes: ["Size label printed '6 M' ... '3 Y'. Outer seam not stored."],
};
const MEN_SHOE: Body = {
  sizes: L("38 38.5 39 39.5 40 40.5 41 41.5 42 42.5 43 43.5 44 44.5 45 45.5 46 46.5 47 47.5 48"),
  aliases: { eu: L("38 38.5 39 39.5 40 40.5 41 41.5 42 42.5 43 43.5 44 44.5 45 45.5 46 46.5 47 47.5 48"), uk: L("4 4.5 5 5.5 6 6.5 7 7.5 8 8.5 9 9.5 10 10.5 11 11.5 12 12.5 13 13.5 14"), us: L("5 5.5 6 6.5 7 7.5 8 8.5 9 9.5 10 10.5 11 11.5 12 12.5 13 13.5 14 14.5 15") },
  bounds: { foot_length: N("25.3 25.7 26 26.3 26.7 27 27.3 27.7 28 28.3 28.7 29 29.3 29.7 30 30.3 30.7 31 31.3 31.7 32") },
  notes: ["IT size primary; EU, UK/AU, US as aliases; foot length cm. (The inch tab prints EU '47' for IT 47.5; the cm tab prints 47.5.)"],
};
const WOMEN_SHOE: Body = {
  sizes: L("35 35.5 36 36.5 37 37.5 38 38.5 39 39.5 40 40.5 41 41.5 42"),
  aliases: { eu: L("35 35.5 36 36.5 37 37.5 38 38.5 39 39.5 40 40.5 41 41.5 42"), uk: L("2 2.5 3 3.5 4 4.5 5 5.5 6 6.5 7 7.5 8 8.5 9"), us: L("5 5.5 6 6.5 7 7.5 8 8.5 9 9.5 10 10.5 11 11.5 12") },
  bounds: { foot_length: N("23.3 23.7 24 24.3 24.7 25 25.3 25.7 26 26.3 26.7 27 27.3 27.7 28") },
  notes: ["IT size primary; EU, UK, US as aliases; foot length cm."],
};

const TABLES: OfficialTable[] = [
  t("mens-tops", "size-guide-mensclothing", "MEN'S TOPS", "mens", app("men", "Men Tops", ["tops", "outerwear"], /:(shirt|sleep-top|blazer)$/), MEN_TOP),
  t("womens-clothing", "size-guide-womenclothing", "WOMEN'S CLOTHING", "womens", app("women", "Women Clothing", ["tops", "bottoms", "dresses", "outerwear"], /:(bra|swim-top|swim-bottom|swimsuit|sleep-top|sleep-bottom|sleepwear-set|kaftan)$/), WOMEN),
  t("mens-shoes", "size-guide-mensshoes", "MEN'S SHOES", "mens", [["footwear", "Men Shoes", fw("men", ["sneaker", "boot", "sandal", "dress-shoe", "slipper"])]], MEN_SHOE),
  t("womens-shoes", "size-guide-womenshoes", "WOMEN'S SHOES", "womens", [["footwear", "Women Shoes", fw("women", ["sneaker", "boot", "sandal", "heel", "slipper"])]], WOMEN_SHOE),
  ...KIDS.flatMap(([d, a, v]) => [
    t(`junior-${d}`, "size-guide-junior", "KIDS' CLOTHING", a, app(d, `${v} Clothing 4-14 Years`, ["tops", "bottoms", "dresses", "outerwear"], KX), JUNIOR),
    t(`baby-${d}`, "size-guide-baby", "BABY'S CLOTHING", a, app(d, `${v} Baby Clothing 6M-3Y`, ["tops", "bottoms", "dresses", "outerwear"], KX), BABY),
  ]),
];

const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const all = (d: PersonaDepartmentId) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c));

export const VERSACE: BrandSeed = {
  brandKey: BRAND,
  brandName: "Versace",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "Versace's size guides are split men / women / kids / baby; no unisex guide." }],
    gaps: [
      { leaves: (["men", "women"] as PersonaDepartmentId[]).flatMap(all).filter((l) => !claimed.has(l)), reason: "Men's shirts guide is finished-garment dimensions ('not body measurements'); no men's bottoms, tailoring, swim, sleepwear or sock body guide found; Persona carries no lingerie." },
      { leaves: KIDS.flatMap(([d]) => all(d)).filter((l) => !claimed.has(l)), reason: "No kids footwear, swim, sleepwear or bathrobe guide found." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: "https://www.versace.com/lb/en/client-service/help-and-faqs.html", result: "SIZE INFORMATION: Italian sizes; a Size Table per product." },
    { url: SG("size-guide-mensshoes"), result: "MEN'S SHOES IT 38-48, EU/UK/US, foot length cm/in." },
    { url: SG("size-guide-womenshoes"), result: "WOMEN'S SHOES IT 35-42, EU/UK/US, foot length cm/in." },
    { url: SG("size-guide-mensclothing"), result: "MEN'S TOPS IT 44-62: chest, sleeve length, shoulders (body)." },
    { url: SG("size-guide-mensshirts"), result: "MEN'S SHIRTS: finished garment dimensions (slim/regular/loose); not stored." },
    { url: SG("size-guide-womenclothing"), result: "WOMEN'S CLOTHING IT 36-52: bust, under bust, waist, hips, sleeve, shoulders." },
    { url: SG("size-guide-junior"), result: "KIDS' CLOTHING 4A-14A: height, chest, waist, hips, outer seam." },
    { url: SG("size-guide-baby"), result: "BABY'S CLOTHING 6M-3Y: height, chest, waist, hips, outer seam." },
  ],
};
