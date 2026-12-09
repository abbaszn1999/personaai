import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Hush Puppies (footwear), transcribed from the brand's Australian size guide.
 *
 *   https://hushpuppies.com.au/pages/size-guide
 *
 * Captured in a real browser on 2026-12-05. The US site's size chart (hushpuppies.com/US/en/size-chart)
 * returned the site's "Sorry, something went wrong" timeout page. The AU guide prints "Women's Sizing"
 * and "Mens Shoes" tables (CM / US / UK / EU, one CM value per size) under "Measure Yourself", plus
 * footbed (XS-L by shoe size) and belt tables.
 */

const BRAND = "hush_puppies";
const SOURCE_URL = "https://hushpuppies.com.au/pages/size-guide";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-AU",
  evidenceLocator: "size guide page tables (capture sha256 prefix 908aad9329b60841)",
};
const shoeLeaves = (dept: PersonaDepartmentId) => leafKeysFor(dept, "footwear").filter((leaf) => !leaf.endsWith(":sock"));

const WOMEN: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "womens-sizing",
  title: "Women's Sizing (CM / US / UK / EU)",
  url: SOURCE_URL,
  audience: "womens",
  verification: VERIFIED,
  sizes: ["4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "13"],
  aliases: {
    us: ["4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "13"],
    uk: ["2", "2.5", "3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "10", "11"],
    eu: ["34", "34.5", "35", "36", "36.5", "37", "38", "38.5", "39", "39.5", "40", "41", "42", "43", "44", "44.5", "45"],
  },
  bounds: { foot_length: exact([21.6, 22, 22.4, 22.9, 23.3, 23.7, 24.1, 24.6, 25, 25.4, 25.8, 26.2, 26.7, 27.1, 27.3, 27.9, 28.8]) },
  points: true,
  scopes: [{ group: "footwear", variant: "Women Shoes", leaves: shoeLeaves("women") }],
  notes: [
    "Labels are US sizes (printed first). One foot length (CM) per size.",
    "The page also renders an unlabelled copy of this table that omits US 11.5, prints EU '3' for US 4.5 and EU 44 for US 12; the copy headed 'Women's Sizing' is stored.",
  ],
};

const MEN: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "mens-shoes",
  title: "Mens Shoes (CM / UK / US / EU)",
  url: SOURCE_URL,
  audience: "mens",
  verification: VERIFIED,
  sizes: ["5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "12", "13", "14", "15"],
  aliases: {
    uk: ["5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "12", "13", "14", "15"],
    us: ["6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "13", "14", "15", "16"],
    eu: ["38", "39", "40", "40.5", "41", "41.5", "42", "42.5", "43", "44", "45", "45.5", "46", "47", "48", "49", "50"],
  },
  bounds: { foot_length: exact([23.7, 24, 24.6, 25, 25.4, 25.8, 26.2, 26.7, 27.1, 27.5, 27.9, 28.4, 28.8, 29.6, 30.5, 31.3, 32.2]) },
  points: true,
  scopes: [{ group: "footwear", variant: "Men Shoes", leaves: shoeLeaves("men") }],
  notes: ["Labels are UK sizes (printed first after CM). One foot length (CM) per size."],
};

export const HUSH_PUPPIES: BrandSeed = {
  brandKey: BRAND,
  brandName: "Hush Puppies",
  charts: [WOMEN, MEN].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "The size guide prints women's and men's shoe tables only." }],
    gaps: [
      { leaves: ["women:footwear:sock", "men:footwear:sock"].filter((leaf) => [...leafKeysFor("women", "footwear"), ...leafKeysFor("men", "footwear")].includes(leaf)), reason: "No sock table is published." },
      {
        leaves: (["women", "men"] as PersonaDepartmentId[]).flatMap((dept) => [...leafKeysFor(dept, "top"), ...leafKeysFor(dept, "bottom"), ...leafKeysFor(dept, "full-body"), ...leafKeysFor(dept, "outerwear")]),
        reason: "The size guide has footwear, footbed and belt tables only; no clothing table.",
      },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: SOURCE_URL, result: "Women's US 4.5-13 and men's UK 5-15 with foot length (CM); footbed XS-L; belts S-XL." },
    { url: "https://www.hushpuppies.com/US/en/size-chart", result: "Site error / timeout page; no chart served." },
  ],
};
