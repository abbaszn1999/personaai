import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";

/**
 * Moon Boot (footwear), transcribed from the size chart on the brand's own product pages.
 *
 *   https://www.moonboot.com/en-int/products/80d1403020-a004 (Size chart / Size guide drawer)
 *
 * Captured in a real browser on 2026-12-05. The drawer prints a kids table (MB EU 19/22-31/34) and an
 * adult table (MB EU 35/38-48/50) with UK/US conversions and one CM value per size. The page says:
 * "measure your foot from heel to the tip of your biggest toe. Find the closest measurement in
 * centimeters on the table above that is equal or greater than the length of your foot." The CM value
 * is therefore the largest foot length for the size; each size is stored as (previous size's CM, own
 * CM], the smallest with no lower bound. No standalone size guide page exists (pages/size-guide 404).
 */

const BRAND = "moon_boot";
const SOURCE_URL = "https://www.moonboot.com/en-int/products/80d1403020-a004";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en",
  evidenceLocator: "product page size chart drawer tables (capture sha256 prefix f1ab74d2f16d568a)",
};
const base = (sourceTableId: string, title: string, audience: Audience) => ({ brandKey: BRAND, sourceTableId, title, url: SOURCE_URL, audience, verification: VERIFIED });
const shoeLeaves = (dept: PersonaDepartmentId) => leafKeysFor(dept, "footwear").filter((leaf) => !leaf.endsWith(":sock"));
const NOTE = "CM is the largest foot length for the size ('equal or greater than the length of your foot'); stored as a range from the previous size's CM.";

const adult = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  ...base(`adult-${dept}`, "Size chart: MB EU / UK / US MEN / US WOMEN / CM", audience),
  sizes: ["35/38", "39/41", "42/44", "45/47", "48/50"],
  aliases: { eu: [["35", "36", "37", "38"], ["39", "40", "41"], ["42", "43", "44"], ["45", "46", "47"], ["48", "49", "50"]] },
  bounds: { foot_length: [[null, 22.2], [22.2, 23.3], [23.3, 25.1], [25.1, 27.4], [27.4, 31.5]] },
  scopes: [{ group: "footwear", variant: `${name} Boots`, leaves: shoeLeaves(dept) }],
  notes: [NOTE, "Each MB EU size spans several EU sizes; every EU size in the span is stored as an alias. UK and US print as ranges and are not stored."],
});

const kids = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  ...base(`kids-${dept}`, "Size chart: MB EU / UK KIDS / US KIDS / CM", audience),
  sizes: ["19/22", "23/26", "27/30", "31/34"],
  aliases: { eu: [["19", "20", "21", "22"], ["23", "24", "25", "26"], ["27", "28", "29", "30"], ["31", "32", "33", "34"]] },
  bounds: { foot_length: [[null, 13], [13, 13.8], [13.8, 17.6], [17.6, 20.7]] },
  scopes: [{ group: "footwear", variant: `${name} Boots`, leaves: shoeLeaves(dept) }],
  notes: [NOTE, "The kids table has no boys/girls split, so it serves every kids department."],
});

const ADULT: [PersonaDepartmentId, Audience, string][] = [
  ["women", "womens", "Women"],
  ["men", "mens", "Men"],
  ["unisex", "unisex", "Unisex"],
];
const KIDS: [PersonaDepartmentId, Audience, string][] = [
  ["kids-girls", "girls", "Girls"],
  ["kids-boys", "boys", "Boys"],
  ["kids-unisex", "kids", "Kids"],
];
const ALL = [...ADULT, ...KIDS].map(([dept]) => dept);

export const MOON_BOOT: BrandSeed = {
  brandKey: BRAND,
  brandName: "Moon Boot",
  charts: [...ADULT.map(adult), ...KIDS.map(kids)].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [],
    gaps: [
      { leaves: ALL.flatMap((dept) => leafKeysFor(dept, "footwear").filter((leaf) => leaf.endsWith(":sock"))), reason: "No sock table is published." },
      {
        leaves: ALL.flatMap((dept) => [...leafKeysFor(dept, "top"), ...leafKeysFor(dept, "bottom"), ...leafKeysFor(dept, "full-body"), ...leafKeysFor(dept, "outerwear")]),
        reason: "Moon Boot publishes footwear sizing only; no clothing table.",
      },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: SOURCE_URL, result: "Size chart drawer: kids MB EU 19/22-31/34 and adult 35/38-48/50 with UK/US and CM (max foot length)." },
    { url: "https://www.moonboot.com/en-int/pages/size-guide", result: "404; no standalone size guide page." },
  ],
};
