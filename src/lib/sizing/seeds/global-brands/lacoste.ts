import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { SizingGroup } from "@/lib/sizing/measurements";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Lacoste (men, women, kids, unisex), transcribed from the brand's own interactive size guide.
 *
 *   https://www.lacoste.com/gb/sizeguide
 *
 * Captured in a real browser on 2026-12-04 by selecting every Gender / Product category / Product
 * type combination the guide offers (52 combinations, 32 distinct tables). Each table prints its
 * size rows, then every measurement twice (cm, then inches); the cm rows are stored. Shoe foot
 * lengths are printed in millimetres and stored in cm.
 */

const BRAND = "lacoste";
const SOURCE_URL = "https://www.lacoste.com/gb/sizeguide";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "Size guide, every Gender/Category/Type combination (capture lacoste-sizeguide-all.json, sha256 prefix 9c8776d1ae8efd1f)",
};

/** "77-81" -> [77, 81]; "87" -> [87, 87]. */
const r = (row: string): SeedBound[] =>
  row.split("|").map((cell) => {
    const [lo, hi = lo] = cell.trim().split("-").map(Number);
    return [lo, hi] as [number, number];
  });
const cells = (row: string) => row.split("|").map((cell) => cell.trim());
/** "34-36" -> ["34", "36"]. */
const pairs = (row: string) => cells(row).map((cell) => (cell.includes("-") ? cell.split("-") : cell));
const mm = (row: string) => exact(cells(row).map((cell) => Number(cell) / 10));

const sub = (dept: PersonaDepartmentId, category: "top" | "bottom" | "full-body" | "outerwear" | "footwear", ...keep: string[]) =>
  leafKeysFor(dept, category).filter((leaf) => keep.includes(leaf.split(":")[2]));

const base = (sourceTableId: string, title: string, audience: Audience) => ({
  brandKey: BRAND,
  sourceTableId,
  title,
  url: SOURCE_URL,
  audience,
  verification: VERIFIED,
});

// ================================================================ men

const MEN_ALPHA = "XS | S | M | L | XL | 2XL | 3XL | 4XL | 1XG | 2XG";
const MEN_NUM = "2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11";
const MEN_WAIST = "73 | 77-81 | 85-89 | 93-97 | 101-106 | 111-116 | 121 | 126 | 131 | 136";

const M_TOPS: OfficialTable = {
  ...base("men-tops-polo-tshirt-sweat-knit", "Men - Tops: Polo Shirts, T-Shirts, Sweatshirts, Knitwear", "mens"),
  sizes: cells(MEN_ALPHA),
  aliases: { numeric: cells(MEN_NUM) },
  bounds: { chest: r("87 | 93 | 101 | 109 | 117 | 125 | 129 | 134 | 139 | 144"), waist: r(MEN_WAIST) },
  points: true,
  scopes: [
    { group: "tops", variant: "Men Polos, T-Shirts & Knitwear", leaves: sub("men", "top", "polo-shirt", "t-shirt", "knit", "hoodie") },
    { group: "outerwear", variant: "Men Cardigans", leaves: sub("men", "outerwear", "cardigan") },
  ],
  notes: [
    "Polo Shirts, T-Shirts, Sweatshirts and Knitwear print the same values (the T-shirt table misprints 4XL as '4X').",
    "Numeric Sizing (2 ... 11) is Lacoste's own numeric scale, stored as the numeric alias.",
  ],
};

