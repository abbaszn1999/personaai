import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { SizingGroup } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * ROXY (US site), transcribed from the brand's own size-guide pages (captured 2026-12-06; the PDP "Size Guide"
 * drawer loads the same womens-apparel page):
 *
 *   https://www.roxy.com/pages/womens-apparel-size-guide      https://www.roxy.com/pages/womens-swimwear-size-chart
 *   https://www.roxy.com/pages/womens-denim-bottoms-size-guide https://www.roxy.com/pages/womens-outerwear-size-guide
 *   https://www.roxy.com/pages/womens-snow-apparel-size-guide  https://www.roxy.com/pages/girls-2-6x-apparel-size-chart
 *   https://www.roxy.com/pages/girls-7-16-apparel-size-guide   https://www.roxy.com/pages/womens-footwear-size-guide
 *
 * All body measurements in inches, converted ×2.54 to one decimal. Evidence: evidence/roxy/*.json, pages.txt
 */

const BRAND = "roxy";
const P = "https://www.roxy.com/pages/";
const VER = (p: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en-US", evidenceLocator: `roxy.com/pages/${p} (evidence/roxy/${p}.json)` });
const cm = (s: string) => Math.round(Number(s.replace(/["']/g, "")) * 25.4) / 10;
const inch = (...cells: string[]): SeedBound[] => cells.map((c) => { const [a, b = a] = c.split("-").map((x) => x.trim()); return [cm(a), cm(b)] as const; });
const INCH = "Printed in inches; converted ×2.54 to one decimal.";
const W = (c: "top" | "bottom" | "full-body" | "outerwear", subs: string[]) => leafKeysFor("women", c).filter((l) => subs.includes(l.split(":")[2]));
const t = (p: string, title: string): Pick<OfficialTable, "brandKey" | "sourceTableId" | "title" | "url" | "verification"> => ({ brandKey: BRAND, sourceTableId: p, title, url: P + p, verification: VER(p) });

const APPAREL: OfficialTable = {
  ...t("womens-apparel-size-guide", "Women's Apparel Size Guide"), audience: "womens",
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL"], aliases: { us: ["2", "4", "6", "8", "10", "12", "14"] },
  bounds: { chest: inch("30-32", "32-33", "33-35", "35-37", "37-39", "39-41", "42-44"), waist: inch("23-24", "24-26", "26-28", "28-29", "30-31", "31-34", "34-37"), hip: inch("33-35", "35-36", "36-38", "38-39", "40-41", "42-44", "44-47") },
  notes: [INCH, "Bust stored as chest."],
  scopes: [
    { group: "tops", variant: "Women Apparel", leaves: W("top", ["t-shirt", "shirt", "knit", "hoodie", "activewear-top", "sleep-top"]) },
    { group: "bottoms", variant: "Women Apparel", leaves: W("bottom", ["trouser", "skirt", "short", "legging", "sleep-bottom"]) },
    { group: "dresses", variant: "Women Apparel", leaves: W("full-body", ["dress", "jumpsuit", "set", "kaftan", "sleepwear-set"]) },
  ],
};
const SWIM: OfficialTable = {
  ...t("womens-swimwear-size-chart", "Women's Swimwear Size Chart"), audience: "womens",
  sizes: ["XS", "S", "M", "L", "XL", "XXL"],
  bounds: { chest: inch("32-33", "33-35", "35-37", "37-39", "39-41", "42-44"), underbust: inch("26-28", "28-29", "29-31", "31-33", "33-35", "36-38"), waist: inch("24-26", "26-28", "28-29", "30-31", "31-34", "34-37"), hip: inch("35-36", "36-38", "38-39", "40-41", "41-42", "44-47") },
  notes: [INCH, "Bust at fullest stored as chest."],
  scopes: [
    { group: "tops", variant: "Women Swimwear", leaves: W("top", ["swim-top"]) },
    { group: "bottoms", variant: "Women Swimwear", leaves: W("bottom", ["swim-bottom"]) },
    { group: "dresses", variant: "Women Swimwear", leaves: W("full-body", ["swimsuit"]) },
  ],
};
const DENIM: OfficialTable = {
  ...t("womens-denim-bottoms-size-guide", "Women's Denim & Bottoms Size Guide"), audience: "womens",
  sizes: ["24", "25", "26", "27", "28", "29", "30", "31", "32", "33"], aliases: { alpha: ["XS", "XS", "S", "S", "M", "M", "L", "L", "XL", "XL"] },
  bounds: { waist: inch("24", "25", "26", "27", "28", "29", "30", "31", "32", "33"), hip: inch("34", "35", "36", "37", "38", "39", "40", "41", "42", "43") },
  points: true, notes: [INCH, "Sizes US waist; letter column as alpha alias. Inseam 31-32\" is a length, not stored."],
  scopes: [{ group: "bottoms", variant: "Women Denim", leaves: W("bottom", ["jean"]) }],
};
const OUTER: OfficialTable = {
  ...t("womens-outerwear-size-guide", "Women's Outerwear Size Guide"), audience: "womens",
  sizes: ["XS", "S", "M", "L", "XL"],
  bounds: { chest: inch("31.5-32.5", "33-34", "34.5-35.5", "36.5-37", "37.5-39"), waist: inch("23.5-24.5", "25-26", "26.5-27.5", "28-29", "30-31"), hip: inch("34-34.5", "35.5-36.5", "37-38", "38.5-39.5", "40-41") },
  notes: [INCH, "Inseam 32-33\" not stored."],
  scopes: [{ group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") }],
};
const SNOW: OfficialTable = {
  ...t("womens-snow-apparel-size-guide", "Women's Snow Apparel Size Guide"), audience: "womens", applicability: { productLine: "Snow" },
  sizes: ["XS", "S", "M", "L", "XL", "XXL"], aliases: { us: ["2-4", "4-6", "6-8", "10-12", "14-16", "18"] },
  bounds: { chest: inch("32-33", "34-35", "36-37", "38-40", "41-43", "44-46"), waist: inch("24-25", "26-27", "28-29", "30-32", "33-35", "36-38"), hip: inch("34-35", "36-37", "38-39", "40-42", "43-45", "46-48") },
  notes: [INCH, "Snow product line only; arm length and inseam not stored."],
  scopes: [{ group: "outerwear", variant: "Women Snow", leaves: [] }],
};
const girls = (p: string, title: string, sizes: string[], alpha: string[] | null, h: string[], c: string[], w: string[], hp: string[], variant: string, points: boolean): OfficialTable => ({
  ...t(p, title), audience: "girls", sizes, ...(alpha ? { aliases: { alpha } } : {}),
  bounds: { height: inch(...h), chest: inch(...c), waist: inch(...w), hip: inch(...hp) }, points,
  notes: [INCH, "Weight (lbs) not stored."],
  scopes: (["top", "bottom", "full-body", "outerwear"] as const).map((cat) => ({ group: ({ top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear" } as const)[cat] as SizingGroup, variant, leaves: leafKeysFor("kids-girls", cat).filter((l) => !/:(bodysuit|romper|sleepsuit|snowsuit|bathrobe|bra)$/.test(l)) })),
});
const G_SMALL = girls("girls-2-6x-apparel-size-chart", "Girls 2-6X Apparel Size Chart", ["2T", "3T", "4", "5", "6", "6X"], null,
  ["33-35", "35-38", "38-41", "41-44", "44-46.5", "46.5-48.5"], ["20", "21", "22", "23", "24", "24.5"], ["21", "21.5", "22", "22.5", "23", "23.5"], ["21", "22", "23", "24", "25", "25.5"], "Girls 2-6X", true);
const G_BIG = girls("girls-7-16-apparel-size-guide", "Girls 7-16 Apparel Size Guide", ["7", "8", "10", "12", "14", "16"], ["S", "M", "M", "L", "L", "XL"],
  ["49-51", "51-53", "53-55", "55-58", "58-61", "61-62.5"], ["24.5-26", "26-27.5", "27.5-29", "29-30.5", "30.5-32", "32-33.5"], ["24", "25", "26", "27.5", "29", "30.5"], ["27", "28.5", "30", "31.5", "33", "34.5"], "Girls 7-16", true);
const TABLES = [APPAREL, SWIM, DENIM, OUTER, SNOW, G_SMALL, G_BIG];
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const DEPTS: PersonaDepartmentId[] = ["women", "kids-girls"];

export const ROXY: BrandSeed = {
  brandKey: BRAND,
  brandName: "ROXY",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["men", "unisex", "kids-boys", "kids-unisex"], reason: "ROXY is Quiksilver's women's and girls' label; its guides cover women and girls only." }],
    gaps: [
      { leaves: DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l)), reason: "No bra, baby (bodysuit/romper/sleepsuit/snowsuit) or bathrobe table; girls' swim uses no separate chart." },
      { leaves: DEPTS.flatMap((d) => leafKeysFor(d, "footwear")), reason: "Women's footwear guide is US/EU conversion only; no foot length." },
    ],
  },
  unmodelledTables: [{
    sourceTableId: "womens-footwear-size-guide", sourceTitle: "Women's Footwear Size Guide", sourceUrl: P + "womens-footwear-size-guide", audience: "womens", sizingCategory: "footwear",
    applicability: {}, decidingMeasurements: [], coversLeaves: [], expectedLabels: {}, verification: VER("womens-footwear-size-guide"), state: "unsupported", reason: "US 5-11 / EU 35-41 conversion only.",
  }],
  sourcesChecked: [
    { url: P + "size-guides", result: "Index of guides: women apparel, swim, denim, outerwear, snow, footwear, wetsuits; girls 2-6X, 7-16, wetsuits." },
    { url: P + "womens-wetsuits-size-guide", result: "Wetsuit guides (height/weight based) not captured; wetsuits have no Persona leaf." },
  ],
};
