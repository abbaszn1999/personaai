import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import { measurementsFor, type Measurement, type SizingGroup } from "@/lib/sizing/measurements";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Emporio Armani, transcribed from the size guide on the brand's own product pages at armani.com
 * (en-GB). Each product page's "Fit Finder" opens a SIZE GUIDE panel whose "Measurements" tab
 * ("Compare your measurements with this table", CM) shows the table chosen by the product's sizeTable
 * code. Captured in a real browser on 2026-12-05, one product per table.
 *
 * Only tables that read cleanly are stored. armani.com's men's T-shirt table (EA_M_36_T-SHIRTS) prints
 * jeans waist/hip values on its XXS-S rows; those rows are withheld and only M-3XL (whose embedded
 * records label the values shoulders/chest) is stored. Several tables mislabel a column ("Chest"
 * printing waist or hip values); those columns are not stored, as the notes say.
 */

const BRAND = "emporio_armani";
const PDP = (slug: string) => `https://www.armani.com/en-gb/emporio-armani/${slug}/`;
const p = (...xs: number[]): SeedBound[] => xs.map((x) => [x, x] as [number, number]);

interface Src {
  id: string;
  code: string;
  slug: string;
  sha: string;
  audience: Audience;
  sizes: string[];
  aliases?: OfficialTable["aliases"];
  bounds: Partial<Record<Measurement, SeedBound[]>>;
  notes: string[];
  verifiedAt?: string;
}

function charts(src: Src, scopes: TableScope[]) {
  return scopes.flatMap((scope) => {
    const allowed = new Set<string>(measurementsFor(scope.group as SizingGroup, src.audience));
    const table: OfficialTable = {
      brandKey: BRAND,
      sourceTableId: src.id,
      title: `Emporio Armani size guide (${src.code})`,
      url: PDP(src.slug),
      audience: src.audience,
      verification: {
        verifiedAt: src.verifiedAt ?? "2026-12-05",
        status: "verified",
        locale: "en-GB",
        evidenceLocator: `armani.com PDP ${src.slug} > Fit Finder > SIZE GUIDE > Measurements (${src.code}; capture sha256 prefix ${src.sha})`,
      },
      sizes: src.sizes,
      aliases: src.aliases,
      bounds: Object.fromEntries(Object.entries(src.bounds).filter(([m]) => allowed.has(m))),
      points: true,
      scopes: [scope],
      notes: src.notes,
    };
    return tableCharts(table);
  });
}

const leaves = (dept: PersonaDepartmentId, cat: "top" | "bottom" | "full-body" | "outerwear" | "footwear", drop: string[] = []) =>
  leafKeysFor(dept, cat).filter((leaf) => !drop.includes(leaf.split(":").pop()!));

const M_JEANS: Src = {
  id: "EA_M_E_5-POCKETS",
  code: "EA_M_E_5-POCKETS",
  slug: "five-pocket-jeans-regular-fit-with-stone-wash-cod-EM006484-AF27566-MB002",
  sha: "9a8189d792458c21",
  audience: "mens",
  sizes: ["28", "29", "30", "31", "32", "33", "34", "36", "38", "40", "42", "44"],
  bounds: {
    waist: p(71.5, 75, 75, 78.5, 82, 82, 85.5, 90, 94.5, 103.5, 108, 112.5),
    hip: p(91, 94, 94, 97, 100, 100, 103, 107, 111, 119, 123, 127),
  },
  notes: [
    "Armani prints one row per waist_length (28_30, 28_32, 28_34 ...); every length of a waist size has the same body values, so one row per waist size is stored.",
    "Size 27 prints no measurements and is not stored.",
  ],
};

const M_TROUSERS: Src = {
  id: "EA_M_A_TROUSERS",
  code: "EA_M_A_TROUSERS",
  slug: "regular-fit-cotton-poplin-trousers-with-elasticated-waist-cod-EM006897-AF28239-U6266",
  sha: "855a1783fb13da17",
  audience: "mens",
  sizes: ["44", "46", "48", "50", "52", "54", "56"],
  bounds: { waist: p(75, 78.5, 82, 85.5, 90, 94.5, 99), hip: p(94, 97, 100, 103, 107, 111, 115) },
  notes: ["Italian sizes. The inch value printed for size 46's hip (31.2) is a typo for 38.2; the cm value is stored."],
};