const M_SHIRTS: OfficialTable = {
  ...base("men-shirts", "Men - Tops: Shirts", "mens"),
  sizes: cells("37 | 38 | 39 | 40 | 41 | 42 | 43 | 44 | 45 | 46 | 48 | 50"),
  aliases: { alpha: cells("XS-S | S | S-M | M | M-L | L | L-XL | XL | XL-2XL | 2XL | 1XG | 2XG") },
  bounds: {
    neck: r("36 | 37 | 38 | 39 | 40 | 41 | 42 | 43 | 44 | 45 | 47 | 49"),
    chest: r("90 | 93 | 97 | 101 | 105 | 109 | 113 | 117 | 121 | 125 | 134 | 144"),
    waist: r("77 | 81 | 85 | 89 | 93 | 97 | 101 | 106 | 111 | 116 | 126 | 136"),
  },
  points: true,
  scopes: [{ group: "tops", variant: "Men Shirts", leaves: sub("men", "top", "shirt") }],
  notes: ["Sizes are the numeric collar size (37 ... 50); the body neck circumference is 1 cm less and is stored as neck."],
};

const M_TRACKSUITS: OfficialTable = {
  ...base("men-tracksuits", "Men - Tops: Tracksuits", "mens"),
  sizes: cells(MEN_ALPHA),
  aliases: { numeric: cells(MEN_NUM) },
  bounds: {
    chest: r("87 | 90-93 | 97-101 | 105-109 | 113-117 | 121-125 | 129 | 134 | 139 | 144"),
    waist: r(MEN_WAIST),
    hip: r("85 | 88-92 | 96-100 | 104-108 | 112-115 | 118-121 | 124 | 128 | 132 | 136"),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Men Tracksuit Tops", leaves: sub("men", "top", "activewear-top") },
    { group: "bottoms", variant: "Men Tracksuit Bottoms", leaves: sub("men", "bottom", "activewear-bottom") },
    { group: "outerwear", variant: "Men Tracksuit Jackets", leaves: sub("men", "outerwear", "activewear-jacket") },
  ],
};

const M_UNDERWEAR: OfficialTable = {
  ...base("men-underwear", "Men - Tops: Underwear", "mens"),
  sizes: cells("XXS | XS | S | M | L | XL | 2XL | 3XL"),
  aliases: { numeric: cells("1 | 2 | 3 | 4 | 5 | 6 | 7 | 8") },
  bounds: {
    chest: r("84 | 87 | 90-93 | 97-101 | 105-109 | 113-117 | 121-125 | 129"),
    waist: r("69 | 73 | 77-81 | 85-89 | 93-97 | 101-106 | 111-116 | 121"),
    hip: r("82 | 85 | 88-92 | 96-100 | 104-108 | 112-115 | 118-121 | 124"),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Men Loungewear Tops", leaves: sub("men", "top", "sleep-top") },
    { group: "bottoms", variant: "Men Loungewear Bottoms", leaves: sub("men", "bottom", "sleep-bottom") },
  ],
  notes: ["The 'Underwear' table (Lacoste's underwear and loungewear range) is stored for the loungewear leaves only; Persona does not carry underwear."],
};

const M_JACKETS: OfficialTable = {
  ...base("men-jackets-coats", "Men - Tops: Jackets & Coats", "mens"),
  sizes: cells("44 | 46 | 48 | 50 | 52 | 54 | 56 | 58 | 60 | 62 | 64 | 66"),
  aliases: { alpha: cells("XS | S | S-M | M | M-L | L | L-XL | XL | XL-2XL | 2XL | 3XL | 4XL") },
  bounds: {
    chest: r("90 | 93 | 97 | 101 | 105 | 109 | 113 | 117 | 121 | 125 | 129 | 134"),
    waist: r("77 | 81 | 85 | 89 | 93 | 97 | 101 | 106 | 111 | 116 | 121 | 126"),
  },
  points: true,
  scopes: [{ group: "outerwear", variant: "Men Jackets & Coats", leaves: sub("men", "outerwear", "jacket", "blazer") }],
  notes: ["Sizes are the numeric (EU) jacket sizes 44 ... 66; the alpha row includes in-between sizes (S-M ...), each printed once."],
};

