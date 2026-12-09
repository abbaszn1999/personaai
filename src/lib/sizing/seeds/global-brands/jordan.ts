import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";
import { NIKE } from "./nike";

/**
 * Jordan (Nike, Inc.). Jordan products are sold on nike.com and each product page links its size
 * guide to Nike's own size-fit charts (captured 2026-12-05):
 *
 *   - adult Jordan products -> the regular Nike charts (e.g. a women's Jordan Brooklyn Fleece 1/4-zip
 *     top links https://www.nike.com/gb/size-fit/womens-tops-alpha), so the Nike seed's adult, baby,
 *     little-kids and footwear tables are reused unchanged under the jordan brand key;
 *   - older kids' Jordan products -> the dedicated "Older Kids' Jordan and ACG Clothing" chart
 *     (https://www.nike.com/gb/size-fit/acg-jordan-big-kids-clothing), which replaces Nike's generic
 *     big kids' boys/girls clothing tables (regular and Plus) here.
 */

const BRAND = "jordan";
const JK_URL = "https://www.nike.com/gb/size-fit/acg-jordan-big-kids-clothing";
const NIKE_BIG_KIDS = new Set(["boys-clothing", "boys-clothing-plus", "girls-clothing", "girls-clothing-plus"]);
const SWIM = ["swim-top", "swim-bottom", "swimsuit", "swim-short"];

const r = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map((part) => Number(part.trim()));
    return [lo, hi] as [number, number];
  });

const scopes = (dept: "kids-boys" | "kids-girls", label: string): TableScope[] => [
  { group: "tops", variant: `${label} Tops`, leaves: leafKeysFor(dept, "top").filter((l) => !l.endsWith(":bra")) },
  { group: "bottoms", variant: `${label} Bottoms`, leaves: leafKeysFor(dept, "bottom").filter((l) => !SWIM.includes(l.split(":").pop()!)) },
  { group: "dresses", variant: `${label} Full-body`, leaves: leafKeysFor(dept, "full-body").filter((l) => !SWIM.includes(l.split(":").pop()!)) },
  { group: "outerwear", variant: `${label} Outerwear`, leaves: leafKeysFor(dept, "outerwear") },
];

const jordanKids = (gender: "boys" | "girls"): OfficialTable => {
  const g = gender === "girls";
  return {
    brandKey: BRAND,
    sourceTableId: `acg-jordan-big-kids-${gender}`,
    title: `Jordan and ACG ${g ? "Girls'" : "Boys'"} Clothing (Older Kids' Jordan and ACG Clothing)`,
    url: JK_URL,
    audience: gender,
    verification: {
      verifiedAt: "2026-12-05",
      status: "verified",
      locale: "en-GB",
      evidenceLocator: "nike.com/gb/size-fit/acg-jordan-big-kids-clothing, cm view (capture sha256 prefix 3fc496b6bead66f5)",
    },
    sizes: ["S", "M", "L", "XL"],
    aliases: { numeric: ["8-9", "10-12", "14-16", "18-20"], age: ["8-10", "10-12", "12-13", "13-15"] },
    bounds: g
      ? { height: r("122-128", "128-140", "140-155", "155-159"), chest: r("63-66", "66-72", "72-80", "80-84"), waist: r("58.5-60", "60-63.5", "63.5-71", "71-76"), hip: r("65-70", "70-76", "76-86", "86-91.5") }
      : { height: r("128-132", "132-147", "147-163", "163-175"), chest: r("66-68.5", "68.5-75", "75-81", "81-89"), waist: r("61-64", "64-70", "70-76", "76-81"), hip: r("67.5-70", "70-77.5", "77.5-85", "85-91") },
    scopes: scopes(g ? "kids-girls" : "kids-boys", g ? "Girls Big Kids (Jordan)" : "Boys Big Kids (Jordan)"),
    notes: ["Body measurements; the page's cm view is stored as printed."],
  };
};

export const JORDAN: BrandSeed = {
  brandKey: BRAND,
  brandName: "Jordan",
  charts: [
    ...NIKE.charts.filter((c) => !NIKE_BIG_KIDS.has(c.sourceTableId ?? "")).map((c) => ({ ...c, brandKey: BRAND })),
    ...tableCharts(jordanKids("boys")),
    ...tableCharts(jordanKids("girls")),
  ],
  audit: NIKE.audit,
  unmodelledTables: (NIKE.unmodelledTables ?? []).map((t) => ({ ...t })),
  sourcesChecked: [
    { url: "https://www.nike.com/gb/t/jordan-brooklyn-fleece-womens-1-4-zip-top-YtAOiLay/IV7533-010", result: "Jordan PDP: sizeChartUrl = nike.com/gb/size-fit/womens-tops-alpha (Nike chart reused)." },
    { url: "https://www.nike.com/gb/t/jordan-brooklyn-fleece-older-kids-brooklyn-open-hem-trousers-CpVRLYsh/JA3194-010", result: "Jordan older kids PDP: sizeChartUrl = nike.com/gb/size-fit/acg-jordan-big-kids-clothing." },
    { url: JK_URL, result: "Boys' and girls' S-XL with numeric, age, height, chest, waist, hip (cm view stored)." },
    { url: "https://www.nike.com/gb/size-fit/acg-jordan-little-kids-clothing", result: "Not found; no Jordan-specific little kids chart, Nike's apply." },
    ...NIKE.sourcesChecked,
  ],
};
