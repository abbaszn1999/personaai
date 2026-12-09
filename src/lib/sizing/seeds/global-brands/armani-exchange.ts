import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Armani Exchange (A|X), transcribed from the size guide on the brand's own product pages at armani.com.
 *
 *   https://www.armani.com/en-gb/armani-exchange/regular-fit-cotton-jersey-t-shirt-with-logo-cod-XM001281-AF10361-U0002/
 *
 * armaniexchange.com no longer serves (its certificate is expired); A|X now sells on armani.com. Each
 * product page's "Fit Finder" link opens a "SIZE GUIDE" panel with a "Size conversion" tab and a
 * "Measurements" tab ("Compare your measurements with this table", CM). The table is chosen by the
 * product's sizeTable code. Captured in a real browser on 2026-12-05 for one product per table:
 *   AX_M_36_T-SHIRTS / JACKETS / OUTERWEAR (men's tops), AX_M_36_TROUSERS, AX_M_E_5-POCKETS (men's
 *   jeans), AX_W_36_T-SHIRTS / OUTERWEAR / DRESSES (women's), AX_W_36_TROUSERS, AX_W_E6_5-POCKETS
 *   (women's jeans), AX_M_55_SHOES, AX_W_52_SHOES.
 * The clothing "Size conversion" tabs map the Armani size to the same label in every country (XS = XS,
 * 30 = 30), so they add no aliases.
 */

const BRAND = "armani_exchange";
const PDP = "https://www.armani.com/en-gb/armani-exchange/";
const verified = (code: string, product: string, sha: string) => ({
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: `armani.com PDP ${product} > Fit Finder > SIZE GUIDE (${code}; capture sha256 prefix ${sha})`,
});
const s = (a: number, b: number): SeedBound => [a, b];
const p = (a: number): SeedBound => [a, a];
const keep = (dept: PersonaDepartmentId, category: "top" | "bottom" | "full-body" | "outerwear" | "footwear", names: string[]) =>
  leafKeysFor(dept, category).filter((leaf) => names.includes(leaf.split(":")[2]!));

// ---------------- Men ----------------
const M_ALPHA = ["XS", "S", "M", "L", "XL", "XXL", "3XL"];
const M_WAIST = [s(72, 76), s(76, 82), s(82, 88), s(88, 96), s(96, 104), s(104, 110), s(111, 117)];
const M_HIP = [s(86, 90), s(91, 95), s(96, 100), s(101, 105), s(106, 110), s(111, 115), s(116, 120)];
const XXS_NOTE = "The XXS row prints '-' for every measurement, so it has no row here.";

const MEN_TOPS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "ax-m-36-tops",
  title: "Man - Measurements (T-shirts, Jackets, Outerwear)",
  url: `${PDP}regular-fit-cotton-jersey-t-shirt-with-logo-cod-XM001281-AF10361-U0002/`,
  audience: "mens",
  verification: verified("AX_M_36_T-SHIRTS", "XM001281", "53cbb86b11a34835"),
  sizes: M_ALPHA,
  bounds: {
    chest: [s(87, 91), s(92, 96), s(97, 101), s(102, 106), s(107, 111), s(112, 116), s(117, 121)],
    waist: M_WAIST,
    hip: M_HIP,
  },
  scopes: [
    { group: "tops", variant: "Men Tops", leaves: keep("men", "top", ["t-shirt", "polo-shirt", "shirt", "knit", "hoodie", "activewear-top"]) },
    { group: "outerwear", variant: "Men Outerwear", leaves: leafKeysFor("men", "outerwear") },
  ],
  notes: [
    "The same chest/waist/hips table is served for AX_M_36_T-SHIRTS (XM001281), AX_M_36_JACKETS (blazer XM002866, capture 6e8f427a638756b2) and AX_M_36_OUTERWEAR (denim jacket XM000343, capture 3be93f345d2e40ed).",
    XXS_NOTE,
  ],
};

const MEN_TROUSERS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "ax-m-36-trousers",
  title: "Man - Measurements (Trousers)",
  url: `${PDP}slim-stretch-cotton-jogger-pants-with-drawstring-icon-cod-XM000373-AF10818-UC001/`,
  audience: "mens",
  verification: verified("AX_M_36_TROUSERS", "XM000373", "21f560b2bfc57f34"),
  sizes: M_ALPHA,
  bounds: { waist: M_WAIST, hip: M_HIP },
  scopes: [{ group: "bottoms", variant: "Men Bottoms", leaves: keep("men", "bottom", ["trouser", "jean", "short", "activewear-bottom"]) }],
  notes: [XXS_NOTE],
};

