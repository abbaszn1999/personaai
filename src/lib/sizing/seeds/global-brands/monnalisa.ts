import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Monnalisa (childrenswear), transcribed from the brand's own size guide page.
 *
 *   https://www.monnalisa.com/en-lb/pages/size-guide
 *
 * Captured in a real browser on 2026-12-05. Tabs: girl, boy and bebè (height, chest, waist, hips, one
 * cm value per size), shoes (foot length with EU/UK/US/JP) and accessories (hats and belts by age).
 * The page explains how to measure the child's body and foot.
 */

const BRAND = "monnalisa";
const SOURCE_URL = "https://www.monnalisa.com/en-lb/pages/size-guide";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en",
  evidenceLocator: "size guide page tables (capture sha256 prefix bdb864f66d82a519)",
};
const base = (sourceTableId: string, title: string, audience: Audience) => ({ brandKey: BRAND, sourceTableId, title, url: SOURCE_URL, audience, verification: VERIFIED });
const apparel = (dept: PersonaDepartmentId, name: string) => [
  { group: "tops" as const, variant: `${name} Tops`, leaves: leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra")) },
  { group: "bottoms" as const, variant: `${name} Bottoms`, leaves: leafKeysFor(dept, "bottom") },
  { group: "dresses" as const, variant: `${name} Full-body`, leaves: leafKeysFor(dept, "full-body") },
  { group: "outerwear" as const, variant: `${name} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
];
const KIDS: [PersonaDepartmentId, Audience, string][] = [
  ["kids-girls", "girls", "Girls"],
  ["kids-boys", "boys", "Boys"],
  ["kids-unisex", "kids", "Kids"],
];
const AGES = ["2Y", "3Y", "4Y", "5Y", "6Y", "7Y", "8Y", "9Y", "10Y", "11Y", "12Y"];

const GIRL: OfficialTable = {
  ...base("girl", "girl", "girls"),
  sizes: [...AGES, "XS", "S", "M", "L"],
  bounds: {
    height: exact([92, 98, 104, 110, 116, 122, 128, 134, 140, 146, 152, 158, 162, 166, 170]),
    chest: exact([51.6, 54.4, 56.4, 58.8, 61.2, 63.6, 66, 68.8, 71.6, 74.4, 77.2, 80, 84, 88, 92]),
    waist: exact([53, 54, 55, 56, 57, 58.4, 60, 61.4, 63, 64.4, 66, 68, 69, 72, 75]),
    hip: exact([58, 60, 62, 64, 66, 68, 70, 73.6, 77.2, 80, 84.4, 88, 92, 96, 100]),
  },
  points: true,
  scopes: apparel("kids-girls", "Girls"),
  notes: ["One cm value per size. XS prints as 'XS - 12P' and S as 'S - 13'; stored as XS and S."],
};

const BOY: OfficialTable = {
  ...base("boy", "boy", "boys"),
  sizes: [...AGES, "XS", "S", "M"],
  bounds: {
    height: exact([92, 98, 104, 110, 116, 122, 128, 134, 140, 146, 152, 158, 164, 170]),
    chest: exact([52.6, 55, 57.4, 59.8, 62.2, 64.6, 67, 70, 73, 76, 79, 82, 85, 89]),
    waist: exact([53.6, 55, 56.4, 57.8, 59.2, 60.6, 62, 63.5, 65, 66.5, 68, 69.4, 71, 75]),
    hip: exact([58, 60, 62, 64, 66, 68, 70, 73, 76, 79, 82, 85, 88, 92]),
  },
  points: true,
  scopes: apparel("kids-boys", "Boys"),
  notes: ["One cm value per size."],
};

const baby = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  ...base(`bebe-${dept}`, "bebè", audience),
  sizes: ["1M", "3M", "6M", "9M", "12M", "18M", "24M", "36M"],
  bounds: {
    height: exact([56, 62, 68, 74, 80, 86, 92, 98]),
    chest: exact([40.8, 42.6, 44.4, 46.2, 48, 48.8, 51.6, 54.2]),
    waist: exact([41, 43, 45, 47, 49, 51, 53, 54]),
    hip: exact([43, 45.5, 48, 50.5, 53, 55.5, 58, 60]),
  },
  points: true,
  scopes: apparel(dept, `${name} Baby`),
  notes: ["The bebè tab has no boys/girls split, so it serves every kids department. One cm value per size."],
});

const shoes = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  ...base(`shoes-${dept}`, "shoes", audience),
  sizes: ["16", "17", "18", "19", "20", "21", "22", "23", "24", "25", "26", "27", "28", "29", "30", "31", "32", "33", "34", "35", "36", "37", "38", "39"],
  bounds: { foot_length: exact([9.7, 10.4, 11, 11.7, 12.4, 13, 13.7, 14.4, 15, 15.7, 16.4, 17, 17.7, 18.4, 19, 19.7, 21, 21.7, 22, 22.5, 22.9, 23.4, 23.8, 24.6]) },
  points: true,
  scopes: [{ group: "footwear", variant: `${name} Shoes`, leaves: leafKeysFor(dept, "footwear").filter((leaf) => !leaf.endsWith(":sock")) }],
  notes: [
    "EU size stored as the label with the printed foot length (cm). 35 prints '22,5 cm'.",
    "The UK, US and JP columns repeat values across rows (UK 8 at EU 25 and 26, JP 16.5 at EU 26 and 27, JP '8' at EU 29) and restart at EU 32/33, so they are not stored as aliases.",
  ],
});

export const MONNALISA: BrandSeed = {
  brandKey: BRAND,
  brandName: "Monnalisa",
  charts: [GIRL, BOY, ...KIDS.map(baby), ...KIDS.map(shoes)].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["women", "men", "unisex"], reason: "Monnalisa is a childrenswear brand; the size guide covers girl, boy, bebè and kids' shoes only." }],
    gaps: [
      { leaves: ["kids-girls:top:bra"], reason: "Persona does not carry lingerie." },
      { leaves: KIDS.flatMap(([dept]) => leafKeysFor(dept, "footwear").filter((leaf) => leaf.endsWith(":sock"))), reason: "The accessories tab has hats and belts only; no sock table." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: SOURCE_URL, result: "girl 2Y-L, boy 2Y-M, bebè 1M-36M body tables; shoes EU 16-39 with foot length; accessories (hats, belts) by age." }],
};
