import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Koton (Turkish fashion: women, men, teen, kids, baby), transcribed from the brand's own size tables.
 *
 *   https://www.koton.com/leopar-elbise-sifon-mini-kruvaze-yaka-uzun-balon-kollu-gipeli-ekru-desenli-3941839/
 *
 * Every koton.com product page carries the same "Beden Tablosu" modal (.js-size-tables-modal), with
 * department tabs (Kadın, Genç, Erkek, Kız Çocuk, Erkek Çocuk, Bebek, Büyük Beden) and category tabs.
 * Each pane is one image from Koton's CMS (ktnimg2.mncdn.com/cms/2026/04/13/...). The modal HTML
 * (sha256 prefix 4c00d188b890985e) and all 27 images were captured on 2026-12-05 and read; image hashes
 * are cited per table. The modal states: "Kumaştan dolayı ölçülerde ±2 cm sapma olabilir. Standart
 * bedenler, Koton mağazasının beden ölçülerini yansıtır, ürünün tam boyutlarını değildir." (body sizes,
 * ±2 cm for fabric). Values are CM; decimal commas are read as points.
 *
 * The koton.com size-guide pages (/beden-tablosu/, /beden-tablosu-kadin/, /erkek-beden-tablosu/ ...)
 * are SEO prose with approximate ("civarında") and self-contradicting values, so they are not used.
 */

const BRAND = "koton";
const SOURCE_URL = "https://www.koton.com/leopar-elbise-sifon-mini-kruvaze-yaka-uzun-balon-kollu-gipeli-ekru-desenli-3941839/";
const verified = (pane: string, sha: string) => ({
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "tr-TR",
  evidenceLocator: `Product page 'Beden Tablosu' modal > ${pane} (image sha256 prefix ${sha}; modal HTML 4c00d188b890985e)`,
});
const s = (a: number, b: number): SeedBound => [a, b];
const ALPHA = ["XXS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"];
const W_EU = ["32", "34", "36", "38", "40", "42", "44", "46", "48"];
const M_TOP_EU = ["44", "46", "48", "50", "52", "54", "56", "58", "60"];
const M_BOTTOM_EU = ["36", "38", "40", "42", "44", "46", "48", "50", "52"];

const leaves = (dept: PersonaDepartmentId, category: "top" | "bottom" | "full-body" | "outerwear", keep: string[]) =>
  leafKeysFor(dept, category).filter((leaf) => keep.includes(leaf.split(":")[2]!));

const W_TOPS = leaves("women", "top", ["t-shirt", "shirt", "knit", "hoodie", "activewear-top"]);
const W_BOTTOMS = leaves("women", "bottom", ["trouser", "jean", "skirt", "short", "legging"]);
const W_DRESSES = leaves("women", "full-body", ["dress", "jumpsuit", "kaftan", "set"]);
const M_TOPS = leaves("men", "top", ["t-shirt", "polo-shirt", "shirt", "knit", "hoodie", "activewear-top"]);
const M_BOTTOMS = leaves("men", "bottom", ["trouser", "jean", "short", "activewear-bottom"]);

const PLUS_NOTE =
  "The 'Büyük Beden' (plus) tab repeats the L-4XL rows of this table with the same values, so it is not stored separately.";

