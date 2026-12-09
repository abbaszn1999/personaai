import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import type { SizingGroup } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Kappa, transcribed from the brand's own size guide pages (captured 2026-12-06). "The measurements given are of the body
 * and not of the garment." cm tabs, one value per size.
 *   men:   https://www.kappa.com/en-row/pages/mens-size-guide
 *   women: https://www.kappa.com/en-row/pages/womens-size-guide
 *   kids:  https://www.kappa.com/en-row/pages/kids-size-guide
 *   shoes/socks: https://www.kappa.com/en-row/pages/accessories-size-guide
 * Evidence: evidence/kappa/{mens,womens,kids,acc}.json and *-tc.txt
 */

const BRAND = "kappa";
const B = "https://www.kappa.com/en-row/pages/";
const VER = (p: string, t: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en", evidenceLocator: `kappa.com/en-row/pages/${p}, '${t}' (evidence/kappa)` });
const L = (s: string) => s.trim().split(/\s+/);
const N = (s: string) => exact(L(s).map(Number));
const EX = /:(bra|swim-top|swim-bottom|swimsuit|swim-short|thobe|kaftan|suit|blazer|sleep-top|sleep-bottom|sleepwear-set|bodysuit|romper|sleepsuit|bathrobe|snowsuit|dress|jumpsuit|skirt)$/;
const CAT = { tops: "top", outerwear: "outerwear", bottoms: "bottom", dresses: "full-body" } as const;
type Body = Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes">;
const t = (id: string, page: string, title: string, a: Audience, d: PersonaDepartmentId, v: string, groups: (keyof typeof CAT)[], body: Body, only?: RegExp): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: B + page, audience: a, verification: VER(page, title), points: true, ...body,
  scopes: groups.map((g) => ({ group: g as SizingGroup, variant: v, leaves: leafKeysFor(d, CAT[g]).filter((l) => (only ? only.test(l) : !EX.test(l))) })),
});
const TOPS = "JACKETS, FLEECE, ACTIVE JERSEYS, T-SHIRTS & POLO SHIRTS";
const SETONLY = /:set$/;

const MEN_TOP: Body = { sizes: L("XS S M L XL 2XL 3XL 4XL 5XL 6XL"), aliases: { eu: L("42 44 46 48 50/52 54/56 58/60 62 64 66"), it: L("42 44 46 48 50/52 54/56 58/60 62 64 66") },
  bounds: { height: N("168 172 176 180 184 188 192 196 200 200"), chest: N("85 91 97 103 109 115 121 127 133 139"), waist: N("66 72 78 84 90 96 102 108 114 120"), hip: N("81 87 93 99 105 111 117 123 129 135"), neck: N("38 39 40 41 42.5 44 45.5 47 48.5 50") },
  notes: ["UE as eu alias, IT as it alias (FR tab identical to UE). UK tab not stored (3XL printed '48/40R', a misprint). Low hip stored as hip."] };
const MEN_BOT: Body = { sizes: L("28 29 30 31 32 33 34 36 38 40 42 44"), aliases: { alpha: L("XS XS S S M M L XL XL 2XL 2XL 3XL"), eu: L("42 42 44 44 46 46 48 50 52 54 56 58") },
  bounds: { height: N("168 170 172 174 176 178 180 184 188 190 192 194"), waist: N("72 74 76 78 80 82 84 88 92 96 100 104"), hip: N("81 84 87 90 93 96 99 102 105 108 111 114"), inseam: N("76.5 77.5 78.5 79.5 80.5 81.5 82.5 83.5 84.5 85.5 86.5 87.5") },
  notes: ["Letter sizes repeat across two rows, so US jeans size is the primary label; rows 3XL/60, 4XL/62, 5XL/64 have no US jeans size and are not stored. Low hip stored as hip."] };
const MEN_TRACK: Body = { ...MEN_TOP, bounds: { ...MEN_TOP.bounds, inseam: N("76.5 78.5 80.5 82.5 84.5 86.5 88.5 90 91 92") } };
const W_TOP: Body = { sizes: L("2XS XS S M L XL 2XL 3XL 4XL 5XL"), aliases: { eu: L("32 34 36 38 40 42 44 46 48 50"), fr: L("34 36 38 40 42 44 46 48 50 52"), uk: L("4 6 8 10 12 14 16 18 20 22"), it: L("38 40 42 44 46 48 50 52 54 56") },
  bounds: { height: N("160 164 168 170 172 174 176 178 180 182"), chest: N("76 80 84 88 92 96 100 104 108 112"), waist: N("60 64 68 72 76 80 84 88 92 96"), hip: N("84 88 92 96 100 104 108 112 116 120"), neck: N("31.5 33 34.5 36 37.5 39 40.5 42 43.5 45") },
  notes: ["UE/FR/UK/IT tabs as aliases. Chest = bust; low hip stored as hip."] };
