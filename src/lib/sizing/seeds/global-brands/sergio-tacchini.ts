import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import { measurementsFor, type Measurement, type SizingGroup } from "@/lib/sizing/measurements";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Sergio Tacchini, transcribed from the size-guide images the brand's own store (sergiotacchini.com,
 * Shopify) opens from every product page's "Size guide" link (captured 2026-12-05):
 *
 *   men:   https://cdn.shopify.com/s/files/1/0153/4230/5334/files/ST-SIZE-GUIDE_Mens-US-2026-edited.png
 *   women: https://cdn.shopify.com/s/files/1/0153/4230/5334/files/ST-SIZE-GUIDE_Womens-US-2025.png
 *
 * Every table prints inches ("The chart refers to body measurements"); values are converted to cm
 * (x 2.54, one decimal). The footwear sections are size conversions (US/UK/EU/JP or KR) and are not charts.
 */

const BRAND = "sergio_tacchini";
const IMG = (f: string) => `https://cdn.shopify.com/s/files/1/0153/4230/5334/files/${f}`;
const MEN_IMG = IMG("ST-SIZE-GUIDE_Mens-US-2026-edited.png");
const WOMEN_IMG = IMG("ST-SIZE-GUIDE_Womens-US-2025.png");
const cm = (x: number) => Math.round(x * 25.4) / 10;
const r = (...cells: [number, number][]): SeedBound[] => cells.map(([a, b]) => [cm(a), cm(b)] as [number, number]);

interface Src {
  id: string;
  title: string;
  url: string;
  file: string;
  audience: Audience;
  sizes: string[];
  bounds: Partial<Record<Measurement, SeedBound[]>>;
  notes?: string[];
}

function charts(src: Src, scopes: TableScope[]) {
  return scopes.flatMap((scope) => {
    const allowed = new Set<string>(measurementsFor(scope.group as SizingGroup, src.audience));
    const table: OfficialTable = {
      brandKey: BRAND,
      sourceTableId: src.id,
      title: src.title,
      url: src.url,
      audience: src.audience,
      verification: {
        verifiedAt: "2026-12-05",
        status: "verified",
        locale: "en-US",
        evidenceLocator: `sergiotacchini.com PDP 'Size guide' dialog image ${src.file}, section '${src.title}'`,
      },
      sizes: src.sizes,
      bounds: Object.fromEntries(Object.entries(src.bounds).filter(([m]) => allowed.has(m))),
      scopes: [scope],
      notes: ["Printed in inches; converted to cm (x 2.54, one decimal).", ...(src.notes ?? [])],
    };
    return tableCharts(table);
  });
}

const leaves = (dept: PersonaDepartmentId, cat: "top" | "bottom" | "full-body" | "outerwear" | "footwear", drop: string[] = []) =>
  leafKeysFor(dept, cat).filter((leaf) => !drop.includes(leaf.split(":").pop()!));

const M_SIZES = ["S", "M", "L", "XL", "2XL", "3XL", "4XL"];
const W_SIZES = ["XS", "S", "M", "L", "XL", "2XL"];

const M_CLOTHING: Src = {
  id: "mens-clothing",
  title: "MEN'S CLOTHING (INCHES)",
  url: MEN_IMG,
  file: "ST-SIZE-GUIDE_Mens-US-2026-edited.png",
  audience: "mens",
  sizes: M_SIZES,
  bounds: {
    chest: r([36, 39], [39, 41], [41, 43], [43, 46], [46, 49], [49, 52], [52, 55]),
    waist: r([29, 31], [31, 33], [33, 35], [35, 38], [38, 40], [40, 43], [43, 46]),
    hip: r([35, 38], [38, 41], [41, 44], [44, 46], [46, 49], [49, 51], [51, 54]),
  },
};
const M_BOTTOMS: Src = {
  id: "mens-bottoms",
  title: "MEN'S BOTTOMS (INCHES)",
  url: MEN_IMG,
  file: "ST-SIZE-GUIDE_Mens-US-2026-edited.png",
  audience: "mens",
  sizes: M_SIZES,
  bounds: {
    waist: r([29, 31], [31, 33], [33, 35], [35, 38], [38, 40], [40, 43], [43, 45]),
    hip: r([35, 38], [38, 41], [41, 44], [44, 46], [46, 49], [49, 51], [51, 53]),
    inseam: r([32, 32], [32, 32], [32, 32], [32, 32], [32, 32], [32, 32], [32, 32]),
  },
  notes: ["Inseam prints 32 in for every size."],
};
const W_TOPS: Src = {
  id: "womens-tops",
  title: "WOMEN'S TOPS (INCHES)",
  url: WOMEN_IMG,
  file: "ST-SIZE-GUIDE_Womens-US-2025.png",
  audience: "womens",
  sizes: W_SIZES,
  bounds: {
    chest: r([32.5, 34], [34, 35.5], [35.5, 37], [37, 38.5], [38.5, 41], [41, 43.5]),
    waist: r([25.5, 27], [27, 28.5], [28.5, 30], [30, 31.5], [31.5, 34], [34, 36.5]),
    hip: r([35, 37.5], [37.5, 39], [39, 40.5], [40.5, 42], [42, 44.5], [44.5, 47]),
  },
  notes: ["Bust stored as chest."],
};
const W_BOTTOMS: Src = {
  id: "womens-bottoms",
  title: "WOMEN'S BOTTOMS (INCHES)",
  url: WOMEN_IMG,
  file: "ST-SIZE-GUIDE_Womens-US-2025.png",
  audience: "womens",
  sizes: W_SIZES,
  bounds: {
    waist: r([25.5, 27], [27, 28.5], [28.5, 30], [30, 31.5], [31.5, 34], [34, 36.5]),
    hip: r([35, 37.5], [37.5, 39], [39, 40.5], [40.5, 42], [42, 44.5], [44.5, 47]),
    inseam: r([31.1, 31.5], [31.1, 31.5], [31.1, 31.5], [31.1, 31.5], [31.1, 31.5], [31.1, 31.5]),
  },
  notes: ["'Leg length' (inseam) prints 31.1-31.5 in for every size."],
};

