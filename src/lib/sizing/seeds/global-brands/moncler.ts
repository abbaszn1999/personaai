import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import { allowedAliasKeys, type SizeAliasKey } from "@/lib/sizing/chart-schema";
import type { Audience } from "@/lib/sizing/keys";
import { measurementsFor, type Measurement } from "@/lib/sizing/measurements";
import { tableCharts, type BrandSeed, type OfficialTable, type TableScope } from "../build";
import { exact, type SeedBound } from "../types";

/**
 * Moncler, transcribed from the brand's own Size Guide (US site, which prints cm and inches).
 *
 *   https://www.moncler.com/en-us/client-service/size_guide
 *
 * Captured in a real browser on 2026-12-04/05. The guide has Men / Women / Children tabs; each
 * clothing chart is switched between cm and inches, and the cm values are stored. Every chart prints
 * one body measurement per size (reference points, not ranges).
 *
 * Label systems: each chart prints MONCLER, IT, GB, DE, FR, US, JP and KR rows. Several of those
 * reuse the same numbers for different rows (men's outerwear IT 42 is size 00 but FR 42 is size 1),
 * so each chart stores only the systems whose labels name one row each; the rest are listed in notes.
 */

const BRAND = "moncler";
const SOURCE_URL = "https://www.moncler.com/en-us/client-service/size_guide";
const verified = (where: string, sha: string) => ({
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "en-US",
  evidenceLocator: `Size Guide, ${where}, cm view (capture sha256 prefix ${sha})`,
});
const SHA_MEN = "e6dda9ad6768c8b6"; // first capture: men's outerwear + tops tables
const SHA_TABS = "a462ae4334ebefa2"; // tab capture: men's bottoms, women, baby clothing
const SHA_KIDS = "b208906e9e98f3e6"; // kids 4-14 clothing, kids + baby shoes, women's shoes

interface Source {
  id: string;
  title: string;
  where: string;
  sha: string;
  audience: Audience;
  sizes: string[];
  aliases?: Partial<Record<SizeAliasKey, (string | string[])[]>>;
  bounds: Partial<Record<Measurement, SeedBound[]>>;
  points?: boolean;
  notes?: string[];
}

/** One source table -> one chart per scope, each keeping only its group's measurements and aliases. */
function charts(src: Source, scopes: TableScope[]) {
  return scopes.flatMap((scope) => {
    const allowedM = new Set<string>(measurementsFor(scope.group, src.audience));
    const allowedA = new Set<string>(allowedAliasKeys(scope.group, src.audience));
    const table: OfficialTable = {
      brandKey: BRAND,
      sourceTableId: src.id,
      title: src.title,
      url: SOURCE_URL,
      audience: src.audience,
      verification: verified(src.where, src.sha),
      sizes: src.sizes,
      aliases: src.aliases ? Object.fromEntries(Object.entries(src.aliases).filter(([a]) => allowedA.has(a))) : undefined,
      bounds: Object.fromEntries(Object.entries(src.bounds).filter(([m]) => allowedM.has(m))),
      points: src.points,
      scopes: [scope],
      notes: src.notes,
    };
    return tableCharts(table);
  });
}

const leaves = (dept: PersonaDepartmentId, cat: "top" | "bottom" | "full-body" | "outerwear" | "footwear", drop: string[] = []) =>
  leafKeysFor(dept, cat).filter((leaf) => !drop.includes(leaf.split(":").pop()!));

/* ------------------------------------------------------------------ men --------------------------- */

const M_OUTER: Source = {
  id: "men-outerwear",
  title: "Men's Clothing — Outerwear",
  where: "Men > Outerwear",
  sha: SHA_MEN,
  audience: "mens",
  sizes: ["00", "0", "1", "2", "3", "4", "5", "6", "7", "8"],
  aliases: {
    it: ["42", "44", "46", "48", "50", "52", "54", "56", "58", "60"],
    alpha: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL"],
  },
  bounds: {
    chest: exact([84, 88, 92, 96, 100, 106, 112, 118, 124, 128]),
    waist: exact([72, 76, 80, 84, 88, 94, 100, 106, 112, 116]),
  },
  points: true,
  notes: [
    "Sizes are Moncler's own (00-8). The US row (XXS-5XL, repeated as KR) is stored as the alpha alias; IT 42-60 as it.",
    "GB 32-50, DE 42-60, FR 38-56 and JP XS-6XL are printed but not stored: each reuses labels the IT or US row gives to a different size.",
    "Hips (88-132 cm) are printed; an outerwear chart stores chest and waist.",
  ],
};

