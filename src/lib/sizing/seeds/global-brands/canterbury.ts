import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Canterbury (rugby/teamwear), transcribed from the brand's own size-guide pages linked from
 * https://www.canterbury.com/pages/size-guides (captured 2026-12-06). One HTML table per page; "These are body
 * measurements, not garment measurements." Evidence: evidence/canterbury/<page>.txt.
 */

const BRAND = "canterbury";
const U = (p: string) => `https://www.canterbury.com/pages/${p}`;
const drop = /:(bra|swim-top|swim-bottom|swim-short|swimsuit|kaftan|thobe|suit|sleep-top|sleep-bottom|sleepwear-set|sleepsuit|bathrobe|sock|snowsuit)$/;
const K = (d: PersonaDepartmentId, c: PersonaCategoryId) => leafKeysFor(d, c).filter((l) => !drop.test(l));
const GROUP = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear", footwear: "footwear" } as const;
const sc = (d: PersonaDepartmentId, n: string, cats: (keyof typeof GROUP)[]): TableScope[] => cats.map((c) => ({ group: GROUP[c], variant: n, leaves: K(d, c) }));
type O = Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes" | "points">;
const t = (id: string, title: string, page: string, audience: Audience, o: O, s: TableScope[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: U(page), audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-GB", evidenceLocator: `canterbury.com/pages/${page}, '${title}' (evidence/canterbury/${page}.txt)` },
  ...o, scopes: s,
});
const mm = (...xs: number[]): SeedBound[] => exact(xs.map((x) => x / 10));
const KD = [["kids-boys", "boys", "Boys"], ["kids-girls", "girls", "Girls"], ["kids-unisex", "kids", "Kids"]] as const;
const KS = ["6Yrs", "8Yrs", "10Yrs", "12Yrs", "14Yrs"];

const ADULT_FW: O = {
  sizes: ["4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "13", "14", "15", "16"],
  aliases: {
    uk: ["3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "12", "13", "14", "15"],
    eu: ["35.5", "36", "37", "37.5", "38", "38.5", "39.5", "40", "40.5", "41.5", "42", "42.5", "43", "44", "44.5", "45", "45.5", "47", "48.5", "49.5", "50.5"],
  },
  points: true,
  bounds: { foot_length: mm(225, 225, 235, 235, 245, 245, 250, 250, 260, 260, 270, 270, 275, 275, 285, 285, 295, 300, 310, 320, 325) },
  notes: ["Sizes are US (printed '4.0'), one unisex adult table. Length (mm) converted to cm and stored as foot length; half sizes print the same length as the size below."],
};

const TABLES = [
  t("mens-tops", "Size Guide- Topwear: Chest Size", "size-guide-for-mens-topwear", "mens", {
    sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL"],
    bounds: { chest: [[86, 91.5], [94, 99], [99, 104], [104, 109], [109, 114.5], [117, 122], [122, 129.5], [132, 134.5], [137, 142.5], [145, 150]] },
  }, sc("men", "Men Tops", ["top", "outerwear"])),
  t("mens-bottoms", "MENS BOTTOM - WAIST SIZE", "size-guide-for-mens-bottom", "mens", {
    sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL"],
    bounds: { waist: [[71, 76], [76, 81.5], [81.5, 86], [86, 91.5], [91.5, 96.5], [96.5, 102], [102, 106.5], [106.5, 112], [112, 117], [117, 122]] },
  }, sc("men", "Men Bottoms", ["bottom"])),
  t("womens-tops", "Size Guide- Women Top: Bust Size", "size-guide-for-womens-top", "womens", {
    sizes: ["6", "8", "10", "12", "14", "16", "18", "20", "22"], points: true,
    bounds: { chest: exact([76, 82, 87, 92, 97, 102, 107, 112, 117]) }, notes: ["Sizes are UK. Bust stored as chest."],
  }, sc("women", "Women Tops", ["top", "outerwear"])),
  t("womens-bottoms", "Size Guide - Waist Size", "size-guide-womens-bottomwear", "womens", {
    sizes: ["6", "8", "10", "12", "14", "16", "18", "20", "22"], points: true,
    bounds: { waist: exact([56, 64, 69, 74, 79, 84, 89, 92, 97]), hip: exact([85, 90, 95, 100, 105, 110, 115, 120, 125]) },
    notes: ["Sizes are UK. Size 20 waist prints 92 cm against 37 in (94 cm), stored as printed."],
  }, sc("women", "Women Bottoms", ["bottom"])),
  ...KD.flatMap(([d, a, n]) => [
    t(`junior-tops-${d}`, "Junior Size Guide - Topwear", "size-guide-kids-topwear", a, {
      sizes: KS, bounds: { chest: [[58.5, 61], [63.5, 66], [68.6, 73.7], [76, 81.5], [81.5, 86]] },
      notes: ["10Yrs prints '68.5 – 74.45' cm and 14Yrs '81.5 – 861' (misprints); the inch values (27-29 in, 32-34 in) are used for 10Yrs (68.6-73.7) and 14Yrs keeps 81.5 with 34 in = 86 cm."],
    }, sc(d, `${n} Junior Tops`, ["top", "outerwear"])),
    t(`junior-bottoms-${d}`, "Junior Bottom Size Guide", "size-guide-kids-bottoms", a, {
      sizes: KS, bounds: { waist: [[56, 58.5], [58.5, 61], [61, 66], [66, 71], [71, 73.5]] },
    }, sc(d, `${n} Junior Bottoms`, ["bottom"])),
    t(`junior-footwear-${d}`, "Junior Footwear- Size Guide", "junior-footwear-size-guide", a, {
      sizes: ["13C", "1", "2", "3", "4", "5", "5.5"], aliases: { eu: ["32", "33", "34.5", "35.5", "37", "38", "38.5"], us: ["13.5C", "1.5Y", "2.5Y", "3.5Y", "4.5Y", "5.5Y", "6Y"] },
      points: true, bounds: { foot_length: mm(200, 210, 215, 225, 235, 245, 245) }, notes: ["Sizes are UK. Length mm converted to cm."],
    }, sc(d, `${n} Junior Footwear`, ["footwear"])),
  ]),
  t("adult-footwear-men", "ADULT FOOTWEAR SIZING", "adult-footwear-size-guide", "mens", ADULT_FW, sc("men", "Men Footwear", ["footwear"])),
  t("adult-footwear-women", "ADULT FOOTWEAR SIZING", "adult-footwear-size-guide", "womens", ADULT_FW, sc("women", "Women Footwear", ["footwear"])),
];

const DEPTS = ["men", "women", "kids-boys", "kids-girls", "kids-unisex"] as const;
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const CANTERBURY: BrandSeed = {
  brandKey: BRAND,
  brandName: "Canterbury",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "Apparel guides are Mens, Womens or Junior; the unisex adult footwear table is stored under Men and Women." }],
    gaps: [{ leaves: rest, reason: "No full-body/dress range or chart; no sock, swimwear, sleepwear or bra chart; headguard guides are protective equipment." }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: U("size-guides"), result: "Index of 10 size guides." },
    ...["size-guide-for-mens-topwear", "size-guide-for-womens-top", "size-guide-kids-topwear", "size-guide-for-mens-bottom", "size-guide-womens-bottomwear", "size-guide-kids-bottoms", "adult-footwear-size-guide", "junior-footwear-size-guide"].map((p) => ({ url: U(p), result: "One body-measurement table (transcribed)." })),
    { url: U("adult-headguards-size-guide"), result: "Headguards (protective equipment, no Persona leaf); not read." },
  ],
};