const M_PANTS: OfficialTable = {
  ...base("men-pants-shorts", "Men - Bottoms: Pants, Shorts", "mens"),
  sizes: cells("34 | 36 | 38 | 40 | 42 | 44 | 46 | 48 | 50 | 52 | 56 | 58"),
  aliases: { us: pairs("27 | 28-29 | 30 | 32 | 33 | 34 | 36 | 38 | 40 | 41-42 | 44 | 46") },
  bounds: {
    waist: r("73 | 77 | 81 | 85 | 89 | 93 | 97 | 101 | 106 | 111 | 116 | 121"),
    hip: r("85 | 88 | 92 | 96 | 100 | 104 | 108 | 112 | 115 | 118 | 121 | 124"),
  },
  points: true,
  scopes: [{ group: "bottoms", variant: "Men Pants & Shorts", leaves: sub("men", "bottom", "trouser", "short") }],
  notes: [
    "Sizes are the numeric (FR) sizes; 54 is not printed (52 is followed by 56). US 28-29 and 41-42 are each one column.",
    "The alpha row repeats letters (XS, S, S, M, M ...) and is not stored.",
  ],
};

const M_DENIM: OfficialTable = {
  ...base("men-denims", "Men - Bottoms: Denims", "mens"),
  sizes: cells("36 | 38 | 40 | 42 | 44 | 46 | 48 | 50 | 52 | 54 | 56 | 58"),
  aliases: { us: pairs("28-29 | 30 | 32 | 33 | 34 | 36 | 38 | 40 | 42 | 44 | 46 | 48") },
  bounds: {
    waist: r("77 | 81 | 85 | 89 | 93 | 97 | 101 | 106 | 111 | 116 | 121 | 126"),
    hip: r("88 | 92 | 96 | 100 | 104 | 108 | 112 | 115 | 118 | 121 | 124 | 128"),
  },
  points: true,
  scopes: [{ group: "bottoms", variant: "Men Denim", leaves: sub("men", "bottom", "jean") }],
  notes: ["Sizes are the numeric (FR) sizes; the US waist sizes are the us alias."],
};

const M_SWIM: OfficialTable = {
  ...base("men-swimwear", "Men - Bottoms: Swimwear", "mens"),
  sizes: cells("34 | 36 | 38 | 40 | 42 | 44 | 46 | 48 | 50 | 52 | 54 | 56"),
  bounds: {
    waist: r("73 | 77 | 81 | 85 | 89 | 93 | 97 | 101 | 106 | 111 | 116 | 121"),
    hip: r("85 | 88 | 92 | 96 | 100 | 104 | 108 | 112 | 115 | 118 | 121 | 124"),
  },
  points: true,
  scopes: [{ group: "bottoms", variant: "Men Swim Shorts", leaves: sub("men", "bottom", "swim-short") }],
  notes: ["The US row prints 28 twice (28, 28-29) and the alpha row repeats letters, so neither is stored."],
};

const M_SHOES: OfficialTable = {
  ...base("men-shoes", "Men - Shoes", "mens"),
  sizes: cells("39.5 | 40 | 40.5 | 41 | 42 | 42.5 | 43 | 44 | 44.5 | 45 | 46 | 46.5 | 47 | 48"),
  aliases: {
    uk: cells("6 | 6.5 | 7 | 7.5 | 8 | 8.5 | 9 | 9.5 | 10 | 10.5 | 11 | 11.5 | 12 | 13"),
    us: cells("7 | 7.5 | 8 | 8.5 | 9 | 9.5 | 10 | 10.5 | 11 | 11.5 | 12 | 12.5 | 13 | 14"),
  },
  bounds: { foot_length: mm("246 | 250 | 254 | 258 | 262 | 267 | 271 | 275 | 279 | 284 | 288 | 292 | 296 | 305") },
  points: true,
  scopes: [{ group: "footwear", variant: "Men Shoes", leaves: leafKeysFor("men", "footwear").filter((leaf) => !leaf.endsWith(":sock")) }],
  notes: ["Sizes are EU (printed 'EU 39.5'); foot length is printed in mm and stored in cm."],
};

// ================================================================ socks (men, women, unisex print the same table)

