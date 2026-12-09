import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import { measurementsFor, type Measurement, type SizingGroup } from "@/lib/sizing/measurements";
import type { ChartApplicability, SizeAliasKey } from "@/lib/sizing/chart-schema";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Reebok, transcribed from the brand's own size-guide pages on reebok.com (captured 2026-12-05):
 *
 *   https://www.reebok.com/pages/<mens|womens|unisex|boys|girls|kids>-clothing-size-guide
 *   https://www.reebok.com/pages/<mens|womens|unisex|kids>-shoe-size-guide
 *
 * Every table prints inches; values are converted to cm (x 2.54, one decimal). Shoe charts print the
 * heel-to-toe foot length per US size ("Take the larger of the two foot length values and compare").
 */

const BRAND = "reebok";
const PAGE = (slug: string) => `https://www.reebok.com/pages/${slug}`;
const cm = (x: number) => Math.round(x * 25.4) / 10;
/** "32-35" -> [81.3, 88.9]; "22" -> [55.9, 55.9]. */
const r = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map((part) => Number(part.trim()));
    return [cm(lo), cm(hi)] as [number, number];
  });

interface Src {
  id: string;
  title: string;
  slug: string;
  audience: Audience;
  sizes: string[];
  aliases?: Partial<Record<SizeAliasKey, string[]>>;
  bounds: Partial<Record<Measurement, SeedBound[]>>;
  points?: boolean;
  applicability?: ChartApplicability;
  notes?: string[];
}

function charts(src: Src, scopes: TableScope[]) {
  return scopes.flatMap((scope) => {
    const allowed = new Set<string>(measurementsFor(scope.group as SizingGroup, src.audience));
    const table: OfficialTable = {
      brandKey: BRAND,
      sourceTableId: src.id,
      title: src.title,
      url: PAGE(src.slug),
      audience: src.audience,
      verification: { verifiedAt: "2026-12-05", status: "verified", locale: "en-US", evidenceLocator: `reebok.com/pages/${src.slug}, '${src.title}'` },
      sizes: src.sizes,
      aliases: src.aliases,
      bounds: Object.fromEntries(Object.entries(src.bounds).filter(([m]) => allowed.has(m))),
      points: src.points,
      applicability: src.applicability,
      scopes: [scope],
      notes: ["Printed in inches; converted to cm (x 2.54, one decimal).", ...(src.notes ?? [])],
    };
    return tableCharts(table);
  });
}

const SWIM = ["swim-top", "swim-bottom", "swimsuit", "swim-short"];
const leaves = (dept: PersonaDepartmentId, cat: "top" | "bottom" | "full-body" | "outerwear" | "footwear", drop: string[] = []) =>
  leafKeysFor(dept, cat).filter((leaf) => !drop.includes(leaf.split(":").pop()!));
const upper = (dept: PersonaDepartmentId, label: string, fullDrop: string[] = []): TableScope[] => [
  { group: "tops", variant: `${label} Tops`, leaves: leaves(dept, "top", ["bra", ...SWIM]) },
  { group: "outerwear", variant: `${label} Outerwear`, leaves: leaves(dept, "outerwear") },
  { group: "dresses", variant: `${label} Full-body`, leaves: leaves(dept, "full-body", [...SWIM, ...fullDrop]) },
];
const lower = (dept: PersonaDepartmentId, label: string): TableScope[] => [
  { group: "bottoms", variant: `${label} Bottoms`, leaves: leaves(dept, "bottom", SWIM) },
];
const all = (dept: PersonaDepartmentId, label: string) => [...upper(dept, label), ...lower(dept, label)];

