import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * HOFF (sneakers), transcribed from the "Guía de tallas" on the brand's own product pages.
 *
 *   https://www.thehoffbrand.com/products/city-cow-print-black-sneakers
 *
 * Captured in a real browser on 2026-12-05. One table: EUR 30-47 with UK, US and "Longitud del pie
 * (mm)" (foot length), one value per size. No standalone size guide page (pages/size-guide 404).
 */

const BRAND = "hoff";
const SOURCE_URL = "https://www.thehoffbrand.com/products/city-cow-print-black-sneakers";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "es",
  evidenceLocator: "product page Guía de tallas table (capture sha256 prefix bd9ac73a181a885c)",
};
const DEPTS: [PersonaDepartmentId, Audience, string][] = [
  ["women", "womens", "Women"],
  ["men", "mens", "Men"],
  ["unisex", "unisex", "Unisex"],
  ["kids-girls", "girls", "Girls"],
  ["kids-boys", "boys", "Boys"],
  ["kids-unisex", "kids", "Kids"],
];

const shoes = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  brandKey: BRAND,
  sourceTableId: `guia-de-tallas-${dept}`,
  title: "Guía de tallas (EUR / UK / US / Longitud del pie)",
  url: SOURCE_URL,
  audience,
  verification: VERIFIED,
  sizes: ["30", "31", "32", "33", "34", "35", "36", "37", "38", "39", "40", "41", "42", "43", "44", "45", "46", "47"],
  aliases: { eu: ["30", "31", "32", "33", "34", "35", "36", "37", "38", "39", "40", "41", "42", "43", "44", "45", "46", "47"] },
  bounds: { foot_length: exact([18.9, 19.6, 20.2, 20.9, 21.6, 22.7, 23.3, 24, 24.6, 25.3, 25.9, 26.7, 27.3, 28, 28.7, 29.3, 30, 30.6]) },
  points: true,
  scopes: [{ group: "footwear", variant: `${name} Sneakers`, leaves: leafKeysFor(dept, "footwear").filter((leaf) => !leaf.endsWith(":sock")) }],
  notes: [
    "One unisex table (EUR 30-47) serves every department. Foot length printed in mm, stored in cm.",
    "UK and US print kids 'K' sizes and split W/M values at EUR 40-42 (e.g. '7W / 6M'), so they are not stored as aliases.",
  ],
});

export const HOFF: BrandSeed = {
  brandKey: BRAND,
  brandName: "HOFF",
  charts: DEPTS.map(shoes).flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [],
    gaps: [
      { leaves: DEPTS.flatMap(([dept]) => leafKeysFor(dept, "footwear").filter((leaf) => leaf.endsWith(":sock"))), reason: "No sock table is published." },
      { leaves: DEPTS.flatMap(([dept]) => [...leafKeysFor(dept, "top"), ...leafKeysFor(dept, "bottom"), ...leafKeysFor(dept, "full-body"), ...leafKeysFor(dept, "outerwear")]), reason: "HOFF publishes a footwear size table only; no clothing table." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: SOURCE_URL, result: "Guía de tallas: EUR 30-47 with UK, US and foot length (mm)." },
    { url: "https://www.thehoffbrand.com/en/pages/size-guide", result: "404; no standalone size guide." },
  ],
};
