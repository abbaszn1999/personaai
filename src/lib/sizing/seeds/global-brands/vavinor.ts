import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Vavinor (Turkish womenswear), transcribed from the "Beden Tablosu" panel on the brand's own product
 * pages (vavinor.com), captured 2026-12-05 from
 *   https://www.vavinor.com/dugme-detayli-orme-triko-elbise-petrol
 * The panel has an "Uluslararası Çeviriler" tab (Beden = EU, with international alpha, US, UK/AU and IT
 * columns) and a "Beden Ölçüleri" tab giving Göğüs (bust), Bel (waist) and Basen (hips) in cm per size.
 * Each size prints one number per measurement, stored as points.
 */

const BRAND = "vavinor";
const URL = "https://www.vavinor.com/dugme-detayli-orme-triko-elbise-petrol";
const p = (...xs: number[]): SeedBound[] => xs.map((x) => [x, x] as [number, number]);
const SWIM = ["swim-top", "swim-bottom", "swimsuit", "swim-short"];
const w = (cat: "top" | "bottom" | "full-body" | "outerwear", drop: string[] = []) =>
  leafKeysFor("women", cat).filter((leaf) => !drop.includes(leaf.split(":").pop()!));

const scopes: TableScope[] = [
  { group: "tops", variant: "Women Tops", leaves: w("top", ["bra", ...SWIM]) },
  { group: "dresses", variant: "Women Dresses & Full-body", leaves: w("full-body", SWIM) },
  { group: "outerwear", variant: "Women Outerwear", leaves: w("outerwear") },
  { group: "bottoms", variant: "Women Bottoms", leaves: w("bottom", SWIM) },
];

const TABLE: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "beden-tablosu",
  title: "Beden Tablosu (Beden Ölçüleri)",
  url: URL,
  audience: "womens",
  verification: {
    verifiedAt: "2026-12-05",
    status: "verified",
    locale: "tr-TR",
    evidenceLocator: "vavinor.com PDP dugme-detayli-orme-triko-elbise-petrol > Beden Tablosu (Uluslararası Çeviriler + Beden Ölçüleri)",
  },
  sizes: ["32", "34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58", "60"],
  aliases: {
    alpha: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL", "6XL", "7XL", "8XL", "9XL", "10XL"],
    us: ["0", "2", "4", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24", "26", "28"],
    uk: ["4", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24", "26", "28", "30", "32"],
    it: ["38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58", "60", "62", "64", "66"],
  },
  bounds: {
    chest: p(78, 80.5, 83, 88, 93, 98, 103, 110.5, 115, 123, 130, 137, 144, 151, 157),
    waist: p(60, 62.5, 65, 70, 75, 80, 85, 92.5, 100, 105, 112, 119, 126, 133, 140.5),
    hip: p(83.5, 86, 88.5, 93.5, 98.5, 103.5, 108.5, 116, 123.5, 131, 137.5, 144.5, 152, 158, 165.5),
  },
  points: true,
  scopes: [],
  notes: ["Sizes are the Beden (EU) column; the EU column repeats it and is not stored as an alias. Bust (Göğüs) stored as chest."],
};

export const VAVINOR: BrandSeed = {
  brandKey: BRAND,
  brandName: "Vavinor",
  charts: scopes.flatMap((scope) => tableCharts({ ...TABLE, scopes: [scope] })),
  audit: {
    unsupportedDepartments: [
      { departments: ["men", "unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "Vavinor is a womenswear brand; its site sells women's clothing only." },
    ],
    gaps: [
      { leaves: leafKeysFor("women", "footwear"), reason: "No footwear size table on vavinor.com." },
      {
        leaves: [...leafKeysFor("women", "top"), ...leafKeysFor("women", "bottom"), ...leafKeysFor("women", "full-body")].filter((l) =>
          ["bra", ...SWIM].includes(l.split(":").pop()!),
        ),
        reason: "No swimwear or bra tables; lingerie is not carried in Persona.",
      },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: "https://www.vavinor.com/", result: "Turkish womenswear store; no standalone size guide page." },
    { url: URL, result: "Beden Tablosu: EU 32-60 with alpha/US/UK/IT conversions and bust/waist/hips cm." },
  ],
};