/* ---------------------------------------------------------------- men / unisex ---------------- */
const M_SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"];
const M_TOPS: Src = {
  id: "mens-clothing-tops", title: "Men's Clothing: Tops", slug: "mens-clothing-size-guide", audience: "mens", sizes: M_SIZES,
  bounds: {
    chest: r("32-35", "35-38", "38-41", "41-44.5", "44.5-49", "49-53.5", "53.5-58", "58-62.5", "62.5-67"),
    waist: r("28-30.5", "30.5-33", "33-36", "36-40", "40-44.5", "44.5-49.5", "49.5-54.5", "54.5-59.5", "59.5-64.5"),
    hip: r("32-34.5", "34.5-37.5", "37.5-40.5", "40.5-44", "44-47.5", "47.5-51", "51-55", "55-59", "59-63"),
  },
};
const M_BOTTOMS: Src = {
  id: "mens-clothing-bottoms", title: "Men's Clothing: Bottoms", slug: "mens-clothing-size-guide", audience: "mens", sizes: M_SIZES.slice(0, 7),
  bounds: {
    waist: r("27-29", "30-32", "32-35", "35-39", "39-43", "43-47", "48-53"),
    hip: r("32-34", "35-37", "37-40", "40-44", "44-48", "48-51", "51-56"),
    inseam: r("31.9", "32.1", "32.3", "32.5", "32.7", "32.5", "32.3"),
  },
};
const U_TOPS: Src = {
  id: "unisex-clothing-tops", title: "Unisex Clothing: Tops", slug: "unisex-clothing-size-guide", audience: "unisex", sizes: M_SIZES,
  bounds: {
    chest: r("32.5-35", "35-38", "38-41", "41-44.5", "44.5-49", "49-53.5", "53.5-58", "58-62.5", "62.5-67"),
    waist: r("28-30.5", "30.5-33", "33-36", "36-40", "40-44.5", "44.5-49.5", "49.5-54.5", "54.5-59.5", "59.5-64.5"),
    hip: r("32-34.5", "34.5-37.5", "37.5-40.5", "40.5-44", "44-47.5", "47.5-51", "51-55", "55-59", "59-63"),
  },
};
const U_BOTTOMS: Src = { ...M_BOTTOMS, id: "unisex-clothing-bottoms", title: "Unisex Clothing: Bottoms", slug: "unisex-clothing-size-guide", audience: "unisex" };

/* ---------------------------------------------------------------- women ----------------------- */
const W_SIZES = ["XXS", "XS", "S", "M", "L", "XL", "XXL"];
const W_US = ["00", "0-2", "4-6", "8-10", "12-14", "16-18", "20-22"];
const P_SIZES = ["1X", "2X", "3X", "4X"];
const P_US = ["16W", "18-20W", "22-24W", "26-28W"];
const W_TOPS: Src = {
  id: "womens-clothing-tops", title: "Women's Clothing: Tops", slug: "womens-clothing-size-guide", audience: "womens", sizes: W_SIZES, aliases: { us: W_US },
  bounds: {
    chest: r("28.7-29.9", "30-32", "33-35", "36-37", "38-40", "41-43", "44-46"),
    waist: r("22.4-23.6", "24-26", "27-28", "29-31", "32-34", "35-37", "38-41"),
    hip: r("32.3-33.5", "34-36", "37-38", "39-41", "42-43", "44-46", "47-49"),
  },
  notes: ["Sizes print as 'XXS / 00' etc.; the US numeric half is stored as the us alias. Bust stored as chest."],
};
const W_TOPS_P: Src = {
  id: "womens-clothing-tops-plus", title: "Women's Clothing: Tops (1X-4X)", slug: "womens-clothing-size-guide", audience: "womens", sizes: P_SIZES, aliases: { us: P_US },
  bounds: { chest: r("42.5-46", "46.5-50", "50.5-54", "54.5-58"), waist: r("36.5-40", "40.5-44", "44.5-48", "48.5-52"), hip: r("45-48.5", "49-52.5", "53-56.6", "57-60.5") },
  applicability: { fitClass: "Plus" },
  notes: ["The 1X-4X rows of the tops table, stored as a Plus chart. Bust stored as chest."],
};
const W_BOTTOMS: Src = {
  id: "womens-clothing-bottoms", title: "Women's Clothing: Bottoms", slug: "womens-clothing-size-guide", audience: "womens", sizes: W_SIZES, aliases: { us: W_US },
  bounds: { waist: r("22.4-23.6", "24-26", "27-28", "29-31", "32-34", "35-37", "38-41"), hip: r("32.3-33.5", "34-36", "37-38", "39-41", "42-43", "44-46", "47-49") },
  notes: ["The inseam column is not stored: XXL prints '3' (a typo)."],
};
const W_BOTTOMS_P: Src = {
  id: "womens-clothing-bottoms-plus", title: "Women's Clothing: Bottoms (1X-4X)", slug: "womens-clothing-size-guide", audience: "womens", sizes: P_SIZES, aliases: { us: P_US },
  bounds: { waist: r("36.5-40", "40.5-44", "44.5-48", "48.5-52"), hip: r("45-48.5", "49-52.5", "53-56.5", "57-60.5"), inseam: r("31", "31", "30.5", "30.5") },
  applicability: { fitClass: "Plus" },
};

