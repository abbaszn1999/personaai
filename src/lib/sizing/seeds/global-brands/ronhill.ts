import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import type { SizingGroup } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";

/**
 * Ronhill, transcribed from the brand's own size guide page (captured 2026-12-06):
 *   https://www.ronhill.com/pages/size-guide
 * Body measurement tables print inch and cm ranges; the cm ranges are stored as printed.
 * Evidence: evidence/ronhill/size-guide.json and size-guide.txt
 */

const BRAND = "ronhill";
const URL = "https://www.ronhill.com/pages/size-guide";
const VER = (t: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-GB", evidenceLocator: `ronhill.com/pages/size-guide, '${t}' table (evidence/ronhill/size-guide.json)` });
const L = (s: string) => s.trim().split(/\s+/);
const R = (s: string) => L(s).map((p) => p.split("-").map(Number)).map(([a, b]) => [a, b] as const);
const APX = /:(bra|swim-top|swim-bottom|swimsuit|swim-short|thobe|kaftan|suit|blazer|sleep-top|sleep-bottom|sleepwear-set)$/;
const CAT: Record<string, "top" | "bottom" | "full-body" | "outerwear"> = { tops: "top", bottoms: "bottom", dresses: "full-body", outerwear: "outerwear" };
const NOTES = ["cm ranges stored as printed; inch rows are the same ranges.", "Single-value Inside Leg row and the 'China only' average height/chest/waist rows not stored."];

const t = (id: string, title: string, a: Audience, d: PersonaDepartmentId, v: string, groups: SizingGroup[], body: Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes">): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience: a, verification: VER(title), ...body,
  scopes: groups.map((g) => ({ group: g, variant: v, leaves: leafKeysFor(d, CAT[g]).filter((l) => !APX.test(l)) })),
});

const TABLES: OfficialTable[] = [
  t("mens", "MEN'S SIZE GUIDE", "mens", "men", "Men", ["tops", "bottoms", "outerwear"], {
    sizes: L("XS S M L XL XXL"),
    bounds: { chest: R("81-89 89-97 97-104 104-112 112-119 119-125"), waist: R("66-73 73-81 81-89 89-97 97-104 104-109"), hip: R("81-89 89-97 97-104 104-112 112-119 119-125") },
    notes: NOTES,
  }),
  t("womens", "WOMEN'S SIZE GUIDE", "womens", "women", "Women", ["tops", "bottoms", "dresses", "outerwear"], {
    sizes: L("6 8 10 12 14 16 18"), aliases: { eu: L("34 36 38 40 42 44 46"), alpha: L("XXS XS S M L XL XXL") },
    bounds: { chest: R("71-76 76-83 83-88 88-93 93-100 100-105 105-112"), waist: R("58-62 61-66 66-71 71-76 76-81 81-86 86-91"), hip: R("84-87.5 87.5-91.5 91-97 97-102 102-107 107-112 112-117") },
    notes: ["UK size as primary label; EU row and the 'Sizes US' letter row as aliases. Bust/Chest stored as chest.", ...NOTES],
  }),
];

const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const all = (d: PersonaDepartmentId) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c));

export const RONHILL: BrandSeed = {
  brandKey: BRAND,
  brandName: "Ronhill",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["unisex"], reason: "The guide splits apparel into men's and women's tables only." },
      { departments: ["kids-boys", "kids-girls", "kids-unisex"], reason: "Ronhill publishes no kids size chart." },
    ],
    gaps: [{ leaves: (["men", "women"] as PersonaDepartmentId[]).flatMap(all).filter((l) => !claimed.has(l)), reason: "No swim, sleepwear, tailoring or body-measured footwear table (footwear tables are UK/US/EU conversions only); women's bra table is a band-only sports-bra guide and Persona carries no lingerie." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Men's XS-XXL and women's UK 6-18 body tables (chest/waist/hips/inside leg, inch+cm, China averages); women's bra S-L band; gloves; hats; socks; men's and women's footwear UK/US/EU conversions (no foot length)." }],
};
