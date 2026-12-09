import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import type { SizingGroup } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Delta Plus (PPE / workwear), transcribed from the brand's own size guide page (captured 2026-12-06):
 *   https://www.deltaplus.eu/en/size-guide
 * The tables are images on that page: "Workwear and clothing" (size-web-EN (1).png, MALE / FEMALE body measurements, cm stored)
 * and "Footwear" (Foot size help-EN.jpg, SIZE CORRESPONDANCE TABLE with a cm foot-length row).
 * Evidence: evidence/delta-plus/clothing-size.png, foot-size-help.jpg, www-deltaplus-eu-en-size-guide.json
 */

const BRAND = "delta_plus";
const URL = "https://www.deltaplus.eu/en/size-guide";
const VER = (img: string, t: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-GB", evidenceLocator: `deltaplus.eu/en/size-guide, image '${img}', '${t}' (evidence/delta-plus)` });
const CLOTH = "size-web-EN (1).png";
const L = (s: string) => s.trim().split(/\s+/);
const R = (s: string) => L(s).map((p) => p.split("/").map(Number)).map(([a, b]) => [a, b] as const);
const N = (s: string) => exact(L(s).map(Number));
type Body = Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes">;
const t = (id: string, title: string, a: Audience, img: string, scopes: [SizingGroup, string, string[]][], body: Body): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience: a, verification: VER(img, title), ...body,
  scopes: scopes.map(([group, variant, leaves]) => ({ group, variant, leaves })),
});
const pick = (d: PersonaDepartmentId, c: "top" | "bottom" | "full-body" | "outerwear" | "footwear", subs: string[]) => leafKeysFor(d, c).filter((l) => subs.some((s) => l.endsWith(":" + s)));
const HNOTE = "Height row (C, e.g. 156/164 printed for both XS and S) not stored. Inch rows are the same ranges. Ranges printed as 'a/b'.";

const M_SIZES = L("XS S M L XL XXL 3XL 4XL 5XL");
const M_AL = { us: L("XXS XS S M L XL XXL 3XL 4XL") };
const W_SIZES = L("XS S M L XL XXL 3XL");
const W_AL = { us: L("XXS XS S M L XL XXL") };

const SHOE: Body = {
  sizes: L("35 36 37 38 39 40 41 42 43 44 45 46 47 48"),
  aliases: { uk: L("2 3 4 5 6 6.5 7 8 9 10 10.5 11 12 13"), us: L("3 4 5 6 7 7.5 8 9 10 11 11.5 12 13 14") },
  bounds: { foot_length: N("23.1 23.7 24.4 25.1 25.7 26.4 27.1 27.8 28.4 29.1 29.7 30.3 31 31.6") },
  notes: ["EU primary; UK/US as aliases. MX row and mm row (same length x10) not stored. cm row stored as foot length (image 'Foot size help')."],
};
const shoe = (d: PersonaDepartmentId, a: Audience, v: string): OfficialTable => ({ ...t(`footwear-${d}`, "SIZE CORRESPONDANCE TABLE", a, "Foot size help-EN.jpg", [["footwear", `${v} Safety Footwear`, pick(d, "footwear", ["sneaker", "boot"])]], SHOE), points: true });