const MEN_JEANS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "ax-m-e-5-pockets",
  title: "Man - Measurements (5-pocket jeans)",
  url: `${PDP}slim-fit-jeans-in-stretch-cotton-denim-with-five-pockets-cod-XM000070-AF27235-MB001/`,
  audience: "mens",
  verification: verified("AX_M_E_5-POCKETS", "XM000070", "42f093a2ba4abfed"),
  sizes: ["26", "27", "28", "29", "30", "31", "32", "33", "34", "35", "36", "38", "40", "42", "44"],
  bounds: {
    waist: [s(66, 67), s(69, 71), s(71, 73), s(73, 75), s(76, 78), s(78, 80), s(81, 83), s(83, 85), s(86, 88), s(88, 90), s(91, 93), s(96, 99), s(101, 104), s(106, 109), s(111, 114)],
    hip: [s(86, 88), s(88, 90), s(90, 92), s(92, 94), s(94, 97), s(97, 99), s(99, 101), s(101, 103), s(103, 105), s(105, 107), s(107, 109), s(111, 114), s(116, 118), s(120, 123), s(125, 128)],
  },
  scopes: [{ group: "bottoms", variant: "Men Jeans", leaves: keep("men", "bottom", ["jean", "trouser", "short"]) }],
  notes: [
    "Each waist size also prints '_S' and '_R' rows (short and regular leg) with the same waist and hips; one row per waist is stored.",
  ],
};

const MEN_SHOES: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "ax-m-55-shoes",
  title: "Man - Shoes size conversion",
  url: `${PDP}sneakers-lower-soft-regular-fit-with-rubber-sole-cod-XM003620-AF27409-UC001/`,
  audience: "mens",
  verification: verified("AX_M_55_SHOES", "XM003620", "bf6e856341aac30a"),
  sizes: ["37", "37.5", "38", "38.5", "39", "39.5", "40", "40.5", "41", "41.5", "42", "42.5", "43", "43.5", "44", "44.5", "45", "45.5", "46", "46.5", "47"],
  aliases: {
    uk: ["3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13"],
    us: ["3.5", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13", "13.5", "14"],
  },
  bounds: {
    foot_length: [p(22), p(22.5), p(23), p(23.5), p(24), p(24.5), p(25), p(25.5), p(26), p(26.5), p(27), p(27.5), s(27.5, 28), p(28), p(28.5), p(29), p(29.5), p(30), p(30.5), p(31), p(31.5)],
  },
  points: true,
  scopes: [{ group: "footwear", variant: "Men Shoes", leaves: keep("men", "footwear", ["sneaker", "boot", "sandal", "dress-shoe", "slipper"]) }],
  notes: [
    "Sizes are EU (= IT = FR on the table). The Armani size column (3M, 3, 4, 4M ...; M = half size) equals UK and is not stored separately.",
    "Foot length is the JP column, which armani.com prints in cm ('22.0cm' ... '31.5cm'; 43 prints '27.5-28.0cm').",
  ],
};

// ---------------- Women ----------------
const W_ALPHA = ["XS", "S", "M", "L", "XL", "XXL"];
const W_BUST = [s(77, 80), s(81, 84), s(85, 90), s(91, 96), s(97, 102), s(103, 108)];
const W_WAIST = [s(60, 63), s(64, 67), s(68, 73), s(74, 79), s(80, 85), s(86, 91)];

