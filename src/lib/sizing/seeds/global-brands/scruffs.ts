import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import { exact } from "../types";

/**
 * Scruffs (UK workwear), transcribed from the brand's own Workwear Size Guide (captured 2026-12-06):
 *
 *   https://scruffs.com/pages/workwear-size-guide
 *   image: https://cdn.shopify.com/s/files/1/0934/4797/9337/files/Full_Scruffs_Size_Guide_Men_Women.png (a JPEG)
 *
 * One image: MEN'S TOPS/JACKETS (chest in + cm), MEN'S TROUSERS/SHORTS (waist, inside leg S/R/L), MEN'S COVERALL
 * (back length, inside leg), FOOTWEAR (UK/US/EURO conversion), WOMEN'S TOPS/JACKETS (bust) and WOMEN'S TROUSERS (waist, leg lengths).
 */

const BRAND = "scruffs";
const URL = "https://scruffs.com/pages/workwear-size-guide";
const VER = (title: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-GB", evidenceLocator: `scruffs.com workwear size guide image, '${title}' (evidence/scruffs/full-size-guide.jpg)` });
const t = (id: string, title: string, audience: Audience, o: Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes" | "points">, s: TableScope[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience, verification: VER(title), ...o, scopes: s,
});
const W_AL = { uk: ["6", "8", "10", "12", "14", "16", "18", "20"], de: ["32", "34", "36", "38", "40", "42", "44", "46"], fr: ["34", "36", "38", "40", "42", "44", "46", "48"], it: ["38", "40", "42", "44", "46", "48", "50", "52"] };
const W_SIZES = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL"];
const BOTTOM = (d: "men" | "women") => ["trouser", "short", "jean"].map((l) => `${d}:bottom:${l}`);

const TABLES = [
  t("mens-tops", "MENS TOPS/JACKETS", "mens", {
    sizes: ["XS", "S", "M", "L", "XL", "XXL", "XXXL"], aliases: { eu: ["46", "48", "50", "52", "54", "56", "58"] },
    bounds: { chest: [[84, 86], [91, 96], [99, 104], [107, 112], [114, 122], [124, 135], [137, 147]] },
  }, [{ group: "tops", variant: "Men Tops & Jackets", leaves: leafKeysFor("men", "top").filter((l) => !/sleep|activewear/.test(l)) }, { group: "outerwear", variant: "Men Tops & Jackets", leaves: leafKeysFor("men", "outerwear") }]),
  t("mens-trousers", "TROUSERS", "mens", {
    sizes: ["28", "30", "32", "33", "34", "36", "38", "40"],
    aliases: { alpha: ["XS", "S", "M", "M/L", "L", "XL", "XXL", "3XL"], fr: ["36", "38", "40", "42", "44", "46", "48", "50"], it: ["42", "44", "46", "48", "50", "52", "54", "56"] },
    points: true, bounds: { waist: exact([72, 77, 82, 85, 87, 92, 97, 102]) },
    notes: ["Sizes are UK = waist inches. Inside leg S/R/L = 76/81/86 cm is a length option, not stored. DE row (21-27) not stored."],
  }, [{ group: "bottoms", variant: "Men Trousers & Shorts", leaves: BOTTOM("men") }]),
  t("womens-tops", "WOMEN'S TOPS/JACKETS", "womens", {
    sizes: W_SIZES, aliases: W_AL,
    bounds: { chest: [[77, 78], [78, 81], [84, 89], [91, 94], [99, 102], [107, 112], [117, 119], [124.5, 132.1]] },
    notes: ["Bust stored as chest. 3XL prints 120-122 cm against 49-52 in (124.5-132.1 cm), a misprint; the inch value is used."],
  }, [{ group: "tops", variant: "Women Tops & Jackets", leaves: leafKeysFor("women", "top").filter((l) => !/bra|sleep|swim|activewear/.test(l)) }, { group: "outerwear", variant: "Women Tops & Jackets", leaves: leafKeysFor("women", "outerwear") }]),
  t("womens-trousers", "WOMEN'S TROUSERS", "womens", {
    sizes: W_SIZES, aliases: W_AL,
    bounds: { waist: [[62, 64], [65, 68], [69, 73], [73, 78], [78, 83], [83, 88], [88, 94], [94, 100]] },
    notes: ["Leg lengths S/R/L = 71/76/81 cm inside leg are length options, not stored."],
  }, [{ group: "bottoms", variant: "Women Trousers", leaves: BOTTOM("women") }]),
];

const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = (["men", "women"] as const).flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));
const un = (id: string, title: string, audience: Audience, cat: "dresses" | "footwear", reason: string) => ({
  sourceTableId: id, sourceTitle: title, sourceUrl: URL, audience, sizingCategory: cat, applicability: {}, decidingMeasurements: [], coversLeaves: [], expectedLabels: {}, verification: VER(title), state: "unsupported" as const, reason,
});

export const SCRUFFS: BrandSeed = {
  brandKey: BRAND,
  brandName: "Scruffs",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "Scruffs publishes men's and women's workwear guides only." }],
    gaps: [{ leaves: rest, reason: "Footwear table is UK/US/EURO conversion only; coverall table has back length/inside leg only; no activewear, swim, sleep, dress, legging, skirt or bra chart." }],
  },
  unmodelledTables: [
    un("footwear", "FOOTWEAR", "unisex", "footwear", "UK 3-12 / US / EURO conversion only."),
    un("mens-coverall", "MEN'S COVERALL MEASUREMENTS", "mens", "dresses", "Back length (centre back neck to crotch, regular/tall) and inside leg only; no girth to choose a size."),
  ],
  sourcesChecked: [{ url: URL, result: "One image (also offered as PDF) with all men's/women's tables and footwear conversion." }],
};
