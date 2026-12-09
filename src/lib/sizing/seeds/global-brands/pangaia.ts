import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * PANGAIA, transcribed from the brand's own size guide page (captured 2026-12-06):
 *
 *   https://pangaia.com/pages/size-guide
 *
 * 44 HTML tables. Every adult fit tab (Slim / Regular / Oversized / Wide / Active / Tops, for Women's,
 * Men's and Unisex "Genderless") prints one of two identical body tables: a women's-based XXS-XXL
 * (UK 4-6 ... 16-18, chest/waist/hip cm ranges) and a men's-based XXS-XXL (UK/US chest 32-34 ... 44-46).
 * Kids Size Guide (3-4 ... 11-12 yrs) and Babywear (0-3m ... 18-24m) print height/chest/waist(/hip) ranges;
 * Adults and Kids Footwear print foot length per EU size. Slippers, socks, caps, bags and homewear are
 * accessory or garment tables.
 */

const BRAND = "pangaia";
const URL = "https://pangaia.com/pages/size-guide";
const p = (...xs: number[]): SeedBound[] => xs.map((x) => [x, x] as [number, number]);
const drop = /:(bra|swim-top|swim-bottom|swim-short|swimsuit|kaftan|thobe|suit|sleep-top|sleep-bottom|sleepwear-set|sleepsuit|bathrobe|sock)$/;
const K = (d: PersonaDepartmentId, c: PersonaCategoryId) => leafKeysFor(d, c).filter((l) => !drop.test(l));
const GROUP = { top: "tops", bottom: "bottoms", "full-body": "dresses", outerwear: "outerwear", footwear: "footwear" } as const;
const APPAREL = ["top", "bottom", "full-body", "outerwear"] as const;
const sc = (d: PersonaDepartmentId, n: string, cats: readonly (keyof typeof GROUP)[]): TableScope[] => cats.map((c) => ({ group: GROUP[c], variant: n, leaves: K(d, c) }));
const t = (id: string, title: string, audience: Audience, o: Pick<OfficialTable, "sizes" | "aliases" | "bounds" | "notes" | "points">, s: TableScope[]): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience,
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en-GB", evidenceLocator: `pangaia.com/pages/size-guide, '${title}' table (evidence/pangaia/size-guide.json)` },
  ...o, scopes: s,
});

const ALPHA = ["XXS", "XS", "S", "M", "L", "XL", "XXL"];
const W_B: OfficialTable["bounds"] = {
  chest: [[76, 80], [81, 85], [86, 90], [91, 95], [96, 100], [101, 105], [106, 110]],
  waist: [[59, 63], [64, 68], [69, 73], [74, 78], [79, 83], [84, 88], [89, 93]],
  hip: [[84, 88], [89, 93], [94, 98], [99, 103], [104, 108], [109, 113], [114, 118]],
};
const W_ALIAS = { uk: [["4", "6"], ["6", "8"], ["8", "10"], ["10", "12"], ["12", "14"], ["14", "16"], ["16", "18"]], us: [["0", "2"], ["2", "4"], ["4", "6"], ["6", "8"], ["8", "10"], ["10", "12"], ["12", "14"]] };
const M_B: OfficialTable["bounds"] = {
  chest: [[82, 86], [87, 91], [92, 96], [97, 101], [102, 106], [107, 111], [112, 116]],
  waist: [[67, 71], [72, 76], [77, 81], [82, 86], [87, 91], [92, 96], [97, 101]],
  hip: [[82, 86], [87, 91], [92, 96], [97, 101], [102, 106], [107, 111], [112, 116]],
};
const W_NOTE = ["Same values on every Women's fit tab (Slim/Regular/Active/Active Motion X) and the women's-based Genderless tabs."];
const M_NOTE = ["Unisex (Genderless) items use this table: the women's-based Genderless tab carries the same XXS-XXL labels, so only one unisex chart can be stored and the men's-based one is used.", "UK/US prints chest inches (32-34 ...) and EU/IT 42-44 ...; not stored as aliases. Same values on every Men's fit tab and the men's-based Genderless tabs."];

