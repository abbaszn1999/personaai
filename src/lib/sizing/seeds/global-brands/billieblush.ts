import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Billieblush (Kid Group childrenswear), transcribed from the brand's own size guide (captured 2026-12-06):
 *
 *   https://www.billieblush.com/sizeGuide.html
 *
 * Tabs Bébé / Garçon / Fille / Chaussures (French; the page has no English version). Each clothing tab has a
 * VÊTEMENTS table printing one value per size: Stature, Tour de buste, Tour de taille, Tour de bassin
 * (cm / in), plus an ACCESSOIRES table (belts, hats, gloves, socks). Chaussures: Longueur du pied (cm/in)
 * -> Pointure FR / US. Sizes: M = months, A = ans (years).
 */

const BRAND = "billieblush";
const URL = "https://www.billieblush.com/sizeGuide.html";
const p = (...xs: number[]): SeedBound[] => xs.map((x) => [x, x] as [number, number]);
const drop = /:(bra|swim-top|swim-bottom|swimsuit|kaftan|thobe|suit|sleep-top|sleep-bottom|sleepwear-set|sock)$/;
const K = (d: PersonaDepartmentId, c: PersonaCategoryId) => leafKeysFor(d, c).filter((l) => !drop.test(l));
const GROUP = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear" } as const;
const apparel = (d: PersonaDepartmentId, n: string): TableScope[] => (["top", "bottom", "full-body", "outerwear"] as const).map((c) => ({ group: GROUP[c], variant: n, leaves: K(d, c) }));
const t = (id: string, tab: string, audience: Audience, o: Pick<OfficialTable, "sizes" | "bounds" | "notes">, s: TableScope[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title: `Guide des tailles: ${tab}`, url: URL, audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "fr-FR", evidenceLocator: `billieblush.com/sizeGuide.html, ${tab} tab (evidence/billieblush/sizeGuide.html)` },
  ...o, points: true, scopes: s,
});
const NOTE = ["Tour de buste stored as chest, Tour de taille as waist, Tour de bassin as hip, Stature as height (cm column)."];

const BABY = t("baby", "Bébé - Vêtements", "girls", {
  sizes: ["0M", "1M", "3M", "6M", "9M", "12M", "18M", "2A", "3A"],
  bounds: { height: p(50, 54, 60, 67, 71, 74, 81, 86, 94), chest: p(33, 36, 40, 43, 45, 47, 50, 52, 54), waist: p(34, 37, 40, 44, 45, 46, 48, 50, 51), hip: p(36, 39, 43, 46, 47, 48, 50, 53, 57) },
  notes: ["First size printed 'NOUVEAU-NÉ / 0 M'.", ...NOTE],
}, apparel("kids-girls", "Baby (0M-3A)"));
const GIRL = t("girl", "Fille - Vêtements", "girls", {
  sizes: ["2A", "3A", "4A", "5A", "6A", "8A", "10A", "12A", "14A", "16A"],
  bounds: { height: p(86, 94, 102, 108, 114, 126, 138, 150, 156, 162), chest: p(52, 54, 56, 58, 60, 64, 71, 78, 80, 86), waist: p(50, 51, 52, 53, 54, 56, 58, 60, 62, 64), hip: p(53, 57, 60, 63, 65, 70, 77, 84, 87, 90) },
  notes: ["14A prints bust '80 / 32.3' (32.3 in = 82 cm); cm value stored as printed.", ...NOTE],
}, apparel("kids-girls", "Girl (2A-16A)"));
const BOY = t("boy", "Garçon - Vêtements", "boys", {
  sizes: ["2A", "3A", "4A", "5A", "6A", "8A", "10A", "12A", "14A", "16A"],
  bounds: { height: p(86, 94, 102, 108, 114, 126, 138, 150, 162, 174), chest: p(52, 54, 56, 58, 60, 64, 70, 75, 80, 86), waist: p(50, 51, 52, 53, 54, 56, 60, 63, 66, 69), hip: p(53, 56, 58, 60, 62, 66, 72, 79, 84, 89) },
  notes: NOTE,
}, apparel("kids-boys", "Boy (2A-16A)"));

const SHOE_SIZES = Array.from({ length: 27 }, (_, i) => String(15 + i));
const FOOT = p(9.1, 9.7, 10.3, 11, 11.6, 12.3, 13, 13.6, 14.3, 15, 15.6, 16.3, 17, 17.6, 18.3, 19, 19.6, 20.3, 21, 21.6, 22.3, 23, 23.6, 24.3, 25, 25.6, 26.3);
const shoes = (d: PersonaDepartmentId, audience: Audience, n: string) => t(`shoes-${d}`, "Chaussures", audience, {
  sizes: SHOE_SIZES,
  bounds: { foot_length: FOOT },
  notes: ["Sizes are Pointure FR (EU) 15-41. The US column restarts at 1 after 13.5 (child -> youth) and is not stored."],
}, [{ group: "footwear", variant: `${n} Footwear`, leaves: K(d, "footwear") }]);

const TABLES = [BABY, GIRL, BOY, shoes("kids-girls", "girls", "Girls"), shoes("kids-boys", "boys", "Boys")];
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = (["kids-girls", "kids-boys"] as const).flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const BILLIEBLUSH: BrandSeed = {
  brandKey: BRAND,
  brandName: "Billieblush",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "women", "unisex", "kids-unisex"], reason: "Billieblush is childrenswear; the guide has Baby, Boy (Garçon) and Girl (Fille) tabs only." }],
    gaps: [{ leaves: rest, reason: "No sock (accessory sizes only), swimwear or sleepwear body table; no suit/thobe/kaftan range." }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: URL, result: "Bébé 0M-3A, Garçon 2A-16A, Fille 2A-16A stature/bust/waist/hip (cm/in); accessory sizes; shoes foot length -> FR/US 15-41." },
    { url: "https://www.billieblush.com/en/size-guide", result: "404." },
  ],
};
