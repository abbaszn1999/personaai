import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * boohoo (womenswear), transcribed from the brand's own size guide.
 *
 *   https://www.boohoo.com/pages/informational/size-guide      ("Women's size chart", UK site)
 *   https://eu.boohoo.com/pages/informational/size-guide       ("Main Range & Petite", EU site)
 *
 * Both pages were captured in a real browser on 2026-12-04 and print identical body values. The EU
 * page additionally prints the alpha labels as a header row whose cells span the UK columns
 * (XS = UK 4; S = UK 6-8; M = 10-12; L = 14-16; XL = 18-20; XXL = 22-24; XXXL = 26-28;
 * XXXXL = 30-32); the spans were read from the rendered table's colSpan attributes.
 *
 * One body chart serves every boohoo women's range. The guide's Plus, Petite, Tall and Maternity
 * columns appear only in the garment-length tables (dress, skirt, trouser and jean lengths), so a
 * Plus or Petite product is sized on this same table — its UK 18-32 rows are the plus sizes.
 *
 * boohoo's menswear is sold as BoohooMAN, a separate brand with its own guide (`boohooman.ts`).
 */

const BRAND = "boohoo";
const UK_URL = "https://www.boohoo.com/pages/informational/size-guide";
const EU_URL = "https://eu.boohoo.com/pages/informational/size-guide";
const VERIFIED = {
  verifiedAt: "2026-12-04",
  status: "verified" as const,
  locale: "en-GB",
  evidenceLocator:
    "UK size guide 'Women's size chart' (capture sha256 prefix 3200f99a776284a5) and EU size guide 'Main Range & Petite' (alpha header spans read from colSpan)",
};

const UK = ["4", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24", "26", "28", "30", "32"];
const ALPHA = ["XS", "S", "S", "M", "M", "L", "L", "XL", "XL", "XXL", "XXL", "XXXL", "XXXL", "XXXXL", "XXXXL"];
const US = ["0", "2", "4", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24", "26", "26"];
const AU = ["4", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24", "26", "28", "30", "30"];
const FR = ["32", "34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58", "58"];
const DE = ["30", "32", "34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "56"];
const IT = ["36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58", "60", "62", "62"];
const BUST = [80, 82.5, 85, 90, 95, 100, 105, 111, 117, 123, 129, 135, 141, 147, 153];
const WAIST = [62, 64.5, 67, 72, 77, 82, 87, 93, 99, 105, 111, 117, 123, 129, 135];
const HIP = [88, 90.5, 93, 98, 103, 108, 113, 119, 125, 131, 137, 143, 149, 155, 161];

const WOMEN_TOPS = leafKeysFor("women", "top").filter((leaf) => leaf !== "women:top:bra");

const WOMEN_CHART: OfficialTable = {
  brandKey: BRAND,
  sourceTableId: "womens-size-chart",
  title: "Women's size chart",
  url: UK_URL,
  audience: "womens",
  verification: VERIFIED,
  sizes: UK,
  aliases: { uk: UK, alpha: ALPHA, us: US, au: AU, eu: FR, fr: FR, de: DE, it: IT },
  bounds: { chest: exact(BUST), waist: exact(WAIST), hip: exact(HIP) },
  points: true,
  scopes: [
    { group: "tops", variant: "Women", leaves: WOMEN_TOPS },
    { group: "bottoms", variant: "Women", leaves: leafKeysFor("women", "bottom") },
    { group: "dresses", variant: "Women", leaves: leafKeysFor("women", "full-body") },
    { group: "outerwear", variant: "Women", leaves: leafKeysFor("women", "outerwear") },
  ],
  notes: [
    "Body values are printed as one number per size (point values); no widths are invented.",
    "The UK 32 column repeats UK 30's conversions on both sites (US 26, AUS 30, EU FR 58, DE 56, IT 62); kept exactly as printed.",
    "EU is the site's 'EU (FR)' column; the DE and IT columns are stored under their own systems.",
    "Alpha labels span two UK sizes each (except XS), so S, M, L ... each answer two rows, as the source prints them.",
    "The guide's inside-leg figures are per-style garment lengths ('Length guide only'), not body measurements, so bottoms carry waist and hip only.",
  ],
};

const TABLES: OfficialTable[] = [WOMEN_CHART];

const LENGTH_ONLY = (id: string, title: string, url: string) => ({
  sourceTableId: id,
  sourceTitle: title,
  sourceUrl: url,
  audience: "womens" as const,
  sizingCategory: id.includes("dress") ? ("dresses" as const) : ("bottoms" as const),
  applicability: {},
  decidingMeasurements: [],
  coversLeaves: [],
  expectedLabels: {},
  verification: VERIFIED,
  state: "unsupported" as const,
  reason:
    "Garment length by style (Mini, Midi, Skinny jean ...) for Main, Plus, Petite, Tall and Maternity; garment measurements, not body measurements, so not a size chart.",
});

export const BOOHOO: BrandSeed = {
  brandKey: BRAND,
  brandName: "boohoo",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [
      {
        departments: ["men"],
        reason: "boohoo's menswear is the separate brand BoohooMAN, which publishes its own guide (seeded as `boohooman`).",
      },
      {
        departments: ["unisex"],
        reason: "No unisex size table is published; the guide covers women only.",
      },
      {
        departments: ["kids-boys", "kids-girls", "kids-unisex"],
        reason:
          "Neither the UK nor the EU size guide publishes a kids table, and the site navigation (Womens, Dresses, Shoes ...) has no kids department.",
      },
    ],
    gaps: [
      {
        leaves: ["women:top:bra"],
        reason:
          "Bras are sized by the separate band/cup tables, which are inventoried but not modelled because Persona does not carry lingerie.",
      },
      {
        leaves: leafKeysFor("women", "footwear"),
        reason: "'Women's footwear' is a UK/EU/USA conversion table with no foot length.",
      },
    ],
  },
  unmodelledTables: [
    LENGTH_ONLY("dress-lengths", "Dress lengths", UK_URL),
    LENGTH_ONLY("skirt-lengths", "Skirt lengths", UK_URL),
    LENGTH_ONLY("trouser-lengths", "Trouser lengths", UK_URL),
    LENGTH_ONLY("jean-lengths", "Jean lengths", UK_URL),
    {
      sourceTableId: "womens-footwear",
      sourceTitle: "Women's footwear",
      sourceUrl: UK_URL,
      audience: "womens",
      sizingCategory: "footwear",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: { primary: ["3", "4", "5", "6", "7", "8", "9"] },
      verification: VERIFIED,
      state: "unsupported",
      reason: "UK 3-9 / EU 36-42 / USA-CAN 5-11 conversion only; no foot length.",
    },
    {
      sourceTableId: "band-and-cup-sizes",
      sourceTitle: "Band sizes / Cup sizes",
      sourceUrl: UK_URL,
      audience: "womens",
      sizingCategory: "tops",
      applicability: {},
      decidingMeasurements: [],
      coversLeaves: [],
      expectedLabels: {},
      verification: VERIFIED,
      state: "unsupported",
      reason:
        "Bra band (underbust 63-107 cm, EU 65-105 / GB 30-46) and cup (bust by band, A-F) tables. Lingerie is outside Persona's catalogue scope, so not modelled.",
    },
  ],
  sourcesChecked: [
    { url: UK_URL, result: "Women's size chart (UK 4-32), garment length tables, footwear conversion, band and cup tables." },
    { url: EU_URL, result: "Same body values headed 'Main Range & Petite', with the alpha header row (colSpan mapping)." },
    { url: "https://www.boohoo.com/page/size-guide.html", result: "Redirects to the UK guide." },
  ],
};
