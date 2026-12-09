import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * VERO MODA (Bestseller womenswear), transcribed from the brand's own size guide page (captured 2026-12-06):
 *
 *   https://www.veromoda.com/en-gb/sizeguide
 *   image: https://images.veromoda.com/p/media/0b4d0b89-1294-4fae-aa09-6f915ac053e9.png (desktop block)
 *
 * The page is one image (printed in Danish, "STØRRELSESOVERSIGT") with four tables, one cm value per size:
 * XS-XXL, EU 34-44, UK 4-18 (Bryst / Under bryst / Talje / Hofte) and Jeans 25-36 (Talje / Hofte /
 * Benlængde 30-32-34). Bryst = bust (stored as chest), Talje = waist, Hofte = hip. Under-bust is a bra
 * measurement and is not stored. The fullpagesizeguide.html route used by other Bestseller sites 404s here.
 */

const BRAND = "vero_moda";
const URL = "https://www.veromoda.com/en-gb/sizeguide";
const p = (...xs: number[]): SeedBound[] => xs.map((x) => [x, x] as [number, number]);
const noBra = (l: string) => !l.endsWith(":bra");
const JEAN = "women:bottom:jean";
const leaves = {
  top: leafKeysFor("women", "top").filter(noBra),
  bottom: leafKeysFor("women", "bottom").filter((l) => l !== JEAN),
  "full-body": leafKeysFor("women", "full-body"),
  outerwear: leafKeysFor("women", "outerwear"),
};
const GROUP = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear" } as const;
const scopes = (label: string): TableScope[] => (Object.keys(leaves) as (keyof typeof leaves)[]).map((c) => ({ group: GROUP[c], variant: `Women ${label}`, leaves: leaves[c] }));
const t = (id: string, tab: string, o: Pick<OfficialTable, "sizes" | "bounds" | "notes">, s: TableScope[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title: `Størrelsesoversigt: ${tab}`, url: URL, audience: "womens",
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-GB", evidenceLocator: `veromoda.com/en-gb/sizeguide image, '${tab}' table (evidence/vero_moda/sizeguide-desktop.png)` },
  ...o, points: true, scopes: s,
});

const TABLES = [
  t("alpha", "XS-XXL Størrelser", {
    sizes: ["XS", "S", "M", "L", "XL", "XXL"],
    bounds: { chest: p(84, 88, 92, 98, 105, 112), waist: p(65, 69, 73, 79, 87, 95), hip: p(90, 94, 98, 104, 111, 118) },
    notes: ["Bryst (bust) stored as chest; Under bryst (67-95) not stored."],
  }, scopes("Alpha (XS-XXL)")),
  t("eu", "EU størrelser", {
    sizes: ["34", "36", "38", "40", "42", "44"],
    bounds: { chest: p(85, 88, 92, 96, 101, 106), waist: p(66, 69, 73, 77, 82, 88), hip: p(91, 94, 98, 102, 107, 112) },
    notes: ["Sizes are EU. Under bryst not stored."],
  }, scopes("EU (34-44)")),
  t("uk", "UK størrelser", {
    sizes: ["4", "6", "8", "10", "12", "14", "16", "18"],
    bounds: { chest: p(80, 84, 88, 92, 98, 105, 106, 119), waist: p(61, 65, 69, 73, 79, 86, 88, 100), hip: p(86, 90, 94, 98, 104, 111, 112, 125) },
    notes: ["Sizes are UK. Printed as is (14 -> 16 steps by only 1 cm chest/hip, 16 -> 18 by 12-13 cm). Under bryst not stored."],
  }, scopes("UK (4-18)")),
  t("jeans", "Jeans størrelser", {
    sizes: ["25", "26", "27", "28", "29", "30", "31", "32", "33", "34", "36"],
    bounds: { waist: p(63, 65.5, 68, 70.7, 73, 75.5, 78, 80.5, 83, 85.5, 90.5), hip: p(87.5, 90.5, 93, 95.5, 98, 100.5, 103, 105.5, 108, 110.5, 115.5) },
    notes: ["Waist-inch sizes; no 35 printed. Benlængde (inseam) 76/81/86 cm is the L30/L32/L34 length option, not a size decider; not stored."],
  }, [{ group: "bottoms", variant: "Women Jeans", leaves: [JEAN] }]),
];

export const VERO_MODA: BrandSeed = {
  brandKey: BRAND,
  brandName: "VERO MODA",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "VERO MODA is womenswear only." }],
    gaps: [
      { leaves: leafKeysFor("women", "footwear"), reason: "The VERO MODA size guide has no footwear or sock table." },
      { leaves: ["women:top:bra"], reason: "Bras not carried in Persona." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: URL, result: "One image: XS-XXL, EU 34-44, UK 4-18 bust/underbust/waist/hip and Jeans 25-36 waist/hip/inseam (cm)." },
    { url: "https://www.veromoda.com/en-gb/folders/pd_pages/fullpagesizeguide.html", result: "404." },
  ],
};
