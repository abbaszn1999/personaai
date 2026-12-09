import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import { allowedAliasKeys, type ChartApplicability, type SizeAliasKey } from "@/lib/sizing/chart-schema";
import type { Audience } from "@/lib/sizing/keys";
import { measurementsFor, type Measurement, type SizingGroup } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Nike, transcribed from the brand's own size charts (UK site).
 *
 *   https://www.nike.com/gb/size-fit/<chart>
 *
 * Captured in a real browser on 2026-12-04/05. Every chart opens in inches; the page's own cm/Metric
 * toggle was switched and the centimetre values Nike prints are stored (not converted), except where
 * a note says otherwise. Each chart page is one source table; where one page serves several sizing
 * groups, each group stores only the measurements it is allowed to carry.
 */

const BRAND = "nike";
const PAGE = (slug: string) => `https://www.nike.com/gb/size-fit/${slug}`;
const verified = (slug: string, sha: string) => ({
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: `nike.com/gb/size-fit/${slug}, cm view (capture sha256 prefix ${sha})`,
});

/** "72-80" -> [72, 80]; "70" -> [70, 70]. */
const r = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map((part) => Number(part.trim()));
    return [lo, hi] as [number, number];
  });

interface Source {
  id: string;
  title: string;
  slug: string;
  sha: string;
  audience: Audience;
  sizes: string[];
  aliases?: Partial<Record<SizeAliasKey, (string | string[])[]>>;
  bounds: Partial<Record<Measurement, SeedBound[]>>;
  points?: boolean;
  applicability?: ChartApplicability;
  notes?: string[];
}

/** One source page -> one chart per scope, each keeping only its group's measurements and aliases. */
function charts(src: Source, scopes: TableScope[]) {
  return scopes.flatMap((scope) => {
    const allowedM = new Set<string>(measurementsFor(scope.group, src.audience));
    const allowedA = new Set<string>(allowedAliasKeys(scope.group, src.audience));
    const bounds = Object.fromEntries(Object.entries(src.bounds).filter(([m]) => allowedM.has(m)));
    const aliases = src.aliases ? Object.fromEntries(Object.entries(src.aliases).filter(([a]) => allowedA.has(a))) : undefined;
    const table: OfficialTable = {
      brandKey: BRAND,
      sourceTableId: src.id,
      title: src.title,
      url: PAGE(src.slug),
      audience: src.audience,
      verification: verified(src.slug, src.sha),
      sizes: src.sizes,
      aliases,
      bounds,
      points: src.points,
      applicability: src.applicability,
      scopes: [scope],
      notes: src.notes,
    };
    return tableCharts(table);
  });
}

const leaves = (dept: PersonaDepartmentId, cat: "top" | "bottom" | "full-body" | "outerwear" | "footwear", drop: string[] = []) =>
  leafKeysFor(dept, cat).filter((leaf) => !drop.includes(leaf.split(":").pop()!));

const SWIM = ["swim-top", "swim-bottom", "swimsuit", "swim-short"];
const PLUS: ChartApplicability = { fitClass: "Plus" };
const TALL: ChartApplicability = { fitClass: "Tall" };

/* ------------------------------------------------------------------ men / unisex ------------------ */

const ALPHA = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL"];
const TALL_SIZES = ["S Tall", "M Tall", "L Tall", "XL Tall", "XXL Tall", "3XL Tall", "4XL Tall"];
const M_CHEST = ["72-80", "80-88", "88-96", "96-104", "104-112", "112-124", "124-136", "136-148", "148-160"];
const M_WAIST = ["57-65", "65-73", "73-81", "81-89", "89-97", "97-109", "109-121", "121-133", "133-145"];
const M_HIP = ["72-80", "80-88", "88-96", "96-104", "104-112", "112-120", "120-128", "128-136", "136-148"];
const TALL_NOTE = "Tall rows print the same chest/waist/hip as the regular size, for a height of 183-196 cm (regular sizes: 170-183 cm, XXS under 170 cm). Height is not stored on adult charts.";

const menAlpha = (id: string, title: string, slug: string, sha: string, audience: Audience, tall: boolean, extra: string[] = []): Source => ({
  id: tall ? `${id}-tall` : id,
  title,
  slug,
  sha,
  audience,
  sizes: tall ? TALL_SIZES : ALPHA,
  bounds: {
    chest: r(...(tall ? M_CHEST.slice(2) : M_CHEST)),
    waist: r(...(tall ? M_WAIST.slice(2) : M_WAIST)),
    hip: r(...(tall ? M_HIP.slice(2) : M_HIP)),
  },
  applicability: tall ? TALL : undefined,
  notes: [TALL_NOTE, ...extra],
});

