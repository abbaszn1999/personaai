import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Roly (Spain, workwear and promotional clothing), transcribed from the brand's own size guide page.
 *
 *   https://roly.eu/en/sizesGuide
 *
 * Captured in a real browser on 2026-12-05. The page has Top parts / Bottom parts / Shoes and Men /
 * Women / Child switches; the captured (default) view is Top parts + Men: "CM chest contour" per EU size
 * with market equivalences, footnoted "Body measurements, not garment measurements". The switches did
 * not change the table in the headless capture, so only the Men top-parts table is stored.
 */

const BRAND = "roly";
const SOURCE_URL = "https://roly.eu/en/sizesGuide";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en",
  evidenceLocator: "size guide page, Top parts + Men view (capture sha256 prefix ecb285d9a12c0b2d)",
};
const r = (...cells: string[]): SeedBound[] =>
  cells.map((c) => {
    const [lo, hi = lo] = c.split("-").map(Number);
    return [lo, hi] as [number, number];
  });

const MEN_TOPS: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "top-parts-men",
  title: "Size guide - Top parts - Men",
  url: SOURCE_URL,
  audience: "mens",
  verification: VERIFIED,
  sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL"],
  aliases: {
    it: ["S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL", "7XL"],
    us: ["6", "8", "10", "12", "14", "16", "18", "20", "22", "24"],
    de: ["XXS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"],
    jp: ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"],
  },
  bounds: { chest: r("87-90", "91-94", "95-98", "99-106", "107-114", "115-122", "123-130", "131-138", "139-146", "147-154") },
  scopes: [
    { group: "tops", variant: "Men Tops", leaves: leafKeysFor("men", "top") },
    { group: "outerwear", variant: "Men Outerwear", leaves: leafKeysFor("men", "outerwear") },
  ],
  notes: ["Labels are the EU size row (Spain, UK and France rows are identical). Mexico (34-52) is not stored."],
};

const ALL: PersonaDepartmentId[] = ["women", "unisex", "kids-girls", "kids-boys", "kids-unisex"];

export const ROLY: BrandSeed = {
  brandKey: BRAND,
  brandName: "Roly",
  charts: [MEN_TOPS].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ALL, reason: "The Women and Child views of the size guide could not be captured (the switch did not change the table headless); retry in a real browser." }],
    gaps: [
      { leaves: leafKeysFor("men", "bottom"), reason: "The Bottom parts view could not be captured (switch did not change the table)." },
      { leaves: leafKeysFor("men", "footwear"), reason: "The Shoes view could not be captured (switch did not change the table)." },
      { leaves: leafKeysFor("men", "full-body"), reason: "No full-body table on the size guide." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: SOURCE_URL, result: "Top parts / Men: chest contour XS-6XL with Spain, Italy, UK, US, France, Germany, Mexico, Japan rows. Other views not captured." }],
};