/* ---------------------------------------------------------------- kids ------------------------ */
const BOYS: Src = {
  id: "boys-clothing", title: "Boys Clothing", slug: "boys-clothing-size-guide", audience: "boys",
  sizes: ["4", "5", "6", "7", "8", "10/12", "14/16", "18/20"],
  bounds: {
    height: r("38-41", "41-44", "44-48", "48-50", "50-54", "54-57", "57-61", "61-65"),
    chest: r("22", "23", "24", "25", "26-28", "28-29", "31-33", "34-36"),
    hip: r("23", "24", "25", "26", "26.4-27.5", "28-29", "32-34", "35-37"),
    inseam: r("15", "16", "18", "20.5", "23.5", "26.4", "28.5", "30.5"),
  },
  points: true,
  notes: ["The waist row is not stored: size 7 prints 57.2 (a cm value in an inch row). Sizes 4-7 print single chest/hip values."],
};
const GIRLS: Src = {
  id: "girls-clothing", title: "Girls Clothing", slug: "girls-clothing-size-guide", audience: "girls",
  sizes: ["4", "5", "6", "6X", "7", "8/10", "12", "14/16"],
  bounds: {
    height: r("39-41", "42-44.5", "45-46.5", "47-48.5", "51", "53-55", "57-59", "60-62"),
    chest: r("22", "23", "24", "25", "26", "27-28.5", "29-30", "31-33"),
    waist: r("21", "21.5", "22", "22.5", "22.5", "24", "25", "26-27"),
    hip: r("23", "24", "25", "26", "27", "28-30", "31-32", "34-36"),
    inseam: r("15.2", "16.5", "18", "19", "21", "23", "25", "27"),
  },
  points: true,
  notes: ["Sizes 4-7 print single values."],
};
const KIDS: Src = {
  id: "kids-clothing", title: "Kids' Clothing", slug: "kids-clothing-size-guide", audience: "kids",
  sizes: ["3T", "4T", "5T", "2XS", "XS", "S", "M", "L", "XL"],
  aliases: { age: ["2-3", "3-4", "4-5", "5-6", "7-8", "9-10", "11-12", "13-14", "14-15"] },
  bounds: {
    height: r("37-39", "40-41", "42-43", "44-46", "49-50", "54-55", "58-60", "63-65", "66-67"),
    chest: r("21-21.5", "21.5-22", "22-23", "23-24", "25-25", "27-28", "29.5-30.5", "32.5-34", "34-35"),
    waist: r("20-20.5", "21-21.5", "21.5", "22-22", "22.5-23", "24.5-25", "26-27", "28-28.5", "29-29.5"),
    hip: r("21-22", "22-23.5", "24-24.5", "24.5-25", "26-27", "28-29.5", "30.5-32", "33.5-35", "35-36"),
    inseam: r("16", "18", "19.5", "20.5", "23.5", "25.6", "27.8", "30", "31.2"),
  },
  points: true,
  notes: ["Labels print as '3T (2-3 Years)' etc.; the years are stored as the age alias. XS prints chest '25 - 25'."],
};

/* ---------------------------------------------------------------- footwear -------------------- */
const shoe = (id: string, title: string, slug: string, audience: Audience, sizes: string[], inches: number[], notes: string[] = []): Src => ({
  id, title, slug, audience, sizes, bounds: { foot_length: inches.map((x) => [cm(x), cm(x)] as [number, number]) }, points: true,
  notes: ["Sizes are US; heel-to-toe foot length.", ...notes],
});
const M_SHOES = shoe("mens-shoes", "Men's Shoe Size Guide", "mens-shoe-size-guide", "mens",
  ["6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13", "13.5", "14", "14.5", "15", "15.5", "16", "16.5"],
  [9.5, 9.7, 9.8, 10, 10.2, 10.3, 10.5, 10.7, 10.8, 11, 11.2, 11.3, 11.5, 11.7, 11.8, 12, 12.2, 12.3, 12.5, 12.6, 12.8]);