const W_JERSEY: Src = {
  id: "EA_W_36_JERSEYWEAR",
  code: "EA_W_36_JERSEYWEAR",
  slug: "slim-fit-top-in-striped-jacquard-jersey-signature-capsule-cod-EW005200-AF26911-FB028",
  sha: "4b7deecb91011232",
  audience: "womens",
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL"],
  bounds: { chest: p(78, 81, 84, 88, 92, 96, 100), waist: p(61, 64, 67, 71, 75, 79, 83), hip: p(87, 90, 93, 97, 101, 105, 109) },
  notes: ["Shoulder width (37-43) is not stored."],
};

const W_OUTER: Src = {
  id: "EA_W_A_OUTERWEAR",
  code: "EA_W_A_OUTERWEAR",
  slug: "slim-fit-double-breasted-blazer-in-semi-glossy-leather-cod-EW005334-AF28769-U6200",
  sha: "6adb35060512f52b",
  audience: "womens",
  sizes: ["36", "38", "40", "42", "44", "46", "48"],
  bounds: { chest: p(77, 81, 85, 89, 93, 97, 102), hip: p(86, 90, 94, 98, 103, 107, 111) },
  notes: [
    "Italian sizes. Columns print as Bust | Chest | Hips | Chest | Shoulders; Bust and Hips are stored. The first 'Chest' column (60-85) and the second (75-100) are not stored because their labels do not match their values.",
    "Sizes 34 and 54-80 print no measurements and are not stored.",
  ],
};

const W_TROUSERS: Src = {
  id: "EA_W_A_TROUSERS",
  code: "EA_W_A_TROUSERS",
  slug: "trousers-in-plisse-velvet-with-elastic-waistband-regular-fit-cod-EW005561-AF24429-UA140",
  sha: "fc325898efe3958b",
  audience: "womens",
  sizes: ["36", "38", "40", "42", "44", "46", "48", "50", "52"],
  bounds: { waist: p(60, 64, 68, 72, 76, 80, 85, 89, 93) },
  notes: ["Italian sizes. The second column is labelled 'Chest' but prints hip-range values (86-120); only Waist is stored. Size 34 prints no measurements."],
};

const W_SHOES: Src = {
  id: "EA_W_52_SHOES",
  code: "EA_W_52_SHOES",
  slug: "decollete-shoe-in-nappa-leather-with-regular-fit-cod-EW005459-AF14915-UC001",
  sha: "a80e816f12d72138",
  audience: "womens",
  sizes: ["35", "35M", "36", "36M", "37", "37M", "38", "38M", "39", "39M", "40", "40M", "41", "41M", "42", "42M"],
  bounds: { foot_length: p(22.5, 22.8, 23.1, 23.4, 23.7, 24, 24.3, 24.6, 24.9, 25.2, 25.5, 25.8, 26.1, 26.4, 26.7, 27.1) },
  notes: ["Armani shoe sizes (M = half size); the column printed 'Lenght' is foot length in cm. Size 34/34M is sold but not on the table."],
};

/*
 * Tables added 2026-12-09. Each was read from the rendered Measurements tab and cross-checked against
 * the per-row size-grid records armani.com embeds in the same page (__NUXT_DATA__: SizeGrid_Code_Category,
 * TGL_COD, Tipo_Dim_n / Dim_n with Italian labels Torace = chest, Seno = bust, Vita = waist,
 * Fianchi = hips, Altezza = height, Spalle = shoulders, Gamba = leg). The sha prefix is of that
 * embedded payload.
 */

const M_TSHIRTS: Src = {
  id: "EA_M_36_T-SHIRTS",
  code: "EA_M_36_T-SHIRTS",
  slug: "regular-fit-t-shirts-cod-EM008344-AF10761-UB118",
  sha: "8dd2f148e2fdc8df",
  audience: "mens",
  sizes: ["M", "L", "XL", "XXL", "3XL"],
  bounds: { chest: p(97, 101, 105, 110, 115) },
  verifiedAt: "2026-12-09",
  notes: [
    "Rows M-3XL are stored from the embedded records, which label their two values Spalle (shoulders) and Torace (chest); the rendered table prints them under a wrong 'Waist | Hips' header taken from the first row. Shoulders is not stored.",
    "Rows XXS, XS and S are withheld: their records carry VITA/FIANCHI values with an inch figure (103.5/40.7, 119/46.8 ...) that match the men's jeans table, not a tops table. Not repaired.",
    "Same table on every men's T-shirt PDP checked (EM008344, EM006811, EM006812, EM004583).",
  ],
};

