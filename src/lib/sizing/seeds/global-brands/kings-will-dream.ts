import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Kings Will Dream (menswear and boys), transcribed from the brand's own size guide page.
 *
 *   https://kingswilldream.com/pages/size-guide
 *
 * Captured in a real browser on 2026-12-05. Tabs: Mens Tops (chest to fit), Joggers, Shorts & Swimwear
 * (waist to fit), Jeans & Trousers (waist sizes and S/R/L leg lengths), Boxers, Footwear (UK/EU/US/CA/JP
 * conversion), Kids Clothing (age sizes with height, chest, waist) and Kids Footwear (UK/EU with foot
 * length in mm and width fittings). Each adult table prints inches and cm; cm is stored.
 */

const BRAND = "kings_will_dream";
const SOURCE_URL = "https://kingswilldream.com/pages/size-guide";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator: "size guide page tables (capture sha256 prefix f0bc169eba21b3fe)",
};
const cm = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map(Number);
    return [lo, hi] as [number, number];
  });
const FR: Record<string, number> = { "¼": 0.25, "½": 0.5, "¾": 0.75 };
const inchPoint = (...cells: string[]) => exact(cells.map((c) => { const m = c.match(/^(\d+)([¼½¾])?in$/)!; return Math.round((Number(m[1]) + (m[2] ? FR[m[2]] : 0)) * 254) / 100; }));
const base = (sourceTableId: string, title: string) => ({ brandKey: BRAND, sourceTableId, title, url: SOURCE_URL, verification: VERIFIED });

const TOPS: OfficialTable = {
  ...base("mens-tops", "Mens Tops"),
  audience: "mens",
  sizes: ["XS", "S", "M", "L", "XL", "XXL", "XXXL", "4XL"],
  bounds: { chest: cm("81-86", "89-94", "97-102", "104-109", "112-117", "119-124", "127-132", "132-137") },
  scopes: [
    { group: "tops", variant: "Men Tops", leaves: leafKeysFor("men", "top") },
    { group: "outerwear", variant: "Men Outerwear", leaves: leafKeysFor("men", "outerwear") },
  ],
  notes: ["'Chest (To Fit) Cm' stored. Outerwear uses the Tops table (no separate jacket table)."],
};

const JOGGERS: OfficialTable = {
  ...base("mens-joggers-shorts-swim", "Joggers, Shorts & Swimwear"),
  audience: "mens",
  sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"],
  bounds: { waist: cm("66-71", "76-81", "84-89", "91-97", "99-104", "107-112", "114-119", "122-127", "130-135") },
  scopes: [{ group: "bottoms", variant: "Men Joggers, Shorts & Swimwear", leaves: leafKeysFor("men", "bottom").filter((leaf) => !leaf.endsWith(":jean")) }],
  notes: ["'Waist (To Fit) Cm' stored. The tab prints two tables that agree from S to 5XL; one prints XS as 71 and the other as 66-71, stored as 66-71."],
};

const JEANS: OfficialTable = {
  ...base("mens-jeans-trousers", "Jeans & Trousers"),
  audience: "mens",
  sizes: ["28", "30", "32", "34", "36", "38", "40", "42", "44", "46", "48", "50", "52"],
  bounds: { waist: exact([71, 76, 81, 86, 91, 97, 102, 107, 112, 117, 122, 127, 132]) },
  points: true,
  scopes: [{ group: "bottoms", variant: "Men Jeans & Trousers", leaves: leafKeysFor("men", "bottom").filter((leaf) => leaf.endsWith(":jean") || leaf.endsWith(":trouser")) }],
  notes: ["One cm waist per size. Leg lengths S/R/L (76/81/86 cm) are length options, not sizes, and are not stored."],
};

const KIDS: OfficialTable = {
  ...base("kids-clothing", "Kids Clothing"),
  audience: "boys",
  sizes: ["XSB", "SB", "MB", "LB", "XLB"],
  aliases: { age: [["5", "6"], ["7", "8"], ["9", "10"], ["11", "12"], ["13", "14"]] },
  bounds: {
    height: inchPoint("45¾in", "50in", "55in", "59¾in", "64¼in"),
    chest: inchPoint("24in", "26in", "28¼in", "30¾in", "33¼in"),
    waist: inchPoint("22in", "23¼in", "25in", "26in", "28¾in"),
  },
  points: true,
  scopes: [
    { group: "tops", variant: "Boys Tops", leaves: leafKeysFor("kids-boys", "top") },
    { group: "bottoms", variant: "Boys Bottoms", leaves: leafKeysFor("kids-boys", "bottom") },
    { group: "outerwear", variant: "Boys Outerwear", leaves: leafKeysFor("kids-boys", "outerwear") },
  ],
  notes: ["Printed in inches (one value per size); converted at 2.54 cm per inch. Labels print as 'XSB (5-6 YRS)' etc.; the year ranges are stored as age aliases."],
};

const KIDS_FOOT: OfficialTable = {
  ...base("kids-footwear", "Kids Footwear"),
  audience: "boys",
  sizes: ["4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13", "13.5", "1", "1.5"],
  aliases: { eu: ["20.5", "21", "21.5", "22", "23", "23.5", "24", "25", "25.5", "26", "26.5", "27.5", "28", "28.5", "29", "30", "30.5", "31", "32", "32.5", "33", "33.5"] },
  bounds: { foot_length: exact([12.3, 12.6, 13, 13.4, 13.8, 14.2, 14.6, 14.9, 15.3, 15.7, 16.1, 16.5, 16.9, 17.2, 17.6, 18, 18.4, 18.8, 19.2, 19.6, 20, 20.5]) },
  points: true,
  scopes: [{ group: "footwear", variant: "Boys Footwear", leaves: leafKeysFor("kids-boys", "footwear").filter((leaf) => !leaf.endsWith(":sock")) }],
  notes: ["UK labels with 'Length (mm)' stored in cm. The Narrow / Standard / Wide columns are width fittings, not stored."],
};

export const KINGS_WILL_DREAM: BrandSeed = {
  brandKey: BRAND,
  brandName: "Kings Will Dream",
  charts: [TOPS, JOGGERS, JEANS, KIDS, KIDS_FOOT].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["women", "unisex", "kids-girls", "kids-unisex"], reason: "The size guide covers menswear and boys' ('B' sizes) only." }],
    gaps: [
      { leaves: [...leafKeysFor("men", "full-body"), ...leafKeysFor("kids-boys", "full-body")], reason: "No full-body table on the size guide." },
      { leaves: leafKeysFor("men", "footwear"), reason: "The men's Footwear tab is a UK/EU/US/CA/JP conversion with no foot length." },
      { leaves: leafKeysFor("kids-boys", "footwear").filter((leaf) => leaf.endsWith(":sock")), reason: "No sock table is published." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: SOURCE_URL, result: "Men's tops, joggers/shorts/swim, jeans and trousers, boxers, footwear conversion; kids clothing and kids footwear." }],
};
