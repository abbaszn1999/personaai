import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * 0-105 (Zero Cent Cinq, Marseille sneaker label), transcribed from the brand's size guide PDF linked as "Size guide"
 * in the footer of 0-105.com (captured 2026-12-06):
 *   https://0-105.com/img/cms/Size%20guide%200-105_1.pdf
 * "Approximate size chart for women's shoes" (FR 35-41) and "... for men's shoes" (FR 40-45): Heel / toe (cm) |
 * FR | UK | US | JPN. Per-model between-sizes advice not stored. Evidence: evidence/zero_105/size-guide.pdf
 */

const BRAND = "zero_105";
const URL = "https://0-105.com/img/cms/Size%20guide%200-105_1.pdf";
const VER = (t: string) => ({ verifiedAt: "2026-12-06", status: "verified" as const, locale: "en", evidenceLocator: `0-105.com size guide PDF, '${t}' (evidence/zero_105/size-guide.pdf)` });
const L = (s: string) => s.trim().split(/\s+/);
const NOTE = ["FR size as primary label; UK/US/JPN as aliases; heel-to-toe cm stored as foot length (one value per size). Chart is titled 'Approximate'; model-specific advice (e.g. Polly runs small) not stored."];
const t = (id: string, title: string, a: Audience, d: PersonaDepartmentId, v: string, fr: string, uk: string, us: string, jp: string, cm: string): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience: a, verification: VER(title),
  sizes: L(fr), aliases: { uk: L(uk), us: L(us), jp: L(jp) }, bounds: { foot_length: exact(L(cm).map(Number)) }, points: true, notes: NOTE,
  scopes: [{ group: "footwear", variant: v, leaves: leafKeysFor(d, "footwear").filter((l) => l.endsWith(":sneaker")) }],
});
const TABLES = [
  t("women", "Approximate size chart for women's shoes", "womens", "women", "Women Sneakers", "35 36 37 38 39 40 41", "2.5 3 4 5 6 6.5 7", "5 6 6.5 7.5 8.5 9 9.5", "220 227 233 240 247 260 267", "22.6 23.2 23.8 24.5 25.5 25.8 26.5"),
  t("men", "Approximate size chart for men's shoes", "mens", "men", "Men Sneakers", "40 41 42 43 44 45", "6.5 7 8 9 9.5 10", "7 8 9 10 10.5 11", "253 260 267 273 280 287", "26.1 26.8 27.4 28.1 29.4 30.1"),
];
const DEPTS: PersonaDepartmentId[] = ["men", "women"];

export const ZERO_105: BrandSeed = {
  brandKey: BRAND,
  brandName: "0-105",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["unisex"], reason: "The guide is split into women's and men's charts only." },
      { departments: ["kids-boys", "kids-girls", "kids-unisex"], reason: "0-105 makes adult sneakers only; no kids chart." },
    ],
    gaps: [
      { leaves: DEPTS.flatMap((d) => leafKeysFor(d, "footwear")).filter((l) => !l.endsWith(":sneaker")), reason: "Sneaker label; moccasin/mule variants share the sneaker last but no boot, sandal, heel, dress-shoe, slipper or sock chart." },
      { leaves: DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c))), reason: "Footwear brand; no apparel size chart is published." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: URL, result: "Women FR 35-41 and men FR 40-45 with heel-toe cm, UK, US, JPN; per-model fit advice." },
    { url: "https://0-105.com/en/nova/948-6572-nova-moc-metallic-chocolate.html", result: "PDP tip links to the size guide PDF." },
  ],
};