const socks = (dept: "men" | "women" | "unisex"): OfficialTable => ({
  ...base(`${dept}-socks`, `${dept === "men" ? "Men" : dept === "women" ? "Women" : "Unisex"} - Accessories: Socks`, dept === "men" ? "mens" : dept === "women" ? "womens" : "unisex"),
  sizes: ["36-40", "41-46"],
  bounds: { foot_length: r("22.3-25.6 | 25.7-29.5") },
  scopes: [{ group: "footwear", variant: `${dept === "men" ? "Men" : dept === "women" ? "Women" : "Unisex"} Socks`, leaves: sub(dept, "footwear", "sock") }],
  notes: ["Sock sizes are EU ranges (UK 4-6.5 and 7.5-11, not stored); foot length is the printed cm range."],
});

// ================================================================ women

const W_ALPHA = "XS | S | M | L | XL";
const W_NUM = "32 | 34-36 | 38-40 | 42-44 | 46-48";
const W_UK = "4 | 6-8 | 10-12 | 14-16 | 18-20";
const W_WAIST = "60 | 64-68 | 72-76 | 80-84 | 89-94";
const W_HIP = "86 | 90-94 | 98-102 | 106-110 | 115-120";
const W_THIGH = "51 | 53-55 | 57-59 | 61-64 | 66-69";

