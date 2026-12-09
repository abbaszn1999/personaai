import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Clarks (and Clarks Originals) footwear, transcribed from the brand's own Australian size pages.
 *
 *   https://clarks.com.au/pages/size-guide   (Mens, Womens tabs)
 *   https://clarks.com.au/pages/fit-finder   (Baby/Toddler, Junior Kids, Senior Kids)
 *
 * Captured in a real browser on 2026-12-04. clarks.com (all locales) serves a Cloudflare challenge;
 * clarks.com.au is Clarks' own Australian store. The page states "CM Measurements are for Foot
 * Length, not Shoe Length" and that UK/EU/US conversion is approximate.
 */

const BRAND = "clarks";
const GUIDE = "https://clarks.com.au/pages/size-guide";
const FIT = "https://clarks.com.au/pages/fit-finder";
const verified = (page: string, sha: string) => ({
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-AU",
  evidenceLocator: `${page} (capture sha256 prefix ${sha})`,
});
const V_GUIDE = verified("Size Guide, MENS and WOMENS tables", "2446fd8a1d20b43f");
const V_FIT = verified("Measure & Fit page, Baby/Toddler, Junior Kids and Senior Kids tables", "01e116e0d2c89e73");
const shoes = (dept: PersonaDepartmentId) => leafKeysFor(dept, "footwear").filter((leaf) => !leaf.endsWith(":sock"));

const MEN: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "mens",
  title: "Size Guide - Mens",
  url: GUIDE,
  audience: "mens",
  verification: V_GUIDE,
  sizes: ["6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13", "13.5"],
  aliases: {
    eu: ["39.5", "40", "41", "41.5", "42", "42.5", "43", "44", "44.5", "45", "46", "46.5", "47", "47.5", "48", "49"],
    us: ["7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13", "13.5", "14", "14.5"],
  },
  bounds: { foot_length: exact([24.6, 25, 25.4, 25.8, 26.3, 26.7, 27.2, 27.6, 28, 28.5, 28.9, 29.3, 29.8, 30.2, 30.6, 31.2]) },
  points: true,
  scopes: [{ group: "footwear", variant: "Men Shoes", leaves: shoes("men") }],
  notes: ["Sizes are UK. UK 5, 5.5 and 14-15 are printed with no foot length and are not stored."],
};

const WOMEN: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "womens",
  title: "Size Guide - Womens",
  url: GUIDE,
  audience: "womens",
  verification: V_GUIDE,
  sizes: ["2", "2.5", "3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9"],
  aliases: {
    eu: ["34", "35", "35.5", "36", "37", "37.5", "38", "39", "39.5", "40", "41", "41.5", "42", "42.5", "43"],
    us: ["4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5"],
  },
  bounds: { foot_length: exact([21.2, 21.6, 22.1, 22.5, 22.9, 23.3, 23.7, 24.1, 24.6, 25, 25.4, 25.8, 26.3, 26.7, 27.2]) },
  points: true,
  scopes: [{ group: "footwear", variant: "Women Shoes", leaves: shoes("women") }],
  notes: ["Sizes are UK."],
};

const KID_EU = ["19", "20", "20.5", "21", "22", "22.5", "23", "24", "25", "25.5", "26", "27", "27.5", "28", "28.5", "29", "29.5", "30", "31", "32", "32.5", "33", "33.5", "34", "35", "35.5", "36", "37", "37.5", "38", "39", "39.5", "40"];
const KID_CM = [11.4, 11.9, 12.3, 12.7, 13.1, 13.5, 14, 14.4, 14.8, 15.2, 15.7, 16.1, 16.5, 16.9, 17.4, 17.8, 18.2, 18.6, 19, 19.5, 19.9, 20.3, 20.7, 21.2, 21.6, 22, 22.4, 22.9, 23.3, 23.7, 24.2, 24.6, 25];

function kids(dept: "kids-girls" | "kids-boys" | "kids-unisex"): OfficialTable {
  const audience: Audience = dept === "kids-girls" ? "girls" : dept === "kids-boys" ? "boys" : "kids";
  return {
    brandKey: BRAND,
    sourceTableId: `kids-${dept}`,
    title: "Baby/Toddler, Junior Kids and Senior Kids",
    url: FIT,
    audience,
    verification: V_FIT,
    sizes: KID_EU,
    bounds: { foot_length: exact(KID_CM) },
    points: true,
    scopes: [{ group: "footwear", variant: dept === "kids-girls" ? "Girls Shoes" : dept === "kids-boys" ? "Boys Shoes" : "Kids Shoes", leaves: shoes(dept) }],
    notes: [
      "Joins the Baby/Toddler (EU 19-27.5), Junior Kids (EU 28-34) and Senior Kids (EU 35-40) tables on the EU size; one unisex kids scale, stored once per kids department.",
      "UK and US are not stored: the baby and senior scales reuse the same UK and US numbers (e.g. UK 3.5 = EU 19 and EU 36), and the page prints them with leading zeros (04, 010).",
    ],
  };
}

export const CLARKS: BrandSeed = {
  brandKey: BRAND,
  brandName: "Clarks",
  charts: [MEN, WOMEN, kids("kids-girls"), kids("kids-boys"), kids("kids-unisex")].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["unisex"], reason: "The size guide is split into Mens, Womens and Kids; no unisex table." },
    ],
    gaps: [
      { leaves: ["women:footwear:sock", "men:footwear:sock", "kids-girls:footwear:sock", "kids-boys:footwear:sock", "kids-unisex:footwear:sock"], reason: "No sock table is published." },
      {
        leaves: [
          ...(["women", "men", "kids-girls", "kids-boys", "kids-unisex"] as PersonaDepartmentId[]).flatMap((dept) => [
            ...leafKeysFor(dept, "top"),
            ...leafKeysFor(dept, "bottom"),
            ...leafKeysFor(dept, "full-body"),
            ...leafKeysFor(dept, "outerwear"),
          ]),
        ],
        reason: "Clarks is a footwear brand; no clothing table is published.",
      },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: GUIDE, result: "Mens UK 5-15, Womens UK 2-9, Kids (to UK 1) with EU/US/foot length; width fittings." },
    { url: FIT, result: "Baby/Toddler, Junior Kids (to UK 2), Senior Kids (UK 2.5-6.5) with foot length; width fittings." },
    { url: "https://www.clarks.com/en-gb/size-guide", result: "Cloudflare 'Attention Required' challenge (also en-us, en)." },
  ],
};
