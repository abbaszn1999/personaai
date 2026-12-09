import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Méduse, transcribed from the brand's own size-guide page (French, captured 2026-12-06):
 *
 *   https://www.meduse.com/pages/guides-des-tailles
 *
 * One "POINTURE / LONGUEUR (CM)" table per model family; the page tells the shopper to measure the bare
 * foot (heel against a wall to the big toe) and compare, so LONGUEUR is stored as foot length (one value
 * per size, points). Sizes are French/EU. Evidence: evidence/meduse/guides-des-tailles.txt, tables.json.
 */

const BRAND = "meduse";
const URL = "https://www.meduse.com/pages/guides-des-tailles";
const VER = { verifiedAt: "2026-12-06", status: "verified" as const, locale: "fr-FR", evidenceLocator: "meduse.com/pages/guides-des-tailles (evidence/meduse/guides-des-tailles.txt, tables.json)" };
const N = (s: string) => Number(s.replace(",", "."));
const AUD: Record<PersonaDepartmentId, Audience> = { men: "mens", women: "womens", unisex: "unisex", "kids-boys": "boys", "kids-girls": "girls", "kids-unisex": "kids" };
const LBL: Record<PersonaDepartmentId, string> = { men: "Men", women: "Women", unisex: "Unisex", "kids-boys": "Boys", "kids-girls": "Girls", "kids-unisex": "Kids" };
const ADULT: PersonaDepartmentId[] = ["men", "women", "unisex"];
const KIDS: PersonaDepartmentId[] = ["kids-boys", "kids-girls", "kids-unisex"];
const leaf = (d: PersonaDepartmentId, sub: string) => leafKeysFor(d, "footwear").filter((l) => l.endsWith(`:${sub}`));

/** One printed table, copied per department (one audience per chart). */
const fam = (id: string, title: string, rows: string, sub: string, depts: PersonaDepartmentId[], line?: string, extra: Partial<OfficialTable> = {}): OfficialTable[] => {
  const pairs = rows.trim().split(/\s+/).map((c) => c.split("="));
  return depts.map((d) => ({
    brandKey: BRAND, sourceTableId: `${id}-${d}`, title, url: URL, audience: AUD[d], verification: VER,
    sizes: pairs.map(([s]) => s),
    bounds: { foot_length: exact(pairs.map(([, v]) => N(v))) }, points: true,
    ...(line ? { applicability: { productLine: line } } : {}),
    notes: ["Sizes FR/EU (POINTURE); LONGUEUR (CM) stored as foot length, one value per size.", ...(extra.notes ?? [])],
    scopes: [{ group: "footwear", variant: `${LBL[d]} ${line ?? title}`, leaves: leaf(d, sub) }],
    ...(extra.aliases ? { aliases: extra.aliases } : {}),
  }));
};

const SUN = "18=10,5 19=11,1 20=11,7 21=12,3 22=12,9 23=13,5 24=14,1 25=14,5 26=15,5 27=16,1 28=16,7 29=17,5 30=18 31=18,7 32=19,5 33=20,1 34=20,7 35=21,5 36=22,2 37=22,9 38=23,5 39=24,1 40=24,9 41=25,5 42=26,5 43=27,1 44=27,5 45=28,1 46=28,7 47=29,3 48=29,3";
const MATE = "30=19,3 31=19,3 32=20,6 33=20,6 34=21,3 35=21,8 36=22,8 37=23,3 38=23,8 39=24,6 40=25,3 41=25,8 42=26,3 43=27,3 44=28,5 45=28,5";
const AIRPORT = "20=11,8 21=12,4 22=13 23=13,6 24=14,3 25=14,9 26=15,5 27=16,2 28=16,9 29=17,5 30=18,2 31=19 32=19,5 33=20,3 34=21";

