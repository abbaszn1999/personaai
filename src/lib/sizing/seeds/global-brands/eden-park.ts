import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import type { SizingGroup } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Eden Park, transcribed from the brand's own size-guide pages (French, captured 2026-12-06):
 *
 *   https://www.eden-park.com/pages/<slug>  — tailles-homme-tshirt-sweatshirt-pull-gilet, tailles-homme-polos-manches-courtes,
 *   tailles-homme-chemises-regular, tailles-homme-veste-de-ville, taille-homme-pantalons-jeans-chinos,
 *   tailles-homme-short-bermuda, tailles-homme-maillot-de-bain, tailles-homme-sport, tailles-homme-chaussures,
 *   tailles-femme-vetement-femme, tailles-femme-pantalons-jeans, tailles-enfant-vetement-enfant (+ duplicates below).
 *
 * All cm. Evidence: evidence/eden_park/<slug>.html, pages2.txt (rowspans marked [rs2]).
 */

const BRAND = "eden_park";
const P = "https://www.eden-park.com/pages/";
const VER = (s: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "fr-FR", evidenceLocator: `eden-park.com/pages/${s} (evidence/eden_park/${s}.html)` });
const R = (rows: string[]): SeedBound[] => rows.map((r) => { const [a, b] = r.replace(/,/g, ".").split(/[-/]/).map(Number); return [a, b ?? a] as const; });
const base = (slug: string, title: string, audience: Audience) => ({ brandKey: BRAND, sourceTableId: slug, title, url: P + slug, audience, verification: VER(slug) });
const L = (d: PersonaDepartmentId, c: "top" | "bottom" | "full-body" | "outerwear", subs: string[]) => leafKeysFor(d, c).filter((l) => subs.includes(l.split(":")[2]));
const s = (group: SizingGroup, variant: string, leaves: string[]): TableScope => ({ group, variant, leaves });
const ALPHA9 = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"];
const CH9 = R(["84-90", "91-97", "98-104", "105-111", "112-118", "119-125", "126-132", "133-139", "140-146"]);

