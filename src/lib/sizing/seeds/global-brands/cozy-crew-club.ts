import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Cozy Crew Club, transcribed from the brand's own size chart page (captured 2026-12-05):
 *
 *   https://cozycrewclub.com/pages/size-chart   (linked as "Size chart" from product pages)
 *
 * One "Sizing Chart" table: Size (0-6m ... 5-6 Years), Baby's Weight (kg, n/a from 3-4 Years) and
 * Baby's Height (cm). Height is stored as printed, one value per size; the first row prints
 * "up to 68" and is stored as 68. Weight is not a Persona measurement and is not stored. The page
 * notes the measurements are "close estimates" and that a few garments run oversized.
 */

const BRAND = "cozy_crew_club";
const URL = "https://cozycrewclub.com/pages/size-chart";
const p = (...xs: number[]): SeedBound[] => xs.map((x) => [x, x] as [number, number]);
const DROP = ["bra", "swimsuit", "swim-short"];
const GROUP: Record<"top" | "bottom" | "full-body" | "outerwear", "tops" | "bottoms" | "dresses" | "outerwear"> = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear" };
const CATS = ["top", "bottom", "full-body", "outerwear"] as const;
const KIDS = [["kids-boys", "boys", "Boys"], ["kids-girls", "girls", "Girls"], ["kids-unisex", "kids", "Kids"]] as const;
const keep = (d: PersonaDepartmentId, c: PersonaCategoryId) => leafKeysFor(d, c).filter((l) => !DROP.includes(l.split(":").pop()!));

const tables: OfficialTable[] = KIDS.map(([d, a, n]) => ({
  brandKey: BRAND,
  sourceTableId: `sizing-chart-${d}`,
  title: "Sizing Chart",
  url: URL,
  audience: a as Audience,
  verification: { verifiedAt: "2026-12-05", status: "verified", locale: "en-GB", evidenceLocator: "cozycrewclub.com/pages/size-chart, 'Sizing Chart' table (Baby's Height cm)" },
  sizes: ["0-6m", "6-12m", "12-18m", "18-24m", "2-3 Years", "3-4 Years", "4-5 Years", "5-6 Years"],
  bounds: { height: p(68, 80, 86, 92, 98, 103, 110, 116) },
  points: true,
  scopes: CATS.map((c) => ({ group: GROUP[c], variant: `${n} ${GROUP[c][0].toUpperCase()}${GROUP[c].slice(1)}`, leaves: keep(d, c) })),
  notes: ["Height printed as one value per size; 0-6m prints 'up to 68'. Weight (kg) not stored."],
}));

const KIDS_REST = KIDS.flatMap(([d]) => CATS.flatMap((c) => leafKeysFor(d, c))).filter((l) => DROP.includes(l.split(":").pop()!));
const KIDS_FOOT = KIDS.flatMap(([d]) => leafKeysFor(d, "footwear"));

export const COZY_CREW_CLUB: BrandSeed = {
  brandKey: BRAND,
  brandName: "Cozy Crew Club",
  charts: tables.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["men", "women", "unisex"], reason: "Cozy Crew Club's only size chart is the baby/kids height chart (0-6m to 5-6 Years); adult pyjamas have no chart." },
    ],
    gaps: [
      { leaves: KIDS_REST, reason: "No swimwear in the range or chart; bras not carried." },
      { leaves: KIDS_FOOT, reason: "No footwear or sock size table." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: URL, result: "Sizing Chart: 0-6m to 5-6 Years with baby weight (kg) and height (cm)." },
    { url: "https://cozycrewclub.com/pages/size-guide", result: "404." },
  ],
};
