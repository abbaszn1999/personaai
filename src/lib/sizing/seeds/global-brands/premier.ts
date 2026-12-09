import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Premier Workwear (Premier Clothing Ltd), transcribed from the brand's own product size guides.
 *
 *   https://www.premierworkwear.com/en-gb/catalogue/category/2-products (every product)
 *
 * Premier publishes no brand-wide size page (size-guide, sizing, size-charts all 404). Every product
 * page carries a "Size Guide" table of body 'To Fit' values (chest/bust/waist, collar for shirts), one
 * number per size, in inches and cm. All 206 product pages were downloaded on 2026-12-05 and their
 * tables compared (evidence/premier/parsed.json, rows.txt). Most products share one table per
 * department and category; those shared tables are the charts below, and the product lines whose
 * tables differ are listed as unmodelled with their product codes.
 */

const BRAND = "premier";
const SOURCE_URL = "https://www.premierworkwear.com/en-gb/catalogue/category/2-products";
const product = (slug: string) => `https://www.premierworkwear.com/en-gb/catalogue/product/${slug}`;
const verified = (locator: string) => ({
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: `product Size Guide tables (all 206 products parsed, sha256 prefix 17d831c281b1d75c); ${locator}`,
});
const scopes = (dept: PersonaDepartmentId, name: string, skip: (leaf: string) => boolean = () => false) => [
  { group: "tops" as const, variant: `${name} Tops`, leaves: leafKeysFor(dept, "top").filter((leaf) => !leaf.endsWith(":bra") && !skip(leaf)) },
  { group: "dresses" as const, variant: `${name} Full-body`, leaves: leafKeysFor(dept, "full-body") },
  { group: "outerwear" as const, variant: `${name} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
];
const POINTS_NOTE = "Each size prints one 'To Fit' body value (inches and cm); the cm value is stored as a point.";

const MEN_TOPS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "mens-chest-core",
  title: "Size Guide: Chest To Fit (men's shirts, tees, knitwear, chef's jackets, fleeces)",
  url: product("pr244-mens-stretch-fit-cotton-poplin-long-sleeve-shirt"),
  audience: "mens",
  verification: verified("shared by 30 products incl. PR244, PR218, PR400, PR657, PR692, PR823, PR840"),
  sizes: ["2XS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL"],
  bounds: { chest: exact([74, 77, 87, 96, 107, 117, 126, 136, 146, 156, 166]) },
  points: true,
  scopes: scopes("men", "Men", (leaf) => leaf === "men:top:polo-shirt"),
  notes: [
    POINTS_NOTE,
    "30 products print this table over different size spans (2XS only on knitwear PR692/PR694; 6XL only on PR840); the union is stored.",
  ],
};

const MEN_SHIRTS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "mens-collar-shirts",
  title: "Size Guide: Collar / Chest To Fit (men's collar-sized shirts)",
  url: product("pr200-mens-long-sleeve-poplin-shirt"),
  audience: "mens",
  verification: verified("shared by PR200, PR202, PR204, PR207, PR209, PR210, PR212, PR234, PR236"),
  sizes: ["14.5", "15", "15.5", "16", "16.5", "17", "17.5", "18", "18.5", "19", "20", "21", "22", "23"],
  aliases: { alpha: ["S", "S/M", "M", "M/L", "L", "L/XL", "XL", "XL/2XL", "2XL", "2XL/3XL", "3XL", "4XL", "5XL", "6XL"] },
  bounds: {
    neck: exact([37, 38, 39.5, 41, 42, 43, 44.5, 46, 47, 48, 50, 52, 54, 56]),
    chest: exact([87, 92, 96, 102, 107, 111, 117, 122, 127, 132, 137, 147, 157, 167]),
  },
  points: true,
  scopes: [{ group: "tops", variant: "Men Collar-Sized Shirts", leaves: ["men:top:shirt"] }],
  notes: [
    POINTS_NOTE,
    "SIZE is the collar in inches; 'Call Size' (S ... 6XL) is stored as the alpha alias. PR212 prints 10 sizes but 14 call sizes; its first 10 match this table.",
  ],
};

const WOMEN_TOPS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "womens-bust-core",
  title: "Size Guide: Bust To Fit (women's blouses, shirts, tees, polos, knitwear, tunics, chef's jackets, outerwear)",
  url: product("pr300-womens-long-sleeve-poplin-blouse"),
  audience: "womens",
  verification: verified("shared by 39 products incl. PR300, PR307, PR344, PR616, PR681, PR696, PR819, PR824"),
  sizes: ["2XS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL", "7XL", "8XL"],
  aliases: { uk: ["6", "8", "10", "12", "14", "16", "18", "20", "22", "24", "26", "28", "30"] },
  bounds: { chest: exact([79, 84, 89, 94, 99, 104, 109, 114, 119, 124, 129, 134, 139]) },
  points: true,
  scopes: scopes("women", "Women"),
  notes: [
    POINTS_NOTE,
    "Bust stored as chest. Products print the UK dress size (6-30) either as SIZE or as 'Call Size'; stored as the UK alias. 28 and 30 are starred ('*') on PR300/PR302.",
  ],
};

const WOMEN_BOTTOMS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "womens-waist-core",
  title: "Size Guide: Waist To Fit (women's trousers and chinos)",
  url: product("pr536-womens-straight-leg-business-trousers"),
  audience: "womens",
  verification: verified("shared by PR536, PR570"),
  sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"],
  aliases: { uk: ["8", "10", "12", "14", "16", "18", "20", "22", "24"] },
  bounds: { waist: exact([59, 64, 69, 74, 79, 84, 89, 94, 99]) },
  points: true,
  scopes: [{ group: "bottoms", variant: "Women Bottoms", leaves: leafKeysFor("women", "bottom") }],
  notes: [POINTS_NOTE],
};

const MEN_BOTTOMS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "mens-waist-core",
  title: "Size Guide: Waist To Fit (men's chinos, jeans, trousers)",
  url: product("pr560-mens-performance-chino-jeans"),
  audience: "mens",
  verification: verified("shared by PR560, PR562, PR566, PR567"),
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"],
  bounds: { waist: exact([71, 76, 80, 86, 92, 96, 100, 106, 110]) },
  points: true,
  scopes: [{ group: "bottoms", variant: "Men Bottoms", leaves: leafKeysFor("men", "bottom") }],
  notes: [POINTS_NOTE, "XXS is printed only on PR567 (Workready jeans, 'Reg & Long')."],
};

/** [id, audience, group, labels, products, reason] for every product table that is not one of the charts above. */
const OTHER_TABLES: [string, Audience, "tops" | "bottoms", string[], string, string][] = [
  ["nn200", "mens", "tops", ["S","M","L","XL","2XL","3XL","4XL"], "NN200 'Limitless' Men's Onna-Stretch Tunic", "Product-line 'Chest To Fit (cm)' table (S,M,L,XL,2XL,3XL,4XL = 94-99,101-106,108-113,115-119,121-125,127-135,145-153) that differs from the core men's chart for the same labels."],
  ["nn270", "mens", "tops", ["S","M","L","XL","2XL","3XL"], "NN270 'Unstoppable' Men's Fresh Underscrub Baselayer", "Product-line 'Chest To Fit (cm)' table (S,M,L,XL,2XL,3XL = 94-99,101-106,108-113,115-119,121-125,127-132) that differs from the core men's chart for the same labels."],
  ["nn300-nn310", "womens", "tops", ["XS","S","M","L","XL","2XL","3XL","4XL","5XL"], "NN300 'Limitless' Women's Onna-Stretch Tunic | NN310 'Invincible' Women's Onna-Stretch Tunic", "Product-line 'Bust To Fit (cm)' table (XS,S,M,L,XL,2XL,3XL,4XL,5XL = 84-86,89-91,94-96,99-101,104-109,112-117,121-124,128-132,144-147) that differs from the core women's chart for the same labels."],
  ["nn370", "womens", "tops", ["XS","S","M","L","XL","2XL","3XL"], "NN370 'Unstoppable' Women's Fresh Underscrub Baselayer", "Product-line 'Bust To Fit (cm)' table (XS,S,M,L,XL,2XL,3XL = 84-86,89-91,94-96,99-101,104-109,112-117,121-124) that differs from the core women's chart for the same labels."],
  ["nn500", "mens", "bottoms", ["S","M","L","XL","2XL","3XL"], "NN500 'Relentless' Men's Onna-Stretch Cargo Pant", "Product-line 'Waist To Fit (cm)' table (S,M,L,XL,2XL,3XL = 79-84,86-89,91-96,99-101,104-107,110-114) that differs from the core men's chart for the same labels."],
  ["nn600-nn610", "womens", "bottoms", ["XS","S","M","L","XL","2XL","3XL","4XL","5XL"], "NN600 'Relentless' Women's Onna-Stretch Cargo Pant | NN610 'Energized' Women's Onna-Stretch Jogger Pant", "Product-line 'Waist To Fit (cm)' table (XS,S,M,L,XL,2XL,3XL,4XL,5XL = 63-67,68-72,74-79,81-86,89-94,96-101,105-109,113-116,121-124) that differs from the core women's chart for the same labels."],
  ["nn800", "mens", "tops", ["S","M","L","XL","2XL","3XL","4XL"], "NN800 'Agility' Men's Panelled Fleece Jacket", "Product-line 'Chest To Fit (cm)' table (S,M,L,XL,2XL,3XL,4XL = 94-99,101-106,108-113,115-119,121-125,127-135,137-144) that differs from the core men's chart for the same labels."],
  ["nn802", "womens", "tops", ["XS","S","M","L","XL","2XL","3XL","4XL","5XL"], "NN802 Agility' Women's Panelled Fleece Jacket", "Product-line 'Bust To Fit (cm)' table (XS,S,M,L,XL,2XL,3XL,4XL,5XL = 84-86,89-91,94-96,99-101,104-109,112-114,117-121,124-127,129-134) that differs from the core women's chart for the same labels."],
  ["pr020-pr021-pr022", "mens", "tops", ["XS","S","M","L","XL","2XL","3XL","4XL"], "PR020 Utility 2.0 Oversized T-Shirt | PR021 Utility 2.0 Service Shirt | PR022 Utility 2.0 Chore Jacket", "Product-line 'Chest To Fit (cm)' table (XS,S,M,L,XL,2XL,3XL,4XL = 77,87,97,107,117,127,137,147) that differs from the core men's chart for the same labels."],
  ["pr024-pr174-pr177", "mens", "tops", ["S/M","L/XL"], "PR024 Utility 2.0 Vest Apron | PR174 Waterproof Wrap Around Tunic | PR177 'Tulip' Wrap Around Tunic", "Product-line 'Chest To Fit (cm)' table (S/M,L/XL = 84/92,100/112) that differs from the core men's chart for the same labels."],
  ["pr171", "womens", "tops", ["S","M","L","XL","2XL","3XL"], "PR171 Women's Pocket Tabard", "Product-line 'Chest To Fit (cm)' table (S,M,L,XL,2XL,3XL = 84/88,92/96,100/108,112/116,122/127,132/137) that differs from the core women's chart for the same labels."],
  ["pr172", "womens", "tops", ["S","M","L","XL"], "PR172 Women's Long Length Pocket Tabard", "Product-line 'Chest To Fit (cm)' table (S,M,L,XL = 84/88,92/96,100/108,112/116) that differs from the core women's chart for the same labels."],
  ["pr284-pr286", "mens", "tops", ["XS","S","M","L","XL","2XL","3XL","4XL","5XL"], "PR284 'Supreme' Oxford Men's Long Sleeve Shirt | PR286 'Supreme' Oxford Men's Short Sleeve Shirt", "Product-line 'Chest To Fit (cm)' table (XS,S,M,L,XL,2XL,3XL,4XL,5XL = 77,87,96,107,117,126,136,152,167) that differs from the core men's chart for the same labels."],
  ["pr384-pr386", "womens", "tops", ["2XS","S","M","L","XL","2XL","3XL","4XL","5XL"], "PR384 'Supreme' Oxford Women's Long Sleeve Shirt | PR386 'Supreme' Oxford Women's Short Sleeve Shirt", "The table prints 9 sizes but 10 'Bust To Fit (cm)' values (79,84,89,94,99,104,109,114,119,124), so values cannot be matched to sizes."],
  ["pr552-pr554-pr556", "mens", "bottoms", ["XS","S","M","L","XL","2XL"], "PR552 Chef's Pull-on Trousers | PR554 Chef's Slim Fit Trousers | PR556 Artisan Chef's Jogging Trousers", "Product-line 'Waist To Fit (cm)' table (XS,S,M,L,XL,2XL = 71-76,81-86,86-91,91-96,96-101,106-111) that differs from the core men's chart for the same labels."],
  ["pr553", "mens", "bottoms", ["XS","S","M","L","XL","2XL","3XL","4XL","5XL"], "PR553 'Essential' Chef's Trousers", "Product-line 'Waist To Fit (cm)' table (XS,S,M,L,XL,2XL,3XL,4XL,5XL (Black only) = 71-76,81-86,86-91,91-96,96-101,106-111,111-116,116-126,126-136) that differs from the core men's chart for the same labels."],
  ["pr555", "mens", "bottoms", ["XS","S","M","L","XL","2XL","3XL","4XL","5XL"], "PR555 'Essential' Chef's Cargo Pocket Trousers", "Product-line 'Waist To Fit (cm)' table (XS,S,M,L,XL,2XL,3XL,4XL,5XL = 71-76,81-86,86-91,91-96,96-101,106-111,111-116,116-126,126-136) that differs from the core men's chart for the same labels."],
  ["pr557", "mens", "bottoms", ["S","M","L","XL","2XL","3XL"], "PR557 Chef's 'Recyclight' Cargo Trouser", "Product-line 'Waist To Fit (cm)' table (S,M,L,XL,2XL,3XL = 81-86,86-91,91-96,96-101,106-111,111-116) that differs from the core men's chart for the same labels."],
  ["pr564-pr565", "mens", "bottoms", ["XS","S","M","L","XL","2XL","3XL","4XL"], "PR564 Men's Workwear Cargo Shorts | PR565 Stretchchecker Work Cargo Trouser", "Product-line 'Waist To Fit (cm)' table (XS,S,M,L,XL,2XL,3XL,4XL = 76,80,86,92,96,100,106,108) that differs from the core men's chart for the same labels."],
  ["pr572", "womens", "bottoms", ["XS","S","M","L","XL","2XL","3XL","4XL"], "PR572 Women's Performance Chino Shorts", "The table prints 8 sizes but 9 'Waist To Fit (cm)' values (59,64,69,74,79,84,89,94,99), so values cannot be matched to sizes."],
  ["pr577", "womens", "bottoms", ["XXS","XS","S","M","L","XL","2XL","3XL","4XL","5XL"], "PR577 Workready Women's Straight Leg Jeans", "The table prints 10 sizes but 9 'Waist To Fit (cm)' values (54,59,64,69,74,84,89,94,99), so values cannot be matched to sizes."],
  ["pr610", "mens", "tops", ["XS","S","M","L","XL","2XL","3XL","4XL","5XL"], "PR610 Studded Polo Shirt", "The table prints 9 sizes but 8 'Chest To Fit (cm)' values (92,100,108,116,124,132,146,156), so values cannot be matched to sizes."],
  ["pr612", "mens", "tops", ["XS","S","M","L","XL","2XL","3XL"], "PR612 Coolchecker® Studded Polo Shirt", "Product-line 'Chest To Fit (cm)' table (XS,S,M,L,XL,2XL,3XL = 83,89,96,104,112,119,122) that differs from the core men's chart for the same labels."],
  ["pr615", "mens", "tops", ["S","M","L","XL","2XL","3XL","4XL","5XL"], "PR615 Men's Coolchecker® Pique Polo Shirt", "Product-line 'Chest To Fit (cm)' table (S,M,L,XL,2XL,3XL,4XL,5XL = 89,94,99,104,112,116,122,130) that differs from the core men's chart for the same labels."],
  ["pr617", "mens", "tops", ["XS","S","M","L","XL","2XL","3XL","4XL"], "PR617 Men's Long Sleeve Coolchecker® Pique Polo Shirt", "Product-line 'Chest To Fit (cm)' table (XS,S,M,L,XL,2XL,3XL,4XL = 83,89,94,99,104,112,116,122) that differs from the core men's chart for the same labels."],
  ["pr618", "mens", "tops", ["S","M","L","XL","2XL","3XL","4XL"], "PR618 Men's Contrast Tipped Coolchecker® Polo Shirt", "Product-line 'Chest To Fit (cm)' table (S,M,L,XL,2XL,3XL,4XL = 89,94,99,104,112,116,122) that differs from the core men's chart for the same labels."],
  ["pr622", "mens", "tops", ["XXS","XS","S","M","L","XL","2XL","3XL","4XL","5XL"], "PR622 Men's Lined Polyester Waistcoat", "Product-line 'Chest To Fit (cm)' table (XXS,XS,S,M,L,XL,2XL,3XL,4XL,5XL = 66,76,86,96,106,116,126,134,142,150) that differs from the core men's chart for the same labels."],
  ["pr623", "womens", "tops", ["XXS","XS","S","M","L","XL","2XL"], "PR623 Women's Lined Polyester Waistcoat", "Product-line 'Bust To Fit (cm)' table (XXS,XS,S,M,L,XL,2XL = 72,80,88,96,104,112,120) that differs from the core women's chart for the same labels."],
  ["pr630", "mens", "tops", ["S","M","L","XL","2XL","3XL","4XL","5XL","6XL"], "PR630 Men's Coolchecker® Plus Pique Polo", "Product-line 'Chest To Fit (cm)' table (S,M,L,XL,2XL,3XL,4XL,5XL,6XL = 89,96,104,112,119,122,134,142,150) that differs from the core men's chart for the same labels."],
  ["pr631-pr808-pr811-pr817-pr995", "mens", "tops", ["S","M","L","XL","2XL","3XL","4XL"], "PR631 Men's Spun Dyed Recycled Polo Shirt | PR808 Men's Spun Dyed Recycled Zip-Through Sweat | PR811 Men's 'Recyclight' Padded Gilet | PR817 Men's 'Recyclight' Padded Jacket | PR995 'Essential' Short Sleeve Workwear Polo Shirt", "Product-line 'Chest To Fit (cm)' table (S,M,L,XL,2XL,3XL,4XL = 89,96,104,112,119,122,134) that differs from the core men's chart for the same labels."],
  ["pr633", "womens", "tops", ["XS","S","M","L","XL","2XL"], "PR633 Women's Spun Dyed Recycled Polo Shirt", "The table prints 6 sizes but 7 'Bust To Fit (cm)' values (89,96,104,112,119,122,134), so values cannot be matched to sizes."],
  ["pr646", "mens", "tops", ["XS","S","M","L","XL","2XL","3XL","4XL"], "PR646 Essential 'Coolchecker®' Short Sleeve Chef's Shirt", "Product-line 'Chest To Fit (cm)' table (XS,S,M,L,XL,2XL,3XL,4XL = 79,89,94,99,104,112,116,122) that differs from the core men's chart for the same labels."],
  ["pr647", "mens", "tops", ["XS","S","M","L","XL","2XL","3XL","4XL","5XL"], "PR647 Essential 'Coolchecker®' Long Sleeve Chef's Shirt", "The table prints 9 sizes but 8 'Chest To Fit (cm)' values (79,89,94,99,104,112,116,122), so values cannot be matched to sizes."],
  ["pr649", "mens", "tops", ["XS","S","M","L","XL","2XL","3XL","4XL","5XL"], "PR649 Coolchecker® Chef's T-shirt", "Product-line 'Chest To Fit (cm)' table (XS,S,M,L,XL,2XL,3XL,4XL,5XL = 79,89,94,99,104,112,116,122,128) that differs from the core men's chart for the same labels."],
  ["pr699", "mens", "tops", ["XS","S","M","L","XL","2XL","3XL","4XL"], "PR699 Men's V-Neck Knitted Sleeveless Sweater", "Product-line 'Chest To Fit (cm)' table (XS,S,M,L,XL,2XL,3XL,4XL = 74,77,87,96,107,117,126,136) that differs from the core men's chart for the same labels."],
  ["pr800", "mens", "tops", ["XS","S","M","L","XL","2XL","3XL","4XL","5XL"], "PR800 Selsey' Hydrochecker Jacket", "Product-line 'Chest To Fit (cm)' table (XS,S,M,L,XL,2XL,3XL,4XL,5XL = 89,96,102,109,114,120,127,135,140) that differs from the core men's chart for the same labels."],
  ["pr810-pr814", "mens", "tops", ["S","M","L","XL","2XL","3XL","4XL","5XL"], "PR810 Men's Windchecker® Printable & Recycled Softshell Jacket | PR814 Men's Windchecker® Printable & Recycled Gilet", "Product-line 'Chest To Fit (cm)' table (S,M,L,XL,2XL,3XL,4XL,5XL = 89,96,104,112,119,122,134,146) that differs from the core men's chart for the same labels."],
  ["pr812", "womens", "tops", ["XS","S","M","L","XL","2XL","3XL"], "PR812 Women's Windchecker® Printable & Recycled Softshell Jacket", "The table prints 7 sizes but 6 'Bust To Fit (cm)' values (84,89,94,99,104,109), so values cannot be matched to sizes."],
  ["pr816", "womens", "tops", ["XS","S","M","L","XL","2XL","3XL"], "PR816 Women's Windchecker® Printable & Recycled Gilet", "Product-line 'Bust To Fit (cm)' table (XS,S,M,L,XL,2XL,3XL = 84,89,94,99,104,109,128) that differs from the core women's chart for the same labels."],
  ["pr830", "mens", "tops", ["S","M","L","XL","2XL","3XL","4XL","5XL"], "PR830 Men's 'Recyclight' Full Zip Micro Fleece", "Product-line 'Chest To Fit (cm)' table (S,M,L,XL,2XL,3XL,4XL,5XL = 87,96,107,117,126,136,143,148) that differs from the core men's chart for the same labels."],
  ["pr831", "unisex", "tops", ["XS","S","M","L","XL","2XL","3XL","4XL","5XL"], "PR831 Unisex 'Recyclight' 1/4 Zip Micro Fleece", "Product-line 'Chest To Fit (cm)' table (XS,S,M,L,XL,2XL,3XL,4XL,5XL = 79,87,96,107,117,126,136,143,148) that differs from the core men's chart for the same labels."],
  ["pr832-pr842", "womens", "tops", ["XS","S","M","L","XL","2XL","3XL"], "PR832 Women's 'Recyclight' Full Zip Micro Fleece | PR842 Women's 'Recyclight Ultra' Full Zip Micro Fleece", "Product-line 'Bust To Fit (cm)' table (XS,S,M,L,XL,2XL,3XL = 86,89,94,99,104,109,114) that differs from the core women's chart for the same labels."],
];

export const PREMIER: BrandSeed = {
  brandKey: BRAND,
  brandName: "Premier",
  charts: [MEN_TOPS, MEN_SHIRTS, WOMEN_TOPS, WOMEN_BOTTOMS, MEN_BOTTOMS].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      { departments: ["unisex"], reason: "The only unisex product (PR831 micro fleece) prints its own table; listed as unmodelled." },
      { departments: ["kids-boys", "kids-girls", "kids-unisex"], reason: "Premier makes adult workwear only." },
    ],
    gaps: [
      { leaves: ["women:top:bra"], reason: "Persona does not carry lingerie." },
      {
        leaves: ["men:top:polo-shirt"],
        reason: "Men's polos print conflicting tables per line (Coolchecker 89/94/99/104/112/116/122; Spun Dyed/Essential 89/96/104/112/119/122/134; Studded); none is shared enough to stand for the brand (see unmodelled).",
      },
      { leaves: [...leafKeysFor("men", "footwear"), ...leafKeysFor("women", "footwear")], reason: "Premier sells no footwear." },
    ],
  },
  unmodelledTables: OTHER_TABLES.map(([id, audience, group, labels, products, reason]) => ({
    sourceTableId: id,
    sourceTitle: `Size Guide: ${products}`,
    sourceUrl: SOURCE_URL,
    audience,
    sizingCategory: group,
    applicability: {},
    decidingMeasurements: [],
    coversLeaves: [],
    expectedLabels: { primary: labels },
    verification: verified(products.split(" ")[0]),
    state: "unsupported" as const,
    reason,
  })),
  sourcesChecked: [
    { url: "https://www.premierworkwear.com/en-gb/size-guide", result: "404 (also /sizing, /size-charts, /fit-guide): no brand-wide size page." },
    { url: SOURCE_URL, result: "206 products; 148 print a body 'To Fit' table, the rest (aprons, hats, ties, accessories) print none or 'One size'." },
  ],
};
