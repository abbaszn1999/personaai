import { leafKeysFor } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Lelli Kelly (girls' footwear), transcribed from the brand's own "LELLI KELLY SIZE GUIDE" shown in the product page
 * size-guide tab (captured 2026-12-06), e.g.
 *   https://www.lellikelly.it/world/sneakers/662-6457-MARGAUX-8052968274193.html
 * The site has no standalone guide page. Evidence: evidence/lelli-kelly/margaux-product.txt
 */

const BRAND = "lelli_kelly";
const URL = "https://www.lellikelly.it/world/sneakers/662-6457-MARGAUX-8052968274193.html";
const L = (s: string) => s.trim().split(/\s+/);
const LEAVES = leafKeysFor("kids-girls", "footwear").filter((l) => /:(shoe|boot|sandal)$/.test(l));

const TABLE: OfficialTable = {
  brandKey: BRAND, sourceTableId: "size-guide", title: "LELLI KELLY SIZE GUIDE", url: URL, audience: "girls",
  verification: { verifiedAt: "2026-12-06", status: "verified", locale: "en", evidenceLocator: "lellikelly.it/world product page (MARGAUX 6457), 'Check the size guide' tab #nrtsizechart-guide (evidence/lelli-kelly/margaux-product.txt)" },
  sizes: L("24 25 26 27 28 29 30 31 32 33"),
  aliases: { us: L("8 8.5 9.5 10.5 11 12 12.5 13.5 1 2") },
  bounds: { foot_length: exact([15.2, 15.9, 16.6, 17.2, 17.9, 18.6, 19.2, 19.7, 20.4, 21.0]) },
  points: true,
  notes: ["EU size primary; US row as alias (kids US runs 13.5 then 1, 2). Foot length printed with decimal commas ('15,2 cm')."],
  scopes: [{ group: "footwear", variant: "Girls Shoes", leaves: LEAVES }],
};

export const LELLI_KELLY: BrandSeed = {
  brandKey: BRAND,
  brandName: "Lelli Kelly",
  charts: tableCharts(TABLE),
  audit: {
    unsupportedDepartments: [
      { departments: ["men", "women", "unisex", "kids-boys", "kids-unisex"], reason: "Lelli Kelly makes girls' footwear only; its one size guide is for girls' shoes." },
    ],
    gaps: [{ leaves: [...leafKeysFor("kids-girls", "footwear").filter((l) => !LEAVES.includes(l)), ...(["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor("kids-girls", c))], reason: "Only a shoe size guide (EU 24-33) is published; no bootie, slipper, sock or apparel chart." }],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: "https://www.lellikelly.it/world/", result: "Shop (sneakers, Mille Stelle, Teddy Bear, Frangetta Mix); footer 'Size guide' points to the product size-guide tab; no standalone page." },
    { url: URL, result: "LELLI KELLY SIZE GUIDE: Foot Length cm, Size (EU) 24-33, Size (US)." },
  ],
};
