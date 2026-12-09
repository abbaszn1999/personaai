import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import { measurementsFor, type Measurement, type SizingGroup } from "@/lib/sizing/measurements";
import type { SizeAliasKey } from "@/lib/sizing/chart-schema";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import type { SeedBound } from "../types";

/**
 * Gym King, transcribed from the brand's own size guide (captured 2026-12-05, cm columns):
 *
 *   https://thegymking.com/pages/size-guide   (gymking.com redirects here)
 *
 * Tabs MENS / WOMENS ("Single Sizing", "Dual Sizing", "Leg Lengths") / KIDS ("Boys", "Girls").
 * All tables are body measurements ("How To Measure": chest, natural waist, hips, inside leg).
 */

const BRAND = "gym_king";
const URL = "https://thegymking.com/pages/size-guide";
const r = (...cells: string[]): SeedBound[] =>
  cells.map((cell) => {
    const [lo, hi = lo] = cell.split("-").map((part) => Number(part.trim()));
    return [lo, hi] as [number, number];
  });

interface Src {
  id: string;
  title: string;
  audience: Audience;
  sizes: string[];
  aliases?: Partial<Record<SizeAliasKey, string[]>>;
  bounds: Partial<Record<Measurement, SeedBound[]>>;
  points?: boolean;
  notes?: string[];
}

function charts(src: Src, scopes: TableScope[]) {
  return scopes.flatMap((scope) => {
    const allowed = new Set<string>(measurementsFor(scope.group as SizingGroup, src.audience));
    const table: OfficialTable = {
      brandKey: BRAND,
      sourceTableId: src.id,
      title: src.title,
      url: URL,
      audience: src.audience,
      verification: {
        verifiedAt: "2026-12-05",
        status: "verified",
        locale: "en-GB",
        evidenceLocator: `thegymking.com/pages/size-guide, ${src.title}, CM (capture sha256 prefix 2d319bb863085aa8)`,
      },
      sizes: src.sizes,
      aliases: src.aliases,
      bounds: Object.fromEntries(Object.entries(src.bounds).filter(([m]) => allowed.has(m))),
      points: src.points,
      scopes: [scope],
      notes: src.notes,
    };
    return tableCharts(table);
  });
}

const SWIM = ["swim-top", "swim-bottom", "swimsuit", "swim-short"];
const leaves = (dept: PersonaDepartmentId, cat: "top" | "bottom" | "full-body" | "outerwear", drop: string[] = []) =>
  leafKeysFor(dept, cat).filter((leaf) => !drop.includes(leaf.split(":").pop()!));
const apparel = (dept: PersonaDepartmentId, label: string, extraDrop: string[] = []): TableScope[] => [
  { group: "tops", variant: `${label} Tops`, leaves: leaves(dept, "top", ["bra", ...SWIM]) },
  { group: "outerwear", variant: `${label} Outerwear`, leaves: leaves(dept, "outerwear") },
  { group: "dresses", variant: `${label} Full-body`, leaves: leaves(dept, "full-body", [...SWIM, ...extraDrop]) },
  { group: "bottoms", variant: `${label} Bottoms`, leaves: leaves(dept, "bottom", SWIM) },
];

const MEN: Src = {
  id: "mens",
  title: "MENS",
  audience: "mens",
  sizes: ["XS", "S", "M", "L", "XL", "XXL", "XXXL"],
  aliases: { eu: ["44", "46", "48", "50", "52", "54", "56"], us: ["34", "36", "38", "40", "42", "44", "46"] },
  bounds: {
    chest: r("80-88", "88-96", "96-104", "104-112", "112-124", "124-136", "136-148"),
    waist: r("65-73", "73-81", "81-89", "89-97", "97-109", "109-121", "121-133"),
    hip: r("80-88", "88-96", "96-104", "104-112", "112-120", "120-128", "128-136"),
    inseam: r("78.5", "80", "81.5", "83", "84.5", "85", "86.5"),
  },
  notes: ["The 'UK' column prints the alpha size; EU and US are stored as aliases. Leg (inside leg) is one value per size."],
};