const TABLES: OfficialTable[] = [
  t("male-jacket", "MALE - JACKET / BOMBER / BODYWARMER / OVERAL (chest)", "mens", CLOTH, [["outerwear", "Men Jackets", pick("men", "outerwear", ["jacket", "cardigan", "activewear-jacket"])], ["dresses", "Men Overalls", pick("men", "full-body", ["jumpsuit"])]], {
    sizes: M_SIZES, aliases: { ...M_AL, fr: L("42/44 46/48 48/50 52/54 54/56 58/60 60/62 64/66 66/68"), it: L("46/48 50/52 52/54 56/58 58/60 62/64 64/66 68/70 70/72") },
    bounds: { chest: R("78/86 86/94 94/102 102/110 110/118 118/129 129/141 141/153 153/165") }, notes: ["EU letter size primary; US, FR, IT rows as aliases.", HNOTE] }),
  t("male-trousers", "MALE - TROUSERS / DUNGAREES / BERMUDA (waist)", "mens", CLOTH, [["bottoms", "Men Trousers", pick("men", "bottom", ["trouser", "jean", "short", "activewear-bottom"])]], {
    sizes: M_SIZES, aliases: { ...M_AL, fr: L("32/34 34/36 38/40 42/44 46/48 50/52 54/56 58/60 62/64"), it: L("36/38 38/40 42/44 46/48 50/52 54/56 58/60 62/64 66/68") },
    bounds: { waist: R("58/66 66/74 74/82 82/90 90/98 98/106 106/117 117/129 129/141") }, notes: ["EU letter size primary; US, FR, IT rows as aliases.", HNOTE] }),
  t("male-tee", "MALE - TEE-SHIRT (chest)", "mens", CLOTH, [["tops", "Men Tee-shirts & Tops", pick("men", "top", ["t-shirt", "polo-shirt", "shirt", "knit", "hoodie", "activewear-top"])]], {
    sizes: M_SIZES, aliases: M_AL, bounds: { chest: R("76/79 80/88 89/97 98/106 107/115 116/124 125/133 134/142 144/152") },
    notes: ["EU letter size primary; US row as alias. Inch XS prints '30/71' (misprint); cm row stored.", HNOTE] }),
  t("female-jacket", "FEMALE - JACKET (chest)", "womens", CLOTH, [["outerwear", "Women Jackets", pick("women", "outerwear", ["jacket", "cardigan", "activewear-jacket"])]], {
    sizes: W_SIZES, aliases: { ...W_AL, fr: L("34 36 38/40 42/44 46/48 50/52 54/56"), it: L("38 40 42/44 46/48 50/52 54/56 58/60") },
    bounds: { chest: R("70/74 74/78 78/82 82/86 86/90 90/94 94/98") }, notes: ["EU letter size primary; US, FR, IT rows as aliases.", HNOTE] }),
  t("female-trousers", "FEMALE - TROUSERS (waist)", "womens", CLOTH, [["bottoms", "Women Trousers", pick("women", "bottom", ["trouser", "jean", "short", "legging"])]], {
    sizes: W_SIZES, aliases: { ...W_AL, fr: L("34 36 38/40 42/44 46/48 50/52 54/56"), it: L("38 40 42/44 46/48 50/52 54/56 58/60") },
    bounds: { waist: R("66/72 72/78 78/84 84/90 90/96 96/102 102/108") }, notes: ["EU letter size primary; US, FR, IT rows as aliases.", HNOTE] }),
  shoe("men", "mens", "Men"), shoe("women", "womens", "Women"), shoe("unisex", "unisex", "Unisex"),
];

const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const all = (d: PersonaDepartmentId) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c));

export const DELTA_PLUS: BrandSeed = {
  brandKey: BRAND,
  brandName: "Delta Plus",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["kids-boys", "kids-girls", "kids-unisex"], reason: "Delta Plus makes adult PPE and workwear only; no kids chart." }],
    gaps: [{ leaves: (["men", "women", "unisex"] as PersonaDepartmentId[]).flatMap(all).filter((l) => !claimed.has(l)), reason: "Workwear guide covers jackets/overalls, trousers and (men) tee-shirts only, and safety footwear; no women's tops, unisex clothing, dress, swim, sleepwear, tailoring, sandal/slipper/heel or sock table. Persona carries no lingerie." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Tabs Gloves (hand size), Workwear and clothing (MALE/FEMALE image: height, EU/US, FR/IT, chest/waist cm+inch), Harness (image), Footwear (SIZE CORRESPONDANCE TABLE image: EU 35-48, UK, US, MX, cm, mm)." }],
};
