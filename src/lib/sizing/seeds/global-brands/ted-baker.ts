import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Ted Baker, transcribed from the brand's own size guides (linked from tedbaker.com/pages/size-guide):
 *
 *   https://www.tedbaker.com/apps/sizings?id=50695173   WOMEN'S SIZE GUIDE
 *   https://www.tedbaker.com/apps/sizings?id=50695800   MEN'S SIZE GUIDE
 *
 * Captured in a real browser on 2026-12-05 (cm view, UK column selected). Each table prints one body
 * measurement per size, so values are stored as points.
 */

const BRAND = "ted_baker";
const URL = {
  women: "https://www.tedbaker.com/apps/sizings?id=50695173",
  men: "https://www.tedbaker.com/apps/sizings?id=50695800",
};
const verified = (page: string, sha: string) => ({
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en",
  evidenceLocator: `${page} (capture sha256 prefix ${sha})`,
});
const V = {
  women: verified("WOMEN'S SIZE GUIDE table, cm, UK", "d58ee8a537a0f213"),
  men: verified("MEN'S SIZE GUIDE table, cm, UK/US", "ceceb141b5c1bbd9"),
};

const WOMEN: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "women",
  title: "Women's Size Guide",
  url: URL.women,
  audience: "womens",
  verification: V.women,
  sizes: ["0", "1", "2", "3", "4", "5", "6"],
  aliases: { uk: ["6", "8", "10", "12", "14", "16", "18"] },
  bounds: {
    chest: exact([78.7, 83.8, 88.9, 94, 99.1, 104, 109]),
    waist: exact([63.5, 66, 71.1, 76.2, 81.3, 86.4, 91.4]),
    hip: exact([90.2, 92.7, 97.8, 103, 108, 113, 118]),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: leafKeysFor("women", "top").filter((leaf) => !leaf.endsWith(":bra")) },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
    { group: "dresses", variant: "Women Full-body", leaves: leafKeysFor("women", "full-body") },
    { group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom") },
  ],
  notes: [
    "Sizes are the TED SIZES 0-6; UK 6-18 is the alias (EU/US are behind a toggle not captured). Bust is stored as chest.",
    "DUAL SIZES span two Ted sizes each (XS = 0, S = 1-2, M = 3-4, L = 5-6), so they are not stored as an alias.",
  ],
};

const MEN_BASE = {
  brandKey: BRAND,
  url: URL.men,
  audience: "mens" as const,
  verification: V.men,
  sizes: ["1", "2", "3", "4", "5", "6", "7"],
  aliases: { alpha: ["XS", "S", "M", "L", "XL", "XXL", "XXXL"] },
  points: true as const,
};

const MEN_TOPS: OfficialTable = {
  ...MEN_BASE,
  sourceTableId: "men-tops",
  title: "Men's Size Guide (chest, collar)",
  bounds: {
    chest: exact([86.4, 91.4, 96.5, 102, 107, 112, 117]),
    neck: exact([36.8, 38.1, 39.4, 40.6, 41.9, 43.2, 44.5]),
  },
  scopes: [{ group: "tops", variant: "Men Tops", leaves: leafKeysFor("men", "top") }],
  notes: ["Sizes are the TED SIZES 1-7; the UK/US alpha column is the alias. Collar is stored as neck."],
};

const MEN_OUTER: OfficialTable = {
  ...MEN_BASE,
  sourceTableId: "men-outer",
  title: "Men's Size Guide (chest, waist)",
  bounds: {
    chest: exact([86.4, 91.4, 96.5, 102, 107, 112, 117]),
    waist: exact([71.1, 76.2, 81.3, 86.4, 91.4, 96.5, 102]),
  },
  scopes: [
    { group: "outerwear", variant: "Men Outerwear", leaves: leafKeysFor("men", "outerwear") },
    { group: "dresses", variant: "Men Full-body", leaves: leafKeysFor("men", "full-body") },
  ],
  notes: ["The same men's table without the collar (a tops-only measurement)."],
};

const MEN_BOTTOMS: OfficialTable = {
  ...MEN_BASE,
  sourceTableId: "men-bottoms",
  title: "Men's Size Guide (waist, inside leg)",
  bounds: {
    waist: exact([71.1, 76.2, 81.3, 86.4, 91.4, 96.5, 102]),
    inseam: exact([81.3, 81.3, 81.3, 81.3, 81.3, 81.3, 81.3]),
  },
  scopes: [{ group: "bottoms", variant: "Men Bottoms", leaves: leafKeysFor("men", "bottom") }],
  notes: ["'INSIDE (REGULAR) LEG' is 81.3 cm for every size (the regular leg length)."],
};

const OTHER: PersonaDepartmentId[] = ["kids-girls", "kids-boys", "kids-unisex", "unisex"];

export const TED_BAKER: BrandSeed = {
  brandKey: BRAND,
  brandName: "Ted Baker",
  charts: [WOMEN, MEN_TOPS, MEN_OUTER, MEN_BOTTOMS].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: OTHER, reason: "The size guide page links only the women's and men's guides." }],
    gaps: [
      { leaves: ["women:top:bra"], reason: "Persona does not carry lingerie." },
      { leaves: [...leafKeysFor("women", "footwear"), ...leafKeysFor("men", "footwear")], reason: "No footwear size table is published on the size guide pages." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: "https://www.tedbaker.com/pages/size-guide", result: "Links WOMEN'S and MEN'S size guides (apps/sizings)." },
    { url: URL.women, result: "Ted sizes 0-6, UK 6-18, dual sizes, bust/waist/hips (cm or in)." },
    { url: URL.men, result: "Ted sizes 1-7, UK/US XS-XXXL, chest/collar/waist/inside regular leg." },
  ],
};
