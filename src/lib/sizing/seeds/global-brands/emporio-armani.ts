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
 * jeans waist/hip values on its XXS-S rows and two-digit numbers under "Waist" on M-3XL, so men's tops
 * are left as a gap rather than guessed. Several tables mislabel a column ("Chest" printing waist or hip
 * values); those columns are not stored, as the notes say.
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
  bounds: Partial<Record<Measurement, SeedBound[]>>;
  notes: string[];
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
        verifiedAt: "2026-12-05",
        status: "verified",
        locale: "en-GB",
        evidenceLocator: `armani.com PDP ${src.slug} > Fit Finder > SIZE GUIDE > Measurements (${src.code}; capture sha256 prefix ${src.sha})`,
      },
      sizes: src.sizes,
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

const SWIM = ["swim-top", "swim-bottom", "swimsuit", "swim-short"];
const M_BOTTOM = leaves("men", "bottom", SWIM);
const JEAN_LEAVES = M_BOTTOM.filter((l) => /:jean$/.test(l));

const claimedMen = [...M_BOTTOM];
const menGap = (["top", "outerwear", "full-body", "footwear"] as const).flatMap((c) => leaves("men", c));
const womenClaimed = new Set([
  ...leaves("women", "top", ["bra", ...SWIM]),
  ...leaves("women", "outerwear"),
  ...leaves("women", "bottom", SWIM),
  ...leaves("women", "footwear", ["sock"]),
]);
const womenGap = (["top", "bottom", "full-body", "outerwear", "footwear"] as const)
  .flatMap((c) => leafKeysFor("women", c))
  .filter((l) => !womenClaimed.has(l));
const menBottomGap = leafKeysFor("men", "bottom").filter((l) => !claimedMen.includes(l));

export const EMPORIO_ARMANI: BrandSeed = {
  brandKey: BRAND,
  brandName: "Emporio Armani",
  charts: [
    ...charts(M_JEANS, [{ group: "bottoms", variant: "Men Jeans", leaves: JEAN_LEAVES }]),
    ...charts(M_TROUSERS, [{ group: "bottoms", variant: "Men Trousers", leaves: M_BOTTOM.filter((l) => !JEAN_LEAVES.includes(l)) }]),
    ...charts(W_JERSEY, [{ group: "tops", variant: "Women Tops", leaves: leaves("women", "top", ["bra", ...SWIM]) }]),
    ...charts(W_OUTER, [{ group: "outerwear", variant: "Women Outerwear", leaves: leaves("women", "outerwear") }]),
    ...charts(W_TROUSERS, [{ group: "bottoms", variant: "Women Trousers", leaves: leaves("women", "bottom", SWIM) }]),
    ...charts(W_SHOES, [{ group: "footwear", variant: "Women Shoes", leaves: leaves("women", "footwear", ["sock"]) }]),
  ],
  audit: {
    unsupportedDepartments: [
      { departments: ["unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "Emporio Armani's armani.com size guides are per product and split men/women; no unisex or kids' measurement table was captured from the brand's own pages in this pass." },
    ],
    gaps: [
      { leaves: menGap, reason: "Men's tops table (EA_M_36_T-SHIRTS) prints corrupted values (jeans rows on XXS-S, two-digit 'Waist' on M-3XL); men's outerwear, tailoring and shoe tables were not captured." },
      ...(menBottomGap.length ? [{ leaves: menBottomGap, reason: "Swimwear uses its own tables, not captured." }] : []),
      { leaves: womenGap, reason: "Dresses/swim/bra/sock tables were not captured; women's dress sizing is not printed on the tables stored." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: "https://www.armani.com/en-gb/emporio-armani/size-guide/", result: "404; size guides live on product pages only." },
    { url: PDP(M_JEANS.slug), result: "EA_M_E_5-POCKETS waist/hips by waist_length." },
    { url: PDP(M_TROUSERS.slug), result: "EA_M_A_TROUSERS IT 44-56 waist/hips." },
    { url: PDP("regular-fit-t-shirts-cod-EM008344-AF10761-UB118"), result: "EA_M_36_T-SHIRTS: values inconsistent (see gap); not stored." },
    { url: PDP(W_JERSEY.slug), result: "EA_W_36_JERSEYWEAR XXS-XXL shoulders/chest/waist/hips." },
    { url: PDP(W_OUTER.slug), result: "EA_W_A_OUTERWEAR IT 36-48." },
    { url: PDP(W_TROUSERS.slug), result: "EA_W_A_TROUSERS IT 36-52." },
    { url: PDP(W_SHOES.slug), result: "EA_W_52_SHOES foot length 35-42M." },
  ],
};