const W_SHOES = shoe("womens-shoes", "Women's Shoe Size Guide", "womens-shoe-size-guide", "womens",
  ["3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "12"],
  [8, 8.2, 8.3, 8.5, 8.7, 8.8, 9, 9.2, 9.3, 9.5, 9.7, 9.8, 10, 10.2, 10.3, 10.5, 10.8]);
const U_SHOES = shoe("unisex-shoes", "Unisex Shoe Size Guide", "unisex-shoe-size-guide", "unisex",
  ["2", "2.5", "3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13", "13.5", "14", "14.5", "15", "15.5", "16"],
  [8, 8.2, 8.3, 8.5, 8.7, 8.8, 9, 9.2, 9.3, 9.5, 9.7, 9.8, 10, 10.2, 10.3, 10.5, 10.7, 10.8, 11, 11.2, 11.3, 11.5, 11.7, 11.8, 12, 12.2, 12.3, 12.5, 12.6],
  ["Sizes are the U.S. Men column; the U.S. Women column (men's + 1.5, to 15) is not stored as an alias."]);
const kidShoes = (audience: Audience) => [
  shoe("kids-shoes-toddler", "Kids Shoe Size Guide: US Toddler", "kids-shoe-size-guide", audience,
    ["1", "1.5", "2", "2.5", "3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10"],
    [3.6, 3.7, 3.9, 4.1, 4.2, 4.4, 4.6, 4.7, 4.9, 5.1, 5.2, 5.4, 5.6, 5.7, 5.9, 6.1, 6.2, 6.4, 6.6]),
  shoe("kids-shoes-preschool", "Kids Shoe Size Guide: US Preschool", "kids-shoe-size-guide", audience,
    ["10.5", "11", "11.5", "12", "12.5", "13", "13.5", "1", "1.5", "2", "2.5", "3"],
    [6.7, 6.9, 7.1, 7.2, 7.4, 7.6, 7.7, 7.9, 8.1, 8.2, 8.4, 8.6]),
  shoe("kids-shoes-grade-school", "Kids Shoe Size Guide: US Grade School", "kids-shoe-size-guide", audience,
    ["3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7"],
    [8.6, 8.7, 8.9, 9.1, 9.2, 9.4, 9.6, 9.7, 9.9]),
];

const KID_DEPTS = [["kids-boys", "boys", "Boys"], ["kids-girls", "girls", "Girls"], ["kids-unisex", "kids", "Kids"]] as const;
const kidsFoot = KID_DEPTS.flatMap(([dept, aud, name]) =>
  kidShoes(aud).flatMap((s) => charts({ ...s, id: `${s.id}-${dept}` }, [{ group: "footwear", variant: `${name} ${s.title.split(": ")[1]} Shoes`, leaves: leaves(dept, "footwear", ["sock"]) }])),
);

const ALL_DEPTS: PersonaDepartmentId[] = ["men", "women", "unisex", "kids-boys", "kids-girls", "kids-unisex"];
const CHARTS = [
  ...charts(M_TOPS, upper("men", "Men", ["suit", "thobe"])),
  ...charts(M_BOTTOMS, lower("men", "Men")),
  ...charts(U_TOPS, upper("unisex", "Unisex")),
  ...charts(U_BOTTOMS, lower("unisex", "Unisex")),
  ...charts(W_TOPS, upper("women", "Women")),
  ...charts(W_TOPS_P, upper("women", "Women Plus")),
  ...charts(W_BOTTOMS, lower("women", "Women")),
  ...charts(W_BOTTOMS_P, lower("women", "Women Plus")),
  ...charts(BOYS, all("kids-boys", "Boys")),
  ...charts(GIRLS, all("kids-girls", "Girls")),
  ...charts(KIDS, all("kids-unisex", "Kids")),
  ...charts(M_SHOES, [{ group: "footwear", variant: "Men Shoes", leaves: leaves("men", "footwear", ["sock"]) }]),
  ...charts(W_SHOES, [{ group: "footwear", variant: "Women Shoes", leaves: leaves("women", "footwear", ["sock"]) }]),
  ...charts(U_SHOES, [{ group: "footwear", variant: "Unisex Shoes", leaves: leaves("unisex", "footwear", ["sock"]) }]),
  ...kidsFoot,
];
const claimed = new Set(CHARTS.flatMap((c) => c.coversLeaves));
const unclaimed = ALL_DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const REEBOK: BrandSeed = {
  brandKey: BRAND,
  brandName: "Reebok",
  charts: CHARTS,
  audit: {
    unsupportedDepartments: [],
    gaps: unclaimed.length
      ? [{ leaves: unclaimed, reason: "No Reebok table for these leaves: socks, swimwear, bras (not carried in Persona) and tailoring (suits/thobes)." }]
      : [],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: PAGE("mens-clothing-size-guide"), result: "Men's tops XS-5XL and bottoms XS-3XL (in)." },
    { url: PAGE("womens-clothing-size-guide"), result: "Women's tops and bottoms XXS-XXL and 1X-4X (in)." },
    { url: PAGE("unisex-clothing-size-guide"), result: "Unisex tops XS-5XL and bottoms XS-3XL (in)." },
    { url: PAGE("boys-clothing-size-guide"), result: "Boys 4-18/20 (in); waist row has a typo." },
    { url: PAGE("girls-clothing-size-guide"), result: "Girls 4-14/16 (in)." },
    { url: PAGE("kids-clothing-size-guide"), result: "Kids 3T-XL with ages (in)." },
    { url: PAGE("mens-shoe-size-guide"), result: "Men's US 6.5-16.5 heel-toe (in)." },
    { url: PAGE("womens-shoe-size-guide"), result: "Women's US 3.5-12 heel-toe (in)." },
    { url: PAGE("unisex-shoe-size-guide"), result: "Unisex US men 2-16 / women 3.5-15 heel-toe (in)." },
    { url: PAGE("kids-shoe-size-guide"), result: "Toddler 1-10, preschool 10.5-3, grade school 3-7 heel-toe (in)." },
  ],
};
