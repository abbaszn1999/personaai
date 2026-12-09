import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Josef Seibel, transcribed from the brand's own shoe-size advice page (German, captured 2026-12-06):
 *
 *   https://www.josef-seibel.de/service/schuhgroessenberatung/  — "JOSEF SEIBEL Schuhgrößentabelle, Damen und Herren"
 *
 * One table for women and men: Fußlänge cm / EU / UK, one foot length per size. The US site's size chart
 * (josefseibelusa.com/pages/size-chart) prints the same foot lengths for EU 36-47 with US sizes.
 * Evidence: evidence/josef_seibel/de-schuhgroessenberatung.txt, us-size-chart.txt
 */

const BRAND = "josef_seibel";
const URL = "https://www.josef-seibel.de/service/schuhgroessenberatung/";
const VER = { verifiedAt: "2026-12-06", status: "verified" as const, locale: "de-DE", evidenceLocator: "josef-seibel.de/service/schuhgroessenberatung 'Schuhgrößentabelle' (evidence/josef_seibel/de-schuhgroessenberatung.txt)" };
const EU = Array.from({ length: 18 }, (_, i) => String(35 + i));
const UK = ["2.5", "3", "4.5", "5", "6", "6.5", "7.5", "8", "9", "9.5", "10", "11", "12", "13", "14", "15", "15.5", "16.5"];
const FL = [22.1, 22.7, 23.3, 24.0, 24.7, 25.3, 26.0, 26.7, 27.3, 28.0, 28.7, 29.3, 30.0, 30.7, 31.4, 32.0, 32.7, 33.3];
const foot = (d: PersonaDepartmentId) => leafKeysFor(d, "footwear").filter((l) => !l.endsWith(":sock"));
const t = (d: PersonaDepartmentId, a: Audience, label: string): OfficialTable => ({
  brandKey: BRAND, sourceTableId: `schuhgroessentabelle-${d}`, title: "JOSEF SEIBEL Schuhgrößentabelle (Damen und Herren)", url: URL, audience: a, verification: VER,
  sizes: EU, aliases: { uk: UK }, bounds: { foot_length: exact(FL) }, points: true,
  notes: ["Sizes EU; UK alias (decimal comma normalised). One table printed for women and men; Fußlänge stored as foot length, one value per size."],
  scopes: [{ group: "footwear", variant: `${label} Footwear`, leaves: foot(d) }],
});
const DEPTS: PersonaDepartmentId[] = ["men", "women", "unisex"];

export const JOSEF_SEIBEL: BrandSeed = {
  brandKey: BRAND,
  brandName: "JOSEF SEIBEL",
  charts: [t("women", "womens", "Women"), t("men", "mens", "Men"), t("unisex", "unisex", "Unisex")].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["kids-boys", "kids-girls", "kids-unisex"], reason: "Josef Seibel makes women's and men's shoes only." }],
    gaps: [
      { leaves: DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c))), reason: "Footwear brand; no apparel table." },
      { leaves: DEPTS.flatMap((d) => leafKeysFor(d, "footwear").filter((l) => l.endsWith(":sock"))), reason: "The size page publishes no sock table." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: URL, result: "Damen/Herren table EU 35-52 with foot length (cm) and UK; width (Weite) advice text." },
    { url: "https://josefseibelusa.com/pages/size-chart", result: "US site: women EU 36-42 and men EU 41-47 with US sizes; foot lengths match the German table." },
    { url: "https://josefseibel.co.uk/", result: "UK retail site; no separate size chart found." },
  ],
};