const WOMEN_TOPS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "ax-w-36-tops",
  title: "Woman - Measurements (T-shirts, Outerwear)",
  url: `${PDP}cotton-t-shirt-with-rhinestone-logo-cod-XW001457-AF10356-MC021/`,
  audience: "womens",
  verification: verified("AX_W_36_T-SHIRTS", "XW001457", "12782021ef62eb2f"),
  sizes: W_ALPHA,
  bounds: { chest: W_BUST, waist: W_WAIST },
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: keep("women", "top", ["t-shirt", "shirt", "knit", "hoodie", "activewear-top"]) },
    { group: "outerwear", variant: "Women Outerwear", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: [
    "Bust and waist print as '77/80' (a range). AX_W_36_OUTERWEAR (blouson XW001433, capture e95b4994c1d833e9) serves the same table.",
    XXS_NOTE,
  ],
};

const WOMEN_DRESSES: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "ax-w-36-dresses",
  title: "Woman - Measurements (Dresses)",
  url: `${PDP}short-sleeve-cotton-jersey-crewneck-dress-with-logo-icon-cod-XW000825-AF10356-UC001/`,
  audience: "womens",
  verification: verified("AX_W_36_DRESSES", "XW000825", "b56a61e29a507c9e"),
  sizes: W_ALPHA,
  bounds: { chest: W_BUST, waist: W_WAIST },
  scopes: [{ group: "dresses", variant: "Women Dresses", leaves: keep("women", "full-body", ["dress", "jumpsuit", "kaftan", "set"]) }],
  notes: ["Each size also prints an '_R' (regular length) row with the same values; one row per size is stored.", XXS_NOTE],
};

const WOMEN_TROUSERS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "ax-w-36-trousers",
  title: "Woman - Measurements (Trousers)",
  url: `${PDP}regular-fit-trousers-jersey-in-stretch-viscose-scuba-cod-XW002862-AF13397-UC001/`,
  audience: "womens",
  verification: verified("AX_W_36_TROUSERS", "XW002862", "57ffb131c6553093"),
  sizes: W_ALPHA,
  bounds: { waist: W_WAIST, hip: [s(86, 89), s(90, 93), s(94, 99), s(100, 105), s(106, 111), s(112, 117)] },
  scopes: [{ group: "bottoms", variant: "Women Bottoms", leaves: keep("women", "bottom", ["trouser", "jean", "skirt", "short", "legging"]) }],
  notes: ["Also served for the Milano New York jogger (8NYPBA)."],
};

const WOMEN_JEANS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "ax-w-e6-5-pockets",
  title: "Woman - Measurements (5-pocket jeans)",
  url: `${PDP}faded-super-skinny-jeans-with-five-pockets-cod-XW000123-AF10865-MB001/`,
  audience: "womens",
  verification: verified("AX_W_E6_5-POCKETS", "XW000123", "494a7950adf51bc2"),
  sizes: ["24", "25", "26", "27", "28", "29", "30", "31", "32"],
  bounds: {
    waist: [s(58, 59.5), s(60.5, 62), s(63, 64.5), s(65.5, 67), s(68, 69.5), s(70.5, 72), s(73, 74.5), s(75.5, 77), s(78, 79.5)],
    hip: [s(84, 85.5), s(86.5, 88), s(89, 90.5), s(91.5, 93), s(94, 96), s(97, 99), s(100, 102), s(103, 105), s(106, 108)],
  },
  scopes: [{ group: "bottoms", variant: "Women Jeans", leaves: keep("women", "bottom", ["jean", "trouser", "short"]) }],
  notes: [
    "Values print with decimal commas ('58/59,5'). Each size also prints an '_R' row with the same values.",
    "Size 33 is listed with empty cells, so it has no row here. Also served for the five-pocket denim pants XW000100.",
  ],
};

