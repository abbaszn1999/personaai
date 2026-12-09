import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Superdry, transcribed from the brand's own product-page "Size Guide" modal (captured 2026-12-06). The modal
 * is an iframe served from Superdry's CDN:
 *
 *   Men:   https://cdn.superdry.com/size_guides/mens_en_303.html   (opened from /mens/.../vintage-logo-classic-hoodie-276652.html)
 *   Women: https://cdn.superdry.com/size_guides/womens_en_303.html (opened from /womens/.../embossed-vintage-logo-graphic-hoodie-265099.html)
 *
 * Each prints separate Chest (Bust) / Waist / Low hip-Seat tables, one cm and inch range per UK size, plus an
 * "International Sizing" table (UK/IE, US/CA, EU). Other guide ids on the CDN all return one generic placeholder.
 */

const BRAND = "superdry";
const M_URL = "https://cdn.superdry.com/size_guides/mens_en_303.html";
const W_URL = "https://cdn.superdry.com/size_guides/womens_en_303.html";
const r = (...xs: [number, number][]): SeedBound[] => xs;
const drop = /:(bra|swim-top|swim-bottom|swimsuit|kaftan|thobe|suit|sleep-top|sleep-bottom|sleepwear-set)$/;
const K = (d: PersonaDepartmentId, c: PersonaCategoryId) => leafKeysFor(d, c).filter((l) => !drop.test(l));
const GROUP = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear" } as const;
const scopes = (d: PersonaDepartmentId, n: string): TableScope[] =>
  (["top", "bottom", "full-body", "outerwear"] as const).map((c) => ({ group: GROUP[c], variant: `${n} Apparel`, leaves: K(d, c) }));
const t = (id: string, url: string, audience: Audience, who: string, o: Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes">, s: TableScope[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title: `Size Guide (${who})`, url, audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-GB", evidenceLocator: `superdry.com product 'Size Guide' modal iframe, ${who} (evidence/superdry/${who.toLowerCase()}s_en_303.html)` },
  ...o, scopes: s,
});

const MEN = t("apparel-mens", M_URL, "mens", "Men", {
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"],
  aliases: { eu: ["42", "44", "46", "48", "50", "52", "54", "56", "58"] },
  bounds: {
    chest: r([82, 86], [86, 91], [91, 96], [96, 101], [101, 106], [106, 111], [111, 116], [116, 122], [122, 127]),
    waist: r([65, 70], [70, 75], [75, 80], [80, 85], [85, 90], [90, 95], [95, 100], [100, 105], [105, 110]),
    hip: r([80, 85], [85, 90], [90, 95], [95, 100], [100, 105], [105, 110], [110, 115], [115, 120], [120, 125]),
  },
  notes: ["Low hip / Seat stored as hip. International table's US/CA column prints chest inches (32-34 ...), not a size label, so it is not stored as an alias."],
}, scopes("men", "Men"));

const WOMEN = t("apparel-womens", W_URL, "womens", "Women", {
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL"],
  aliases: { uk: ["6", "8", "10", "12", "14", "16", "18"], us: ["2", "4", "6", "8", "10", "12", "14"], eu: ["34", "36", "38", "40", "42", "44", "46"] },
  bounds: {
    chest: r([80, 84], [84, 88], [88, 93], [93, 98], [98, 103], [103, 108], [108, 113]),
    waist: r([60, 64], [64, 68], [68, 74], [74, 79], [79, 84], [84, 89], [89, 94]),
    hip: r([86, 90], [90, 94], [94, 98], [98, 103], [103, 108], [108, 113], [113, 118]),
  },
  notes: ["Printed 'XXS - 6' ... 'XXL - 18'; alpha stored as size, UK number as uk alias. Bust stored as chest, Low hip / Seat as hip. US/EU from the International Sizing table."],
}, scopes("women", "Women"));

const TABLES = [MEN, WOMEN];
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = (["men", "women"] as const).flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const SUPERDRY: BrandSeed = {
  brandKey: BRAND,
  brandName: "Superdry",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "superdry.com sells Men's and Women's ranges only; the size guide has Men's and Women's versions." }],
    gaps: [{ leaves: rest, reason: "The Superdry size guide has no footwear, sock, swimwear or sleepwear table; bras not carried; no suit/thobe/kaftan range." }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: M_URL, result: "Men XXS-4XL chest/waist/low hip-seat cm+in ranges; International Sizing UK/US-CA/EU." },
    { url: W_URL, result: "Women XXS-6 ... XXL-18 bust/waist/low hip-seat cm+in ranges; International Sizing." },
    { url: "https://www.superdry.com/size-guide", result: "404; no standalone size-guide page." },
  ],
};