const W_BOT: Body = { sizes: L("24 25 26 27 28 29 30 31 32 33 34 36 38 40 42"), aliases: { alpha: L("XXS XS XS S S M M L L XL XL 2XL 3XL 4XL 5XL"), eu: L("32 32 34 34 36 36 38 38 40 40 42 44 46 48 50") },
  bounds: { height: N("160 164 164 168 168 170 170 172 172 174 174 176 178 180 182"), waist: N("62 64 66 68 70 72 74 76 78 80 82 84 88 92 96"), hip: N("84 88 90 92 94 96 98 100 102 104 106 108 112 116 120"), inseam: N("77 78 78 79 79 80 80 81 81 82 82 83 84 85 86") },
  notes: ["Letter sizes repeat across rows, so US jeans size is the primary label; letter and UE as aliases. Low hip stored as hip."] };
const KS = L("3M 6M 9M 12M 18M 24M 3Y 4Y 5Y 6Y 8Y 10Y 12Y 14Y 16Y");
const KH = N("62 68 74 80 86 92 98 104 110 116 128 140 152 164 174");
const KC = N("43 45.5 47 49.5 50.75 52.5 54 56 58 60.5 64 71 78 84.5 91");
const KW = N("43 45 46.5 48.75 49.75 50.5 52.5 54.5 55 56 58 62.5 67 72.5 78");
const KHIP = N("42 44.75 47.5 50 51.5 53 56 60 62 64 68 74 80 86.5 93");
const KNOTE = "Printed largest-first (16Y...3M); stored smallest-first. Low hip stored as hip.";
const K_TOP: Body = { sizes: KS, bounds: { height: KH, chest: KC, waist: KW, hip: KHIP }, notes: [KNOTE] };
const K_BOT: Body = { sizes: KS, bounds: { height: KH, waist: KW, hip: KHIP, inseam: N("21 24 27 31 34.5 38 41 45.5 49 52 60 65 70 75 79.5") }, notes: [KNOTE, "10Y row prints waist 71 / low hip 62.5 (swapped); stored as 62.5 / 74 per the tops and tracksuits tables on the same page."] };
const K_TRACK: Body = { sizes: KS, bounds: { height: KH, chest: KC, waist: KW, hip: KHIP, inseam: N("21.75 24.25 27 31.13 34.5 38 41 45.5 49.25 52 60 65 70 75 79.5") }, notes: [KNOTE] };

const SHOE = { sizes: L("35 36 36.5 37 37.5 38 38.5 39 40 41 41.5 42 42.5 43 44 45 45.5 46 46.5 47 47.5 48 49 50 50.5 51"),
  aliases: { us: L("3.5 4 4.5 5 5.5 6 6.5 7 7.5 8 8.5 9 9.5 10 10.5 11 11.5 12 12.5 13 13.5 14 14.5 15 15.5 16"), uk: L("2.5 3 3.5 4 4.5 5 5.5 6 6.5 7 7.5 8 8.5 9 9.5 10 10.5 11 11.5 12 12.5 13 13.5 14 14.5 15") },
  bounds: { foot_length: N("22.3 23 23.3 23.7 24 24.3 24.7 25 25.7 26.3 26.7 27 27.3 27.7 28.3 29 29.3 29.7 30 30.3 30.7 31 31.7 32.3 32.7 33") } };
const KSHOE = { sizes: L("16 17 18 18.5 19 19.5 20 21 22 22.5 23 23.5 24 25 26 27 27.5 28 28.5 29 29.5 30 31 32 32.5 33 33.5 34 35 36 36.5 37 37.5 38 38.5 39 40"),
  bounds: { foot_length: N("9.7 10.7 11 11.3 11.7 12 12.3 13 13.7 14 14.3 14.7 15 15.7 16.3 17 17.3 17.7 18 18.3 18.7 19 19.7 20.3 20.7 21 21.3 21.7 22.3 23 23.3 23.7 24 24.3 24.7 25 25.7") } };
const fw = (id: string, page: string, title: string, a: Audience, d: PersonaDepartmentId, v: string, x: Pick<OfficialTable, "sizes" | "aliases" | "bounds">, re: RegExp, notes: string[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: B + page, audience: a, verification: VER(page, title), points: true, ...x, notes,
  scopes: [{ group: "footwear", variant: v, leaves: leafKeysFor(d, "footwear").filter((l) => re.test(l)) }],
});
const SH = /:(sneaker|boot|sandal|slipper)$/;
const KSH = /:(shoe|boot|sandal|bootie|slipper)$/;
const SNOTE = ["EU as primary label; US/UK tabs as aliases; foot length cm one value per size."];

