import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Fulla Moda, transcribed from the brand's own store (captured 2026-12-06):
 *
 *   https://www.fullamoda.com/tr/kedi-baskili-bisiklet-yaka-oversize-sweatshirt-27kcck5863149251_650849
 *   (kids product, "Bedeniniz hakkında yardım" popup: Yaş / Boy / Kilo)
 *
 * Kids: 3AY ... 13 with Boy (height) cm ranges and Kilo (weight); height stored, weight not.
 * Women's product pages (jean 655723, skirt 655616, trench 654801) open no size table. The men's
 * sweatshirt popup (650328) prints S-6XL with TR/EU 48-64, UK 8-24, US 36-52 and Göğüs 87-91 / Bel 63-67
 * / Basen 83-87 at S: a women's numeric scale with women-like girths on a men's product, so it is not
 * attributed to men and not stored.
 */

const BRAND = "fulla_moda";
const URL = "https://www.fullamoda.com/tr/kedi-baskili-bisiklet-yaka-oversize-sweatshirt-27kcck5863149251_650849";
const DEPTS = [["kids-girls", "girls", "Girls"], ["kids-boys", "boys", "Boys"], ["kids-unisex", "kids", "Kids"]] as const;
const r = (...cells: string[]): SeedBound[] => cells.map((c) => { if (c.startsWith("-")) return [null, Number(c.slice(1))] as const; const [lo, hi = lo] = c.split("-").map(Number); return [lo, hi] as [number, number]; });
const GROUP = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear" } as const;
const drop = /:(swimsuit|swim-short|bra)$/;

const TABLES = DEPTS.map(([d, a, n]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: `kids-${d}`, title: "Bedeniniz hakkında yardım (Yaş / Boy / Kilo)", url: URL, audience: a as Audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "tr-TR", evidenceLocator: "fullamoda.com kids product size popup (evidence/fulla-moda)" },
  sizes: ["3AY", "6AY", "9AY", "12AY", "18AY", "24AY", "2YAŞ", "3YAŞ", "4YAŞ", "5YAŞ", "6YAŞ", "7YAŞ", "8YAŞ", "9YAŞ", "10YAŞ", "11YAŞ", "12YAŞ", "13"],
  bounds: { height: r("-55", "55-61", "61-67", "67-72", "72-78", "78-83", "93-102", "102-108", "108-114", "114-122", "122-124", "124-130", "130-137", "137-142", "142-150", "150-155", "155-158", "158") },
  scopes: (["top", "bottom", "full-body", "outerwear"] as const).map((c) => ({ group: GROUP[c], variant: `${n} Age`, leaves: leafKeysFor(d, c).filter((l) => !drop.test(l)) })),
  notes: ["3AY prints '55'e kadar' (up to 55); 13 prints a single 158. Kilo (kg) not stored."],
}));

const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = DEPTS.flatMap(([d]) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const FULLA_MODA: BrandSeed = {
  brandKey: BRAND,
  brandName: "Fulla Moda",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["women", "unisex"], reason: "Women's product pages open no size table." },
      { departments: ["men"], reason: "The men's popup prints a women's numeric scale (UK 8-24) with women-like girths; not trusted as a men's chart." },
    ],
    gaps: [{ leaves: rest, reason: "Kids footwear, socks and swimwear have no table." }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: URL, result: "Kids 3AY-13 height/weight." },
    { url: "https://www.fullamoda.com/tr/3-iplik-kanguru-cepli-kapusonlu-sweatshirt-27kerk145203_650328", result: "Men's sweatshirt popup: S-6XL TR/EU 48-64, UK 8-24, chest/waist/hip; inconsistent with menswear, not stored." },
    { url: "https://www.fullamoda.com/tr/leopar-desenli-yuksek-bel-baggy-jean-27mgb7205152489_655723", result: "Women's jean: size help link opens nothing." },
  ],
};