const M_TOPS: Source = {
  id: "men-tops",
  title: "Men's Clothing — Tops",
  where: "Men > Tops",
  sha: SHA_MEN,
  audience: "mens",
  sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL"],
  aliases: { it: ["42", "44", "46", "48", "50", "52", "54", "56", "58"] },
  bounds: {
    chest: exact([84, 88, 92, 96, 100, 106, 112, 118, 124]),
    waist: exact([72, 76, 80, 84, 88, 94, 100, 106, 112]),
  },
  points: true,
  notes: [
    "Sizes are Moncler's (XXS-4XL, the same letters as the US and KR rows); IT 42-58 stored as it.",
    "GB, DE, FR and JP are printed but not stored: they reuse labels for different rows (JP XS = Moncler XXS).",
  ],
};

const M_BOTTOMS: Source = {
  id: "men-bottoms",
  title: "Men's Clothing — Bottoms",
  where: "Men > Bottoms",
  sha: SHA_TABS,
  audience: "mens",
  sizes: ["42", "44", "46", "48", "50", "52", "54", "56", "58"],
  aliases: { alpha: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL"] },
  bounds: {
    waist: exact([72, 76, 80, 84, 88, 93, 98, 103, 108]),
    hip: exact([88, 92, 96, 100, 104, 109, 114, 119, 124]),
    inseam: exact([75, 76, 77, 78, 79, 80, 81, 82, 82]),
  },
  points: true,
  notes: [
    "Sizes are Moncler's as printed in the cm view (42-58, equal to IT); the inch view prints the same row as XXS-4XL, stored as the alpha alias.",
    "Leg (inside leg) stored as inseam. GB 32-48, DE, FR 38-54 and JP 72-104 are printed but not stored (they reuse labels for different rows).",
  ],
};

/* ------------------------------------------------------------------ women ------------------------- */

const W_OUTER: Source = {
  id: "women-outerwear",
  title: "Women's Clothing — Outerwear",
  where: "Women > Outerwear",
  sha: SHA_TABS,
  audience: "womens",
  sizes: ["000", "00", "0", "1", "2", "3", "4", "5", "6", "7"],
  aliases: {
    it: ["36", "38", "40", "42", "44", "46", "48", "50", "52", "54"],
    alpha: ["3XS", "XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL"],
  },
  bounds: {
    chest: exact([78, 82, 86, 90, 94, 98, 102, 108, 114, 118]),
    waist: exact([59, 63, 67, 71, 75, 79, 83, 89, 95, 99]),
  },
  points: true,
  notes: [
    "Sizes are Moncler's own (000-7). Bust stored as chest. US/KR (3XS-4XL) stored as alpha; IT 36-54 as it.",
    "GB 4-22, DE 30-48, FR 32-50 and JP 3-21 are printed but not stored: each reuses labels the Moncler or IT row gives to a different size.",
    "Hips (84-124 cm) are printed; an outerwear chart stores chest and waist.",
  ],
};

const W_TOPS_BOTTOMS: Source = {
  id: "women-tops-bottoms",
  title: "Women's Clothing — Tops & Bottoms",
  where: "Women > Tops & Bottoms",
  sha: SHA_TABS,
  audience: "womens",
  sizes: ["36", "38", "40", "42", "44", "46", "48", "50", "52", "54"],
  aliases: {
    alpha: ["3XS", "XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL"],
    uk: ["4", "6", "8", "10", "12", "14", "16", "18", "20", "22"],
    jp: ["3", "5", "7", "9", "11", "13", "15", "17", "19", "21"],
  },
  bounds: {
    chest: exact([79, 82, 86, 90, 94, 98, 102, 108, 114, 118]),
    waist: exact([60, 63, 67, 71, 75, 79, 83, 89, 95, 99]),
    hip: exact([85, 88, 92, 96, 100, 104, 108, 114, 120, 124]),
  },
  points: true,
  notes: [
    "Sizes are Moncler's as printed in the cm view (36-54, equal to IT); the inch view prints the same row as 3XS-4XL, stored as alpha. GB stored as uk, JP as jp.",
    "DE 30-48 and FR 32-50 are printed but not stored (they reuse the Moncler/IT numbers for different rows).",
    "Bust stored as chest. The guide has no separate dress table; this clothing table is used for full-body styles too.",
  ],
};

/* ------------------------------------------------------------------ kids --------------------------- */

const BABY_SIZES = ["1-3M", "3-6M", "6-9M", "9-12M", "12-18M", "18-24M", "2A", "3A"];
const KID_SIZES = ["4A", "6A", "8A", "10A", "12A", "14A"];
const kidsClothing = (gender: "boys" | "girls"): Source => {
  const g = gender === "girls";
  return {
    id: `${gender}-clothing`,
    title: g ? "Baby Girls' Clothing + Girls' Clothing" : "Baby Boys' Clothing + Boys' Clothing",
    where: g ? "Children > Baby Girls' Clothing and Girls' Clothing" : "Children > Baby Boys' Clothing and Boys' Clothing",
    sha: `${SHA_TABS} / ${SHA_KIDS}`,
    audience: gender,
    sizes: [...BABY_SIZES, ...KID_SIZES],
    bounds: {
      height: exact([55, 62, 68, 76, 80, 86, 92, 100, 104, 116, 130, 140, 152, 164]),
      chest: exact(g ? [40, 42, 44, 46, 48, 50, 52, 54, 56, 60, 64, 70, 76, 83] : [41, 43, 45, 47, 49, 51, 53, 55, 57, 62, 68, 74, 80, 86]),
      waist: exact(g ? [40, 42, 44, 46, 48, 49, 50, 51, 52, 54, 58, 62, 68, 72] : [41, 43, 45, 47, 48, 49, 50, 51, 52, 54, 58, 62, 68, 72]),
      hip: exact(g ? [46, 48, 50, 52, 54, 56, 58, 60, 62, 66, 72, 78, 86, 92] : [46, 48, 50, 52, 54, 56, 58, 60, 62, 66, 70, 76, 82, 88]),
      inseam: exact([18, 22, 25, 28, 31, 34, 37, 41, 45, 53, 61, 68, 75, 82]),
    },
    points: true,
    notes: [
      "Two printed tables in one chart: 'Clothing for Newborns (3 - 36 Months)' 1-3M to 3A, and 'Clothing for Kids (4 - 14 Years)' 4A to 14A. Leg stored as inseam.",
    ],
  };
};

const BABY_SHOES = (audience: Audience): Source => ({
  id: `baby-shoes-${audience}`,
  title: "Accessories for Newborns — Shoes",
  where: "Children > Accessories for Newborns > Shoes",
  sha: SHA_KIDS,
  audience,
  sizes: ["16/17", "18/19"],
  aliases: { jp: [["10", "10.5"], ["11", "11.5"]] },
  bounds: { foot_length: [[9.7, 10.4], [11, 11.5]] },
  notes: [
    "Sizes are Moncler's (EU-style pairs). Months 0-6 / 9-12 are printed and not stored.",
    "UK/US 1 and 2-3 are printed but not stored: the kids' shoe chart uses UK/US 1-3 for larger sizes.",
  ],
});
const KIDS_SHOES = (audience: Audience): Source => ({
  id: `kids-shoes-${audience}`,
  title: "Accessories for Kids — Shoes",
  where: "Children > Accessories for Kids > Shoes",
  sha: SHA_KIDS,
  audience,
  sizes: ["26", "27", "28", "29", "30", "31", "32", "33", "34", "35", "36", "37", "38"],
  aliases: {
    uk: ["8.5", "9.5", "10.5", "11.5", "12", "12.5", "13.5", "1", "2", "2.5", "3.5", "4", "5"],
    us: ["9.5", "10", "11", "12", "12.5", "13", "1", "2", "2.5", "3", "4", "4.5", "5.5"],
    jp: ["16.5", "17", "17.5", "18", "18.5", "19", "19.5", "20", "21", "21.5", "22", "22.5", "23.5"],
  },
  bounds: { foot_length: exact([16.2, 16.8, 17.4, 18.1, 18.7, 19.4, 20.1, 20.7, 21.4, 22, 22.5, 23.4, 23.8]) },
  points: true,
  notes: ["Sizes are Moncler's (EU). KR 165-235 is printed and not stored."],
});

const kidsCharts = (dept: "kids-boys" | "kids-girls") => {
  const gender = dept === "kids-boys" ? "boys" : "girls";
  const name = dept === "kids-boys" ? "Boys" : "Girls";
  return [
    ...charts(kidsClothing(gender), [
      { group: "tops", variant: `${name} Tops`, leaves: leaves(dept, "top", ["bra"]) },
      { group: "bottoms", variant: `${name} Bottoms`, leaves: leaves(dept, "bottom") },
      { group: "dresses", variant: `${name} Full-body`, leaves: leaves(dept, "full-body") },
      { group: "outerwear", variant: `${name} Outerwear`, leaves: leaves(dept, "outerwear") },
    ]),
    ...charts(BABY_SHOES(gender), [{ group: "footwear", variant: `${name} Baby Shoes`, leaves: leaves(dept, "footwear", ["sock"]) }]),
    ...charts(KIDS_SHOES(gender), [{ group: "footwear", variant: `${name} Kids Shoes`, leaves: leaves(dept, "footwear", ["sock"]) }]),
  ];
};

const SWIM = ["swim-top", "swim-bottom", "swimsuit"];

export const MONCLER: BrandSeed = {
  brandKey: BRAND,
  brandName: "Moncler",
  charts: [
    ...charts(M_OUTER, [{ group: "outerwear", variant: "Men Outerwear", leaves: leaves("men", "outerwear") }]),
    ...charts(M_TOPS, [{ group: "tops", variant: "Men Tops", leaves: leaves("men", "top") }]),
    ...charts(M_BOTTOMS, [{ group: "bottoms", variant: "Men Bottoms", leaves: leaves("men", "bottom") }]),
    ...charts(W_OUTER, [{ group: "outerwear", variant: "Women Outerwear", leaves: leaves("women", "outerwear") }]),
    ...charts(W_TOPS_BOTTOMS, [
      { group: "tops", variant: "Women Tops", leaves: leaves("women", "top", ["bra", ...SWIM]) },
      { group: "bottoms", variant: "Women Bottoms", leaves: leaves("women", "bottom", SWIM) },
      { group: "dresses", variant: "Women Full-body", leaves: leaves("women", "full-body", SWIM) },
    ]),
    ...kidsCharts("kids-boys"),
    ...kidsCharts("kids-girls"),
  ],
  audit: {
    unsupportedDepartments: [
      { departments: ["unisex"], reason: "The guide is split into Men, Women and Children (plus Pets); no unisex table." },
      { departments: ["kids-unisex"], reason: "Children's charts are printed separately for boys and girls (baby and 4-14 years); no unisex kids table." },
    ],
    gaps: [
      { leaves: leaves("men", "full-body"), reason: "The men's guide prints outerwear, tops and bottoms only; no suit or full-body table." },
      { leaves: leaves("men", "footwear"), reason: "The men's shoe table (Moncler 39-46 to UK/US/JP/KR) is a conversion with no foot measurement." },
      { leaves: leaves("women", "footwear"), reason: "The women's shoe table (Moncler 35-42 to UK/US/JP/KR) is a conversion with no foot measurement." },
      { leaves: ["women:top:bra"], reason: "No bra table is published, and Persona does not carry lingerie." },
      { leaves: ["women:top:swim-top", "women:bottom:swim-bottom", "women:full-body:swimsuit"], reason: "No women's swimwear table is published." },
      { leaves: ["kids-girls:top:bra"], reason: "No girls' bra table is published, and Persona does not carry lingerie." },
      { leaves: ["kids-boys:footwear:sock", "kids-girls:footwear:sock"], reason: "No sock table is published." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: SOURCE_URL, result: "Men: outerwear 00-8, tops XXS-4XL, bottoms 42-58, shoe conversion, accessories. Women: outerwear 000-7, tops & bottoms 36-54, shoe conversion. Children: baby boys/girls 1-3M to 3A, boys/girls 4A-14A, baby shoes 16/17-18/19, kids shoes 26-38. Gloves, hats, helmets, belts, capes, nests and blankets are accessories." },
  ],
};