const TABLES = [
  t("womens", "Women's Size Guide", "womens", { sizes: ALPHA, aliases: W_ALIAS, bounds: W_B, notes: W_NOTE }, sc("women", "Women Apparel", APPAREL)),
  t("mens", "Men's Size Guide", "mens", { sizes: ALPHA, bounds: M_B, notes: M_NOTE }, sc("men", "Men Apparel", APPAREL)),
  t("genderless-men", "Unisex Size Guide - Men", "unisex", { sizes: ALPHA, bounds: M_B, notes: M_NOTE }, sc("unisex", "Genderless (Men's sizing)", APPAREL)),
  ...(["kids-boys", "kids-girls", "kids-unisex"] as const).flatMap((d) => {
    const a: Audience = d === "kids-boys" ? "boys" : d === "kids-girls" ? "girls" : "kids";
    const n = d === "kids-boys" ? "Boys" : d === "kids-girls" ? "Girls" : "Kids";
    return [
      t(`kids-${d}`, "Kids Size Guide", a, {
        sizes: ["3-4yrs", "5-6yrs", "7-8yrs", "9-10yrs", "11-12yrs"],
        bounds: { height: [[98, 104], [105, 116], [117, 128], [129, 140], [141, 152]], chest: [[51, 55], [56, 60], [61, 66], [67, 72], [73, 78]], waist: [[50, 53], [54, 57], [59, 61], [62, 66], [66, 69]], hip: [[56, 60], [61, 65], [66, 70], [71, 75], [76, 80]] },
      }, sc(d, `${n} 3-12 yrs`, APPAREL)),
      t(`baby-${d}`, "Babywear Size Guide", a, {
        sizes: ["0-3m", "3-6m", "6-9m", "9-12m", "12-18m", "18-24m"],
        bounds: { height: [[56, 62], [62, 68], [69, 74], [75, 80], [81, 86], [87, 92]], chest: [[38.5, 42.5], [43, 45.5], [46, 47.25], [47.75, 49], [49.5, 50.75], [51.25, 52.5]], waist: [[38.5, 41.5], [42, 44], [44.5, 45.75], [46.25, 47.5], [48, 49], [49.5, 50.5]] },
        notes: ["Single weight value per size (6.5-12.5 kg) not stored."],
      }, sc(d, `${n} Baby`, APPAREL)),
      t(`kids-footwear-${d}`, "Kids Footwear Size Guide", a, {
        sizes: ["26", "27", "28", "29", "30", "31", "32", "33", "34"], points: true,
        bounds: { foot_length: p(17.6, 17.9, 19.2, 19.5, 20.5, 20.8, 21.45, 21.75, 22.75) },
        notes: ["Sizes are EU. Foot length printed in mm (176 ... 227.5), stored in cm. US column jumps to 2.5 at 34 and UK reads 14; neither stored."],
      }, sc(d, `${n} Footwear`, ["footwear"])),
    ];
  }),
  ...(["women", "men", "unisex"] as const).map((d) => t(`footwear-${d}`, "Adults Footwear Size Guide", d === "women" ? "womens" : d === "men" ? "mens" : "unisex", {
    sizes: ["36", "37", "38", "39", "40", "41", "42", "43", "44", "45"],
    aliases: { uk: ["3.5", "4.5", "5", "6", "7", "7.5", "8.5", "9", "10", "10.5"] },
    points: true,
    bounds: { foot_length: p(23.7, 24.7, 25.7, 26.35, 27.2, 27.55, 28.25, 28.8, 29.75, 30.1) },
    notes: ["Sizes printed 'EU36' ... 'EU45'. US Woman / US Men columns not stored. The Slippers table (EU 35-36 ... 43-44 pairs) is not stored."],
  }, sc(d, `${d === "women" ? "Women" : d === "men" ? "Men" : "Unisex"} Footwear`, ["footwear"]))),
];

const DEPTS = ["men", "women", "unisex", "kids-boys", "kids-girls", "kids-unisex"] as const;
const claimed = new Set(TABLES.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
const rest = DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear", "footwear"] as const).flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const PANGAIA: BrandSeed = {
  brandKey: BRAND,
  brandName: "PANGAIA",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [],
    gaps: [{ leaves: rest, reason: "Socks are an accessory size table (S/M by EU range); no swimwear, sleepwear or bra body chart; no suit/thobe/kaftan range." }],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Women's/Men's/Genderless fit tabs (two body tables XXS-XXL), Kids 3-12 yrs, Babywear 0-24m, Adults/Kids footwear foot length, slippers, socks, caps, bags, homewear." }],
};