const W_TOPS: OfficialTable = {
  ...base("women-tops", "Women - Tops (Polo Shirts, T-Shirts, Dresses & Skirts, Tops, Shirts, Sweatshirts, Knitwear, Tracksuits, Jackets & Coats)", "womens"),
  sizes: cells(W_ALPHA),
  aliases: { fr: pairs(W_NUM), uk: pairs(W_UK) },
  bounds: {
    chest: r("78 | 82-86 | 90-94 | 98-102 | 107-112"),
    waist: r(W_WAIST),
    hip: r(W_HIP),
    sleeve: r("57 | 57-58 | 59 | 60-61 | 61-62"),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Women Tops", leaves: sub("women", "top", "t-shirt", "shirt", "knit", "hoodie", "activewear-top") },
    { group: "dresses", variant: "Women Dresses", leaves: sub("women", "full-body", "dress", "jumpsuit", "kaftan", "set") },
    { group: "bottoms", variant: "Women Skirts", leaves: sub("women", "bottom", "skirt") },
    { group: "outerwear", variant: "Women Jackets & Coats", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: [
    "All nine women's 'Tops' types (including Dresses & Skirts, Tracksuits and Jackets & Coats) print this one table.",
    "Numeric Sizing (32, 34-36 ...) is the French size, stored as fr; 'Arm Length' is stored as sleeve.",
  ],
};

const W_PANTS: OfficialTable = {
  ...base("women-pants", "Women - Bottoms: Pants", "womens"),
  sizes: cells(W_ALPHA),
  aliases: { fr: pairs(W_NUM), uk: pairs(W_UK) },
  bounds: { waist: r(W_WAIST), hip: r(W_HIP), thigh: r(W_THIGH), inseam: r("78 | 78 | 78 | 78 | 78") },
  points: true,
  scopes: [{ group: "bottoms", variant: "Women Pants", leaves: sub("women", "bottom", "trouser", "legging") }],
};

const W_SHORTS: OfficialTable = {
  ...base("women-shorts", "Women - Bottoms: Shorts", "womens"),
  sizes: cells(W_ALPHA),
  aliases: { fr: pairs(W_NUM), uk: pairs(W_UK) },
  bounds: { waist: r(W_WAIST), hip: r(W_HIP), thigh: r(W_THIGH) },
  points: true,
  scopes: [{ group: "bottoms", variant: "Women Shorts", leaves: sub("women", "bottom", "short") }],
};

const W_DENIM: OfficialTable = {
  ...base("women-denims", "Women - Bottoms: Denims", "womens"),
  sizes: cells("24 | 25 | 26 | 27 | 28 | 29 | 30 | 31 | 32 | 33 | 34"),
  bounds: {
    waist: r("61 | 64 | 66 | 69 | 71 | 74 | 76 | 79 | 81 | 84 | 86"),
    hip: r("87 | 90 | 92 | 95 | 97 | 100 | 102 | 105 | 107 | 110 | 112"),
    thigh: r("51 | 53 | 54 | 55 | 57 | 58 | 59 | 60 | 62 | 63 | 64"),
    inseam: r("78 | 78 | 78 | 78 | 78 | 78 | 78 | 78 | 78 | 78 | 78"),
  },
  points: true,
  scopes: [{ group: "bottoms", variant: "Women Denim", leaves: sub("women", "bottom", "jean") }],
  notes: ["Sizes are the US waist sizes. The numeric row repeats sizes (38, 38; 42, 42) and is not stored."],
};

const W_SHOES: OfficialTable = {
  ...base("women-shoes", "Women - Shoes", "womens"),
  sizes: cells("35.5 | 36 | 37 | 37.5 | 38 | 39 | 39.5 | 40 | 40.5 | 41 | 42"),
  aliases: {
    uk: cells("3 | 3.5 | 4 | 4.5 | 5 | 5.5 | 6 | 6.5 | 7 | 7.5 | 8"),
    us: cells("5 | 5.5 | 6 | 6.5 | 7 | 7.5 | 8 | 8.5 | 9 | 9.5 | 10"),
  },
  bounds: { foot_length: mm("220 | 225 | 229 | 233 | 237 | 242 | 246 | 250 | 254 | 258 | 262") },
  points: true,
  scopes: [{ group: "footwear", variant: "Women Shoes", leaves: leafKeysFor("women", "footwear").filter((leaf) => !leaf.endsWith(":sock")) }],
  notes: ["Sizes are EU; foot length is printed in mm and stored in cm."],
};

// ================================================================ kids

function kids(dept: "kids-boys" | "kids-girls"): OfficialTable {
  const boys = dept === "kids-boys";
  return {
    ...base(boys ? "kids-boys" : "kids-girls", boys ? "Kids - Boys (Tops, Bottoms)" : "Kids - Girls (Tops, Bottoms)", boys ? "boys" : "girls"),
    sizes: cells(boys ? "1A | 2A | 3A | 4A | 5A | 6A | 8A | 10A | 12A | 14A | 16A" : "2A | 3A | 4A | 5A | 6A | 8A | 10A | 12A | 14A | 16A"),
    bounds: boys
      ? {
          chest: r("50 | 53 | 54 | 56 | 58 | 61 | 64 | 71 | 78 | 86 | 92"),
          waist: r("49 | 51 | 53 | 54 | 55 | 56 | 59 | 64 | 68 | 73 | 76"),
          hip: r("50 | 53 | 56 | 60 | 62 | 64 | 68 | 74 | 81 | 89 | 94"),
          height: r("80 | 92 | 98 | 104 | 110 | 116 | 128 | 140 | 152 | 164 | 176"),
        }
      : {
          chest: r("53 | 54 | 56 | 58 | 61 | 65 | 72 | 78 | 83 | 87"),
          waist: r("51 | 53 | 54 | 55 | 56 | 58 | 62 | 66 | 67 | 69"),
          hip: r("53 | 56 | 60 | 62 | 64 | 70 | 77 | 84 | 88 | 92"),
          height: r("92 | 98 | 104 | 110 | 116 | 128 | 140 | 152 | 164 | 166"),
        },
    points: true,
    scopes: [
      { group: "tops", variant: boys ? "Boys Tops" : "Girls Tops", leaves: leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra")) },
      { group: "bottoms", variant: boys ? "Boys Bottoms" : "Girls Bottoms", leaves: leafKeysFor(dept, "bottom") },
      { group: "dresses", variant: boys ? "Boys Full-body" : "Girls Full-body", leaves: leafKeysFor(dept, "full-body") },
      { group: "outerwear", variant: boys ? "Boys Outerwear" : "Girls Outerwear", leaves: leafKeysFor(dept, "outerwear") },
    ],
    notes: [
      "Sizes are the French age sizes as printed ('2A' = 2 years). The Tops and Bottoms tables print the same waist, hip and height; Tops adds chest.",
      ...(boys ? [] : ["16A is printed with height 166."]),
    ],
  };
}

const KID_SHOES: [string, number][] = [
  // New Born
  ["15", 94], ["16", 102], ["17", 108], ["19", 115],
  // Baby (EU 19 = 115 mm, as in New Born)
  ["19.5", 119], ["20.5", 123], ["21", 127], ["21.5", 130], ["22", 134], ["23", 138], ["23.5", 142], ["24", 146], ["25", 150], ["25.5", 153], ["26", 157], ["26.5", 161], ["27.5", 165],
  // Children
  ["28", 169], ["28.5", 172], ["29", 176], ["30", 180], ["30.5", 184], ["31", 188], ["32", 192], ["32.5", 196], ["33", 200], ["34", 204],
  // Teen
  ["34.5", 209], ["35", 213], ["35.5", 217], ["36", 221], ["37", 226], ["37.5", 230], ["38", 234], ["39", 238],
];

const kidShoes = (dept: "kids-girls" | "kids-boys" | "kids-unisex"): OfficialTable => ({
  ...base(`kids-shoes-${dept}`, "Kids - Shoes (New Born, Baby, Children, Teen)", dept === "kids-girls" ? "girls" : dept === "kids-boys" ? "boys" : "kids"),
  sizes: KID_SHOES.map(([eu]) => eu),
  bounds: { foot_length: exact(KID_SHOES.map(([, foot]) => foot / 10)) },
  points: true,
  scopes: [{ group: "footwear", variant: dept === "kids-girls" ? "Girls Shoes" : dept === "kids-boys" ? "Boys Shoes" : "Kids Shoes", leaves: leafKeysFor(dept, "footwear").filter((leaf) => !leaf.endsWith(":sock")) }],
  notes: [
    "Joins the New Born (EU 15-19), Baby (EU 19-27.5), Children (EU 28-34) and Teen (EU 34.5-39) tables on the EU size; EU 19 is printed in New Born and Baby with the same 115 mm, stored once. Foot length is printed in mm and stored in cm.",
    "UK and US are not stored: the Teen table restarts at UK 2 / US 3, numbers the Baby tables already use for smaller feet.",
  ],
});

// ================================================================ unisex

const U_TOPS: OfficialTable = {
  ...base("unisex-tops", "Unisex - Tops: Polo Shirts, T-Shirts, Sweatshirts, Knitwear", "unisex"),
  sizes: cells("XXS | XS | S | M | L | XL | 2XL | 3XL"),
  bounds: {
    chest: r("84 | 87 | 90-93 | 97-101 | 105-109 | 113-117 | 121-125 | 129"),
    waist: r("69 | 73 | 77-81 | 85-89 | 93-97 | 101-106 | 111-116 | 121"),
  },
  points: true,
  scopes: [{ group: "tops", variant: "Unisex Tops", leaves: sub("unisex", "top", "t-shirt", "knit", "hoodie", "activewear-top") }],
};

const U_SHIRTS: OfficialTable = {
  ...base("unisex-shirts", "Unisex - Tops: Shirts", "unisex"),
  sizes: cells("37 | 38 | 39 | 40 | 41 | 42 | 43"),
  aliases: { alpha: cells("XS-S | S | S-M | M | M-L | L | L-XL") },
  bounds: {
    neck: r("36 | 37 | 38 | 39 | 40 | 41 | 42"),
    chest: r("90 | 93 | 97 | 101 | 105 | 109 | 113"),
    waist: r("77 | 81 | 85 | 89 | 93 | 97 | 101"),
  },
  points: true,
  scopes: [{ group: "tops", variant: "Unisex Shirts", leaves: sub("unisex", "top", "shirt") }],
  notes: ["Sizes are the numeric collar size; the body neck circumference is stored as neck."],
};

const TABLES: OfficialTable[] = [
  M_TOPS, M_SHIRTS, M_TRACKSUITS, M_UNDERWEAR, M_JACKETS, M_PANTS, M_DENIM, M_SWIM, M_SHOES,
  socks("men"), socks("women"), socks("unisex"),
  W_TOPS, W_PANTS, W_SHORTS, W_DENIM, W_SHOES,
  kids("kids-boys"), kids("kids-girls"), kidShoes("kids-girls"), kidShoes("kids-boys"), kidShoes("kids-unisex"),
  U_TOPS, U_SHIRTS,
];

const unmodelled = (sourceTableId: string, sourceTitle: string, audience: Audience, sizingCategory: SizingGroup, reason: string) => ({
  sourceTableId,
  sourceTitle,
  sourceUrl: SOURCE_URL,
  audience,
  sizingCategory,
  applicability: {},
  decidingMeasurements: [],
  coversLeaves: [],
  expectedLabels: {},
  verification: VERIFIED,
  state: "unsupported" as const,
  reason,
});

export const LACOSTE: BrandSeed = {
  brandKey: BRAND,
  brandName: "Lacoste",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [],
    gaps: [
      { leaves: sub("men", "full-body", "suit", "jumpsuit", "thobe", "set", "sleepwear-set"), reason: "No suit, jumpsuit, set or nightwear-set table is published." },
      { leaves: ["women:top:bra", "kids-girls:top:bra"], reason: "Persona does not carry lingerie." },
      { leaves: [...sub("women", "top", "swim-top", "sleep-top"), ...sub("women", "bottom", "swim-bottom", "sleep-bottom"), ...sub("women", "full-body", "swimsuit", "sleepwear-set")], reason: "No women's swimwear or nightwear table is published." },
      { leaves: ["kids-girls:footwear:sock", "kids-boys:footwear:sock", "kids-unisex:footwear:sock"], reason: "The kids' socks table prints one size 'TU' with a 12 cm foot length; not a size range." },
      {
        leaves: [...leafKeysFor("kids-unisex", "top"), ...leafKeysFor("kids-unisex", "bottom"), ...leafKeysFor("kids-unisex", "full-body"), ...leafKeysFor("kids-unisex", "outerwear")],
        reason: "Kids clothing is sized on the separate Boys and Girls tables; there is no baby or unisex kids clothing table.",
      },
      {
        leaves: [...leafKeysFor("unisex", "bottom"), ...leafKeysFor("unisex", "full-body"), ...leafKeysFor("unisex", "outerwear"), ...leafKeysFor("unisex", "footwear").filter((leaf) => !leaf.endsWith(":sock"))],
        reason: "The Unisex guide covers tops (polo shirts, T-shirts, sweatshirts, knitwear, shirts) and accessories only.",
      },
    ],
  },
  unmodelledTables: [
    unmodelled("belts", "Men / Women - Accessories: Belts", "mens", "bottoms", "Belt sizes by waist; accessories are not Persona leaves."),
    unmodelled("hats", "Hats, Caps & Beanies", "mens", "tops", "Head circumference M/L (kids S/M); headwear is not a Persona leaf."),
    unmodelled("gloves", "Gloves", "mens", "tops", "Hand circumference S-M/L-XL; gloves are not a Persona leaf."),
    unmodelled("kids-socks", "Kids - Accessories: Socks", "kids", "footwear", "One size 'TU' with 12 cm foot length."),
  ],
  sourcesChecked: [
    { url: SOURCE_URL, result: "52 Gender/Category/Type combinations captured (Men 17, Women 17, Kids 10, Unisex 8); 32 distinct tables." },
    { url: "https://www.lacoste.com/gb/size-guide.html", result: "404; the guide lives at /gb/sizeguide." },
  ],
};
