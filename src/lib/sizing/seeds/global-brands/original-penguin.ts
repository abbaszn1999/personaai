import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Original Penguin, transcribed from the brand's own size guide (captured 2026-12-06):
 *
 *   https://www.originalpenguin.co.uk/pages/size-guide
 *
 * Tabs Mens Tops (chest, body), Mens Bottoms (waist body + garment inseam S/R/L), Elasticated
 * Waistband (waist body), Womens (bust / waist / low hip / arm length, body) and Footwear (UK/US/EU
 * conversion only). CM tables stored; garment inseam and arm length not stored.
 */

const BRAND = "original_penguin";
const URL = "https://www.originalpenguin.co.uk/pages/size-guide";
const r = (...c: string[]): SeedBound[] => c.map((x) => { const [lo, hi = lo] = x.split("-").map(Number); return [lo, hi] as [number, number]; });
const drop = /:(bra|swim-top|swim-bottom|swimsuit|swim-short)$/;
const K = (d: PersonaDepartmentId, c: PersonaCategoryId) => leafKeysFor(d, c).filter((l) => !drop.test(l));
const t = (id: string, title: string, audience: Audience, o: Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "points" | "notes" | "applicability">, scopes: TableScope[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-GB", evidenceLocator: `originalpenguin.co.uk/pages/size-guide, ${title} (CM)` },
  ...o, scopes,
});
const TABLES = [
  t("mens-tops", "Mens Tops", "mens", { sizes: ["XS", "S", "M", "L", "XL", "XXL", "XXXL"], aliases: { eu: ["44", "46", "48", "50", "52", "54", "56"] }, bounds: { chest: r("82-87", "88-95", "96-102", "103-110", "111-116", "117-122", "123-128") } }, [
    { group: "tops", variant: "Men Tops", leaves: K("men", "top") },
    { group: "outerwear", variant: "Men Outerwear", leaves: K("men", "outerwear") },
  ]),
  t("mens-bottoms", "Mens Bottoms", "mens", { sizes: ["28", "29", "30", "31", "32", "33", "34", "36", "38", "40"], aliases: { eu: ["44", "45", "46", "47", "48", "49", "50", "52", "54", "56"] }, bounds: { waist: r("71", "73", "76", "79", "81", "84", "86", "91", "96", "101") }, points: true, notes: ["Inseam S/R/L (76/81/86 cm) is a garment length; not stored."] }, [
    { group: "bottoms", variant: "Men Bottoms (waist sizes)", leaves: K("men", "bottom").filter((l) => /:(trouser|jean|short)$/.test(l)) },
  ]),
  t("mens-elasticated", "Elasticated Waistband", "mens", { sizes: ["XS", "S", "M", "L", "XL", "XXL"], aliases: { eu: ["44-45", "46-47", "48-49", "50-51", "52-53", "54-56"] }, bounds: { waist: r("70-74", "75-80", "81-86", "87-91", "92-96", "97-101") }, notes: ["Garment inseam 81 cm not stored."] }, [
    { group: "bottoms", variant: "Men Elasticated Waistband (alpha sizes)", leaves: K("men", "bottom") },
  ]),
  t("womens", "Womens", "womens", { sizes: ["XS", "S", "M", "L", "XL", "XXL"], bounds: { chest: r("81-84", "85-89", "90-94", "95-100", "101-109", "110-114"), waist: r("63.5-66", "67-71", "72-76", "73-83", "84-91", "92-96"), hip: r("90-93", "94-98", "99-103", "104-110", "111-119", "120-125") }, notes: ["Sizes headed Size(US). Bust stored as chest, low hip as hip. L waist prints 73-83 cm (inches 30-33\" = 76.2-83.8); stored as printed. Arm length not stored."] }, [
    { group: "tops", variant: "Women Tops", leaves: K("women", "top") },
    { group: "outerwear", variant: "Women Outerwear", leaves: K("women", "outerwear") },
    { group: "dresses", variant: "Women Full-body", leaves: K("women", "full-body") },
    { group: "bottoms", variant: "Women Bottoms", leaves: K("women", "bottom") },
  ]),
];
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = (["men", "women"] as const).flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const ORIGINAL_PENGUIN: BrandSeed = {
  brandKey: BRAND,
  brandName: "Original Penguin",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "Original Penguin's guide has men's and women's tables only." }],
    gaps: [{ leaves: rest, reason: "Footwear is a UK/US/EU conversion only; no table for men's full-body (suits/sets), swimwear or bras." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Mens tops chest XS-XXXL, bottoms waist 28-40, elasticated XS-XXL, womens XS-XXL bust/waist/low hip (cm + in), footwear conversion." }],
};