const M_JERSEY: Src = {
  id: "EA_M_36_JERSEYWEAR",
  code: "EA_M_36_JERSEYWEAR",
  slug: "polo-shirt-in-pique-with-partial-zip-cod-EM006624-AF12955-UC001",
  sha: "93f30207a9a504bf",
  audience: "mens",
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL"],
  bounds: { chest: p(87, 91, 94, 97, 101, 105, 110) },
  verifiedAt: "2026-12-09",
  notes: [
    "Columns Shoulders | Chest; Shoulders (44-50) is not stored.",
    "Used by men's polo shirts (EM006624) and sweatshirts (EM007315), so it claims polo-shirt and hoodie.",
  ],
};

const W_DRESSES: Src = {
  id: "EA_W_A_DRESSES",
  code: "EA_W_A_DRESSES",
  slug: "sleeveless-knee-length-satin-dress-with-a-crossover-v-neck-cod-EW005909-TE10419-UC001",
  sha: "6cdbfc9eb4d54294",
  audience: "womens",
  sizes: ["36", "38", "40", "42", "44", "46", "48"],
  bounds: { chest: p(77, 81, 85, 89, 93, 97, 102), hip: p(86, 90, 94, 98, 103, 107, 111) },
  verifiedAt: "2026-12-09",
  notes: [
    "Italian sizes. Columns print as Bust (Seno) | Chest | Hips | Chest | Shoulders; Bust and Hips are stored. The first 'Chest' column (60-85) and the second (75-100) are not stored because their labels do not match their values.",
    "Size 34 prints dashes and is not stored; size 50 is sold but not on the table.",
    "Same table on dress PDPs EW005909, EW006089, EW004672, EW004208, EW004706 and jumpsuit EW004295, so it claims dress and jumpsuit.",
  ],
};

/* Boys 4-16 years (Ge_Code B, grid E8). Every boys' tops table checked prints the same rows. */
const BOYS_SIZES = ["4A", "5A", "6A", "7A", "8A", "9A", "10A", "11A", "12A", "13A", "14A", "15A", "16A"];
const BOYS_Y = BOYS_SIZES.map((s) => s.replace("A", "Y"));
const BOYS_ALIASES = { eu: BOYS_Y, uk: BOYS_Y, us: BOYS_Y };
const BOYS_BOUNDS: Src["bounds"] = {
  height: [[106, 106], [112, 112], [118, 118], [124, 124], [130, 130], [136, 136], [142, 142], [148, 148], [154, 154], [160, 160], [164, 166], [171, 171], [176, 176]],
  chest: [[57, 57], [59, 59], [61, 61], [63, 63], [65, 65], [68, 68], [70.6, 71], [73.5, 74], [76.2, 77], [79, 80], [81, 83], [86, 86], [89, 89]],
  waist: [[55, 55], [56, 56], [57, 57], [58, 58], [59, 59], [60.5, 61.2], [62, 63.4], [63.5, 65.6], [65, 67.8], [66.5, 69.8], [66.5, 69.8], [73.8, 73.8], [75.8, 75.8]],
};
const BOYS_NOTES = [
  "Primary labels are the Armani/IT sizes (4A-16A); EU, UK and US print 4Y-16Y on the same rows and are kept as aliases. JP labels are not stored.",
  "Several cells print two values separated by '/' (height 14A 166/164; chest 10A-14A, e.g. 71/70,6; waist 9A-14A, e.g. 61,2/60,5). Both printed values are kept as the bounds of that cell; no other value is introduced.",
  "Hips and the 'Gamba' (leg) column are not stored for tops.",
];
const boys = (id: string, slug: string, sha: string, extra: string): Src => ({
  id,
  code: id,
  slug,
  sha,
  audience: "boys",
  sizes: BOYS_SIZES,
  aliases: BOYS_ALIASES,
  bounds: BOYS_BOUNDS,
  verifiedAt: "2026-12-09",
  notes: [...BOYS_NOTES, extra],
});
const B_TSHIRTS = boys("EA_B_E8_T-SHIRTS", "heavy-single-jersey-cotton-t-shirt-with-graphic-print-cod-EB001362-AF13715-U1009", "bcca6d42d4218af9", "Used by boys' T-shirts (EB001362, EB001667).");
const B_JERSEY = boys("EA_B_E8_JERSEYWEAR", "cotton-fleece-hoodie-with-full-length-zip-and-bold-logo-cod-EB001391-AF26020-UA343", "5b0e17b4a6bcd38d", "Used by boys' hoodies/sweatshirts (EB001391) and polos (EB001381); claims hoodie only, T-shirt leaf is held by EA_B_E8_T-SHIRTS.");
const B_SHIRTS = boys("EA_B_E8_SHIRTS", "short-sleeve-pinstriped-poplin-shirt-with-classic-collar-cod-EB001427-AF25923-F8039", "d2f9b774cf56753c", "Used by boys' shirts (EB001427).");

