import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Childsplay (the own label of Childsplay Clothing, a UK kidswear store), transcribed from the
 * store's own size guide.
 *
 *   https://www.childsplayclothing.co.uk/pages/size-guide
 *
 * Captured in a real browser on 2026-12-04, one capture per tab: "BABY 0-36 MONTHS" (CM view, sha256
 * prefix cd4c7867e0dd1b5e), "GIRLS / BOYS 2-16 YEARS" (930b82f301e3476c) and "SHOES" (ee659c1c5295374f).
 * The clothing tabs give height only; heights are stored in CM as printed.
 */

const BRAND = "childsplay";
const SOURCE_URL = "https://www.childsplayclothing.co.uk/pages/size-guide";
const verified = (tab: string, sha: string) => ({
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: `Size Guide page, '${tab}' tab (capture sha256 prefix ${sha})`,
});

const DEPARTMENTS: { dept: PersonaDepartmentId; audience: "girls" | "boys" | "kids"; label: string }[] = [
  { dept: "kids-girls", audience: "girls", label: "Girls" },
  { dept: "kids-boys", audience: "boys", label: "Boys" },
  { dept: "kids-unisex", audience: "kids", label: "Kids" },
];

const scopes = (dept: PersonaDepartmentId, label: string, suffix: string) => [
  { group: "tops" as const, variant: `${label} Tops${suffix}`, leaves: leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra")) },
  { group: "bottoms" as const, variant: `${label} Bottoms${suffix}`, leaves: leafKeysFor(dept, "bottom") },
  { group: "dresses" as const, variant: `${label} Full-body${suffix}`, leaves: leafKeysFor(dept, "full-body") },
  { group: "outerwear" as const, variant: `${label} Outerwear${suffix}`, leaves: leafKeysFor(dept, "outerwear") },
];

const KIDS_AGES = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15", "16"];

const tables: OfficialTable[] = DEPARTMENTS.flatMap(({ dept, audience, label }): OfficialTable[] => [
  {
    brandKey: BRAND,
    sourceTableId: `baby-0-36-months-${audience}`,
    title: "Baby 0-36 Months",
    url: SOURCE_URL,
    audience,
    verification: verified("BABY 0-36 MONTHS", "cd4c7867e0dd1b5e"),
    sizes: ["Newborn", "0-3M", "3-6M", "6-9M", "9-12M", "12M", "24M", "36M"],
    aliases: { age: ["Newborn", "0-3 months", "3-6 months", "6-9 months", "9-12 months", "12 months", "24 months", "36 months"] },
    bounds: { height: exact([60, 62, 68, 74, 80, 86, 92, 98]) },
    points: true,
    scopes: scopes(dept, label, " (Baby)"),
    notes: [
      "Rows and CM heights as printed in the CM view (which also prints inches: 24, 25, 27 ...).",
      "The page's default inch view of this tab prints a different list (0 months 15.8-19.7 in, 1 month 21.3 in, 3 and 6 months both 26.4 in ...); it disagrees with the CM view and is not stored.",
    ],
  },
  {
    brandKey: BRAND,
    sourceTableId: `girls-boys-2-16-years-${audience}`,
    title: "Girls / Boys 2-16 Years",
    url: SOURCE_URL,
    audience,
    verification: verified("GIRLS / BOYS 2-16 YEARS", "930b82f301e3476c"),
    sizes: KIDS_AGES.map((age) => `${age}Y`),
    aliases: { age: KIDS_AGES.map((age) => `${age} years`) },
    bounds: { height: exact([92, 98, 104, 110, 116, 122, 128, 134, 140, 146, 152, 158, 164, 170, 174]) },
    points: true,
    scopes: scopes(dept, label, ""),
    notes: ["One table serves girls and boys; it is stored once per kids department so audience and leaves agree."],
  },
]);

export const CHILDSPLAY: BrandSeed = {
  brandKey: BRAND,
  brandName: "Childsplay",
  charts: tables.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["women", "men", "unisex"], reason: "Childsplay is a kidswear label; the size guide covers baby and kids only." },
    ],
    gaps: [
      { leaves: ["kids-girls:top:bra"], reason: "No bra table is published, and Persona does not carry lingerie." },
      {
        leaves: DEPARTMENTS.flatMap(({ dept }) => leafKeysFor(dept, "footwear")),
        reason: "The SHOES tab is an age to EU/UK/US/JP conversion with no foot measurement, so it is not a chart.",
      },
    ],
  },
  unmodelledTables: [
    {
      sourceTableId: "shoes",
      sourceTitle: "Shoes",
      sourceUrl: SOURCE_URL,
      audience: "kids",
      sizingCategory: "footwear",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: {},
      verification: verified("SHOES", "ee659c1c5295374f"),
      state: "unsupported",
      reason: "Age to EU/UK/US/JAPAN size conversion (Newborn-16 years) with no foot length; conversion-only tables are not charts.",
    },
  ],
  sourcesChecked: [
    { url: SOURCE_URL, result: "Tabs: Baby 0-36 months (height CM/IN), Girls/Boys 2-16 years (height CM), Shoes (conversion only)." },
  ],
};
