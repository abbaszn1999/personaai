import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import type { SizingGroup } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * QUIZ (UK womenswear). The live site (quizclothing.co.uk) is now a single holding page with no size guide, so the
 * brand's own size guide is transcribed from the Wayback Machine capture of it (2025-06-18):
 *
 *   https://web.archive.org/web/20250618135107/https://www.quizclothing.co.uk/size-guide
 *
 * Tabs: Tops, Dresses (+ DUAL XS-XL, one-size free fit), Skirts, Jackets & Coats, Jeans & Trousers, Swimwear, Curve,
 * Petite, Footwear (conversion only). cm values printed with inches; cm stored.
 * Evidence: evidence/quiz/archived-20250618.html
 */

const BRAND = "quiz";
const URL = "https://web.archive.org/web/20250618135107/https://www.quizclothing.co.uk/size-guide";
const VER = (t: string) => ({ verifiedAt: "2026-12-06", status: "archived" as const, locale: "en-GB", evidenceLocator: `quizclothing.co.uk/size-guide (Wayback 2025-06-18) '${t}' table (evidence/quiz/archived-20250618.html)` });
const R = (rows: string[]): SeedBound[] => rows.map((r) => { const [a, b] = r.split("-").map(Number); return [a, b] as const; });
const W = (c: "top" | "bottom" | "full-body" | "outerwear", subs: string[]) => leafKeysFor("women", c).filter((l) => subs.includes(l.split(":")[2]));
const S8 = ["4", "6", "8", "10", "12", "14", "16", "18"];
const BUST8 = exact([75, 80, 85, 90, 95, 100, 105, 110]);
const WAIST8 = exact([57, 62, 67, 72, 77, 82, 87, 92]);
const HIP8 = exact([83, 88, 93, 98, 103, 108, 113, 118]);
const NOTE = ["Sizes UK; cm stored (inches also printed). Bust stored as chest."];
const g = (group: SizingGroup, variant: string, leaves: string[]) => ({ group, variant, leaves });