// ---- Men
const M_TEE: OfficialTable = {
  ...base("tailles-homme-tshirt-sweatshirt-pull-gilet", "Tshirt sweatshirt pull gilet", "mens"), sizes: ALPHA9,
  bounds: { chest: CH9, waist: R(["72-77", "78-84", "85-92", "93-99", "100-106", "107-113", "114-120", "121-127", "128-134"]) },
  scopes: [s("tops", "Men T-shirts & Knitwear", L("men", "top", ["t-shirt", "knit", "hoodie", "activewear-top", "sleep-top"])), s("outerwear", "Men T-shirts & Knitwear", L("men", "outerwear", ["cardigan", "jacket", "activewear-jacket"])), s("dresses", "Men T-shirts & Knitwear", L("men", "full-body", ["set", "sleepwear-set"]))],
};
const M_POLO: OfficialTable = {
  ...base("tailles-homme-polos-manches-courtes", "Polos manches courtes", "mens"), sizes: ALPHA9,
  bounds: { chest: CH9, waist: R(["71-77", "78-84", "85-92", "93-99", "100-106", "107-113", "114-120", "121-127", "128-134"]) },
  notes: ["Polos manches longues prints the same chest/waist (plus sleeve length) and is not stored separately."],
  scopes: [s("tops", "Men Polos", L("men", "top", ["polo-shirt"]))],
};
const M_SHIRT: OfficialTable = {
  ...base("tailles-homme-chemises-regular", "Guide des tailles chemises homme (regular)", "mens"), sizes: ALPHA9,
  aliases: { neck: ["37", "38", "40", "42", "44", "46", "48", "50", "52"] },
  bounds: { chest: CH9, waist: R(["72-78", "79-85", "86-92", "93-99", "100-106", "107-113", "114-120", "121-127", "128-134"]) },
  notes: ["Tour d'encolure (cm) stored as neck alias; sleeve length not stored. Slim, dress-slim and short-sleeve shirt pages print the same chest/waist/neck."],
  scopes: [s("tops", "Men Shirts", L("men", "top", ["shirt"]))],
};
const M_JACKET: OfficialTable = {
  ...base("tailles-homme-veste-de-ville", "Guide des tailles vestes homme", "mens"),
  sizes: ["42", "44", "46", "48", "50", "52", "54", "56", "58", "60", "62", "64", "66", "68", "70", "72"],
  bounds: { chest: R(["85-88", "86-89", "90-93", "94-97", "98-101", "102-105", "106-109", "110-113", "114-117", "118-121", "122-125", "126-129", "130-133", "134-137", "138-141", "142-145"]), waist: R(["70-73", "74-77", "78-81", "82-85", "86-89", "90-93", "94-97", "98-101", "102-105", "106-109", "110-113", "114-117", "118-121", "122-125", "126-129", "130-133"]) },
  notes: ["Sizes FR. Chest for 42 (85-88) overlaps 44 (86-89) as printed."],
  scopes: [s("outerwear", "Men Tailored Jackets", L("men", "outerwear", ["blazer"])), s("dresses", "Men Tailored Jackets", L("men", "full-body", ["suit"]))],
};
const US_P = Array.from({ length: 26 }, (_, i) => String(28 + i));
const FR_P = ["38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58", "60", "62"];
const BELT = [82.5, 85, 87.5, 90, 95, 100, 105, 110, 115, 120, 125, 130, 135];
const M_PANTS: OfficialTable = {
  ...base("taille-homme-pantalons-jeans-chinos", "Guide des tailles pantalons, jeans homme", "mens"), sizes: US_P,
  aliases: { fr: US_P.map((_, i) => FR_P[Math.floor(i / 2)]) },
  bounds: { waist: exact(US_P.map((_, i) => BELT[Math.floor(i / 2)])), hip: US_P.map((_, i) => [89 + 2 * i, 90 + 2 * i] as const) },
  points: true, notes: ["Sizes US (as the page states); each French size and its 'tour de ceinture' spans two US sizes (rowspan) and is repeated on both rows."],
  scopes: [s("bottoms", "Men Trousers & Jeans", L("men", "bottom", ["trouser", "jean", "sleep-bottom"]))],
};
const M_SHORTS: OfficialTable = {
  ...base("tailles-homme-short-bermuda", "Guide des tailles shorts homme", "mens"), sizes: FR_P,
  aliases: { us: ["31", "32", "33", "34", "36", "38", "40", "42", "44", "46", "48", "50", "52"] },
  bounds: { waist: R(["78-81", "82-85", "86-89", "90-93", "94-97", "98-101", "102-105", "106-109", "110-113", "114-117", "118-121", "122-125", "126-129"]), hip: R(["89-92", "93-96", "97-100", "101-104", "105-108", "109-112", "113-116", "117-120", "121-124", "125-128", "129-132", "133-136", "137-140"]) },
  notes: ["Sizes FR; US alias."],
  scopes: [s("bottoms", "Men Shorts", L("men", "bottom", ["short"]))],
};
const M_SWIM: OfficialTable = {
  ...base("tailles-homme-maillot-de-bain", "Guide des tailles maillots de bain homme", "mens"), sizes: ALPHA9,
  bounds: { waist: R(["72-78", "79-85", "86-92", "93-99", "100-106", "107-113", "114-120", "121-127", "128-134"]) },
  scopes: [s("bottoms", "Men Swimwear", L("men", "bottom", ["swim-short"]))],
};
const M_SPORT: OfficialTable = {
  ...base("tailles-homme-sport", "Guide des tailles vêtements de sports homme", "mens"), sizes: ALPHA9,
  aliases: { fr: ["34-36", "38-40", "42-44", "46-48", "48-50", "52-54", "56-58", "60-62", "62-64"] },
  bounds: { waist: R(["75-81", "82-88", "89-95", "96-102", "103-109", "110-116", "117-123", "124-130", "131-137"]), hip: R(["83-89", "90-96", "97-103", "104-107", "108-114", "115-121", "122-128", "129-135", "135-141"]) },
  notes: ["'Taille sport' letters; French sizes as alias (overlapping as printed)."],
  scopes: [s("bottoms", "Men Sportswear", L("men", "bottom", ["activewear-bottom"]))],
};
const M_SHOES: OfficialTable = {
  ...base("tailles-homme-chaussures", "Guide des tailles chaussures homme", "mens"),
  sizes: ["38", "39", "40", "41", "42", "43", "44", "45", "46"],
  aliases: { us: ["5.5", "6.5", "7", "7.5", "8", "8.5", "10", "11", "11.5"], uk: ["5", "6", "6.5", "7.5", "8", "9", "9.5", "10.5", "11"] },
  bounds: { foot_length: exact([25.3, 25.9, 26.6, 27.3, 28, 28.6, 29.3, 29.9, 30.6]) }, points: true,
  notes: ["Sizes 'Taille Eden Park' (EU); US/UK aliases; Longueur pied (cm) stored as foot length."],
  scopes: [s("footwear", "Men Footwear", leafKeysFor("men", "footwear").filter((l) => !l.endsWith(":sock")))],
};
// ---- Women
const W_FR = Array.from({ length: 16 }, (_, i) => String(30 + 2 * i));
const W_CLOTH: OfficialTable = {
  ...base("tailles-femme-vetement-femme", "Guide des tailles vêtements femme", "womens"), sizes: W_FR,
  aliases: { alpha: W_FR.map((_, i) => ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"][Math.floor(i / 2)]) },
  bounds: {
    chest: R(["70/74", "74/78", "78/82", "82/86", "86/90", "90/94", "94/98", "98/102", "102/106", "106/110", "110/116", "116/122", "122/128", "128/134", "134/140", "140/146"]),
    waist: R(["50/54", "54/58", "58/62", "62/66", "66/70", "70/74", "74/78", "78/82", "82/86", "86/90", "90/98", "98/106", "106/114", "114/122", "122/130", "130/138"]),
    hip: R(["76/80", "80/84", "84/88", "88/92", "92/96", "96/100", "100/104", "104/108", "108/112", "112/116", "116/122", "122/128", "128/134", "134/140", "140/146", "146/152"]),
  },
  notes: ["Sizes FR ('Taille'); 'Taille à commander' letter spans two FR sizes (rowspan) and is stored as alpha alias on both."],
  scopes: [s("tops", "Women", L("women", "top", ["t-shirt", "shirt", "knit", "hoodie", "activewear-top", "sleep-top"])), s("dresses", "Women", L("women", "full-body", ["dress", "jumpsuit", "set", "sleepwear-set"])), s("outerwear", "Women", leafKeysFor("women", "outerwear")), s("bottoms", "Women", L("women", "bottom", ["skirt", "short"]))],
};
const W_US = Array.from({ length: 31 }, (_, i) => String(24 + i));
const W_PANTS: OfficialTable = {
  ...base("tailles-femme-pantalons-jeans", "Guide des tailles pantalons, jeans femme", "womens"), sizes: W_US,
  aliases: { fr: ["34", "34/36", "36", "36/38", "38", "38/40", "40", "40/42", "42", "42/44", "44", "44/46", "46", "46/48", "48", "48/50", "50", "50/52", "52", "52/54", "54", "54/56", "56", "56/58", "58", "58/60", "60", "60/62", "62", "62/64", "64"] },
  bounds: {
    waist: R(["58/60", "60/62", "62/64", "64/66", "66/68", "68/70", "70/72", "72/74", "74/76", "76/78", "78/80", "80/82", "82/84", "84/86", "86/88", "88/90", "90/94", "94/98", "98/102", "102/106", "106/110", "110/114", "114/118", "118/122", "122/126", "126/130", "130/134", "134/138", "138/142", "142/146", "146/150"]),
    hip: R(["84/86", "86/88", "88/90", "90/92", "92/94", "94/96", "96/98", "98/100", "100/102", "102/104", "104/106", "106/108", "108/110", "110/112", "112/114", "114/116", "116/119", "119/122", "122/125", "125/128", "128/131", "131/134", "134/137", "137/140", "140/143", "143/146", "146/149", "149/152", "152/155", "155/158", "158/161"]),
  },
  notes: ["Sizes US ('Taille américaine'); French size alias."],
  scopes: [s("bottoms", "Women Trousers & Jeans", L("women", "bottom", ["trouser", "jean", "legging", "sleep-bottom"]))],
};
// ---- Kids
const KID_EX = /:(bodysuit|romper|sleepsuit|snowsuit|bathrobe|swim-short|swimsuit|bra)$/;
const kids = (d: PersonaDepartmentId, a: Audience, v: string): OfficialTable => ({
  ...base("tailles-enfant-vetement-enfant", "Guide des tailles vêtements enfant", a), sourceTableId: `tailles-enfant-${d}`,
  sizes: ["2A", "4A", "6A", "8A", "10A", "12A", "14A"],
  bounds: { height: R(["82/89", "98/105", "111/116", "117/128", "129/140", "141/152", "153/158"]), chest: exact([54, 58, 62, 66, 70, 76, 80]), waist: exact([49, 53, 57, 59, 63, 65, 67]), hip: exact([56, 60, 64, 68, 74, 80, 84]) },
  points: true, notes: ["Sizes in years (A = ans); 'Stature' range stored as height; the 'Taille' column (86...156 cm) is a nominal height label, not stored."],
  scopes: (["top", "bottom", "full-body", "outerwear"] as const).map((c) => s(({ top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear" } as const)[c], v, leafKeysFor(d, c).filter((l) => !KID_EX.test(l)))),
});
const TABLES = [M_TEE, M_POLO, M_SHIRT, M_JACKET, M_PANTS, M_SHORTS, M_SWIM, M_SPORT, M_SHOES, W_CLOTH, W_PANTS, kids("kids-boys", "boys", "Boys"), kids("kids-girls", "girls", "Girls"), kids("kids-unisex", "kids", "Kids")];
const claimed = new Set(TABLES.flatMap((t) => t.scopes.flatMap((x) => x.leaves)));
const DEPTS = ["men", "women", "kids-boys", "kids-girls", "kids-unisex"] as const;
const dup = (slug: string, title: string, reason: string) => ({ sourceTableId: slug, sourceTitle: title, sourceUrl: P + slug, audience: "mens" as const, sizingCategory: "tops" as const, applicability: {}, decidingMeasurements: [], coversLeaves: [], expectedLabels: {}, verification: VER(slug), state: "unsupported" as const, reason });

export const EDEN_PARK: BrandSeed = {
  brandKey: BRAND,
  brandName: "Eden Park",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "Eden Park publishes men's, women's and children's guides only." }],
    gaps: [
      { leaves: DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l)), reason: "No women's or kids' footwear, sock, swim (women/kids), bra, thobe, kaftan, or baby (bodysuit/romper/sleepsuit/snowsuit) table." },
    ],
  },
  unmodelledTables: [
    dup("tailles-homme-polos-manches-longues", "Guide des tailles polos homme (manches longues)", "Same chest/waist as Polos manches courtes; only sleeve length differs."),
    dup("tailles-homme-chemises-slim", "Chemises slim", "Same chest/waist/neck as the regular shirt table; sleeve length differs."),
    dup("tailles-homme-chemises-habillees-slim", "Chemises habillées slim", "Same chest/waist/neck as the regular shirt table; sleeve length differs."),
    dup("tailles-homme-chemisette", "Chemisette", "Same chest/waist/neck as the regular shirt table; short sleeve length."),
    dup("tailles-homme-maillots-manches-courtes", "Maillots manches courtes", "Rugby jersey: chest/waist identical to the T-shirt table (waist XS 72-78 vs 72-77); sleeve length only."),
    dup("tailles-homme-maillots-manches-longues", "Maillots manches longues", "Rugby jersey: chest/waist identical to the T-shirt table; sleeve length only."),
    dup("tailles-homme-sous-vetement", "Sous-vêtement", "Underwear; not carried in Persona."),
  ],
  sourcesChecked: [{ url: "https://www.eden-park.com/sitemap.xml", result: "19 size pages found in the pages sitemap (men 16, women 2, kids 1); all captured." }],
};
