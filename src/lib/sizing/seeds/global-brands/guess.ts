import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { SizingGroup } from "@/lib/sizing/measurements";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * GUESS (women, men, kids), transcribed from the brand's own size chart page.
 *
 *   https://www.guess.com/en-us/size-charts.html
 *
 * Captured in a real browser on 2026-12-04. Every table has IN and CM tabs; the CM values are stored
 * as printed. Where the CM cell is a visible printing fault (a value that repeats the previous size
 * or is cut short, e.g. "79 - 8"), the cell is withheld (null) rather than corrected. Shoe foot
 * lengths are printed in whole cm only, so the inch row is converted instead (x 2.54).
 */

const BRAND = "guess";
const SOURCE_URL = "https://www.guess.com/en-us/size-charts.html";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-US",
  evidenceLocator: "Guides & size charts page, CM tab (capture sha256 prefix a77289ca36586236)",
};

type B = [number | null, number | null] | null;
const b = (...cells: B[]): SeedBound[] => cells;
const inchCm = (...inches: number[]): SeedBound[] => inches.map((v) => [Math.round(v * 25.4) / 10, Math.round(v * 25.4) / 10]);
const only = (dept: PersonaDepartmentId, category: "top" | "bottom" | "full-body" | "outerwear" | "footwear", ...keep: string[]) =>
  leafKeysFor(dept, category).filter((leaf) => keep.includes(leaf.split(":")[2]));
const except = (dept: PersonaDepartmentId, category: "top" | "bottom" | "full-body" | "outerwear" | "footwear", ...drop: string[]) =>
  leafKeysFor(dept, category).filter((leaf) => !drop.includes(leaf.split(":")[2]));

const base = (sourceTableId: string, title: string, audience: Audience) => ({
  brandKey: BRAND,
  sourceTableId,
  title,
  url: SOURCE_URL,
  audience,
  verification: VERIFIED,
});

const W_ALPHA = ["XS", "S", "M", "L", "XL", "XXL"];
const W_NUM = ["0", "2", "4", "6", "8", "10", "12"];
const W_NUM_BOUNDS = {
  chest: b([85, 86], [88, 89], [90, 93], [94, 97], [98, 100], [102, 104], [105, 108]),
  waist: b([64, 65], [66, 67], [69, 71], [72, 75], [76, 79], [80, 83], [84, 86]),
  hip: b([90, 91], [93, 94], [95, 98], [99, 102], [103, 105], [107, 109], [110, 113]),
};
const W_ALPHA_BOUNDS = {
  chest: b([85, 89], [90, 94], [95, 99], [100, 107], [108, 113], [114, 114]),
  waist: b([64, 67], [69, 72], [74, 77], [79, 85], [86, 90], [91, 91]),
  hip: b([90, 94], [95, 99], [100, 107], [108, 112], [113, 118], [119, 119]),
};

const W_TOP_LEAVES = except("women", "top", "bra", "swim-top");
const W_BOTTOM_LEAVES = only("women", "bottom", "trouser", "skirt", "short", "legging", "sleep-bottom");
const W_SWIM = [...only("women", "top", "swim-top"), ...only("women", "bottom", "swim-bottom"), ...only("women", "full-body", "swimsuit")];
const W_DRESS = except("women", "full-body", "swimsuit");

