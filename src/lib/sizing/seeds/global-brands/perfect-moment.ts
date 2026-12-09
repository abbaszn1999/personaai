import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import type { SizingGroup } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";

/**
 * Perfect Moment, transcribed from the brand's own size guide page (captured 2026-12-06, CM tab):
 *   https://www.perfectmoment.com/uk/en/size-guide
 * Tabs: Women (Womens Apparel, Womens Swim), Men, Kids. Evidence: evidence/perfect-moment/size-guide.{json,txt}
 */

const BRAND = "perfect_moment";
const URL = "https://www.perfectmoment.com/uk/en/size-guide";
const VER = (t: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-GB", evidenceLocator: `perfectmoment.com/uk/en/size-guide, CM tab, '${t}' (evidence/perfect-moment/size-guide.json)` });
const L = (s: string) => s.trim().split(/\s+/);
const R = (s: string) => L(s).map((p) => p.split("-").map(Number)).map(([a, b]) => [a, b] as const);
const CAT: Record<string, "top" | "bottom" | "full-body" | "outerwear"> = { tops: "top", bottoms: "bottom", dresses: "full-body", outerwear: "outerwear" };
const ADULT_X = /:(bra|swim-top|swim-bottom|swimsuit|swim-short|thobe|kaftan|suit|sleep-top|sleep-bottom|sleepwear-set)$/;
const KID_X = /:(bra|bodysuit|romper|sleepsuit|bathrobe|swimsuit|swim-short|sleep-top|sleep-bottom|dress)$/;
const SWIM = /:(swim-top|swim-bottom|swimsuit)$/;
type Body = Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes">;
const t = (id: string, title: string, a: Audience, d: PersonaDepartmentId, v: string, groups: SizingGroup[], body: Body, keep: (l: string) => boolean): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience: a, verification: VER(title), ...body,
  scopes: groups.map((g) => ({ group: g, variant: v, leaves: leafKeysFor(d, CAT[g]).filter(keep) })).filter((s) => s.leaves.length > 0),
});
const APPAREL: SizingGroup[] = ["tops", "bottoms", "dresses", "outerwear"];
const KIDS: [PersonaDepartmentId, Audience, string][] = [["kids-boys", "boys", "Boys"], ["kids-girls", "girls", "Girls"], ["kids-unisex", "kids", "Kids"]];

const W: Body = {
  sizes: L("XS S M L XL"),
  aliases: { uk: L("6 8 10 12 14"), us: L("2 4 6 8-10 12-14"), fr: L("34 36 38 40 42"), it: L("38 40 42 44 46"), de: L("32 34 36 38 40"), ru: L("40 42 44 46 48"), jp: L("5 7 9 11 13"), kr: L("44 55 66 77 88") },
  bounds: { chest: R("78-82 83-87 88-92 93-97 98-102"), waist: R("62-66 67-71 72-76 77-81 82-86"), hip: R("89-93 94-98 99-103 104-108 109-113") },
  notes: ["Letter size primary; UK/AU, US, FR/ES, IT, DE/DK, RU, JP, KR rows as aliases.", "Inseam rows (one value per length: Petite 76 / Regular 80 / Long 84) not stored."],
};
const WS: Body = {
  sizes: L("XS S M L XL"),
  aliases: { uk: L("6 8 10 12 14-16"), us: L("2 4 6-8 10 12-14"), fr: L("34 36 38 40 42"), it: L("38 40 42 44 46") },
  bounds: { chest: R("78-81 84-89 91-94 99-102 107-119"), waist: R("61-64 66-71 74-76 81-84 89-102"), hip: R("81-86 89-91 94-99 101-109 109-127") },
  notes: ["Letter size primary; UK, US, FR/ES, IT rows as aliases."],
};
const M: Body = {
  sizes: L("S M L XL XXL"),
  bounds: { chest: R("91-96 99-104 107-112 114-122 123-128"), waist: R("74-79 81-86 89-95 96-104 107-114"), hip: R("89-94 97-102 104-109 112-117 119-125") },
  notes: ["Single-value Inseam row (80 for every size) not stored."],
};
const K: Body = {
  sizes: L("4Y 6Y 8Y 10Y 12Y 14Y"),
  bounds: { height: R("98-104 110-116 122-128 134-140 146-152 154-160"), chest: R("56-59 61-63 65-69 70-76 78-85 86-90"), hip: R("59-61 64-66 67-73 74-81 81-92 92-98"), inseam: R("45-48 52-55 59-62 65-70 74-79 82-88") },
  notes: ["Printed as '4 YRS'...'14 YRS'.", "Waist row not stored: it prints 6 YRS 59-60 then 8 YRS 58-62 (not monotonic). Full Sleeve row not stored."],
};

const TABLES: OfficialTable[] = [
  t("womens-apparel", "Womens Apparel", "womens", "women", "Women Apparel", APPAREL, W, (l) => !ADULT_X.test(l)),
  t("womens-swim", "Womens Swim", "womens", "women", "Women Swim", ["tops", "bottoms", "dresses"], WS, (l) => SWIM.test(l)),
  t("mens", "Men", "mens", "men", "Men Apparel", APPAREL, M, (l) => !ADULT_X.test(l)),
  ...KIDS.map(([d, a, v]) => t(`kids-${d}`, "Kids", a, d, `${v} Apparel`, APPAREL, K, (l) => !KID_X.test(l))),
];

const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const all = (d: PersonaDepartmentId) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c));

export const PERFECT_MOMENT: BrandSeed = {
  brandKey: BRAND,
  brandName: "Perfect Moment",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "The guide has Women, Men and Kids tabs only; no unisex table." }],
    gaps: [
      { leaves: (["women", "men"] as PersonaDepartmentId[]).flatMap(all).filter((l) => !claimed.has(l)), reason: "No bra, men's swim, sleepwear, tailoring/thobe/kaftan or footwear table on the size guide; Persona carries no lingerie." },
      { leaves: KIDS.flatMap(([d]) => all(d)).filter((l) => !claimed.has(l)), reason: "Kids guide is one 4-14 years apparel table; no baby one-piece, dress, swim, sleepwear or footwear table." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "CM/IN tabs. Women: Womens Apparel XS-XL (chest/waist/hip, inseam by length) and Womens Swim XS-XL. Men S-XXL (chest/waist/hips, inseam). Kids 4-14 YRS (chest/waist/hips/inseam/sleeve/height)." }],
};
