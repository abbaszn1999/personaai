import { leafKeysFor, type PersonaCategoryId } from "@/modules/store/mapping/persona-taxonomy";
import type { Measurement } from "@/lib/sizing/measurements";
import type { ChartApplicability } from "@/lib/sizing/chart-schema";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * The Duke Clothing Co. (labels Duke and D555, regular / kingsize / tall menswear), transcribed from
 * the company's own size guide (captured 2026-12-05):
 *
 *   https://www.dukeclothing.com/size-fit-guide   ("Size Fit Guide" in the site footer)
 *
 * The guide is one page for both labels: a category drop-down with CM / INCHES tabs. Body "to fit"
 * tables: Chest (Shirts, T-shirts, Polo, Sweatshirts, Jackets / Knitwear, incl. Tall XL/T-XXXL/T),
 * Waist (Shorts, Jeans, Trousers), Elasticated Waist, Suit Jackets / Blazers (48-64, Short/Regular/
 * Long share chest), Suit Waistcoat (same chest), Mens Suit Trousers (waist 40-60) and Mens Formal
 * Shirts (XL-8XL). Values are stored from the CM tabs as printed.
 */

const URL = "https://www.dukeclothing.com/size-fit-guide";
const r = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map((part) => Number(part.trim()));
    return [lo, hi] as [number, number];
  });
const p = (...xs: number[]): SeedBound[] => xs.map((x) => [x, x] as [number, number]);
const L = (c: PersonaCategoryId, subs: string[]) => leafKeysFor("men", c).filter((l) => subs.includes(l.split(":").pop()!));

const CASUAL_TOPS = L("top", ["t-shirt", "polo-shirt", "shirt", "hoodie", "activewear-top"]);
const CASUAL_OTW = L("outerwear", ["jacket", "activewear-jacket"]);

interface Src {
  id: string;
  title: string;
  sizes: string[];
  bounds: Partial<Record<Measurement, SeedBound[]>>;
  points?: boolean;
  applicability?: ChartApplicability;
  scopes: TableScope[];
  notes?: string[];
}