const TOPS: OfficialTable = {
  brandKey: BRAND, sourceTableId: "tops", title: "Tops", url: URL, audience: "womens", verification: VER("Tops"),
  sizes: ["4", "6", "8", "10", "12"], bounds: { chest: exact([75, 80, 85, 90, 95]) }, points: true,
  notes: [...NOTE, "The Tops tab prints sizes 4-12 only."],
  scopes: [g("tops", "Women Tops", W("top", ["t-shirt", "shirt", "knit", "hoodie", "activewear-top"]))],
};
const DRESSES: OfficialTable = {
  brandKey: BRAND, sourceTableId: "dresses", title: "Dresses", url: URL, audience: "womens", verification: VER("Dresses"),
  sizes: S8, bounds: { chest: BUST8, waist: WAIST8, hip: HIP8 }, points: true, notes: NOTE,
  scopes: [g("dresses", "Women Dresses", W("full-body", ["dress", "jumpsuit", "set", "kaftan"]))],
};
const DUAL: OfficialTable = {
  brandKey: BRAND, sourceTableId: "dual", title: "DUAL", url: URL, audience: "womens", verification: VER("DUAL"),
  sizes: ["XS", "S", "M", "L", "XL"], aliases: { uk: ["6-8", "8-10", "10-12", "12-14", "14-16"] },
  bounds: { chest: R(["80-85", "85-90", "90-95", "95-100", "100-105"]), hip: R(["88-93", "93-98", "98-103", "103-108", "108-113"]) },
  notes: [...NOTE, "Dual-size table printed under Dresses and Jeans & Trousers (XS 6-8 ... XL 14-16)."],
  scopes: [g("tops", "Women Dual Sizes", W("top", ["t-shirt", "shirt", "knit", "hoodie", "activewear-top"])), g("dresses", "Women Dual Sizes", W("full-body", ["dress", "jumpsuit", "set", "kaftan"]))],
};
const SKIRTS: OfficialTable = {
  brandKey: BRAND, sourceTableId: "skirts", title: "Skirts", url: URL, audience: "womens", verification: VER("Skirts"),
  sizes: S8, bounds: { waist: WAIST8, hip: HIP8 }, points: true, notes: NOTE,
  scopes: [g("bottoms", "Women Skirts", W("bottom", ["skirt", "short"]))],
};
const TROUSERS: OfficialTable = {
  brandKey: BRAND, sourceTableId: "jeans-trousers", title: "Jeans & Trousers", url: URL, audience: "womens", verification: VER("Jeans & Trousers"),
  sizes: S8, bounds: { waist: WAIST8, hip: HIP8 }, points: true,
  notes: [...NOTE, "Petite inside leg 73 cm and Regular inside leg 80 cm are constant across sizes and not stored."],
  scopes: [g("bottoms", "Women Jeans & Trousers", W("bottom", ["trouser", "jean", "legging"]))],
};
const JACKETS: OfficialTable = {
  brandKey: BRAND, sourceTableId: "jackets-coats", title: "Jackets & Coats", url: URL, audience: "womens", verification: VER("Jackets & Coats"),
  sizes: S8, bounds: { chest: BUST8 }, points: true, notes: NOTE,
  scopes: [g("outerwear", "Women Jackets & Coats", leafKeysFor("women", "outerwear"))],
};
const SWIM: OfficialTable = {
  brandKey: BRAND, sourceTableId: "swimwear", title: "Swimwear", url: URL, audience: "womens", verification: VER("Swimwear"),
  sizes: ["XS", "S", "M", "L", "XL"], aliases: { uk: ["6-8", "8-10", "10-12", "12-14", "14-16"] },
  bounds: { chest: R(["80-85", "85-90", "90-95", "95-100", "100-105"]), hip: R(["88-93", "93-98", "98-103", "103-108", "108-113"]) }, notes: NOTE,
  scopes: [g("tops", "Women Swimwear", W("top", ["swim-top"])), g("bottoms", "Women Swimwear", W("bottom", ["swim-bottom"])), g("dresses", "Women Swimwear", W("full-body", ["swimsuit"]))],
};
const CURVE: OfficialTable = {
  brandKey: BRAND, sourceTableId: "curve", title: "Curve", url: URL, audience: "womens", verification: VER("Curve"), applicability: { fitClass: "Curve" },
  sizes: ["L", "XL", "XXL", "XXXL"], aliases: { uk: ["16-18", "20-22", "24-26", "28-30"] },
  bounds: { chest: R(["103-108", "114-120", "126-132", "132-138"]), waist: R(["93-98", "104-110", "116-122", "122-128"]), hip: R(["110-115", "121-127", "133-139", "139-145"]) },
  notes: ["Curve (plus) range; cm only."],
  scopes: [g("dresses", "Women Curve", [])],
};
const TABLES = [TOPS, DRESSES, DUAL, SKIRTS, TROUSERS, JACKETS, SWIM, CURVE];
const claimed = new Set(TABLES.flatMap((t) => t.scopes.flatMap((s) => s.leaves)));
const OTHER = ["men", "unisex", "kids-boys", "kids-girls", "kids-unisex"] as const;
const um = (id: string, title: string, group: SizingGroup, reason: string) => ({ sourceTableId: id, sourceTitle: title, sourceUrl: URL, audience: "womens" as const, sizingCategory: group, applicability: {}, decidingMeasurements: [], coversLeaves: [], expectedLabels: {}, verification: VER(title), state: "unsupported" as const, reason });

export const QUIZ: BrandSeed = {
  brandKey: BRAND,
  brandName: "QUIZ",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: [...OTHER], reason: "QUIZ is a womenswear-only brand." }],
    gaps: [
      { leaves: (["top", "bottom", "full-body"] as const).flatMap((c) => leafKeysFor("women", c)).filter((l) => !claimed.has(l)), reason: "No sleepwear table; bras are not carried in Persona." },
      { leaves: leafKeysFor("women", "footwear"), reason: "Footwear tab is a UK/US/EU conversion only, no foot length." },
    ],
  },
  unmodelledTables: [
    um("one-size", "ONE SIZE / FREE FIT", "dresses", "S/M = 8 to 10, M/L = 12 to 16: label conversion only, no measurements."),
    um("petite-jeans-trousers", "Petite — Jeans & Trousers", "bottoms", "Same waist/hip as the main Jeans & Trousers table with petite inside leg 73 cm; no separate body sizing."),
    um("footwear-conversions", "Footwear Conversions", "footwear", "UK 2-6 / US 4-8 / EU 35-39 conversion only."),
  ],
  sourcesChecked: [
    { url: "https://www.quizclothing.co.uk/", result: "Live site is a holding page; /size-guide 404." },
    { url: URL, result: "Archived official size guide: Tops 4-12, Dresses/Skirts/Jeans & Trousers/Jackets 4-18, Dual XS-XL, Swimwear XS-XL, Curve L-XXXL, Petite, Footwear conversion." },
  ],
};
