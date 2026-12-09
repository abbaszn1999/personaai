import { leafKeysFor, type PersonaDepartmentId, type PersonaCategoryId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import type { SizingGroup } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";

/**
 * Kariban Brands group sizing guide, shared by the group's own labels (Kariban, PROACT®, WK. Designed To Work,
 * Kariban Premium): https://www.karibanbrands.com/en/sizing-guide (captured 2026-12-06).
 *
 * "Take your measurements on the body itself" — body chart, cm tab transcribed (IN tab is the same table in inches).
 * Tabs: Men / Unisex (Tops, Trousers & shorts), Ladies (Tops, Trousers & shorts), Kids & Babies (Kids & Babies,
 * Boys' chinos, Girls' chinos), Shoes (EU/UK conversion only).
 * Evidence: evidence/proact/all-tc.txt (full text incl. hidden tabs), evidence/proact/LADIES.txt.
 */

const URL = "https://www.karibanbrands.com/en/sizing-guide";
const r = (s: string) => s.trim().split(/\s+/).map((v) => { const [a, b] = v.split("/").map((x) => Number(x.replace(",", "."))); return [a, b ?? a] as const; });
const L = (s: string) => s.trim().split(/\s+/);

const MEN_SIZES = L("XXS XS S M L XL XXL 3XL 4XL 5XL 6XL 7XL 8XL");
const LADY_SIZES = L("XS S M L XL XXL 3XL 4XL 5XL");
const KIDS_SIZES = ["2/4 Y", "4/6 Y", "6/8 Y", "8/10 Y", "10/12 Y", "12/14 Y"];
const CHINO_SIZES = ["5 Y", "6 Y", "7 Y", "8 Y", "9 Y", "10 Y", "12 Y", "14 Y", "16 Y", "18 Y"];

const EXCL = /:(bra|swim-top|swim-bottom|swim-short|bodysuit|snowsuit)$/;
const CAT: Partial<Record<SizingGroup, PersonaCategoryId>> = { tops: "top", bottoms: "bottom", outerwear: "outerwear" };
const leaves = (d: PersonaDepartmentId, g: SizingGroup) => leafKeysFor(d, CAT[g]!).filter((l) => !EXCL.test(l));

export function karibanSeed(brandKey: string, brandName: string, evidenceNote: string): BrandSeed {
  const VER = (tab: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en", evidenceLocator: `karibanbrands.com/en/sizing-guide, ${tab} tab, CM (evidence/proact/all-tc.txt)` });
  const t = (id: string, title: string, tab: string, a: Audience, g: SizingGroup, scopes: [PersonaDepartmentId, string][], body: Omit<OfficialTable, "brandKey" | "sourceTableId" | "title" | "url" | "audience" | "verification" | "scopes">): OfficialTable => ({
    brandKey, sourceTableId: id, title, url: URL, audience: a, verification: VER(tab), ...body,
    scopes: scopes.flatMap(([d, v]): TableScope[] => (g === "tops" ? (["tops", "outerwear"] as const) : [g]).map((gg) => ({ group: gg, variant: v, leaves: leaves(d, gg) }))),
  });
  const menTops = { sizes: MEN_SIZES, aliases: { fr: L("40/42 42/44 46/48 48/50 52 54/56 56/58 60/62 62/64 66/68 68/70 72/74 74/76"), uk: L("30/32 32/34 36/38 38/40 42 44/46 46/48 50/52 52/54 56/58 58/60 62/64 64/66") }, bounds: { chest: r("78/84 84/90 90/96 96/102 102/106 106/112 112/118 118/124 124/130 130/136 136/142 142/148 148/154"), waist: r("62/68 68/74 74/80 80/86 86/91 91/98 98/106 106/113 113/121 121/128 128/136 136/143 143/151"), neck: r("33/34,5 34,5/36 36/37,5 37,5/39 39/40 40/41,5 41,5/43 43/44,5 44,5/46 46/47,5 47,5/49 49/50,5 50,5/52") }, notes: ["'Size FR' stored as fr alias, 'Size EN' as uk alias, both as printed (ranges kept as one label)."] };
  const menBottoms = { sizes: MEN_SIZES, aliases: { fr: L("32/34 34/36 38/40 40/42 44 46/48 48/50 52/54 54/56 58/60 60/62 64/66 66/68"), uk: L("22/24 24/26 28/30 30/32 34 36/38 38/40 42/44 44/46 48/50 50/52 54/56 56/58") }, bounds: { waist: r("62/68 68/74 74/80 80/86 86/91 91/98 98/106 106/113 113/121 121/128 128/136 136/143 143/151"), hip: r("83/88 88/92 92/96 96/99 99/102 102/105 105/108 108/111 111/114 114/117 117/120 120/123 123/126") }, notes: ["'Size FR' stored as fr alias, 'Size EN' as uk alias, as printed."] };
  const ladyAl = { fr: L("32/34 34/36 38 40/42 42/44 46/48 48/50 52/54 54/56"), uk: L("6/8 8/10 12 14/16 16/18 20/22 22/24 26/28 28/30") };
  const ladyWaist = r("55/62 62/70 70/75 75/82 82/90 90/97 97/105 105/112 112/120");
  const ladyTops = { sizes: LADY_SIZES, aliases: ladyAl, bounds: { chest: r("76/82 82/88 88/92 92/98 98/104 104/110 110/116 116/122 122/128"), waist: ladyWaist, neck: r("29/30,5 30,5/32 32/33 33/34 34/35,5 35,5/37 37/38 38/39,5 39,5/41") }, notes: ["Bust ('Chest size') stored as chest. 'Size FR' as fr alias, 'Size EN' as uk alias."] };
  const ladyBottoms = { sizes: LADY_SIZES, aliases: ladyAl, bounds: { waist: ladyWaist, hip: r("84/89 89/94 94/98 98/103 103/108 108/114 114/119 119/124 124/129") }, notes: ["'Size FR' as fr alias, 'Size EN' as uk alias."] };
  const kidsBody = { sizes: KIDS_SIZES, bounds: { height: r("86/104 104/116 116/128 128/140 140/152 152/164"), chest: r("54/58 58/62 62/66 66/70 70/74 74/76"), waist: r("46/51 51/56 56/61 61/66 66/71 71/76"), hip: r("61,5/65 65/68,5 68,5/72 72/75,5 75,5/79 79/82,5") }, notes: ["Baby columns 3 M-36 M print height only (single values, no girths) and are not stored; sizes 2/4 Y-12/14 Y as printed."] };
  const boysChino = { sizes: CHINO_SIZES, bounds: { height: r("110 116 122 128 134 140 152 164 176 178"), waist: r("52,5/54 54/55,5 55,5/56,5 56,5/58,5 58,5/60,5 60,5/63 63/67 67/71,5 71,5/76 76/80,5"), hip: r("59/61,5 61,5/64 64/66,5 66,5/69,5 69,5/72,5 72,5/76 76/82,5 82,5/89 89/92 92/94") }, notes: ["Height printed as one value per size, stored as [h,h]; waist/hips are ranges."] };
  const girlsChino = { sizes: CHINO_SIZES, bounds: { height: r("110 116 122 128 134 140 152 158 164 166"), waist: r("54/56 56/58 58/60 60/62 62/64 64/66,5 66,5/71 71/73,5 73,5/76 76/79"), hip: r("57,5/61 61/64 64/67 67/71 71/74,5 74,5/78,5 78,5/86 86/90 90/94 94/98") }, notes: ["Height printed as one value per size, stored as [h,h]; waist/hips are ranges."] };

  const TABLES: OfficialTable[] = [
    t("men-unisex-tops", "Men / Unisex - Tops", "Men / Unisex", "mens", "tops", [["men", "Men Tops"]], menTops),
    t("men-unisex-tops-u", "Men / Unisex - Tops", "Men / Unisex", "unisex", "tops", [["unisex", "Unisex Tops"]], menTops),
    t("men-unisex-trousers", "Men / Unisex - Trousers & shorts", "Men / Unisex", "mens", "bottoms", [["men", "Men Trousers & shorts"]], menBottoms),
    t("men-unisex-trousers-u", "Men / Unisex - Trousers & shorts", "Men / Unisex", "unisex", "bottoms", [["unisex", "Unisex Trousers & shorts"]], menBottoms),
    t("ladies-tops", "Ladies - Tops", "Ladies", "womens", "tops", [["women", "Women Tops"]], ladyTops),
    t("ladies-trousers", "Ladies - Trousers & shorts", "Ladies", "womens", "bottoms", [["women", "Women Trousers & shorts"]], ladyBottoms),
    ...([["kids-boys", "boys", "Boys"], ["kids-girls", "girls", "Girls"], ["kids-unisex", "kids", "Kids"]] as const).flatMap(([d, a, v]) => [
      t(`kids-${d}-tops`, "Kids & Babies", "Kids & Babies", a, "tops", [[d, `${v} Kids & Babies`]], kidsBody),
      t(`kids-${d}-bottoms`, "Kids & Babies", "Kids & Babies", a, "bottoms", [[d, `${v} Kids & Babies`]], kidsBody),
    ]),
    { ...t("boys-chinos", "Boys' chinos", "Kids & Babies", "boys", "bottoms", [], boysChino), scopes: [{ group: "bottoms", variant: "Boys Chinos", leaves: ["kids-boys:bottom:trouser"] }] },
    { ...t("girls-chinos", "Girls' chinos", "Kids & Babies", "girls", "bottoms", [], girlsChino), scopes: [{ group: "bottoms", variant: "Girls Chinos", leaves: ["kids-girls:bottom:trouser"] }] },
  ];
  const DEPTS: PersonaDepartmentId[] = ["men", "women", "unisex", "kids-boys", "kids-girls", "kids-unisex"];
  return {
    brandKey,
    brandName,
    charts: TABLES.flatMap(tableCharts),
    audit: {
      unsupportedDepartments: [],
      gaps: [
        { leaves: DEPTS.flatMap((d) => (["top", "bottom", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => EXCL.test(l)), reason: "No bra, swimwear, baby bodysuit or snowsuit body chart (baby columns print height only)." },
        { leaves: DEPTS.flatMap((d) => leafKeysFor(d, "full-body")), reason: "No dress/one-piece chart; the guide covers tops and trousers & shorts only." },
        { leaves: DEPTS.flatMap((d) => leafKeysFor(d, "footwear")), reason: "Shoes tab is an EU/UK conversion only (no foot length)." },
      ],
    },
    unmodelledTables: [{
      sourceTableId: "shoes", sourceTitle: "Shoes", sourceUrl: URL, audience: "unisex", sizingCategory: "footwear", applicability: {}, decidingMeasurements: [], coversLeaves: [], expectedLabels: {},
      verification: VER("Shoes"), state: "unsupported", reason: "EU 36-50 to UK 3.5-15 conversion only; no foot measurement.",
    }],
    sourcesChecked: [
      { url: URL, result: `Kariban Brands group sizing guide (applies to ${brandName}): Men/Unisex XXS-8XL tops (chest/waist/neck) and trousers (waist/hips); Ladies XS-5XL; Kids 2/4-12/14 Y plus boys'/girls' chinos 5-18 Y; Shoes conversion only. ${evidenceNote}` },
    ],
  };
}