const W_SINGLE: Src = {
  id: "womens-single",
  title: "WOMENS Single Sizing",
  audience: "womens",
  sizes: ["6", "8", "10", "12", "14", "16", "18", "20"],
  aliases: { eu: ["34", "36", "38", "40", "42", "44", "46", "48"], us: ["2", "4", "6", "8", "10", "12", "14", "16"] },
  bounds: {
    chest: r("78", "83", "88", "93", "97", "102", "108", "114"),
    waist: r("61.5", "66.5", "71.5", "76.5", "81.5", "86.5", "92.5", "98.5"),
    hip: r("84.5", "89.5", "94.5", "99.5", "104.5", "109.5", "115", "121"),
  },
  points: true,
  notes: ["Sizes are UK. Bust stored as chest. Leg lengths (Petite 74 / Regular 79 cm) are per-style lengths, not stored."],
};

const W_DUAL: Src = {
  id: "womens-dual",
  title: "WOMENS Dual Sizing",
  audience: "womens",
  sizes: ["6-8", "10-12", "14-16"],
  aliases: { eu: ["34-36", "38-40", "42-44"], us: ["2-4", "6-8", "10-12"] },
  bounds: {
    chest: r("78-83", "88-93", "97-102"),
    waist: r("61.5-66.5", "71.5-76.5", "81.5-86.5"),
    hip: r("84.5-89.5", "95.5-99.5", "104.5-109.5"),
  },
  notes: ["Sizes are UK dual sizes. The 10-12 hip prints 95.5-99.5 here (94.5 in the single-sizing table); stored as printed."],
};

const kids = (gender: "boys" | "girls"): Src => {
  const g = gender === "girls";
  return {
    id: `kids-${gender}`,
    title: `KIDS ${g ? "Girls" : "Boys"}`,
    audience: gender,
    sizes: ["3-4 yrs", "5-6 yrs", "7-8 yrs", "9-10 yrs", "11-12 yrs", "13-14 yrs", "15 yrs"],
    aliases: { age: ["3-4", "5-6", "7-8", "9-10", "11-12", "13-14", "15"] },
    bounds: g
      ? {
          height: r("98-104", "110-116", "122-128", "134-140", "146-152", "158-164", "167"),
          chest: r("54-56", "58-60", "62-66", "69-72", "75-78", "83-87", "90"),
          waist: r("52-54", "55-56", "57-58", "60-62", "63-64", "65-67", "71"),
          inseam: r("45.5", "52", "60", "66", "71.5", "77.5", "78"),
        }
      : {
          height: r("98-104", "110-116", "122-128", "134-140", "146-152", "158-164", "167"),
          chest: r("54-56", "58-60", "63-66", "69-72", "75-78", "82-86", "90"),
          waist: r("52-54", "55-56", "57-59", "61-63", "66-68", "70-73", "76"),
          inseam: r("45.5", "52", "59.5", "65", "70.5", "76", "79"),
        },
    points: true,
    notes: ["The 15 yrs column prints single values; the table is flagged as point-valued so that row is accepted. Leg is inside leg."],
  };
};

const FOOT = (["men", "women", "kids-boys", "kids-girls"] as const).flatMap((d) => leafKeysFor(d, "footwear"));
const claimed = new Set(
  (["men", "women", "kids-boys", "kids-girls"] as const).flatMap((d) => apparel(d, d).flatMap((s) => s.leaves)),
);
const rest = (["men", "women", "kids-boys", "kids-girls"] as const)
  .flatMap((d) => (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c)))
  .filter((l) => !claimed.has(l));

export const GYM_KING: BrandSeed = {
  brandKey: BRAND,
  brandName: "Gym King",
  charts: [
    ...charts(MEN, apparel("men", "Men")),
    ...charts(W_SINGLE, apparel("women", "Women")),
    ...charts(W_DUAL, apparel("women", "Women Dual Sizing")),
    ...charts(kids("boys"), apparel("kids-boys", "Boys")),
    ...charts(kids("girls"), apparel("kids-girls", "Girls")),
  ],
  audit: {
    unsupportedDepartments: [
      { departments: ["unisex", "kids-unisex"], reason: "Gym King's size guide has only Mens, Womens, Boys and Girls tables." },
    ],
    gaps: [
      { leaves: FOOT, reason: "No footwear size table in Gym King's size guide." },
      ...(rest.length ? [{ leaves: rest, reason: "Swimwear and bras have no table in Gym King's guide; lingerie is not carried in Persona." }] : []),
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: URL, result: "Mens XS-XXXL; Womens single UK 6-20 and dual 6-8/10-12/14-16; leg lengths; Boys and Girls 3-15 yrs." }],
};