const ADULT: [PersonaDepartmentId, Audience, string][] = [["men", "mens", "Men"], ["women", "womens", "Women"], ["unisex", "unisex", "Unisex"]];
const KIDS: [PersonaDepartmentId, Audience, string][] = [["kids-boys", "boys", "Boys"], ["kids-girls", "girls", "Girls"], ["kids-unisex", "kids", "Kids"]];
const TABLES: OfficialTable[] = [
  t("men-tops", "mens-size-guide", TOPS, "mens", "men", "Men Tops", ["tops", "outerwear"], MEN_TOP),
  t("men-tops-u", "mens-size-guide", TOPS, "unisex", "unisex", "Unisex Tops", ["tops", "outerwear"], { ...MEN_TOP, notes: [...MEN_TOP.notes!, "Unisex items use the men's chart."] }),
  t("men-pants", "mens-size-guide", "PANTS & SHORTS", "mens", "men", "Men Pants & Shorts", ["bottoms"], MEN_BOT),
  t("men-pants-u", "mens-size-guide", "PANTS & SHORTS", "unisex", "unisex", "Unisex Pants & Shorts", ["bottoms"], { ...MEN_BOT, notes: [...MEN_BOT.notes!, "Unisex items use the men's chart."] }),
  t("men-tracksuits", "mens-size-guide", "TRACKSUITS", "mens", "men", "Men Tracksuits", ["dresses"], MEN_TRACK, SETONLY),
  t("men-tracksuits-u", "mens-size-guide", "TRACKSUITS", "unisex", "unisex", "Unisex Tracksuits", ["dresses"], MEN_TRACK, SETONLY),
  t("women-tops", "womens-size-guide", TOPS, "womens", "women", "Women Tops", ["tops", "outerwear"], W_TOP),
  t("women-pants", "womens-size-guide", "PANTS, SHORTS & SKIRTS", "womens", "women", "Women Pants, Shorts & Skirts", ["bottoms"], W_BOT, /:(trouser|jean|short|legging|skirt)$/),
  t("women-tracksuits", "womens-size-guide", "TRACKSUITS", "womens", "women", "Women Tracksuits", ["dresses"], { ...W_TOP, bounds: { ...W_TOP.bounds } }, SETONLY),
  ...KIDS.flatMap(([d, a, v]) => [
    t(`kids-tops-${d}`, "kids-size-guide", TOPS, a, d, `${v} Tops`, ["tops", "outerwear"], K_TOP),
    t(`kids-pants-${d}`, "kids-size-guide", "PANTS & SHORTS", a, d, `${v} Pants & Shorts`, ["bottoms"], K_BOT),
    t(`kids-tracksuits-${d}`, "kids-size-guide", "TRACKSUITS", a, d, `${v} Tracksuits`, ["dresses"], K_TRACK, SETONLY),
    fw(`kids-shoes-${d}`, "kids-size-guide", "Shoes (Size eu | Foot length cm)", a, d, `${v} Shoes`, KSHOE, KSH, ["EU size as primary label. US/UK tabs not stored (UK tab prints a non-monotonic '1, 0.5' sequence)."]),
  ]),
  ...ADULT.map(([d, a, v]) => fw(`shoes-${d}`, "accessories-size-guide", "Shoes (Size eu | Foot length cm)", a, d, `${v} Shoes`, SHOE, SH, SNOTE)),
];
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const all = (d: PersonaDepartmentId) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c));

export const KAPPA: BrandSeed = {
  brandKey: BRAND,
  brandName: "Kappa",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [],
    gaps: [{ leaves: [...ADULT, ...KIDS].flatMap(([d]) => all(d)).filter((l) => !claimed.has(l)), reason: "No bra, swim, sleepwear, tailoring, dress/jumpsuit, baby one-piece, heel/dress-shoe or sock body chart (sock tables are size bands only, not modelled)." }],
  },
  unmodelledTables: [{
    sourceTableId: "socks", sourceTitle: "Socks (Size | Foot length)", sourceUrl: B + "accessories-size-guide", audience: "unisex", sizingCategory: "footwear", applicability: {}, decidingMeasurements: [], coversLeaves: [], expectedLabels: {},
    verification: VER("accessories-size-guide", "Socks"), state: "unsupported", reason: "Sock size bands (35-38 (08) ...) with foot-length ranges; band labels overlap shoe sizes and are not modelled.",
  }],
  sourcesChecked: [
    { url: B + "mens-size-guide", result: "Men tops XS-6XL, pants & shorts (US jeans 28-44 + letters), tracksuits; UE/FR/UK/IT tabs." },
    { url: B + "womens-size-guide", result: "Women tops 2XS-5XL, pants/shorts/skirts (US jeans 24-42), tracksuits." },
    { url: B + "kids-size-guide", result: "Kids 3M-16Y tops, pants & shorts, tracksuits; kids shoes EU 16-40 foot length; socks." },
    { url: B + "accessories-size-guide", result: "Adult shoes EU 35-51 with US/UK/BR/AR tabs and foot length; socks, gloves, hats, belts." },
  ],
};