const SWIM = ["swim-top", "swim-bottom", "swimsuit", "swim-short"];
const M_BOTTOM = leaves("men", "bottom", SWIM);
const JEAN_LEAVES = M_BOTTOM.filter((l) => /:jean$/.test(l));

const claimedMen = [...M_BOTTOM];
const M_TSHIRT_LEAVES = ["men:top:t-shirt"];
const M_JERSEY_LEAVES = ["men:top:polo-shirt", "men:top:hoodie"];
const menTopClaimed = [...M_TSHIRT_LEAVES, ...M_JERSEY_LEAVES];
const menTopGap = leafKeysFor("men", "top").filter((l) => !menTopClaimed.includes(l));
const menGap = (["outerwear", "full-body", "footwear"] as const).flatMap((c) => leaves("men", c));
const W_DRESS_LEAVES = ["women:full-body:dress", "women:full-body:jumpsuit"];
const womenClaimed = new Set([
  ...leaves("women", "top", ["bra", ...SWIM]),
  ...leaves("women", "outerwear"),
  ...leaves("women", "bottom", SWIM),
  ...leaves("women", "footwear", ["sock"]),
  ...W_DRESS_LEAVES,
]);
const womenGap = (["top", "bottom", "full-body", "outerwear", "footwear"] as const)
  .flatMap((c) => leafKeysFor("women", c))
  .filter((l) => !womenClaimed.has(l));
const menBottomGap = leafKeysFor("men", "bottom").filter((l) => !claimedMen.includes(l));
const BOYS_CLAIMED = ["kids-boys:top:t-shirt", "kids-boys:top:hoodie", "kids-boys:top:shirt"];
const boysGap = (["top", "bottom", "full-body", "outerwear", "footwear"] as const)
  .flatMap((c) => leafKeysFor("kids-boys", c))
  .filter((l) => !BOYS_CLAIMED.includes(l));