const M_TOPS = menAlpha("mens-tops-alpha", "Men's tops Size chart", "mens-tops-alpha", "9913d629132e79d6", "mens", false);
const M_TOPS_T = menAlpha("mens-tops-alpha", "Men's tops Size chart", "mens-tops-alpha", "9913d629132e79d6", "mens", true);
const M_BOTTOMS = menAlpha("mens-bottoms-alpha", "Men's Bottoms Size chart", "mens-bottoms-alpha", "23d4ac3452598b77", "mens", false);
const M_BOTTOMS_T = menAlpha("mens-bottoms-alpha", "Men's Bottoms Size chart", "mens-bottoms-alpha", "23d4ac3452598b77", "mens", true);
const GN_NOTE = "The chart also prints a 'Women's equivalent size' row (XS for XXS ... 5XL for 4XL); not stored as an alias because it reuses the same letters for different rows.";
const U_ALPHA = menAlpha("gender-neutral-alpha", "Gender-neutral clothing (men's based) Size chart", "gender-neutral-clothing-mens-based-alpha", "ade3f3020ead588b", "unisex", false, [GN_NOTE]);
const U_ALPHA_T = menAlpha("gender-neutral-alpha", "Gender-neutral clothing (men's based) Size chart", "gender-neutral-clothing-mens-based-alpha", "ade3f3020ead588b", "unisex", true, [GN_NOTE]);

const M_NUMERIC: Source = {
  id: "mens-bottoms-numeric",
  title: "Men's numeric sizing Size chart",
  slug: "mens-bottoms-numeric",
  sha: "cb2a1868b85902ac",
  audience: "mens",
  sizes: ["26", "28", "30", "32", "34", "35", "36", "37", "38", "40", "42", "44", "46", "48"],
  aliases: {
    eu: ["44", "46", "48", "50", "52", "53", "54", "55", "56", "58", "60", "62", "64", "66"],
    fr: ["46", "48", "50", "52", "54", "55", "56", "57", "58", "60", "62", "64", "66", "68"],
    it: ["46", "48", "50", "52", "54", "55", "56", "57", "58", "60", "62", "64", "66", "68"],
  },
  bounds: {
    waist: exact([70, 75, 80, 85, 90, 92.5, 95, 97.5, 100, 105, 110, 115, 120, 125]),
    hip: exact([85, 90, 95, 100, 105, 108, 110, 112.5, 115, 120, 125, 130, 135, 140]),
  },
  points: true,
  notes: [
    "Sizes are the waist in inches; one cm value per size, stored as printed.",
    "The 'FR – IT' row is stored as both the fr and it aliases.",
    "Size 35 hip: the cm view prints 102.5, out of sequence between 105 (34) and 110 (36); the inch view prints 42.5 in, stored as 108 cm (42.5 x 2.54 = 107.95).",
    "Waist/inseam sizes such as 32/34 use the waist column; inseam is a garment length and is not charted.",
  ],
};

const M_SWIM: Source = {
  id: "mens-swimsuit",
  title: "Men's swimwear Size chart",
  slug: "mens-swimsuit",
  sha: "6d6672446868ebf5",
  audience: "mens",
  sizes: ["XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL"],
  bounds: {
    chest: r("82.5-90", "90-98", "98-105.5", "105.5-113", "113-120.5", "120.5-129.5", "129.5-137", "137-145"),
    waist: r("66-73.5", "73.5-81", "81-89", "89-96.5", "96.5-104", "104-112", "112-119.5", "119.5-127"),
    hip: r("81-89", "89-96.5", "96.5-104", "104-112", "112-119.5", "119.5-127", "127-134.5", "134.5-139.5"),
  },
};