const SWIM = ["swim-top", "swim-bottom", "swimsuit", "swim-short"];
const FOOT_GAP = [...leafKeysFor("men", "footwear"), ...leafKeysFor("women", "footwear")];
const claimed = new Set([
  ...leaves("men", "top", SWIM), ...leaves("men", "outerwear"), ...leaves("men", "full-body", ["suit", "thobe", ...SWIM]), ...leaves("men", "bottom", SWIM),
  ...leaves("women", "top", ["bra", ...SWIM]), ...leaves("women", "outerwear"), ...leaves("women", "full-body", SWIM), ...leaves("women", "bottom", SWIM),
]);
const otherGap = (["men", "women"] as const)
  .flatMap((d) => (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c)))
  .filter((l) => !claimed.has(l));

export const SERGIO_TACCHINI: BrandSeed = {
  brandKey: BRAND,
  brandName: "Sergio Tacchini",
  charts: [
    ...charts(M_CLOTHING, [
      { group: "tops", variant: "Men Clothing Tops", leaves: leaves("men", "top", SWIM) },
      { group: "outerwear", variant: "Men Clothing Outerwear", leaves: leaves("men", "outerwear") },
      { group: "dresses", variant: "Men Clothing Full-body", leaves: leaves("men", "full-body", ["suit", "thobe", ...SWIM]) },
    ]),
    ...charts(M_BOTTOMS, [{ group: "bottoms", variant: "Men Bottoms", leaves: leaves("men", "bottom", SWIM) }]),
    ...charts(W_TOPS, [
      { group: "tops", variant: "Women Tops", leaves: leaves("women", "top", ["bra", ...SWIM]) },
      { group: "outerwear", variant: "Women Outerwear", leaves: leaves("women", "outerwear") },
      { group: "dresses", variant: "Women Full-body", leaves: leaves("women", "full-body", SWIM) },
    ]),
    ...charts(W_BOTTOMS, [{ group: "bottoms", variant: "Women Bottoms", leaves: leaves("women", "bottom", SWIM) }]),
  ],
  audit: {
    unsupportedDepartments: [
      { departments: ["unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "Sergio Tacchini's size guides cover men's and women's clothing only; the unisex section is a footwear conversion and there is no kids' guide." },
    ],
    gaps: [
      { leaves: FOOT_GAP, reason: "Footwear sections are US/UK/EU/JP size conversions with no foot measurements." },
      ...(otherGap.length ? [{ leaves: otherGap, reason: "No swimwear, bra or tailoring tables in the brand's guides." }] : []),
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: "https://www.sergiotacchini.com/pages/size-guide", result: "Empty page (template placeholder); guides are images in the PDP dialog." },
    { url: "https://www.sergiotacchini.com/products/eredita-t-shirt", result: "Men's 'Size guide' dialog -> men's image." },
    { url: "https://www.sergiotacchini.com/products/womens-lineo-track-jacket-asphalt", result: "Women's 'Size guide' dialog -> women's image." },
    { url: MEN_IMG, result: "Men's clothing S-4XL, men's bottoms, men's and unisex footwear conversions." },
    { url: WOMEN_IMG, result: "Women's tops XS-2XL, women's bottoms, women's and unisex footwear conversions." },
  ],
};