const WOMEN_SHOES: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "ax-w-52-shoes",
  title: "Woman - Shoes size conversion",
  url: `${PDP}smooth-leather-lace-up-low-top-sneakers-cod-XW000295-AF11912-U0002/`,
  audience: "womens",
  verification: verified("AX_W_52_SHOES", "XW000295", "23140977ad2bb300"),
  sizes: ["34", "34.5", "35", "35.5", "36", "36.5", "37", "37.5", "38", "38.5", "39", "39.5", "40", "40.5", "41", "41.5", "42"],
  aliases: {
    uk: ["1", "1.5", "2", "2.5", "3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9"],
    us: ["3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5"],
  },
  bounds: {
    foot_length: [s(22, 22.5), p(22.5), s(22.5, 23), p(23), s(23, 23.5), p(23.5), s(23.5, 24), p(24), s(24, 24.5), p(24.5), s(24.5, 25), p(25), s(25, 25.5), p(25.5), s(25.5, 26), p(26), s(26, 26.5)],
  },
  points: true,
  scopes: [{ group: "footwear", variant: "Women Shoes", leaves: keep("women", "footwear", ["sneaker", "boot", "sandal", "heel", "slipper"]) }],
  notes: [
    "Sizes are EU (= IT = FR; the Armani size column 34, 34M ... equals EU). Foot length is the JP column, printed in cm (37.5 prints '24.0' without the unit).",
  ],
};

export const ARMANI_EXCHANGE: BrandSeed = {
  brandKey: BRAND,
  brandName: "Armani Exchange",
  charts: [MEN_TOPS, MEN_TROUSERS, MEN_JEANS, MEN_SHOES, WOMEN_TOPS, WOMEN_DRESSES, WOMEN_TROUSERS, WOMEN_JEANS, WOMEN_SHOES].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["kids-girls", "kids-boys", "kids-unisex"], reason: "armani.com's A|X store has no kids line or kids size table." },
      { departments: ["unisex"], reason: "A|X size tables are split into man and woman; there is no unisex table." },
    ],
    gaps: [
      { leaves: ["women:top:bra"], reason: "No bra table is published, and Persona does not carry lingerie." },
      {
        leaves: [...keep("women", "top", ["swim-top", "sleep-top"]), ...keep("women", "bottom", ["swim-bottom", "sleep-bottom"]), ...keep("women", "full-body", ["swimsuit", "sleepwear-set"])],
        reason: "No A|X women's swimwear or sleepwear size table was available; the women's tables cover clothing only.",
      },
      {
        leaves: [...keep("men", "top", ["sleep-top"]), ...keep("men", "bottom", ["sleep-bottom", "swim-short"])],
        reason: "The A|X men's beachwear listing on armani.com returned no products, so no swim or loungewear table could be read.",
      },
      { leaves: leafKeysFor("men", "full-body"), reason: "A|X men's tables cover tops, trousers, jeans and shoes; there is no suit or full-body table." },
      { leaves: ["women:footwear:sock", "men:footwear:sock"], reason: "No sock size table is published for A|X." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: "https://www.armaniexchange.com/gb/en", result: "Unreachable: expired TLS certificate (A|X now sells on armani.com)." },
    { url: `${PDP}regular-fit-cotton-jersey-t-shirt-with-logo-cod-XM001281-AF10361-U0002/`, result: "Fit Finder > SIZE GUIDE: Size conversion (identical labels) and Measurements (CM)." },
    { url: "https://www.armani.com/en-gb/armani-exchange/man/clothing/", result: "Listing used to pick one product per size table (tops, jackets, outerwear, trousers, jeans, shoes)." },
    { url: "https://www.armani.com/en-gb/armani-exchange/woman/clothing/", result: "Listing used to pick women's tee, blouson, dress, trousers, jeans and shoes." },
  ],
};