const US_M = ["3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13", "13.5", "14", "14.5", "15", "15.5", "16", "16.5", "17", "17.5", "18", "18.5", "19", "19.5", "20", "20.5", "21", "21.5", "22"];
const shoeMen = (id: string, title: string, slug: string, sha: string, audience: Audience): Source => ({
  id,
  title,
  slug,
  sha,
  audience,
  sizes: US_M,
  aliases: {
    uk: ["3", "3.5", "4", "4.5", "5", "5.5", "6", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13", "13.5", "14", "14.5", "15", "15.5", "16", "16.5", "17", "17.5", "18", "18.5", "19", "19.5", "20", "20.5", "21"],
    eu: ["35.5", "36", "36.5", "37.5", "38", "38.5", "39", "40", "40.5", "41", "42", "42.5", "43", "44", "44.5", "45", "45.5", "46", "47", "47.5", "48", "48.5", "49", "49.5", "50", "50.5", "51", "51.5", "52", "52.5", "53", "53.5", "54", "54.5", "55", "55.5", "56", "56.5"],
    jp: ["22.5", "23", "23.5", "23.5", "24", "24", "24.5", "25", "25.5", "26", "26.5", "27", "27.5", "28", "28.5", "29", "29.5", "30", "30.5", "31", "31.5", "32", "32.5", "33", "33.5", "34", "34.5", "35", "35.5", "36", "36.5", "37", "37.5", "38", "38.5", "39", "39.5", "40"],
  },
  bounds: {
    foot_length: exact([21.6, 22, 22.4, 22.9, 23.3, 23.7, 24.1, 24.5, 25, 25.4, 25.8, 26.2, 26.7, 27.1, 27.5, 27.9, 28.3, 28.8, 29.2, 29.6, 30, 30.5, 30.9, 31.3, 31.7, 32.2, 32.6, 33, 33.4, 33.9, 34.3, 34.7, 35.1, 35.5, 36, 36.4, 36.8, 37.2]),
  },
  points: true,
  notes: [
    "Sizes are US men's; foot length (cm) as printed. The 'CM/JP' row is stored as the jp alias.",
    "The US women's row (5-23.5) is not stored: one us alias per row is allowed and the sizes are already US men's.",
    "UK 6 and JP 23.5/24 are each printed against two US sizes; stored as printed.",
  ],
});
const M_SHOES = shoeMen("mens-footwear", "Nike Men's Shoe Size Chart", "mens-footwear", "5bc8024a80c8706f", "mens");
const U_SHOES = shoeMen("unisex-footwear-mens-based", "Unisex footwear (men's based) Size Chart", "unisex-footwear-mens-based", "5bc8024a80c8706f", "unisex");

/* ------------------------------------------------------------------ women ------------------------- */

const W_ALPHA_SIZES = ["XXS", "XS", "S", "M", "L", "XL", "XXL"];
const W_PLUS_SIZES = ["0X", "1X", "2X", "3X", "4X"];
const W_CONV_NOTE = "The International Size Conversion (US/UK/EU/FR/IT/KR) under this chart is not stored as aliases: its UK/EU ranges repeat the women's numeric chart's labels, and two charts answering 'UK 8' would be ambiguous.";
const wAlpha = (id: string, title: string, slug: string, sha: string, plus: boolean): Source => ({
  id: plus ? `${id}-plus` : id,
  title,
  slug,
  sha,
  audience: "womens",
  sizes: plus ? W_PLUS_SIZES : W_ALPHA_SIZES,
  bounds: plus
    ? {
        chest: r("112-119", "119-126", "126-133", "133-140", "140-147"),
        waist: r("101.5-108.5", "108.5-115.5", "115.5-124", "124-134", "134-144"),
        hip: r("122.5-129.5", "129.5-136.5", "136.5-145", "145-155", "155-165"),
      }
    : {
        chest: r("70-76", "76-83", "83-90", "90-97", "97-104", "104-114", "114-124"),
        waist: r("54-60", "60-67", "67-74", "74-81", "81-88", "88-98", "98-108"),
        hip: r("78-84", "84-91", "91-98", "98-105", "105-112", "112-120", "120-128"),
      },
  applicability: plus ? PLUS : undefined,
  notes: [
    plus ? "'Women's Tops Size Chart (XL–4XL)': 0X-4X, the extended range." : "'Women's Tops Size chart (2XS–2XL)'. Bust stored as chest.",
    W_CONV_NOTE,
  ],
});
const W_TOPS = wAlpha("womens-tops-alpha", "Women's Tops Size chart", "womens-tops-alpha", "c1b2262640f74000", false);
const W_TOPS_P = wAlpha("womens-tops-alpha", "Women's Tops Size chart", "womens-tops-alpha", "c1b2262640f74000", true);
const W_DRESS = wAlpha("womens-skirt-dress", "Women's skirts & dresses Size chart", "womens-skirt-dress", "c1b2262640f74000", false);
const W_DRESS_P = wAlpha("womens-skirt-dress", "Women's skirts & dresses Size chart", "womens-skirt-dress", "c1b2262640f74000", true);
const W_BOTTOMS = wAlpha("womens-bottoms-alpha", "Women's Bottoms Size chart", "womens-bottoms-alpha", "cf9211ff01e60891", false);
const W_BOTTOMS_P = wAlpha("womens-bottoms-alpha", "Women's Bottoms Size chart", "womens-bottoms-alpha", "cf9211ff01e60891", true);

const W_NUMERIC: Source = {
  id: "womens-numeric",
  title: "Women's numeric sizing Size chart",
  slug: "womens-numeric",
  sha: "087ca92c0437caff",
  audience: "womens",
  sizes: ["0", "2", "4", "6", "8", "10", "12", "14", "16", "18", "20", "22"],
  aliases: {
    uk: ["4", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24", "26"],
    eu: ["32", "34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54"],
    fr: ["34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56"],
    it: ["36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58"],
  },
  bounds: {
    chest: exact([76.5, 80, 83.5, 87, 90.5, 94, 97.5, 102.5, 107.5, 112.5, 117.5, 122.5]),
    waist: exact([60.5, 64, 67.5, 71, 74.5, 78, 81.5, 85.5, 89.5, 93.5, 97.5, 101.5]),
    hip: exact([84.5, 88, 91.5, 95, 98.5, 102, 105.5, 109.5, 113.5, 117.5, 121.5, 125.5]),
  },
  points: true,
  notes: [
    "Sizes are US; one cm value per size. Bust stored as chest.",
    "US 00 (bust 73, waist 59, hip 80) is printed with no UK/EU/FR/IT equivalent and is not stored: every alias system must cover every row.",
    "The W sizes (16W-26W) are a separate chart below; the China tops/bottoms codes are not stored.",
  ],
};
const W_NUMERIC_W: Source = {
  id: "womens-numeric-w",
  title: "Women's numeric sizing Size chart",
  slug: "womens-numeric",
  sha: "087ca92c0437caff",
  audience: "womens",
  sizes: ["16W", "18W", "20W", "22W", "24W", "26W"],
  aliases: {
    uk: ["22", "24", "26", "28", "30", "32"],
    eu: ["50", "52", "54", "56", "58", "60"],
    fr: ["52", "54", "56", "58", "60", "62"],
    it: ["54", "56", "58", "60", "62", "64"],
  },
  bounds: { waist: exact([100, 105, 110, 115, 120, 125]), hip: exact([120, 125, 130, 135, 140, 145]) },
  points: true,
  applicability: PLUS,
  notes: ["The W sizes print waist and hip only (no bust), so they are stored for bottoms only."],
};

const W_SWIM: Source = {
  id: "womens-swimsuit",
  title: "Women's swimwear Size chart",
  slug: "womens-swimsuit",
  sha: "2431d4f9bbb2dd20",
  audience: "womens",
  sizes: ["XS", "S", "M", "L", "XL", "2XL"],
  aliases: { uk: [["4", "6"], ["8", "10"], ["12", "14"], ["16", "18"], ["20", "22"], ["24", "26"]] },
  bounds: {
    chest: r("80-85", "85-90", "90-95.5", "95.5-103", "103-110.5", "110.5-118"),
    waist: r("61-66", "66-71", "71-76", "76-84", "84-91.5", "91.5-99"),
    hip: r("87.5-92.5", "92.5-98", "98-103", "103-110.5", "110.5-118", "118-125.5"),
  },
  notes: ["Bust stored as chest. The torso girth row (139.5-178.5 cm) is not a stored measurement."],
};
const W_SWIM_P: Source = {
  id: "womens-swimsuit-plus",
  title: "Women's swimwear Size chart",
  slug: "womens-swimsuit",
  sha: "2431d4f9bbb2dd20",
  audience: "womens",
  sizes: ["1X", "2X", "3X"],
  aliases: { uk: [["20", "22"], ["24", "26"], ["28", "30"]] },
  bounds: { chest: r("112-122", "122-132", "132-142"), waist: r("96.5-106.5", "106.5-117", "117-127"), hip: r("119.5-129.5", "129.5-139.5", "139.5-150") },
  applicability: PLUS,
  notes: ["Plus swim range 1X-3X. Bust stored as chest; torso girth not stored."],
};

const W_SHOES: Source = {
  id: "womens-footwear",
  title: "Nike Women's Shoe Size Chart",
  slug: "womens-footwear",
  sha: "cb2ede7507d966ad",
  audience: "womens",
  sizes: ["3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13", "13.5", "14", "14.5", "15", "15.5", "16", "16.5", "17"],
  aliases: {
    uk: ["1.5", "1.5", "2", "2.5", "3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13", "13.5", "14", "14.5"],
    eu: ["33.5", "34.5", "35", "35.5", "36", "36.5", "37.5", "38", "38.5", "39", "40", "40.5", "41", "42", "42.5", "43", "44", "44.5", "45", "45.5", "46", "47", "47.5", "48", "48.5", "49", "50", "50.5"],
    jp: ["21", "21", "21.5", "22", "22.5", "23", "23.5", "24", "24.5", "25", "25.5", "26", "26.5", "27", "27.5", "28", "28.5", "29", "29.5", "30", "30.5", "31", "31.5", "32", "32.5", "33", "33.5", "34"],
  },
  bounds: {
    foot_length: exact([20.8, 21.2, 21.6, 22, 22.4, 22.9, 23.3, 23.7, 24.1, 24.5, 25, 25.4, 25.8, 26.2, 26.7, 27.1, 27.5, 27.9, 28.3, 28.8, 29.2, 29.6, 30, 30.5, 30.9, 31.3, 31.7, 32.2]),
  },
  points: true,
  notes: [
    "Sizes are US women's; foot length (cm) as printed. 'CM/JP' stored as the jp alias; the US men's row is not stored.",
    "US women's 17.5-22.5 are printed as a conversion with no foot length and are not stored.",
    "UK 1.5 and JP 21 are each printed against two US sizes; stored as printed.",
  ],
};

/* ------------------------------------------------------------------ kids --------------------------- */

const INFANT: Source = {
  id: "infant-toddler-clothing",
  title: "Baby & Toddler clothing Size chart",
  slug: "infant-toddler-clothing",
  sha: "b2e690e0e90d298b",
  audience: "kids",
  sizes: ["NB/0-3M", "3M", "6M", "9M", "12M", "18M", "24M", "2T", "3T", "4T"],
  bounds: {
    height: r("50-56", "56-62", "62-68", "68-74", "74-80", "80-86", "86-92", "86-92", "92-98", "98-104"),
    chest: r("37-42", "42-44", "44-46", "46-47", "47-50", "50-52", "52-53", "50-52", "52-53", "53-56"),
    waist: r("39-43", "43-46", "46-47", "47-48", "48-50", "50-52", "52-53", "50-52", "52-53", "54.5-57"),
    hip: r("39-43", "43-46", "46-47", "47-48", "48-51", "51-53", "53-54.5", "51-53", "53-54.5", "54.5-57"),
  },
  notes: [
    "Two tables on one page: baby NB/0-3M-24M and toddler 2T-4T; stored as one chart in printed order. Seat stored as hip.",
    "Age (months) and weight (kg) are printed but not stored (weight is not a chart measurement; month ages would collide with year ages).",
    "A third table (0-6M, 6M-12M) groups the same sizes more coarsely and is not stored.",
  ],
};
const LITTLE: Source = {
  id: "little-kids-clothing",
  title: "Little Kids' clothing Size chart",
  slug: "little-kids-clothing",
  sha: "dd7401aea5c1cb16",
  audience: "kids",
  sizes: ["4", "5", "6", "6X/7"],
  aliases: { age: ["3-4", "4-5", "5-6", "6-7"] },
  bounds: {
    height: r("98-104", "104-110", "110-116", "116-122"),
    chest: r("56-58", "58.5-61", "61-63", "63-66"),
    waist: r("54.5-56", "56-57", "57-58.5", "58.5-61"),
    hip: r("57-60", "60-62", "62-65", "65-67"),
  },
  notes: [
    "The 3T column repeats the toddler chart's 3T (height 92-98) and prints no hip; served by the baby & toddler chart.",
    "The alpha row (XS-L) is not stored: the big kids' chart uses the same letters for different sizes.",
  ],
};
const bigKids = (gender: "boys" | "girls", plus: boolean): Source => {
  const g = gender === "girls";
  const all = {
    height: g
      ? ["122-128", "128-137", "128-137", "137-146", "137-146", "146-156", "146-156", "156-166", "156-166"]
      : ["122-128", "128-137", "128-137", "137-147", "137-147", "147-158", "147-158", "158-170", "158-170"],
    chest: g
      ? ["64.5-68", "68-73", "73.5-80.5", "73-79", "80.5-87.5", "79-85.5", "87.5-96", "85.5-92.5", "96-105"]
      : ["64.5-66", "66-69", "70.5-76.5", "69-75", "76.5-83.5", "75-81.5", "83.5-91", "81.5-88.5", "91-98"],
    waist: g
      ? ["59.5-61", "61-64", "67.5-74.5", "64-68", "74.5-82", "68-71.5", "82-90", "71.5-74.5", "90-99"]
      : ["59.5-61.5", "61.5-65", "65.5-70.5", "65-69", "70.5-76", "69-72.5", "76-82", "72.5-75.5", "82-88"],
    hip: g
      ? ["68.5-73", "73-78.5", "79.5-85.5", "78.5-83.5", "85.5-92", "83.5-88.5", "92-99", "88.5-93.5", "99-107"]
      : ["68.5-71", "71-74.5", "75.5-81", "74.5-79.5", "81-87", "79.5-84.5", "87-93.5", "84.5-89.5", "93.5-100"],
  };
  const sizes = ["XS", "S", "S+", "M", "M+", "L", "L+", "XL", "XL+"];
  const numeric = ["6-7", "8-9", "8-9 Plus", "10-12", "10-12 Plus", "14-16", "14-16 Plus", "18-20", "18-20 Plus"];
  const age = ["7-8", "8-10", "8-10", "10-12", "10-12", "12-13", "12-13", "13-15", "13-15"];
  const keep = sizes.map((s, i) => (s.endsWith("+") === plus ? i : -1)).filter((i) => i >= 0);
  const pick = <T,>(xs: T[]) => keep.map((i) => xs[i]);
  return {
    id: `${gender}-clothing${plus ? "-plus" : ""}`,
    title: `Big Kids' (${g ? "Girls'" : "Boys'"}) clothing Size chart`,
    slug: `${gender}-clothing`,
    sha: g ? "85c45558191a0898" : "0cf12f0e83db89fd",
    audience: gender,
    sizes: pick(sizes),
    aliases: { numeric: pick(numeric), age: pick(age) },
    bounds: { height: r(...pick(all.height)), chest: r(...pick(all.chest)), waist: r(...pick(all.waist)), hip: r(...pick(all.hip)) },
    applicability: plus ? PLUS : undefined,
    notes: [plus ? "The Plus columns (S+ ... XL+) of the big kids' chart: same heights, larger girths." : "The regular columns of the big kids' chart; the Plus columns are a separate fit-class chart."],
  };
};
const kidsSwim = (gender: "boys" | "girls", little: boolean): Source => {
  const g = gender === "girls";
  const base = { slug: `${gender}-swimwear`, sha: g ? "fb818ba14f0820c7" : "b66881bbcf6c3057", audience: gender as Audience };
  if (little) {
    return {
      ...base,
      id: `${gender}-swimwear-little`,
      title: `Little Kids' (${g ? "Girls'" : "Boys'"}) swimwear Size chart`,
      sizes: ["4", "5", "6", g ? "6X" : "7"],
      aliases: { alpha: ["XS", "S", "M", "L"], age: ["3-4", "4-5", "5-6", "6-7"] },
      bounds: { height: r("96-104", "104-110", "110-116", "116-122"), chest: r("53-56", "56-59", "59-61", "61-63"), waist: r("54-56", "56-58", "58-59", "59-60"), hip: r("56-59", "59-61", "61-63", "63-66") },
      notes: ["Sizes are the printed numeric size; the alpha row is stored as an alias.", ...(g ? ["Bust stored as chest; torso girth not stored."] : [])],
    };
  }
  return {
    ...base,
    id: `${gender}-swimwear-big`,
    title: `Big Kids' (${g ? "Girls'" : "Boys'"}) swimwear Size chart`,
    sizes: ["XS", "S", "M", "L", "XL"],
    aliases: { numeric: ["6-7", "8-9", "10-12", "14-16", "18-20"], age: ["6-7", "8-9", "10-11", "12-13", "14+"] },
    bounds: g
      ? { height: r("120-130", "130-140", "140-150", "150-160", "160-170"), chest: r("65-68.5", "68.5-73.5", "73.5-78.5", "78.5-85", "85-92.5"), waist: r("59.5-61", "61-63.5", "63.5-68.5", "68.5-71", "71-75"), hip: r("68.5-73.5", "73.5-78.5", "78.5-84", "84-89", "89-94") }
      : { height: r("120-130", "130-140", "140-150", "150-160", "160-170"), chest: r("64.5-66", "66-68.5", "68.5-75", "75-81.5", "81.5-89"), waist: r("59.5-61", "61-65", "65-68.5", "68.5-72.5", "72.5-75"), hip: r("68.5-71", "71-75", "75-80", "80-85", "85-89") },
    notes: ["The 'Performance equivalent' row (22-28) is not stored.", ...(g ? ["Bust stored as chest; torso girth not stored."] : [])],
  };
};

const KIDS_SHOES = {
  big: {
    id: "kids-footwear-big", title: "Big Kids' shoe Size Chart",
    sizes: ["1Y", "1.5Y", "2Y", "2.5Y", "3Y", "3.5Y", "4Y", "4.5Y", "5Y", "5.5Y", "6Y", "6.5Y", "7Y"],
    uk: ["13.5", "1", "1.5", "2", "2.5", "3", "3.5", "4", "4.5", "5", "5.5", "6", "6"],
    jp: ["20", "20.5", "21", "21.5", "22", "22.5", "23", "23.5", "23.5", "24", "24", "24.5", "25"],
    eu: ["32", "33", "33.5", "34", "35", "35.5", "36", "36.5", "37.5", "38", "38.5", "39", "40"],
    foot: [20.1, 20.5, 20.9, 21.4, 21.8, 22.2, 22.4, 22.7, 23.2, 23.5, 23.8, 24.3, 24.6],
  },
  little: {
    id: "kids-footwear-little", title: "Little Kids' shoe Size Chart",
    sizes: ["8C", "9C", "10C", "10.5C", "11C", "11.5C", "12C", "12.5C", "13C", "13.5C", "1Y", "1.5Y", "2Y", "2.5Y", "3Y"],
    uk: ["7.5", "8.5", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13", "13.5", "1", "1.5", "2", "2.5"],
    jp: ["14", "15", "16", "16.5", "17", "17.5", "18", "18.5", "19", "19.5", "20", "20.5", "21", "21.5", "22"],
    eu: ["25", "26", "27", "27.5", "28", "28.5", "29.5", "30", "31", "31.5", "32", "33", "33.5", "34", "35"],
    foot: [14, 15, 16, 16.5, 17, 17.5, 18, 18.5, 19, 19.5, 20.1, 20.5, 20.9, 21.4, 21.8],
  },
  baby: {
    id: "kids-footwear-baby", title: "Baby & Toddler shoe Size Chart",
    sizes: ["1C", "2C", "3C", "4C", "5C", "6C", "7C", "8C", "9C", "10C"],
    uk: ["0.5", "1.5", "2.5", "3.5", "4.5", "5.5", "6.5", "7.5", "8.5", "9.5"],
    jp: ["7", "8", "9", "10", "11", "12", "13", "14", "15", "16"],
    eu: ["16", "17", "18.5", "19.5", "21", "22", "23.5", "25", "26", "27"],
    foot: [9.1, 10, 10.8, 11.6, 12.5, 13.3, 14.2, 15, 15.9, 16.7],
  },
};
const kidsShoe = (k: keyof typeof KIDS_SHOES, audience: Audience): Source => {
  const t = KIDS_SHOES[k];
  return {
    id: t.id, title: t.title, slug: "kids-footwear", sha: "872c4f754a06f06f", audience,
    sizes: t.sizes, aliases: { uk: t.uk, eu: t.eu, jp: t.jp }, bounds: { foot_length: exact(t.foot) }, points: true,
    notes: [
      "Sizes are US kids' (C = toddler/little, Y = youth); 'CM/JP' stored as the jp alias; foot length (cm) as printed.",
      ...(k === "baby" ? ["8C-10C print foot lengths 15/15.9/16.7 here but 14/15/16 in the little kids' table; each table is stored as printed. The age (months) row covers only 1C-7C and is not stored."] : []),
    ],
  };
};

/* ------------------------------------------------------------------ scopes ------------------------- */

const kidsApparelScopes = (dept: "kids-boys" | "kids-girls" | "kids-unisex", label: string): TableScope[] => [
  { group: "tops", variant: `${label} Tops`, leaves: leaves(dept, "top", ["bra"]) },
  { group: "bottoms", variant: `${label} Bottoms`, leaves: leaves(dept, "bottom", SWIM) },
  { group: "dresses", variant: `${label} Full-body`, leaves: leaves(dept, "full-body", SWIM) },
  { group: "outerwear", variant: `${label} Outerwear`, leaves: leaves(dept, "outerwear") },
];
const DEPT: Record<"kids-boys" | "kids-girls" | "kids-unisex", { audience: Audience; name: string }> = {
  "kids-boys": { audience: "boys", name: "Boys" },
  "kids-girls": { audience: "girls", name: "Girls" },
  "kids-unisex": { audience: "kids", name: "Kids" },
};
const kidsCharts = (dept: keyof typeof DEPT) => {
  const { audience, name } = DEPT[dept];
  const as = (src: Source): Source => ({ ...src, id: `${src.id}-${dept}`, audience });
  const footLeaves = leaves(dept, "footwear", ["sock"]);
  const out = [
    ...charts(as(INFANT), kidsApparelScopes(dept, `${name} Baby & Toddler`)),
    ...charts(as(LITTLE), kidsApparelScopes(dept, `${name} Little Kids`)),
    ...charts(as(kidsShoe("baby", audience)), [{ group: "footwear", variant: `${name} Baby & Toddler Shoes`, leaves: footLeaves }]),
    ...charts(as(kidsShoe("little", audience)), [{ group: "footwear", variant: `${name} Little Kids Shoes`, leaves: footLeaves }]),
    ...charts(as(kidsShoe("big", audience)), [{ group: "footwear", variant: `${name} Big Kids Shoes`, leaves: footLeaves }]),
  ];
  if (dept === "kids-unisex") return out;
  const gender = dept === "kids-boys" ? "boys" : "girls";
  const swimLeaves = (cat: "bottom" | "full-body") => leafKeysFor(dept, cat).filter((leaf) => SWIM.includes(leaf.split(":").pop()!));
  const swimScopes = (label: string): TableScope[] => [
    ...(gender === "boys" ? [{ group: "bottoms" as const, variant: `${label} Swim Bottoms`, leaves: swimLeaves("bottom") }] : []),
    { group: "dresses", variant: `${label} Swimsuits`, leaves: swimLeaves("full-body") },
  ];
  return [
    ...out,
    ...charts(bigKids(gender, false), kidsApparelScopes(dept, `${name} Big Kids`)),
    ...charts(bigKids(gender, true), kidsApparelScopes(dept, `${name} Big Kids Plus`)),
    ...charts(kidsSwim(gender, false), swimScopes(`${name} Big Kids`)),
    ...charts(kidsSwim(gender, true), swimScopes(`${name} Little Kids`)),
  ];
};

const MEN_FULL = leaves("men", "full-body", ["suit", "thobe"]);

export const NIKE: BrandSeed = {
  brandKey: BRAND,
  brandName: "Nike",
  charts: [
    // men
    ...charts(M_TOPS, [
      { group: "tops", variant: "Men Tops", leaves: leaves("men", "top") },
      { group: "outerwear", variant: "Men Outerwear", leaves: leaves("men", "outerwear") },
      { group: "dresses", variant: "Men Full-body", leaves: MEN_FULL },
    ]),
    ...charts(M_TOPS_T, [
      { group: "tops", variant: "Men Tops Tall", leaves: leaves("men", "top") },
      { group: "outerwear", variant: "Men Outerwear Tall", leaves: leaves("men", "outerwear") },
      { group: "dresses", variant: "Men Full-body Tall", leaves: MEN_FULL },
    ]),
    ...charts(M_BOTTOMS, [{ group: "bottoms", variant: "Men Bottoms", leaves: leaves("men", "bottom", SWIM) }]),
    ...charts(M_BOTTOMS_T, [{ group: "bottoms", variant: "Men Bottoms Tall", leaves: leaves("men", "bottom", SWIM) }]),
    ...charts(M_NUMERIC, [{ group: "bottoms", variant: "Men Trousers (waist sizes)", leaves: ["men:bottom:trouser", "men:bottom:jean", "men:bottom:short"] }]),
    ...charts(M_SWIM, [{ group: "bottoms", variant: "Men Swim Shorts", leaves: ["men:bottom:swim-short"] }]),
    ...charts(M_SHOES, [{ group: "footwear", variant: "Men Shoes", leaves: leaves("men", "footwear", ["sock"]) }]),
    // unisex
    ...charts(U_ALPHA, [
      { group: "tops", variant: "Unisex Tops", leaves: leaves("unisex", "top") },
      { group: "bottoms", variant: "Unisex Bottoms", leaves: leaves("unisex", "bottom") },
      { group: "dresses", variant: "Unisex Full-body", leaves: leaves("unisex", "full-body") },
      { group: "outerwear", variant: "Unisex Outerwear", leaves: leaves("unisex", "outerwear") },
    ]),
    ...charts(U_ALPHA_T, [
      { group: "tops", variant: "Unisex Tops Tall", leaves: leaves("unisex", "top") },
      { group: "bottoms", variant: "Unisex Bottoms Tall", leaves: leaves("unisex", "bottom") },
      { group: "dresses", variant: "Unisex Full-body Tall", leaves: leaves("unisex", "full-body") },
      { group: "outerwear", variant: "Unisex Outerwear Tall", leaves: leaves("unisex", "outerwear") },
    ]),
    ...charts(U_SHOES, [{ group: "footwear", variant: "Unisex Shoes", leaves: leaves("unisex", "footwear", ["sock"]) }]),
    // women
    ...charts(W_TOPS, [
      { group: "tops", variant: "Women Tops", leaves: leaves("women", "top", ["bra", ...SWIM]) },
      { group: "outerwear", variant: "Women Outerwear", leaves: leaves("women", "outerwear") },
    ]),
    ...charts(W_TOPS_P, [
      { group: "tops", variant: "Women Tops Plus", leaves: leaves("women", "top", ["bra", ...SWIM]) },
      { group: "outerwear", variant: "Women Outerwear Plus", leaves: leaves("women", "outerwear") },
    ]),
    ...charts(W_DRESS, [{ group: "dresses", variant: "Women Full-body", leaves: leaves("women", "full-body", SWIM) }]),
    ...charts(W_DRESS_P, [{ group: "dresses", variant: "Women Full-body Plus", leaves: leaves("women", "full-body", SWIM) }]),
    ...charts(W_BOTTOMS, [{ group: "bottoms", variant: "Women Bottoms", leaves: leaves("women", "bottom", SWIM) }]),
    ...charts(W_BOTTOMS_P, [{ group: "bottoms", variant: "Women Bottoms Plus", leaves: leaves("women", "bottom", SWIM) }]),
    ...charts(W_NUMERIC, [
      { group: "tops", variant: "Women Tops (US numeric)", leaves: leaves("women", "top", ["bra", ...SWIM]) },
      { group: "bottoms", variant: "Women Bottoms (US numeric)", leaves: leaves("women", "bottom", SWIM) },
      { group: "dresses", variant: "Women Full-body (US numeric)", leaves: leaves("women", "full-body", SWIM) },
    ]),
    ...charts(W_NUMERIC_W, [{ group: "bottoms", variant: "Women Bottoms Plus (US W sizes)", leaves: leaves("women", "bottom", SWIM) }]),
    ...charts(W_SWIM, [
      { group: "tops", variant: "Women Swim Tops", leaves: ["women:top:swim-top"] },
      { group: "bottoms", variant: "Women Swim Bottoms", leaves: ["women:bottom:swim-bottom"] },
      { group: "dresses", variant: "Women Swimsuits", leaves: ["women:full-body:swimsuit"] },
    ]),
    ...charts(W_SWIM_P, [
      { group: "tops", variant: "Women Swim Tops Plus", leaves: ["women:top:swim-top"] },
      { group: "bottoms", variant: "Women Swim Bottoms Plus", leaves: ["women:bottom:swim-bottom"] },
      { group: "dresses", variant: "Women Swimsuits Plus", leaves: ["women:full-body:swimsuit"] },
    ]),
    ...charts(W_SHOES, [{ group: "footwear", variant: "Women Shoes", leaves: leaves("women", "footwear", ["sock"]) }]),
    // kids
    ...kidsCharts("kids-boys"),
    ...kidsCharts("kids-girls"),
    ...kidsCharts("kids-unisex"),
  ],
  audit: {
    unsupportedDepartments: [],
    gaps: [
      { leaves: ["men:full-body:suit", "men:full-body:thobe"], reason: "Nike makes no tailored suits or thobes; no table applies." },
      { leaves: ["women:top:bra"], reason: "No women's bra table is linked from Nike's GB size charts, and Persona does not carry lingerie." },
      { leaves: ["kids-girls:top:bra"], reason: "Nike's girls' bra tables print underbust only, which a tops chart cannot store." },
      { leaves: ["kids-unisex:full-body:swimsuit"], reason: "Nike prints separate boys' and girls' swimwear tables only." },
      {
        leaves: ["men:footwear:sock", "women:footwear:sock", "unisex:footwear:sock", "kids-boys:footwear:sock", "kids-girls:footwear:sock", "kids-unisex:footwear:sock"],
        reason: "Nike's sock charts (unisex-socks, kids-socks) are shoe-size conversions with no measurements.",
      },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: PAGE("mens-tops-alpha"), result: "Men's tops XXS-4XL with Tall; cm view stored." },
    { url: PAGE("mens-bottoms-alpha"), result: "Men's bottoms XXS-4XL with Tall." },
    { url: PAGE("mens-bottoms-numeric"), result: "Men's waist sizes 26-48 (size 35 hip typo noted)." },
    { url: PAGE("mens-swimsuit"), result: "Men's swim XS-4XL." },
    { url: PAGE("mens-footwear"), result: "Men's shoes US 3.5-22." },
    { url: PAGE("gender-neutral-clothing-mens-based-alpha"), result: "Gender-neutral XXS-4XL with Tall (same values as men's)." },
    { url: PAGE("unisex-footwear-mens-based"), result: "Same as the men's shoe chart." },
    { url: PAGE("womens-tops-alpha"), result: "Women's tops XXS-XXL and 0X-4X, plus a conversion table." },
    { url: PAGE("womens-bottoms-alpha"), result: "Women's bottoms XXS-XXL and 0X-4X." },
    { url: PAGE("womens-skirt-dress"), result: "Women's skirts & dresses: same values as tops." },
    { url: PAGE("womens-numeric"), result: "Women's US 00-22 and 16W-26W with UK/EU/FR/IT/China." },
    { url: PAGE("womens-swimsuit"), result: "Women's swim XS-2XL and 1X-3X." },
    { url: PAGE("womens-footwear"), result: "Women's shoes US 3.5-22.5 (foot length to US 17)." },
    { url: PAGE("infant-toddler-clothing"), result: "Baby NB-24M, 0-6M/6-12M, toddler 2T-4T." },
    { url: PAGE("little-kids-clothing"), result: "Little kids 3T-6X/7." },
    { url: PAGE("boys-clothing"), result: "Big boys XS-XL with Plus." },
    { url: PAGE("girls-clothing"), result: "Big girls XS-XL with Plus." },
    { url: PAGE("boys-swimwear"), result: "Big and little boys' swim." },
    { url: PAGE("girls-swimwear"), result: "Big and little girls' swim." },
    { url: PAGE("girls-bras"), result: "Underbust only; not storable." },
    { url: PAGE("kids-footwear"), result: "Big kids 1Y-7Y, little kids 8C-3Y, baby 1C-10C." },
    { url: PAGE("unisex-socks"), result: "Conversion only." },
    { url: PAGE("kids-socks"), result: "Conversion only." },
  ],
};