const tables: OfficialTable[] = [
  // ---------------- Women ----------------
  {
    brandKey: BRAND,
    sourceTableId: "kadin-ust-giyim",
    title: "Kadın Üst Giyim",
    url: SOURCE_URL,
    audience: "womens",
    verification: verified("Kadın > Üst Giyim", "cf910f463a84dc97"),
    sizes: ALPHA,
    aliases: { eu: W_EU },
    bounds: {
      neck: exact([31, 32, 33, 34, 35, 36, 37, 38, 39]),
      chest: exact([78, 82, 86, 90, 96, 102, 108, 114, 120]),
      waist: exact([60, 64, 68, 72, 78, 84, 90, 96, 102]),
    },
    points: true,
    scopes: [
      { group: "tops", variant: "Women Tops", leaves: W_TOPS },
      { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
    ],
    notes: ["Labels print as 'XXS/32' ... '4XL/48' (alpha/TR-EU); the number is stored as the eu alias.", PLUS_NOTE, "The 'Genç' (teen) Üst Giyim tab shows the same image."],
  },
  {
    brandKey: BRAND,
    sourceTableId: "kadin-elbise",
    title: "Kadın Elbise",
    url: SOURCE_URL,
    audience: "womens",
    verification: verified("Kadın > Elbise", "49b8ae301360576c"),
    sizes: ALPHA,
    aliases: { eu: W_EU },
    bounds: {
      chest: exact([78, 82, 86, 90, 96, 102, 108, 114, 120]),
      waist: exact([60, 64, 68, 72, 78, 84, 90, 96, 102]),
      hip: exact([86, 90, 94, 98, 104, 110, 116, 122, 128]),
    },
    points: true,
    scopes: [{ group: "dresses", variant: "Women Dresses", leaves: W_DRESSES }],
    notes: [
      "The table also prints Boyun (neck 31-39), which is not stored on a full-body chart.",
      "The 'Genç' Elbise tab (image 71c689cb428d994b) prints the same values.",
    ],
  },
  {
    brandKey: BRAND,
    sourceTableId: "kadin-mayo",
    title: "Kadın Mayo",
    url: SOURCE_URL,
    audience: "womens",
    verification: verified("Kadın > Mayo", "d54108482bdda212"),
    sizes: ALPHA.slice(0, 8),
    aliases: { eu: W_EU.slice(0, 8) },
    bounds: {
      chest: [s(77, 80), s(81, 84), s(85, 88), s(89, 92), s(93, 96), s(97, 102), s(103, 109), s(109, 114)],
      waist: [s(61, 64), s(65, 68), s(69, 72), s(73, 75), s(76, 80), s(81, 85), s(86, 90), s(91, 95)],
      hip: [s(86, 88), s(90, 93), s(94, 97), s(98, 101), s(102, 105), s(106, 110), s(111, 115), s(116, 120)],
    },
    scopes: [
      { group: "tops", variant: "Women Swim Tops", leaves: leaves("women", "top", ["swim-top"]) },
      { group: "bottoms", variant: "Women Swim Bottoms", leaves: leaves("women", "bottom", ["swim-bottom"]) },
      { group: "dresses", variant: "Women Swimsuits", leaves: leaves("women", "full-body", ["swimsuit"]) },
    ],
    notes: ["Ranges as printed (XXS/32 to 3XL/46)."],
  },
  {
    brandKey: BRAND,
    sourceTableId: "kadin-alt-giyim",
    title: "Kadın Alt Giyim",
    url: SOURCE_URL,
    audience: "womens",
    verification: verified("Kadın > Alt Giyim", "bfd1cfacb8c8ec3f"),
    sizes: ALPHA,
    aliases: { eu: W_EU },
    bounds: {
      waist: exact([60, 64, 68, 72, 78, 84, 90, 96, 102]),
      hip: exact([86, 90, 94, 98, 104, 110, 116, 122, 128]),
      inseam: exact([75, 75, 75, 75, 75, 75, 75, 75, 75]),
    },
    points: true,
    scopes: [{ group: "bottoms", variant: "Women Bottoms", leaves: W_BOTTOMS }],
    notes: ["İç Boy (inseam) is 75 for every size.", PLUS_NOTE, "The 'Genç' Alt Giyim tab shows the same image."],
  },
  {
    brandKey: BRAND,
    sourceTableId: "kadin-denim-alt",
    title: "Kadın Denim Alt",
    url: SOURCE_URL,
    audience: "womens",
    verification: verified("Kadın > Denim Alt", "19cc4aa14cb2ad03"),
    sizes: ["25", "26", "27", "28", "29", "30", "31", "32", "33"],
    bounds: {
      waist: exact([60, 64, 68, 72, 76, 82, 88, 94, 100]),
      hip: exact([87, 91, 95, 99, 103, 107, 113, 119, 125]),
    },
    points: true,
    scopes: [{ group: "bottoms", variant: "Women Jeans", leaves: leaves("women", "bottom", ["jean"]) }],
    notes: [
      "Sizes are the waist number. 'Bacak Boy 30 / 32 / 34' columns give the inseam of each length option (76 / 81 / 86 cm) and are the same for every waist, so they are noted here, not stored per size.",
    ],
  },
  {
    brandKey: BRAND,
    sourceTableId: "kadin-denim-ust",
    title: "Kadın Denim Üst",
    url: SOURCE_URL,
    audience: "womens",
    verification: verified("Kadın > Denim Üst", "be5bdb9f64be475c"),
    sizes: ALPHA,
    aliases: { eu: W_EU },
    bounds: {
      neck: exact([31, 32, 33, 34, 35, 36, 37, 38, 39]),
      chest: exact([78, 82, 86, 90, 94, 100, 106, 112, 118]),
      waist: exact([58, 62, 66, 70, 74, 78, 84, 90, 96]),
      hip: exact([86, 90, 94, 98, 102, 108, 114, 120, 126]),
    },
    points: true,
    applicability: { productLine: "Denim" },
    scopes: [
      { group: "tops", variant: "Women Denim Tops", leaves: W_TOPS },
      { group: "outerwear", variant: "Women Denim Outerwear", leaves: leafKeysFor("women", "outerwear") },
    ],
    notes: ["Denim tops and jackets. The table prints the 2XL label as 'XXL/44'."],
  },
  {
    brandKey: BRAND,
    sourceTableId: "genc-denim-ust",
    title: "Genç Denim Üst",
    url: SOURCE_URL,
    audience: "womens",
    verification: verified("Genç > Denim Üst", "9cb140ff37b524bd"),
    sizes: ALPHA,
    aliases: { eu: W_EU },
    bounds: {
      neck: exact([31, 32, 33, 34, 35, 36, 37, 38, 39]),
      chest: exact([78, 82, 86, 90, 94, 100, 106, 112, 118]),
      waist: exact([60, 64, 68, 72, 76, 82, 88, 94, 100]),
      hip: exact([86, 90, 94, 98, 102, 108, 114, 120, 126]),
    },
    points: true,
    applicability: { productLine: "Genç Denim" },
    scopes: [
      { group: "tops", variant: "Teen Denim Tops", leaves: W_TOPS },
      { group: "outerwear", variant: "Teen Denim Outerwear", leaves: leafKeysFor("women", "outerwear") },
    ],
    notes: [
      "Koton's 'Genç' (teen/young) line. Its Üst Giyim, Alt Giyim and Elbise tabs repeat the women's tables; only Denim Üst differs (waist from L up). The Genç 'Denim Alt' tab has no image.",
    ],
  },
  // ---------------- Men ----------------
  {
    brandKey: BRAND,
    sourceTableId: "erkek-ust-giyim",
    title: "Erkek Üst Giyim",
    url: SOURCE_URL,
    audience: "mens",
    verification: verified("Erkek > Üst Giyim", "0788e2efaca86510"),
    sizes: ALPHA,
    aliases: { eu: M_TOP_EU },
    bounds: {
      neck: exact([34.5, 36, 37.5, 39, 40.5, 42, 43.5, 45, 46.5]),
      chest: exact([88, 92, 96, 100, 104, 108, 112, 116, 120]),
      waist: exact([73, 77, 81, 85, 89, 93, 97, 101, 105]),
    },
    points: true,
    scopes: [
      { group: "tops", variant: "Men Tops", leaves: M_TOPS },
      { group: "outerwear", variant: "Men Outerwear", leaves: leafKeysFor("men", "outerwear") },
    ],
    notes: ["Labels print as 'XXS/44' ... '4XL/60'.", PLUS_NOTE],
  },
  {
    brandKey: BRAND,
    sourceTableId: "erkek-alt-giyim",
    title: "Erkek Alt Giyim",
    url: SOURCE_URL,
    audience: "mens",
    verification: verified("Erkek > Alt Giyim", "5f809c9ccfc138d1"),
    sizes: ALPHA,
    aliases: { eu: M_BOTTOM_EU },
    bounds: {
      waist: exact([73, 77, 81, 85, 89, 93, 97, 101, 105]),
      hip: exact([90, 94, 98, 102, 106, 110, 114, 118, 122]),
      inseam: exact([80, 80, 80, 80, 80, 80, 80, 80, 80]),
    },
    points: true,
    scopes: [{ group: "bottoms", variant: "Men Bottoms", leaves: M_BOTTOMS }],
    notes: ["Labels print as 'XXS/36' ... '4XL/52'. İç Boy (inseam) is 80 for every size.", PLUS_NOTE],
  },
  {
    brandKey: BRAND,
    sourceTableId: "erkek-denim-alt",
    title: "Erkek Denim Alt",
    url: SOURCE_URL,
    audience: "mens",
    verification: verified("Erkek > Denim Alt", "7ad09a236d1de862"),
    sizes: ["29", "30", "31", "32", "33", "34", "36", "38", "40"],
    bounds: {
      waist: exact([79, 81, 83, 85, 87, 89, 93, 97, 101]),
      hip: exact([96, 98, 100, 102, 104, 106, 110, 114, 118]),
    },
    points: true,
    scopes: [{ group: "bottoms", variant: "Men Jeans", leaves: leaves("men", "bottom", ["jean"]) }],
    notes: [
      "Sizes are the waist number. 'Bacak Boy 30 / 32 / 34' give the inseam of each length option (76 / 81 / 86 cm), the same for every waist; not stored per size.",
    ],
  },
  {
    brandKey: BRAND,
    sourceTableId: "erkek-denim-ust",
    title: "Erkek Denim Üst",
    url: SOURCE_URL,
    audience: "mens",
    verification: verified("Erkek > Denim Üst", "7fe8aeb261d1fc02"),
    sizes: ALPHA,
    aliases: { eu: M_TOP_EU },
    bounds: {
      neck: [s(34.5, 34.5), s(36, 36), s(37.5, 37.5), s(39, 39), s(40.5, 40.5), s(43.5, 43.5), null, s(45, 45), s(46.5, 46.5)],
      chest: exact([88, 92, 96, 100, 104, 108, 112, 116, 120]),
      waist: exact([70, 74, 78, 82, 86, 90, 94, 98, 102]),
    },
    points: true,
    applicability: { productLine: "Denim" },
    scopes: [
      { group: "tops", variant: "Men Denim Tops", leaves: M_TOPS },
      { group: "outerwear", variant: "Men Denim Outerwear", leaves: leafKeysFor("men", "outerwear") },
    ],
    notes: ["The 2XL neck prints '45-46', above 3XL's 45; the cell is withheld rather than guessed."],
  },
];

// ---------------- Kids and baby ----------------
const KIDS_SIZES = ["6-7Y", "7-8Y", "9-10Y", "11-12Y", "13-14Y"];
const KIDS_AGE = ["6-7 years", "7-8 years", "9-10 years", "11-12 years", "13-14 years"];
const KIDS_HEIGHT = [s(116, 122), s(122, 128), s(134, 140), s(146, 152), s(158, 164)];
const KIDS_TOP_BOUNDS = {
  height: KIDS_HEIGHT,
  neck: exact([28, 29, 31, 33, 35]),
  chest: [s(63, 65), s(65, 67), s(69, 72), s(75, 78), s(81, 84)],
  waist: [s(58, 60), s(60, 62), s(64, 67), s(70, 73), s(76, 79)],
};
const kidsTops = (dept: "kids-girls" | "kids-boys"): OfficialTable => ({
  brandKey: BRAND,
  sourceTableId: `${dept === "kids-girls" ? "kiz" : "erkek"}-cocuk-ust-giyim`,
  title: `${dept === "kids-girls" ? "Kız" : "Erkek"} Çocuk Üst Giyim`,
  url: SOURCE_URL,
  audience: dept === "kids-girls" ? "girls" : "boys",
  verification: verified(`${dept === "kids-girls" ? "Kız" : "Erkek"} Çocuk > Üst Giyim`, "18d615432384d1e4"),
  sizes: KIDS_SIZES,
  aliases: { age: KIDS_AGE },
  bounds: KIDS_TOP_BOUNDS,
  points: true,
  scopes: [
    { group: "tops", variant: `${dept === "kids-girls" ? "Girls" : "Boys"} Tops`, leaves: leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra")) },
    { group: "outerwear", variant: `${dept === "kids-girls" ? "Girls" : "Boys"} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
  ],
  notes: ["Labels print as '6-7 Y (116-122 cm)'; the height range is stored as height. Girls and boys Üst Giyim tabs show the same image."],
});

const tablesKids: OfficialTable[] = [
  kidsTops("kids-girls"),
  kidsTops("kids-boys"),
  {
    brandKey: BRAND,
    sourceTableId: "kiz-cocuk-alt-giyim",
    title: "Kız Çocuk Alt Giyim",
    url: SOURCE_URL,
    audience: "girls",
    verification: verified("Kız Çocuk > Alt Giyim", "18d615432384d1e4"),
    sizes: KIDS_SIZES,
    aliases: { age: KIDS_AGE },
    bounds: { height: KIDS_HEIGHT, waist: KIDS_TOP_BOUNDS.waist },
    points: true,
    scopes: [{ group: "bottoms", variant: "Girls Bottoms", leaves: leafKeysFor("kids-girls", "bottom") }],
    notes: [
      "Koton's girls Alt Giyim tab shows the same image as its Üst Giyim tab (neck/chest/waist, no hip or inseam); only height and waist, which apply to bottoms, are stored.",
    ],
  },
  {
    brandKey: BRAND,
    sourceTableId: "erkek-cocuk-alt-giyim",
    title: "Erkek Çocuk Alt Giyim",
    url: SOURCE_URL,
    audience: "boys",
    verification: verified("Erkek Çocuk > Alt Giyim", "cedab592124caef8"),
    sizes: KIDS_SIZES,
    aliases: { age: KIDS_AGE },
    bounds: {
      height: KIDS_HEIGHT,
      waist: [s(58, 60), s(60, 62), s(64, 67), s(70, 73), s(76, 79)],
      hip: [s(66, 68), s(68, 70), s(72, 75), s(78, 81), s(84, 87)],
      inseam: exact([54, 57, 62, 69, 76]),
    },
    points: true,
    scopes: [{ group: "bottoms", variant: "Boys Bottoms", leaves: leafKeysFor("kids-boys", "bottom") }],
    notes: ["Labels print as '6-7Y (116-122 cm)'."],
  },
  ...(["kids-girls", "kids-boys", "kids-unisex"] as const).map(
    (dept): OfficialTable => ({
      brandKey: BRAND,
      sourceTableId: `bebek-ust-alt-giyim-${dept}`,
      title: "Bebek Üst/Alt Giyim",
      url: SOURCE_URL,
      audience: dept === "kids-girls" ? "girls" : dept === "kids-boys" ? "boys" : "kids",
      verification: verified("Bebek > Üst/Alt Giyim", "5ec89f3272449328"),
      sizes: ["9-12M", "12-18M", "18-24M", "24-36M", "3-4Y", "4-5Y", "5-6Y"],
      aliases: { age: ["9-12 months", "12-18 months", "18-24 months", "24-36 months", "3-4 years", "4-5 years", "5-6 years"] },
      bounds: {
        height: [s(74, 80), s(80, 86), s(86, 92), s(92, 98), s(98, 104), s(104, 110), s(104, 110)],
        neck: exact([24, 24.5, 25, 25.5, 26, 26.5, 27]),
        chest: [s(49, 51), s(51, 53), s(53, 55), s(55, 57), s(57, 59), s(59, 61), s(61, 63)],
        waist: [s(49, 50), s(50, 51), s(51, 52), s(52, 53), s(53, 54), s(54, 56), s(56, 58)],
        hip: [s(52, 54), s(54, 56), s(56, 58), s(58, 60), s(60, 62), s(62, 64), s(64, 66)],
        inseam: exact([31, 34.5, 38, 41.5, 45, 49, 51]),
      },
      points: true,
      scopes: [
        { group: "tops", variant: `Baby Tops (${dept})`, leaves: leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra")) },
        { group: "bottoms", variant: `Baby Bottoms (${dept})`, leaves: leafKeysFor(dept, "bottom") },
        { group: "dresses", variant: `Baby Full-body (${dept})`, leaves: leafKeysFor(dept, "full-body") },
        { group: "outerwear", variant: `Baby Outerwear (${dept})`, leaves: leafKeysFor(dept, "outerwear") },
      ],
      notes: [
        "One baby table for tops and bottoms ('Üst/Alt Giyim'); labels print as '9-12 Ay (74-80 cm)' ... '5-6 Y (104-110 cm)'. 4-5 Y and 5-6 Y both print 104-110 cm; stored as printed.",
        "Stored once per kids department so audience and leaves agree.",
      ],
    }),
  ),
];

const unmodelled = (sourceTableId: string, sourceTitle: string, audience: "womens" | "mens", sizingCategory: "tops" | "bottoms", sha: string, reason: string) => ({
  sourceTableId,
  sourceTitle,
  sourceUrl: SOURCE_URL,
  audience,
  sizingCategory,
  applicability: {},
  decidingMeasurements: [],
  coversLeaves: [],
  expectedLabels: {},
  verification: verified(sourceTitle, sha),
  state: "unsupported" as const,
  reason,
});

export const KOTON: BrandSeed = {
  brandKey: BRAND,
  brandName: "Koton",
  charts: [...tables, ...tablesKids].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "Koton's size tables are split into women, men, teen, kids and baby; there is no unisex table." }],
    gaps: [
      { leaves: ["women:top:bra", "kids-girls:top:bra"], reason: "Bra tables are lingerie (İç Giyim Üst), which Persona does not carry." },
      {
        leaves: [...leaves("women", "top", ["sleep-top"]), ...leaves("women", "bottom", ["sleep-bottom"]), ...leaves("women", "full-body", ["sleepwear-set"])],
        reason: "Koton's modal has no sleepwear table; its İç Giyim tabs are lingerie (bra and brief sizes).",
      },
      {
        leaves: [...leaves("men", "top", ["sleep-top"]), ...leaves("men", "bottom", ["sleep-bottom"])],
        reason: "Koton's modal has no men's sleepwear table (sleepwear sets are under the men's full-body gap).",
      },
      { leaves: leaves("men", "bottom", ["swim-short"]), reason: "Koton's modal has no men's swimwear table (Mayo is a women's tab only)." },
      { leaves: leafKeysFor("men", "full-body"), reason: "Koton's men's tabs cover tops, bottoms and denim only; there is no suit or full-body table." },
      {
        leaves: [...leafKeysFor("women", "footwear"), ...leafKeysFor("men", "footwear"), ...leafKeysFor("kids-girls", "footwear"), ...leafKeysFor("kids-boys", "footwear"), ...leafKeysFor("kids-unisex", "footwear")],
        reason: "Koton's size-table modal has no shoe or sock table.",
      },
    ],
  },
  unmodelledTables: [
    unmodelled("kadin-ic-giyim-alt", "Kadın İç Giyim Alt", "womens", "bottoms", "730be37c2f4ef447", "Briefs (lingerie); Persona does not carry lingerie."),
    unmodelled("kadin-ic-giyim-ust", "Kadın İç Giyim Üst", "womens", "tops", "f4099c39264b1997", "Bra band and cup table (lingerie); Persona does not carry lingerie."),
    unmodelled("kadin-kemer", "Kadın Kemer", "womens", "bottoms", "7edf47441ed578ca", "Belt lengths; accessories are not Persona leaves."),
    unmodelled("erkek-kemer", "Erkek Kemer", "mens", "bottoms", "39b2b745d8fd5424", "Belt lengths; accessories are not Persona leaves."),
  ],
  sourcesChecked: [
    { url: SOURCE_URL, result: "'Beden Tablosu' modal: 27 image tables across Kadın, Genç, Erkek, Kız Çocuk, Erkek Çocuk, Bebek and Büyük Beden tabs." },
    { url: "https://www.koton.com/beden-tablosu-kadin/", result: "SEO prose with approximate values; not a chart." },
    { url: "https://www.koton.com/erkek-beden-tablosu/", result: "SEO prose with approximate, contradictory values (e.g. men's L = 40); not a chart." },
    { url: "https://www.koton.com/size-chart/", result: "Empty page linking back to the shop." },
  ],
};