const TABLES: OfficialTable[] = [
  // ------------------------------------------------------------ women
  {
    ...base("women-dresses-alpha", "Women - Dresses & jumpsuits (Alpha)", "womens"),
    sizes: W_ALPHA,
    bounds: {
      chest: b([84, 89], [89, 94], [94, 99], [99, 107], [109, 112], [114, 114]),
      waist: b([64, 66], [69, 71], [74, 76], [79, 84], [86, 89], [91, 91]),
    },
    points: true,
    scopes: [{ group: "dresses", variant: "Women Dresses (Alpha)", leaves: W_DRESS }],
    notes: ["The Hip row prints five values for six sizes (it appears shifted by one), so hip is not stored for this table."],
  },
  {
    ...base("women-dresses-numeric", "Women - Dresses & jumpsuits (Numeric)", "womens"),
    sizes: W_NUM,
    bounds: W_NUM_BOUNDS,
    scopes: [{ group: "dresses", variant: "Women Dresses (Numeric)", leaves: W_DRESS }],
    notes: ["Sizes are US numeric."],
  },
  {
    ...base("women-tops-jackets-alpha", "Women - Tops & jackets (Alpha)", "womens"),
    sizes: W_ALPHA,
    bounds: { ...W_ALPHA_BOUNDS, chest: b([85, 89], null, [95, 99], [100, 107], [108, 113], [114, 114]) },
    points: true,
    scopes: [
      { group: "tops", variant: "Women Tops (Alpha)", leaves: W_TOP_LEAVES },
      { group: "outerwear", variant: "Women Jackets (Alpha)", leaves: leafKeysFor("women", "outerwear") },
    ],
    notes: ["S bust is printed 85-89 cm, the same as XS (the inch tab prints 35.5-37 in); the cell is withheld."],
  },
  {
    ...base("women-tops-jackets-numeric", "Women - Tops & jackets (Numeric)", "womens"),
    sizes: W_NUM,
    bounds: W_NUM_BOUNDS,
    scopes: [
      { group: "tops", variant: "Women Tops (Numeric)", leaves: W_TOP_LEAVES },
      { group: "outerwear", variant: "Women Jackets (Numeric)", leaves: leafKeysFor("women", "outerwear") },
    ],
  },
  {
    ...base("women-bottoms-alpha", "Women - Bottoms (Alpha)", "womens"),
    sizes: W_ALPHA,
    bounds: { waist: b([64, 67], [69, 72], [74, 77], null, [86, 90], [91, 91]), hip: W_ALPHA_BOUNDS.hip },
    points: true,
    scopes: [{ group: "bottoms", variant: "Women Bottoms (Alpha)", leaves: W_BOTTOM_LEAVES }],
    notes: ["L waist is printed '79 - 8' cm (cut short; the inch tab prints 31-33.5 in); the cell is withheld."],
  },
  {
    ...base("women-bottoms-numeric", "Women - Bottoms (Numeric)", "womens"),
    sizes: W_NUM,
    bounds: { waist: W_NUM_BOUNDS.waist, hip: W_NUM_BOUNDS.hip },
    scopes: [{ group: "bottoms", variant: "Women Bottoms (Numeric)", leaves: W_BOTTOM_LEAVES }],
  },
  {
    ...base("women-denim", "Women - Denim", "womens"),
    sizes: ["23", "24", "25", "26", "27", "28", "29", "30", "31", "32"],
    bounds: {
      waist: b([58, 60], [61, 62], [64, 65], [66, 67], [69, 70], [71, 72], [74, 75], [76, 79], [80, 83], [84, 85]),
      hip: b([85, 86], [88, 89], [90, 91], [93, 94], [95, 97], [98, 99], [100, 102], [103, 105], [107, 109], [110, 112]),
    },
    scopes: [{ group: "bottoms", variant: "Women Denim", leaves: only("women", "bottom", "jean") }],
    notes: ["Sizes are the waist size. The table names an inseam measurement but prints no inseam values."],
  },
  {
    ...base("women-swim-alpha", "Women - Lingerie & swim (Alpha)", "womens"),
    sizes: W_ALPHA,
    bounds: W_ALPHA_BOUNDS,
    points: true,
    scopes: [
      { group: "tops", variant: "Women Swim (Alpha)", leaves: only("women", "top", "swim-top") },
      { group: "bottoms", variant: "Women Swim (Alpha)", leaves: only("women", "bottom", "swim-bottom") },
      { group: "dresses", variant: "Women Swim (Alpha)", leaves: only("women", "full-body", "swimsuit") },
    ],
    notes: ["Stored for swimwear only; lingerie is not carried (Persona has no lingerie)."],
  },
  {
    ...base("women-swim-numeric", "Women - Lingerie & swim (Numeric)", "womens"),
    sizes: W_NUM,
    bounds: W_NUM_BOUNDS,
    scopes: [
      { group: "tops", variant: "Women Swim (Numeric)", leaves: only("women", "top", "swim-top") },
      { group: "bottoms", variant: "Women Swim (Numeric)", leaves: only("women", "bottom", "swim-bottom") },
      { group: "dresses", variant: "Women Swim (Numeric)", leaves: only("women", "full-body", "swimsuit") },
    ],
  },
  {
    ...base("women-shoes", "Women - Shoes", "womens"),
    sizes: ["5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11"],
    bounds: { foot_length: inchCm(8.6, 8.8, 9, 9.1, 9.3, 9.5, 9.6, 9.8, 10, 10.1, 10.3, 10.5, 10.6) },
    points: true,
    scopes: [{ group: "footwear", variant: "Women Shoes", leaves: except("women", "footwear", "sock") }],
    notes: [
      "Sizes are US. The EU row stops at 41 (US 10) and leaves 10.5 and 11 blank, so EU is not stored as an alias.",
      "Foot length: the CM tab rounds to whole cm (22, 22, 23 ...); the inch row (8.6 ... 10.6 in) is converted at x 2.54 instead.",
    ],
  },
  // ------------------------------------------------------------ men
  {
    ...base("men-shirts-jackets", "Men - Shirts & jackets", "mens"),
    sizes: ["XS", "S", "M", "L", "XL", "XXL", "XXXL"],
    bounds: {
      chest: b([86, 91], [97, 97], [102, 107], [112, 112], [117, 117], [119, 124], [127, 130]),
      neck: b([33, 34], [36, 37], [38, 39], [41, 42], [43, 44], [46, 46], [48, 48]),
      shoulder: b([43, 43], [44, 44], [44, 46], [47, 48], [49, 49], [51, 51], [51, 51]),
      sleeve: b([84, 86], [88, 88], [90, 90], [91, 91], [93, 94], [95, 95], [97, 97]),
    },
    points: true,
    scopes: [
      { group: "tops", variant: "Men Tops", leaves: leafKeysFor("men", "top") },
      { group: "outerwear", variant: "Men Jackets", leaves: leafKeysFor("men", "outerwear") },
    ],
    notes: ["Sleeve is measured from the centre back of the neck to the wrist (the page's instruction)."],
  },
  ...(["denim", "bottoms"] as const).flatMap((kind): OfficialTable[] => {
    const leaves = kind === "denim" ? only("men", "bottom", "jean") : except("men", "bottom", "jean");
    const name = kind === "denim" ? "Men Denim" : "Men Bottoms";
    return [
      {
        ...base(`men-${kind}-alpha`, `Men - ${kind === "denim" ? "Denim" : "Bottoms"} (Alpha)`, "mens"),
        sizes: ["XS", "S", "M", "L", "XL", "XXL"],
        bounds: {
          waist: b([71, 75], [76, 80], [81, 88], [89, 93], [94, 98], [99, 105]),
          hip: b([89, 93], [94, 98], [99, 105], [107, 110], [112, 116], [117, 121]),
        },
        scopes: [{ group: "bottoms", variant: `${name} (Alpha)`, leaves }],
      },
      {
        ...base(`men-${kind}-numeric`, `Men - ${kind === "denim" ? "Denim" : "Bottoms"} (Numeric)`, "mens"),
        sizes: ["28", "29", "30", "31", "32", "33", "34", "36", "38", "40", "42"],
        bounds: {
          waist: b([71, 72], [74, 75], [76, 77], [79, 80], [81, 83], [84, 85], [86, 90], [91, 95], [97, 100], [102, 105], [107, 107]),
          hip: b([89, 90], [91, 93], [94, 95], [97, 98], [99, 100], [102, 103], [104, 108], [109, 113], [114, 118], [119, 123], [126, 126]),
        },
        points: true,
        scopes: [{ group: "bottoms", variant: `${name} (Numeric)`, leaves }],
        notes: ["Sizes are the waist size. Denim and Bottoms print the same values."],
      },
    ];
  }),
  {
    ...base("men-shoes", "Men - Shoes", "mens"),
    sizes: ["7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "13"],
    aliases: { eu: ["40", "41", "41.5", "42", "42.5", "43", "43.5", "44", "44.5", "45", "46"] },
    bounds: { foot_length: inchCm(10.5, 10.8, 10.9, 11, 11.2, 11.3, 11.4, 11.5, 11.7, 11.8, 12.1) },
    points: true,
    scopes: [{ group: "footwear", variant: "Men Shoes", leaves: except("men", "footwear", "sock") }],
    notes: ["Sizes are US with EU as printed. Foot length is the inch row converted at x 2.54 (the CM tab rounds to whole cm)."],
  },
  // ------------------------------------------------------------ kids
  ...(["kids-girls", "kids-boys"] as const).flatMap((dept): OfficialTable[] => {
    const girls = dept === "kids-girls";
    const scopes = (suffix: string) => [
      { group: "tops" as const, variant: `${girls ? "Girls" : "Boys"} Tops${suffix}`, leaves: except(dept, "top", "bra") },
      { group: "bottoms" as const, variant: `${girls ? "Girls" : "Boys"} Bottoms${suffix}`, leaves: leafKeysFor(dept, "bottom") },
      { group: "dresses" as const, variant: `${girls ? "Girls" : "Boys"} Full-body${suffix}`, leaves: leafKeysFor(dept, "full-body") },
      { group: "outerwear" as const, variant: `${girls ? "Girls" : "Boys"} Outerwear${suffix}`, leaves: leafKeysFor(dept, "outerwear") },
    ];
    return [
      {
        ...base(girls ? "little-girl" : "little-boy", girls ? "Little girl (2 - 7)" : "Little boy", girls ? "girls" : "boys"),
        sizes: ["2", "3", "4", "5", "6", "6X/7"],
        bounds: {
          height: b([88, 97], [97, 104], [104, 112], [112, 118], [118, 122], [122, 124]),
          chest: b([50, 52], [52, 54], [54, 56], [56, 58], [58, 60], [60, 62]),
          hip: b([55, 56], [56, 59], [59, 61], [61, 63], [63, 65], [65, 67]),
        },
        scopes: scopes(" (2-7)"),
        notes: girls ? [] : ["The boys' table is headed 'Little boy (7 - 16)' but prints sizes 2-6X/7, the same values as 'Little girl (2 - 7)'."],
      },
      {
        ...base(girls ? "big-girl" : "big-boy", girls ? "Big girl (7 - 16)" : "Big boy (7 - 16)", girls ? "girls" : "boys"),
        sizes: ["7", "8", "10", "12", "14", "16"],
        bounds: girls
          ? {
              height: b([122, 124], [124, 135], [135, 146], [146, 157], [157, 166], [166, null]),
              chest: b([60, 62], [62, 66], [66, 71], [71, 78], [78, 84], [84, 88]),
              hip: b([65, 67], [67, 72], [72, 79], null, [85, 90], [90, 94]),
            }
          : {
              height: b([122, 124], [124, 135], [135, 146], [146, 157], [157, 166], [165, null]),
              chest: b([60, 62], [62, 68], [68, 72], [72, 78], [78, 85], [85, 90]),
              hip: b([65, 67], [67, 70], [70, 74], [74, 81], [81, 88], [88, 92]),
            },
        scopes: scopes(" (7-16)"),
        notes: girls
          ? ["16 height is printed 'Over 166'. 12 hip is printed '79 - 8' cm (cut short; inch tab 31-33.5 in); the cell is withheld."]
          : ["16 height is printed 'Over 165'. 8 height prints a stray '/span>' after 124 - 135, read as 124-135."],
      },
    ];
  }),
  {
    ...base("baby", "Baby (0 - 24M)", "kids"),
    sizes: ["0/3M", "3/6M", "6/9M", "12M", "18M", "24M"],
    aliases: { age: ["0 - 3 mo", "3 - 6 mo", "6 - 9 mo", "9 - 12 mo", "12 - 18 mo", "18 - 24 mo"] },
    bounds: { height: b([null, 60], [60, 62], [62, 67], [67, 76], [76, 88], [88, 97]) },
    scopes: [
      { group: "tops", variant: "Baby Tops", leaves: leafKeysFor("kids-unisex", "top") },
      { group: "bottoms", variant: "Baby Bottoms", leaves: leafKeysFor("kids-unisex", "bottom") },
      { group: "dresses", variant: "Baby Full-body", leaves: leafKeysFor("kids-unisex", "full-body") },
      { group: "outerwear", variant: "Baby Outerwear", leaves: leafKeysFor("kids-unisex", "outerwear") },
    ],
    notes: ["Height is the only body measurement (0/3M is printed 'up to 60'); weight is printed but is not a chart measurement."],
  },
];

const unmodelled = (sourceTableId: string, sourceTitle: string, audience: Audience, sizingCategory: SizingGroup, reason: string) => ({
  sourceTableId,
  sourceTitle,
  sourceUrl: SOURCE_URL,
  audience,
  sizingCategory,
  applicability: {},
  decidingMeasurements: [],
  coversLeaves: [],
  expectedLabels: {},
  verification: VERIFIED,
  state: "unsupported" as const,
  reason,
});
const MARCIANO = "Marciano is GUESS's separate premium label; its tables are kept for a Marciano brand seed and not applied to GUESS products.";

export const GUESS: BrandSeed = {
  brandKey: BRAND,
  brandName: "GUESS",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "The page is split into women, men and kids; no unisex table." }],
    gaps: [
      { leaves: ["women:top:bra", "kids-girls:top:bra"], reason: "Lingerie is not carried by Persona; no bra table is stored." },
      { leaves: only("women", "footwear", "sock"), reason: "No sock table is published on the size chart page." },
      { leaves: [...only("men", "footwear", "sock")], reason: "No sock table is published on the size chart page." },
      { leaves: [...leafKeysFor("men", "full-body")], reason: "No suit, jumpsuit or set table for men." },
      { leaves: [...leafKeysFor("kids-girls", "footwear"), ...leafKeysFor("kids-boys", "footwear"), ...leafKeysFor("kids-unisex", "footwear")], reason: "No kids shoe table is published on the size chart page." },
    ],
  },
  unmodelledTables: [
    unmodelled("women-belts", "Women - Belts", "womens", "bottoms", "Belt lengths; accessories are not Persona leaves."),
    unmodelled("men-belts", "Men - Belts", "mens", "bottoms", "Belt lengths; accessories are not Persona leaves."),
    unmodelled("marciano-apparel", "Marciano Apparel", "womens", "tops", MARCIANO),
    unmodelled("marciano-denim", "Marciano Denim Jeans", "womens", "bottoms", MARCIANO),
    unmodelled("marciano-shoes", "Marciano Shoes", "womens", "footwear", `${MARCIANO} The table is a US/EU conversion with no foot length.`),
    unmodelled("marciano-belts", "Marciano Belts", "womens", "bottoms", MARCIANO),
    unmodelled("marciano-men-jackets", "Men's Marciano Jackets - European Sizes", "mens", "outerwear", MARCIANO),
    unmodelled("marciano-men-shirts", "Men's Marciano Shirts - European Sizes", "mens", "tops", MARCIANO),
    unmodelled("marciano-men-sweaters", "Men's Marciano Sweaters - European Sizes", "mens", "tops", MARCIANO),
    unmodelled("marciano-men-pants", "Men's Marciano Pants - European Sizes", "mens", "bottoms", MARCIANO),
  ],
  sourcesChecked: [
    { url: SOURCE_URL, result: "Women (dresses, denim, tops & jackets, bottoms, lingerie & swim, shoes, belts), men (denim, shirts & jackets, bottoms, shoes, belts), kids (big/little girl and boy, baby), Marciano tables." },
    { url: "https://www.guess.com/en-us/size-chart", result: "Page not found." },
  ],
};
