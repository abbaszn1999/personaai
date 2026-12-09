import { leafKeysFor, type PersonaCategoryId, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { SizeAliasKey } from "@/lib/sizing/chart-schema";
import type { Audience } from "@/lib/sizing/keys";
import type { Measurement } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * GANT, transcribed from the brand's own size guide ("Find your size" > "Size Chart" drawer on
 * gant.co.uk product pages, captured 2026-12-05). The drawer is rendered from Contentful
 * `sizeGuideTable` entries embedded in the PDP payload; all 44 entries (cm and inch versions) are
 * saved as evidence (contentful-sizeGuideTable-en-GB.json). Headed "Choose the size that best
 * matches your body measurements"; every table prints one body value per size.
 *
 * Many entries are identical (men's alpha shirts/knit/jersey tops/outerwear; women's EUR
 * shirts/blazer/dresses; women's EUR pants/chino/shorts/skirts) and are stored once with the
 * entries listed in the title. Adult "Leg Length" columns print one constant per range (82 / 78 cm),
 * a per-style length rather than a body measurement, and are not stored.
 */

const BRAND = "gant";
const URL = "https://www.gant.co.uk/p/fil-a-fil-striped-shirt-persian-blue/3263043-423";
const p = (...xs: number[]): SeedBound[] => xs.map((x) => [x, x] as [number, number]);
const inch = (x: number) => Math.round(x * 25.4) / 10;

interface Src {
  id: string;
  title: string;
  entries: string;
  audience: Audience;
  sizes: string[];
  aliases?: Partial<Record<SizeAliasKey, string[]>>;
  bounds: Partial<Record<Measurement, SeedBound[]>>;
  notes?: string[];
}
const table = (s: Src, scopes: TableScope[]): OfficialTable => ({
  brandKey: BRAND,
  sourceTableId: s.id,
  title: s.title,
  url: URL,
  audience: s.audience,
  verification: {
    verifiedAt: "2026-12-05",
    status: "verified",
    locale: "en-GB",
    evidenceLocator: `gant.co.uk PDP 'Find your size' > Size Chart (cm); Contentful sizeGuideTable ${s.entries}`,
  },
  sizes: s.sizes,
  aliases: s.aliases,
  bounds: s.bounds,
  points: true,
  scopes,
  notes: s.notes,
});
const L = (d: PersonaDepartmentId, c: PersonaCategoryId, subs: string[]) => leafKeysFor(d, c).filter((l) => subs.includes(l.split(":").pop()!));

// ---- Men -------------------------------------------------------------------------------------
const MEN_ALPHA = table(
  {
    id: "mens-alpha", title: "Men Shirts / Knit / Jersey Tops / Outerwear (XS-5XL)", entries: "Mens_Clothing_Alpha_Shirts, _Knit, _JerseyTops, _OTW",
    audience: "mens", sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"],
    aliases: { uk: ["34", "36-38", "40", "42-44", "46", "48-50", "52", "54-56", "58"] },
    bounds: { chest: p(89, 95, 101, 107, 113, 119, 128, 137, 146), waist: p(76, 82, 88, 94, 100, 106, 115, 124, 133), hip: p(88, 94, 100, 106, 112, 118, 127, 136, 145) },
    notes: ["The four entries print identical values. The Shirts entry prints UK '54' for 3XL in cm (its inch version and the other entries print 52); 52 stored. Lower hip stored as hip."],
  },
  [
    { group: "tops", variant: "Men Tops", leaves: L("men", "top", ["t-shirt", "polo-shirt", "shirt", "knit", "hoodie", "activewear-top", "sleep-top"]) },
    { group: "outerwear", variant: "Men Outerwear", leaves: L("men", "outerwear", ["jacket", "cardigan", "activewear-jacket"]) },
  ],
);
const MEN_BLAZER = table(
  {
    id: "mens-eur-blazers", title: "Men Blazers (EU 44-60)", entries: "Mens_Clothing_EUR_Blazers", audience: "mens",
    sizes: ["44", "46", "48", "50", "52", "54", "56", "58", "60"], aliases: { uk: ["34", "36", "38", "40", "42", "44", "46", "48", "50"] },
    bounds: { chest: p(89, 93, 97, 101, 105, 109, 113, 117, 121), waist: p(76, 80, 84, 88, 92, 96, 100, 104, 108), hip: p(88, 92, 96, 100, 104, 108, 112, 116, 120) },
    notes: ["Sizes are EU; UK chest sizes stored as aliases. Lower hip stored as hip."],
  },
  [
    { group: "outerwear", variant: "Men Blazers", leaves: L("men", "outerwear", ["blazer"]) },
    { group: "dresses", variant: "Men Suits (blazer sizes)", leaves: L("men", "full-body", ["suit"]) },
  ],
);
const MEN_TROUSER = table(
  {
    id: "mens-eur-tailored-trousers", title: "Men Tailored Trousers (EU 44-60)", entries: "Mens_Clothing_EUR_Tailored_Trousers", audience: "mens",
    sizes: ["44", "46", "48", "50", "52", "54", "56", "58", "60"], aliases: { uk: ["34", "36", "38", "40", "42", "44", "46", "48", "50"] },
    bounds: { waist: p(76, 80, 84, 88, 92, 96, 100, 104, 108), hip: p(88, 92, 96, 100, 104, 108, 112, 116, 120) },
    notes: ["Inside leg prints 82 cm for every size (per-style length), not stored."],
  },
  [{ group: "bottoms", variant: "Men Tailored Trousers (EU sizes)", leaves: L("men", "bottom", ["trouser"]) }],
);
const MEN_INCH = table(
  {
    id: "mens-inch-jeans-chino-shorts", title: "Men Jeans / Chino / Shorts (waist 29-44)", entries: "Mens_Bottoms_Inch_Jeans, _Chino, _Shorts", audience: "mens",
    sizes: ["29", "30", "31", "32", "33", "34", "35", "36", "37", "38", "40", "42", "44"],
    bounds: {
      waist: p(78, 80.5, 83, 85.5, 88, 90.5, 93, 95.5, 98, 100.5, 105.5, 110.5, inch(45.5)),
      hip: p(90, 92.5, 95, 97.5, 100, 102.5, 105, 107.5, 110, 112.5, 117.5, inch(48.25), 127.5),
    },
    notes: [
      "cm misprints taken from the inch version: size 42 hip prints 115.5 cm (48 1/4 in = 122.6 cm) and size 44 waist prints 122.5 cm (45 1/2 in = 115.6 cm).",
      "Shorts entry stops at 40; jeans and chino run to 44. Inside leg 82 cm constant, not stored.",
    ],
  },
  [{ group: "bottoms", variant: "Men Jeans, Chinos & Shorts (waist inch sizes)", leaves: L("men", "bottom", ["jean", "trouser", "short"]) }],
);
const MEN_JERSEY_B = table(
  {
    id: "mens-alpha-jersey-bottoms", title: "Men Jersey Bottoms (XS-6XL)", entries: "Mens_Clothing_Alpha_JerseyBottoms", audience: "mens",
    sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL"],
    bounds: { waist: p(76, 82, 88, 94, 100, 106, 115, 124, 133, 142), hip: p(88, 94, 100, 106, 112, 118, 127, 136, 145, 154) },
    notes: ["UK column prints 58 for both 5XL and 6XL; not stored as an alias. Leg length 82 cm constant, not stored."],
  },
  [{ group: "bottoms", variant: "Men Jersey Bottoms (alpha sizes)", leaves: L("men", "bottom", ["trouser", "short", "activewear-bottom", "sleep-bottom"]) }],
);
const MEN_FOOT = table(
  {
    id: "mens-footwear", title: "Men Footwear", entries: "Mens_Footwear", audience: "mens",
    sizes: ["40", "41", "42", "43", "44", "45", "46"], aliases: { uk: ["6.5", "7", "8", "8.5", "9.5", "10", "11"], us: ["7.5", "8", "9", "9.5", "10.5", "11", "12"] },
    bounds: { foot_length: p(25.5, 26, 27, 27.5, 28, 29, 29.5) },
    notes: ["Sizes are EU. The 'CM' column is stored as foot length."],
  },
  [{ group: "footwear", variant: "Men Footwear", leaves: leafKeysFor("men", "footwear").filter((l) => !l.endsWith(":sock")) }],
);

// ---- Women -----------------------------------------------------------------------------------
const W_ALPHA_SRC = {
  audience: "womens" as Audience,
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"],
  uk: ["2", "4-6", "8", "10-12", "14", "16-18", "20", "22-24", "26", "28"],
  chest: [74, 80, 86, 92, 98, 104, 113, 122, 131, 140],
  waist: [59, 65, 71, 77, 83, 89, 98, 107, 116, 125],
  hip: [80, 86, 92, 98, 104, 110, 119, 128, 137, 146],
};
const wAlpha = (n: number) => ({
  sizes: W_ALPHA_SRC.sizes.slice(0, n),
  aliases: { uk: W_ALPHA_SRC.uk.slice(0, n) },
  bounds: { chest: p(...W_ALPHA_SRC.chest.slice(0, n)), waist: p(...W_ALPHA_SRC.waist.slice(0, n)), hip: p(...W_ALPHA_SRC.hip.slice(0, n)) },
});
const W_ALPHA = table(
  { id: "womens-alpha", title: "Women Knitwear / Jersey Tops / Dresses (XXS-5XL)", entries: "Womens_Clothing_Alpha_Knitwear, _JerseyTops, _Dresses (Alpha_SW prints the XS-XL subset)", audience: "womens", ...wAlpha(10) },
  [
    { group: "tops", variant: "Women Tops (alpha sizes)", leaves: L("women", "top", ["t-shirt", "shirt", "knit", "hoodie", "activewear-top", "sleep-top"]) },
    { group: "dresses", variant: "Women Dresses (alpha sizes)", leaves: L("women", "full-body", ["dress", "jumpsuit", "kaftan", "set", "sleepwear-set"]) },
  ],
);
const W_OTW = table(
  { id: "womens-alpha-outerwear", title: "Women Outerwear (XXS-2XL)", entries: "Womens_Clothing_Alpha_Outerwear", audience: "womens", ...wAlpha(7) },
  [{ group: "outerwear", variant: "Women Outerwear (alpha sizes)", leaves: L("women", "outerwear", ["jacket", "cardigan", "activewear-jacket"]) }],
);
const W_EUR = table(
  {
    id: "womens-eur-shirts-blazer-dresses", title: "Women Shirts / Blazer / Dresses (EU 32-46)", entries: "Womens_Clothing_EUR_Shirts, _Blazer, _Dresses, _WovenDresses", audience: "womens",
    sizes: ["32", "34", "36", "38", "40", "42", "44", "46"], aliases: { uk: ["4", "6", "8", "10", "12", "14", "16", "18"] },
    bounds: { chest: p(78, 82, 86, 90, 94, 98, 102, 106), waist: p(63, 67, 71, 75, 79, 83, 87, 91), hip: p(84, 88, 92, 96, 100, 104, 108, 112) },
    notes: ["Sizes are EU; UK stored as alias."],
  },
  [
    { group: "tops", variant: "Women Shirts (EU sizes)", leaves: L("women", "top", ["shirt"]) },
    { group: "outerwear", variant: "Women Blazers (EU sizes)", leaves: L("women", "outerwear", ["blazer"]) },
    { group: "dresses", variant: "Women Dresses (EU sizes)", leaves: L("women", "full-body", ["dress"]) },
  ],
);
const W_EUR_B = table(
  {
    id: "womens-eur-bottoms", title: "Women Pants / Chino / Shorts / Skirts (EU 32-46)", entries: "Womens_Bottoms_EUR_Pants, _Chino, _Shorts, Womens_Clothing_EUR_Skirts", audience: "womens",
    sizes: ["32", "34", "36", "38", "40", "42", "44", "46"], aliases: { uk: ["4", "6", "8", "10", "12", "14", "16", "18"] },
    bounds: { waist: p(63, 67, 71, 75, 79, 83, 87, 91), hip: p(84, 88, 92, 96, 100, 104, 108, 112) },
    notes: ["Four entries print identical waist/hip (skirts as 'lower hip'; shorts headed Taille/Heup). Leg length 78 cm constant, not stored."],
  },
  [{ group: "bottoms", variant: "Women Trousers, Shorts & Skirts (EU sizes)", leaves: L("women", "bottom", ["trouser", "short", "skirt"]) }],
);
const W_JEANS = table(
  {
    id: "womens-inch-jeans", title: "Women Jeans (waist 25-34)", entries: "Womens_Bottoms_Inch_Jeans", audience: "womens",
    sizes: ["25", "26", "27", "28", "29", "30", "31", "32", "33", "34"],
    bounds: { waist: p(66, 68.5, 71, 73.5, 76, 78.5, 81, 83.5, 86, 88.5), hip: p(87, 89.5, 92, 94.5, 97, 99.5, 102, 104.5, 107, 109.5) },
    notes: ["Leg length 78 cm constant, not stored."],
  },
  [{ group: "bottoms", variant: "Women Jeans (waist inch sizes)", leaves: L("women", "bottom", ["jean"]) }],
);
const W_JERSEY_B = table(
  { id: "womens-alpha-jersey-bottoms", title: "Women Jersey Bottoms (XXS-5XL)", entries: "Womens_Clothing_Alpha_JerseyBottoms", audience: "womens", sizes: W_ALPHA_SRC.sizes, aliases: { uk: W_ALPHA_SRC.uk }, bounds: { waist: p(...W_ALPHA_SRC.waist), hip: p(...W_ALPHA_SRC.hip) }, notes: ["Inside leg 78 cm constant, not stored."] },
  [{ group: "bottoms", variant: "Women Jersey Bottoms (alpha sizes)", leaves: L("women", "bottom", ["trouser", "short", "legging", "sleep-bottom"]) }],
);
const W_FOOT = table(
  {
    id: "womens-footwear", title: "Women Footwear", entries: "Womens_Footwear", audience: "womens",
    sizes: ["36", "37", "38", "39", "40", "41", "42"], aliases: { uk: ["3", "4", "4.5", "5.5", "6.5", "7", "8"], us: ["5", "6", "6.5", "7.5", "8.5", "9", "10"] },
    bounds: { foot_length: p(23, 24, 24.5, 25, 26, 26.5, 27) },
    notes: ["Sizes are EU. The 'CM' column is stored as foot length."],
  },
  [{ group: "footwear", variant: "Women Footwear", leaves: leafKeysFor("women", "footwear").filter((l) => !l.endsWith(":sock")) }],
);

// ---- Kids ------------------------------------------------------------------------------------
const KID = [["kids-boys", "boys", "Boys"], ["kids-girls", "girls", "Girls"], ["kids-unisex", "kids", "Kids"]] as const;
const kidTops = (d: PersonaDepartmentId) => L(d, "top", ["t-shirt", "shirt", "knit", "hoodie", "activewear-top", "sleep-top"]);
const kidOtw = (d: PersonaDepartmentId) => L(d, "outerwear", ["jacket", "cardigan"]);
const kidFull = (d: PersonaDepartmentId) => L(d, "full-body", ["dress", "romper", "set"]);
const kidBottom = (d: PersonaDepartmentId) => L(d, "bottom", ["trouser", "short", "skirt", "legging", "sleep-bottom"]);

const kidsSmall = KID.flatMap(([d, a, n]) => [
  table(
    {
      id: `kids-clothing-${d}`, title: "Kids Clothing (92-122/128)", entries: "Kids_Clothing", audience: a,
      sizes: ["92", "98/104", "110/116", "122/128"], aliases: { age: ["2", "3-4", "5-6", "7-8"] },
      bounds: { chest: p(52, 57, 61, inch(25.5)), waist: p(50, 54, 56, 58), hip: p(53, 59, 64, 69) },
      notes: ["Size is the EU height size. 122/128 chest prints '6550' cm; the inch version (25 1/2 in = 64.8 cm) is stored."],
    },
    [
      { group: "tops", variant: `${n} Tops (2-8 yrs)`, leaves: kidTops(d) },
      { group: "outerwear", variant: `${n} Outerwear (2-8 yrs)`, leaves: kidOtw(d) },
      { group: "dresses", variant: `${n} Full-body (2-8 yrs)`, leaves: kidFull(d) },
    ],
  ),
  table(
    {
      id: `kids-bottoms-${d}`, title: "Kids Bottoms (92-122/128)", entries: "Kids_Bottoms", audience: a,
      sizes: ["92", "98/104", "110/116", "122/128"], aliases: { age: ["2", "3-4", "5-6", "7-8"] },
      bounds: { waist: p(50, 54, 56, 58), hip: p(53, 59, 64, 69), inseam: p(38, 45, 52, 59) },
      notes: ["Leg length stored as inseam."],
    },
    [{ group: "bottoms", variant: `${n} Bottoms (2-8 yrs)`, leaves: kidBottom(d) }],
  ),
]);

const teen = (g: "boys" | "girls") =>
  g === "girls"
    ? { chest: [72, 78, 82, 84, 86], waist: [61, 65, 67, 68, 70], hip: [76, 82, 88, 92, 94], leg: [65, 71, 77, 78, 79] }
    : { chest: [71, 77, 85, 89, 92], waist: [63, 68, 73, 75, 77], hip: [74, 80, 88, 92, 95], leg: [65, 71, 77, 80, 82] };
const TEEN_SIZES = ["134/140", "146/152", "158/164", "170", "176"];
const TEEN_AGE = ["9-10", "11-12", "13-14", "15", "16"];
const teenTables = KID.flatMap(([d, a, n]) => {
  const g = d === "kids-girls" ? "girls" : "boys";
  const v = teen(g);
  const label = g === "girls" ? "Teen_Girls" : "Teen_Boys_Unisex";
  const jeans = g === "girls"
    ? { waist: [60, 61, 64, 65, 66, 67, 68, 70], hip: [73, 76, 79, 82, 85, 88, 92, 94], leg: [62, 65, 68, 71, 74, 77, 78, 79] }
    : { waist: [61, 63, 65, 68, 70, 73, 75, 77], hip: [71, 74, 77, 80, 84, 88, 92, 95], leg: [62, 65, 68, 71, 74, 77, 80, 82] };
  return [
    table(
      { id: `teen-clothing-${d}`, title: `${label.replace("_", " ")} Clothing (134/140-176)`, entries: `${label}_Clothing_Double_Sizes`, audience: a, sizes: TEEN_SIZES, aliases: { age: TEEN_AGE }, bounds: { chest: p(...v.chest), waist: p(...v.waist), hip: p(...v.hip) } },
      [
        { group: "tops", variant: `${n} Tops (9-16 yrs)`, leaves: kidTops(d) },
        { group: "outerwear", variant: `${n} Outerwear (9-16 yrs)`, leaves: kidOtw(d) },
        { group: "dresses", variant: `${n} Full-body (9-16 yrs)`, leaves: kidFull(d) },
      ],
    ),
    table(
      { id: `teen-bottoms-${d}`, title: `${label.replace("_", " ")} Bottoms (134/140-176)`, entries: `${label}_Bottoms_Double_Sizes`, audience: a, sizes: TEEN_SIZES, aliases: { age: TEEN_AGE }, bounds: { waist: p(...v.waist), hip: p(...v.hip), inseam: p(...v.leg) }, notes: ["Leg length stored as inseam."] },
      [{ group: "bottoms", variant: `${n} Bottoms (9-16 yrs)`, leaves: kidBottom(d) }],
    ),
    table(
      { id: `teen-jeans-${d}`, title: `${label.replace("_", " ")} Jeans (134-176)`, entries: `${label}_Jeans_Single_Sizes`, audience: a, sizes: ["134", "140", "146", "152", "158", "164", "170", "176"], aliases: { age: ["9", "10", "11", "12", "13", "14", "15", "16"] }, bounds: { waist: p(...jeans.waist), hip: p(...jeans.hip), inseam: p(...jeans.leg) }, notes: ["Single height sizes; leg length stored as inseam."] },
      [{ group: "bottoms", variant: `${n} Jeans (single sizes, 9-16 yrs)`, leaves: L(d, "bottom", ["trouser"]) }],
    ),
  ];
});

const TABLES = [MEN_ALPHA, MEN_BLAZER, MEN_TROUSER, MEN_INCH, MEN_JERSEY_B, MEN_FOOT, W_ALPHA, W_OTW, W_EUR, W_EUR_B, W_JEANS, W_JERSEY_B, W_FOOT, ...kidsSmall, ...teenTables];
const claimed = new Set(TABLES.flatMap((t) => t.scopes.flatMap((s) => s.leaves)));
const DEPTS = ["men", "women", "kids-boys", "kids-girls", "kids-unisex"] as const;
const unclaimed = (cats: PersonaCategoryId[]) => DEPTS.flatMap((d) => cats.flatMap((c) => leafKeysFor(d, c))).filter((l) => !claimed.has(l));

export const GANT: BrandSeed = {
  brandKey: BRAND,
  brandName: "Gant",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex"], reason: "GANT's size guide prints men's, women's, kids', teen and baby tables only." }],
    gaps: [
      { leaves: unclaimed(["top", "bottom", "full-body", "outerwear"]), reason: "No table for swimwear, bras/underwear (not carried in Persona), bodysuits, sleepsuits, bathrobes, snowsuits, thobes or men's jumpsuits/sets; baby tables not modelled." },
      { leaves: unclaimed(["footwear"]), reason: "No kids' footwear or sock size table." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: "https://www.gant.co.uk/size-guide", result: "404; the guide lives in the PDP 'Find your size' drawer." },
    {
      url: URL,
      result:
        "44 Contentful sizeGuideTable entries (cm + inch): men alpha/EUR/inch tops, blazers, trousers, jeans, footwear; women alpha/EUR tops, dresses, outerwear, bottoms, jeans, footwear; kids 92-128, teen 134-176 (double and single sizes), baby. Not modelled: belts, men's underwear (Alpha_UW), Baby_Clothing / New_Baby_Clothing (no height/age split usable for Persona baby leaves), and the 'New_' kids/teen tables (misprinted: chest '66-63', height '116-112', teen boys printed in inches under cm).",
    },
  ],
};
