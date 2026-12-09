import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Cool & Sexy, transcribed from the brand's own store (captured 2026-12-06):
 *
 *   https://www.coolandsexy.com.tr/kadin-beyaz-dugme-detay-mini-elbise   (product page, "Beden Tablosu" popup)
 *
 * One women's table: TR-EU / UK / US / IT / Beden (XXS-XXXL) with Göğüs (bust) and Bel (waist) in cm,
 * one number per size. coolandsexy.com redirects to a parked lander; the .com.tr store is the brand's.
 */

const BRAND = "cool_sexy";
const URL = "https://www.coolandsexy.com.tr/kadin-beyaz-dugme-detay-mini-elbise";
const p = (...xs: number[]): SeedBound[] => xs.map((x) => [x, x] as [number, number]);
const drop = /:(bra|swim-top|swim-bottom|swimsuit)$/;
const K = (c: "top" | "bottom" | "full-body" | "outerwear") => leafKeysFor("women", c).filter((l) => !drop.test(l));

const TABLE: OfficialTable = {
  brandKey: BRAND, sourceTableId: "beden-tablosu-women", title: "Beden Tablosu", url: URL, audience: "womens",
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "tr-TR", evidenceLocator: "coolandsexy.com.tr product page 'Beden Tablosu' popup (evidence/cool-sexy)" },
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"],
  aliases: {
    eu: ["32", "34", "36", "38", "40", "42", "44", "46"],
    uk: ["4", "6", "8", "10", "12", "14", "16", "18"],
    us: ["0", "2", "4", "6", "8", "10", "12", "14"],
    it: ["36", "38", "40", "42", "44", "46", "48", "50"],
  },
  bounds: { chest: p(77, 81, 85, 89, 93, 97, 101, 105), waist: p(61, 65, 69, 73, 77, 81, 86, 89) },
  points: true,
  scopes: [
    { group: "tops", variant: "Women Apparel", leaves: K("top") },
    { group: "bottoms", variant: "Women Apparel", leaves: K("bottom") },
    { group: "dresses", variant: "Women Apparel", leaves: K("full-body") },
    { group: "outerwear", variant: "Women Apparel", leaves: K("outerwear") },
  ],
  notes: ["TR-EU column stored as eu. Göğüs (bust) stored as chest, Bel as waist."],
};
const claimed = new Set(TABLE.scopes.flatMap((s) => s.leaves));

export const COOL_SEXY: BrandSeed = {
  brandKey: BRAND,
  brandName: "Cool & Sexy",
  charts: tableCharts(TABLE),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "Cool & Sexy is a womenswear label; its store publishes a women's table only." }],
    gaps: [{
      leaves: (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor("women", c)).filter((l) => !claimed.has(l)),
      reason: "No footwear, sock or swimwear table; bras not carried.",
    }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: URL, result: "Beden Tablosu: XXS-XXXL, TR-EU/UK/US/IT, bust + waist cm." },
    { url: "https://www.coolandsexy.com", result: "Parked lander, not the brand store." },
  ],
};