function build(brandKey: string, brandName: string): BrandSeed {
  const t = (s: Src): OfficialTable => ({
    brandKey,
    sourceTableId: s.id,
    title: s.title,
    url: URL,
    audience: "mens",
    verification: { verifiedAt: "2026-12-05", status: "verified", locale: "en-GB", evidenceLocator: `dukeclothing.com/size-fit-guide, '${s.title}' (CM tab)` },
    sizes: s.sizes,
    bounds: s.bounds,
    points: s.points,
    applicability: s.applicability,
    scopes: s.scopes,
    notes: s.notes,
  });

  const tables: OfficialTable[] = [
    t({
      id: "chest-casual", title: "Shirts, T-shirts, Polo, Sweatshirts, Jackets",
      sizes: ["S", "M", "L", "XL", "XXL", "1XL", "2XL", "3XL", "4XL", "5XL", "6XL", "7XL", "8XL", "9XL", "10XL"],
      bounds: { chest: r("91-95", "96-100", "101-106", "107-111", "112-117", "118-125", "126-132", "133-140", "141-147", "148-155", "156-163", "164-170", "171-178", "179-186", "187-194") },
      scopes: [
        { group: "tops", variant: "Men Shirts, T-shirts, Polos & Sweatshirts", leaves: CASUAL_TOPS },
        { group: "outerwear", variant: "Men Jackets", leaves: CASUAL_OTW },
      ],
      notes: ["XXL (regular) and 1XL (kingsize) are distinct sizes in Duke's range."],
    }),
    t({
      id: "chest-casual-tall", title: "Shirts, T-shirts, Polo, Sweatshirts, Jackets (Tall)",
      sizes: ["XL/T", "XXL/T", "XXXL/T"], bounds: { chest: r("113-119", "120-126", "127-134") },
      applicability: { fitClass: "Tall" },
      scopes: [
        { group: "tops", variant: "Men Tall Shirts, T-shirts, Polos & Sweatshirts", leaves: CASUAL_TOPS },
        { group: "outerwear", variant: "Men Tall Jackets", leaves: CASUAL_OTW },
      ],
    }),
    t({
      id: "chest-knitwear", title: "Knitwear",
      sizes: ["S", "M", "L", "XL", "XXL", "1XL", "2XL", "3XL", "4XL", "5XL", "6XL"],
      bounds: { chest: r("91-95", "96-100", "101-106", "107-111", "112-117", "115-120", "120-127", "128-135", "136-143", "144-152", "153-160") },
      scopes: [
        { group: "tops", variant: "Men Knitwear", leaves: L("top", ["knit"]) },
        { group: "outerwear", variant: "Men Knitwear Cardigans", leaves: L("outerwear", ["cardigan"]) },
      ],
      notes: ["Knitwear stops at 6XL (7XL+ printed as x)."],
    }),
    t({
      id: "waist-trousers", title: "Shorts, Jeans, Trousers (to fit waist)",
      sizes: ["28", "30", "32", "34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56", "58", "60", "62", "64", "66", "68", "70"],
      bounds: { waist: p(71, 76, 81, 86, 91, 96, 101, 106, 111, 116, 122, 127, 132, 137, 142, 147, 152, 157, 162, 167, 173, 178) },
      points: true,
      scopes: [{ group: "bottoms", variant: "Men Shorts, Jeans & Trousers (waist sizes)", leaves: L("bottom", ["trouser", "jean", "short"]) }],
      notes: ["Inside leg is printed as length options (Extra Short 68 ... Tall 97 cm), not per size; not stored."],
    }),
    t({
      id: "waist-elasticated", title: "Elasticated Waist Shorts And Trousers",
      sizes: ["S", "M", "L", "XL", "XXL", "1XL", "2XL", "3XL", "4XL", "5XL", "6XL", "7XL", "8XL", "9XL", "10XL"],
      bounds: { waist: r("74-79", "81-86", "89-94", "97-99", "102-104", "104-107", "109-114", "117-122", "124-130", "132-137", "140-145", "147-152", "155-160", "163-168", "170-175") },
      scopes: [{ group: "bottoms", variant: "Men Elasticated Waist Shorts & Trousers (alpha sizes)", leaves: L("bottom", ["trouser", "short", "activewear-bottom", "sleep-bottom", "swim-short"]) }],
    }),
    t({
      id: "suit-jackets", title: "Suit Jackets / Blazers",
      sizes: ["48", "50", "52", "54", "56", "58", "60", "62", "64"],
      bounds: { chest: r("119-122", "124-127", "130-132", "135-137", "140-142", "145-147", "150-152", "155-157", "160-163") },
      scopes: [
        { group: "outerwear", variant: "Men Suit Jackets & Blazers", leaves: L("outerwear", ["blazer"]) },
        { group: "dresses", variant: "Men Suits", leaves: L("full-body", ["suit"]) },
      ],
      notes: ["Short / Regular / Long print the same chest per size (they differ in back and sleeve length); stored once. The Suit Waistcoat table prints the same chest."],
    }),
    t({
      id: "suit-trousers", title: "Mens Suit Trousers",
      sizes: ["40", "42", "44", "46", "48", "50", "52", "54", "56", "58", "60"],
      applicability: { productLine: "Suit Trousers" },
      bounds: { waist: r("99-101", "104-106", "109-111", "114-116", "119-121", "124-127", "129-132", "134-137", "139-142", "144-147", "149-152") },
      scopes: [{ group: "bottoms", variant: "Men Suit Trousers", leaves: L("bottom", ["trouser"]) }],
      notes: ["Inside leg printed as Short 74 / Regular 79 / Long 84 cm options; not stored."],
    }),
    t({
      id: "formal-shirts", title: "Mens Formal Shirts",
      sizes: ["XL", "1XL", "2XL", "3XL", "4XL", "5XL", "6XL", "7XL", "8XL"],
      applicability: { productLine: "Formal Shirts" },
      bounds: { chest: r("115-118", "120-125", "127-132", "134-139", "142-147", "149-154", "157-162", "165-170", "172-177") },
      scopes: [{ group: "tops", variant: "Men Formal Shirts", leaves: L("top", ["shirt"]) }],
      notes: ["Collar size and actual garment (armpit to armpit) also printed; not stored."],
    }),
  ];

  const claimed = new Set(tables.flatMap((x) => x.scopes.flatMap((s) => s.leaves)));
  const rest = (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor("men", c)).filter((l) => !claimed.has(l));

  return {
    brandKey,
    brandName,
    charts: tables.flatMap(tableCharts),
    audit: {
      unsupportedDepartments: [{ departments: ["women", "unisex", "kids-boys", "kids-girls", "kids-unisex"], reason: "Duke / D555 is menswear only." }],
      gaps: [
        ...(rest.length ? [{ leaves: rest, reason: "No table for sleepwear tops, jumpsuits, thobes or sets." }] : []),
        { leaves: leafKeysFor("men", "footwear"), reason: "No footwear size table in the Duke size guide." },
      ],
    },
    unmodelledTables: [],
    sourcesChecked: [
      { url: URL, result: "Category drop-down (CM/INCHES): chest casual + knitwear + tall, waist trousers/belts, inside-leg options, elasticated waist, suit jackets S/R/L, waistcoat, suit trousers, formal shirts." },
      { url: "https://www.dukeclothing.com/", result: "Wholesale site of The Duke Clothing Co., which makes the Duke and D555 labels." },
    ],
  };
}

export const buildDukeSeed = build;
export const D555: BrandSeed = build("d555", "D555");
