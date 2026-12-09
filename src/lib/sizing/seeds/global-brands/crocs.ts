import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Crocs (footwear), transcribed from the brand's own size chart page.
 *
 *   https://www.crocs.com/size-chart
 *
 * Captured in a real browser on 2026-12-05, Centimeters view of the Adult and Kids' tabs. Each column
 * is one size with a "Heel to Toe Length" (foot length). The adult table is unisex: each column carries
 * a US Women and a US Men size (W = M + 2). The Socks tab is not stored.
 */

const BRAND = "crocs";
const SOURCE_URL = "https://www.crocs.com/size-chart";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-US",
  evidenceLocator: "size chart page Adult and Kids' tables, Centimeters view (capture sha256 prefix be6954889dd45922)",
};
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => String(a + i));
const ADULT_FOOT = exact(range(20, 35).map(Number));
const shoeLeaves = (dept: PersonaDepartmentId) => leafKeysFor(dept, "footwear").filter((leaf) => !leaf.endsWith(":sock"));
const base = (sourceTableId: string, audience: Audience) => ({ brandKey: BRAND, sourceTableId, title: "Size Chart (Centimeters)", url: SOURCE_URL, audience, verification: VERIFIED });
const ADULT_NOTE = "Heel to Toe Length (cm) stored as foot length, one value per size. EU prints as overlapping pairs (33-34, 34-35 ...), so it is not stored.";

const WOMEN: OfficialTable = {
  ...base("adult-women", "womens"),
  sizes: range(4, 19),
  aliases: { uk: range(2, 17), jp: range(20, 35) },
  bounds: { foot_length: ADULT_FOOT },
  points: true,
  scopes: [{ group: "footwear", variant: "Women Shoes", leaves: shoeLeaves("women") }],
  notes: ["Labels are the US Women row; UK Women stored as aliases.", ADULT_NOTE],
};

const MEN: OfficialTable = {
  ...base("adult-men", "mens"),
  sizes: range(2, 17),
  aliases: { uk: range(1, 16), jp: range(20, 35) },
  bounds: { foot_length: ADULT_FOOT },
  points: true,
  scopes: [{ group: "footwear", variant: "Men Shoes", leaves: shoeLeaves("men") }],
  notes: ["Labels are the US Men row; UK Men stored as aliases.", ADULT_NOTE],
};

const UNISEX: OfficialTable = {
  ...base("adult-unisex", "unisex"),
  sizes: range(2, 17).map((m) => `M${m}/W${Number(m) + 2}`),
  aliases: { jp: range(20, 35) },
  bounds: { foot_length: ADULT_FOOT },
  points: true,
  scopes: [{ group: "footwear", variant: "Unisex Shoes", leaves: shoeLeaves("unisex") }],
  notes: ["The adult table is printed for both genders; unisex labels combine the US Men and US Women rows of each column (M4/W6 is Crocs' own label style).", ADULT_NOTE],
};

const KIDS_LABELS = [...range(1, 13).map((n) => `C${n}`), ...range(1, 6).map((n) => `J${n}`)];
const kids = ([dept, audience, name]: [PersonaDepartmentId, Audience, string]): OfficialTable => ({
  ...base(`kids-${dept}`, audience),
  sizes: KIDS_LABELS,
  aliases: { us: KIDS_LABELS },
  bounds: { foot_length: exact([9, 9.8, 10.7, 11.5, 12.3, 13.2, 14, 14.9, 15.7, 16.6, 17.4, 18.3, 19.1, 20, 20.8, 21.7, 22.5, 23.3, 24.2]) },
  points: true,
  scopes: [{ group: "footwear", variant: `${name} Shoes`, leaves: shoeLeaves(dept) }],
  notes: ["Labels are the US row (C1-C13, J1-J6). UK, EU, Japan and Korea leave the smallest sizes blank, so they are not stored.", "The Kids' tab has no boys/girls split, so it serves every kids department."],
});

const KIDS: [PersonaDepartmentId, Audience, string][] = [
  ["kids-girls", "girls", "Girls"],
  ["kids-boys", "boys", "Boys"],
  ["kids-unisex", "kids", "Kids"],
];
const ALL: PersonaDepartmentId[] = ["women", "men", "unisex", "kids-girls", "kids-boys", "kids-unisex"];

export const CROCS: BrandSeed = {
  brandKey: BRAND,
  brandName: "Crocs",
  charts: [WOMEN, MEN, UNISEX, ...KIDS.map(kids)].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [],
    gaps: [
      { leaves: ALL.flatMap((dept) => leafKeysFor(dept, "footwear").filter((leaf) => leaf.endsWith(":sock"))), reason: "The Socks tab maps sock sizes to shoe sizes only; no measurement." },
      { leaves: ALL.flatMap((dept) => [...leafKeysFor(dept, "top"), ...leafKeysFor(dept, "bottom"), ...leafKeysFor(dept, "full-body"), ...leafKeysFor(dept, "outerwear")]), reason: "Crocs publishes footwear size charts only; no clothing table." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [{ url: SOURCE_URL, result: "Adult (US W 4-19 / M 2-17) and Kids' (C1-J6) heel-to-toe length in inches and cm; socks tab." }],
};