export const EMPORIO_ARMANI: BrandSeed = {
  brandKey: BRAND,
  brandName: "Emporio Armani",
  charts: [
    ...charts(M_JEANS, [{ group: "bottoms", variant: "Men Jeans", leaves: JEAN_LEAVES }]),
    ...charts(M_TROUSERS, [{ group: "bottoms", variant: "Men Trousers", leaves: M_BOTTOM.filter((l) => !JEAN_LEAVES.includes(l)) }]),
    ...charts(M_TSHIRTS, [{ group: "tops", variant: "Men T-shirts", leaves: M_TSHIRT_LEAVES }]),
    ...charts(M_JERSEY, [{ group: "tops", variant: "Men Jerseywear", leaves: M_JERSEY_LEAVES }]),
    ...charts(W_JERSEY, [{ group: "tops", variant: "Women Tops", leaves: leaves("women", "top", ["bra", ...SWIM]) }]),
    ...charts(W_OUTER, [{ group: "outerwear", variant: "Women Outerwear", leaves: leaves("women", "outerwear") }]),
    ...charts(W_TROUSERS, [{ group: "bottoms", variant: "Women Trousers", leaves: leaves("women", "bottom", SWIM) }]),
    ...charts(W_SHOES, [{ group: "footwear", variant: "Women Shoes", leaves: leaves("women", "footwear", ["sock"]) }]),
    ...charts(W_DRESSES, [{ group: "dresses", variant: "Women Dresses", leaves: W_DRESS_LEAVES }]),
    ...charts(B_TSHIRTS, [{ group: "tops", variant: "Boys T-shirts", leaves: ["kids-boys:top:t-shirt"] }]),
    ...charts(B_JERSEY, [{ group: "tops", variant: "Boys Jerseywear", leaves: ["kids-boys:top:hoodie"] }]),
    ...charts(B_SHIRTS, [{ group: "tops", variant: "Boys Shirts", leaves: ["kids-boys:top:shirt"] }]),
  ],
  audit: {
    unsupportedDepartments: [
      { departments: ["unisex", "kids-girls", "kids-unisex"], reason: "Emporio Armani's armani.com size guides are per product and split men/women/boys/girls; no unisex, girls' or kids-unisex measurement table was captured from the brand's own pages in this pass." },
    ],
    gaps: [
      { leaves: menTopGap, reason: "Only the men's T-shirt (EA_M_36_T-SHIRTS) and jersey (EA_M_36_JERSEYWEAR: polos, sweatshirts) tables were captured; shirt, knitwear, activewear and sleep-top tables were not." },
      { leaves: menGap, reason: "Men's outerwear, tailoring and shoe tables were not captured." },
      ...(menBottomGap.length ? [{ leaves: menBottomGap, reason: "Swimwear uses its own tables, not captured." }] : []),
      { leaves: womenGap, reason: "Swim/bra/sock tables and kaftan/set/sleepwear-set tables were not captured." },
      { leaves: boysGap, reason: "Only boys' T-shirt, jersey and shirt tables (grid E8, 4A-16A) were captured. EA_B_E8_TROUSERS prints waist/hips/leg but no height, the required kids' measurement; other boys' tables were not captured." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: "https://www.armani.com/en-gb/emporio-armani/size-guide/", result: "404; size guides live on product pages only." },
    { url: PDP(M_JEANS.slug), result: "EA_M_E_5-POCKETS waist/hips by waist_length." },
    { url: PDP(M_TROUSERS.slug), result: "EA_M_A_TROUSERS IT 44-56 waist/hips." },
    { url: PDP(M_TSHIRTS.slug), result: "EA_M_36_T-SHIRTS: M-3XL shoulders/chest stored; XXS-S rows corrupted (jeans waist/hips), withheld." },
    { url: PDP(M_JERSEY.slug), result: "EA_M_36_JERSEYWEAR XXS-XXL shoulders/chest (also on sweatshirt EM007315)." },
    { url: PDP(W_JERSEY.slug), result: "EA_W_36_JERSEYWEAR XXS-XXL shoulders/chest/waist/hips." },
    { url: PDP(W_OUTER.slug), result: "EA_W_A_OUTERWEAR IT 36-48." },
    { url: PDP(W_TROUSERS.slug), result: "EA_W_A_TROUSERS IT 36-52." },
    { url: PDP(W_SHOES.slug), result: "EA_W_52_SHOES foot length 35-42M." },
    { url: PDP(W_DRESSES.slug), result: "EA_W_A_DRESSES IT 36-48 bust/hips (also on jumpsuit EW004295)." },
    { url: PDP(B_TSHIRTS.slug), result: "EA_B_E8_T-SHIRTS 4A-16A height/chest/waist/hips/leg." },
    { url: PDP(B_JERSEY.slug), result: "EA_B_E8_JERSEYWEAR 4A-16A, same rows (also on polo EB001381)." },
    { url: PDP(B_SHIRTS.slug), result: "EA_B_E8_SHIRTS 4A-16A, same rows." },
    { url: PDP("double-jersey-jogger-trousers-with-striped-ribbed-cuffs-cod-EB001400-AF10126-UB118"), result: "EA_B_E8_TROUSERS 4A-16A waist/hips/leg, no height; not stored." },
  ],
};