const TABLES: OfficialTable[] = [
  ...fam("sun", "Les sandales Sun et dérivés", SUN, "sandal", [...ADULT, ...KIDS], undefined, { notes: ["47 and 48 both print 29,3 cm, as on the page."] }),
  ...fam("sunville", "Les sandales en cuir — Sunville", "35=21,5 36=22 37=23 38=24 39=24,5 40=25 41=25,5 42=26,5", "sandal", ["women"], "Sunville"),
  ...fam("sunshine", "Les sandales en cuir — Sunshine", "24=15 25=15.2 26=16.2 27=17 28=17.2 29=18 30=18.7 31=19.7 32=20.2 33=21 34=21.5", "sandal", KIDS, "Sunshine"),
  ...fam("bottines-mate", "Les bottines — Modèles avec finition mate", MATE, "boot", [...ADULT, ...KIDS], undefined, { notes: ["Pairs 30/31, 32/33 and 44/45 print the same length, as on the page."] }),
  ...fam("bottines-brillante", "Les bottines — Modèles avec finition brillante", "36=23,3 37=23,9 38=24,5 39=25,3 40=25,8 41=26,3", "boot", ["women"], "Bottines finition brillante"),
  ...fam("salvador", "Les bottines en cuir — Salvador", "36=23,5 37=24.2 38=25 39=26 40=26.7 41=27.5", "boot", ["women"], "Salvador"),
  ...fam("nectar", "Les sabots — Modèle NECTAR", "36=22 37=22,5 38=23 39=23,5 40=24,2 41=25", "sandal", ["women"], "Nectar"),
  ...fam("gardana", "Plasticana — Modèle GARDANA", "35/36=22 37/38=23,5 39/40=24,5 41=25,5 42=26 43=26,5", "sandal", ADULT, "Gardana"),
  ...fam("opana", "Plasticana — Modèle OPANA", "36/37=22,5 38/39=24 40/41=25,5 42/43=27 44/45=28 46/47=29", "sandal", ADULT, "Opana"),
  ...fam("nirvana", "Plasticana — Modèle NIRVANA", "36=21,5 37=22 38=22,5 39=23 40=23,5 41=24,5 42=25,5 43=26 44=26,5 45=27 46=27,5", "sandal", ADULT, "Nirvana"),
  ...fam("skippy", "Les bottes Skippy", "36/37=23,65 38/39=25 40/41=25,80 42/43=27,70 44/45=29,10", "boot", ["women"], "Skippy", {
    aliases: { uk: ["3,5/4", "5/6", "6,5/7", "8/9", "9,5/10,5"], us: ["5,5/6", "7/8", "8,5/9", "9/10", "10,5/11,5"] },
    notes: ["UK/US columns stored as aliases as printed; LARGEUR (cm) width not stored."],
  }),
  ...fam("airport", "Les bottes enfants — Modèles Airport, Airbus, Airline et Airdim", AIRPORT, "boot", KIDS),
  ...fam("sakura", "Les baskets Sakura", "36=22.5 37=22.7 38=23.7 39=24.2 40=25.3 41=26.3", "sneaker", ["women"], "Sakura"),
];
const claimed = new Set(TABLES.flatMap((t) => t.scopes.flatMap((s) => s.leaves)));
const DEPTS: PersonaDepartmentId[] = [...ADULT, ...KIDS];
const un = (id: string, title: string, reason: string) => ({ sourceTableId: id, sourceTitle: title, sourceUrl: URL, audience: "womens" as const, sizingCategory: "footwear" as const, applicability: {}, decidingMeasurements: [], coversLeaves: [], expectedLabels: {}, verification: VER, state: "unsupported" as const, reason });

export const MEDUSE: BrandSeed = {
  brandKey: BRAND,
  brandName: "Méduse",
  charts: TABLES.flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [],
    gaps: [
      { leaves: DEPTS.flatMap((d) => (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c))), reason: "Méduse is a footwear brand; its T-shirt and pullover tables are garment measurements only." },
      { leaves: DEPTS.flatMap((d) => leafKeysFor(d, "footwear")).filter((l) => !claimed.has(l)), reason: "No table for slippers, socks, heels, dress shoes, kids' shoes/booties, or men's/kids' sneakers." },
    ],
  },
  unmodelledTables: [
    un("sunglass", "Les sandales en cuir — Sunglass", "Lengths are not monotonic as printed (37 = 24.3, 38 = 24.1); cannot tell which is the misprint."),
    un("bottes-femmes", "Les bottes femmes", "Calf circumference and shaft height per size (boot dimensions), no foot length."),
    un("t-shirts", "Les t-shirts", "Garment measurements (total length, chest, hem width, sleeve)."),
    un("pulls-femme", "Les pulls - femme", "Garment measurements."),
    un("pulls-homme", "Les pulls - homme", "Garment measurements."),
  ],
  sourcesChecked: [{ url: URL, result: "18 tables: 15 foot-length tables by model, women's boot calf table, and three garment tables. All captured." }],
};
