import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import type { SeedBound } from "../types";

/**
 * Havaianas, transcribed from the size-guide image on the Havaianas Philippines official online store
 * (captured 2026-12-05):
 *
 *   https://havaianas.ph/pages/size-guide
 *   image: https://cdn.shopify.com/s/files/1/2319/7559/files/Size_GuideUpdate_5_10_24.jpg
 *
 * havaianas.com/pages/size-guide answers with a Cloudflare block to automated browsers, so the
 * regional official store's guide is used. "These measurements (in centimeters) are equal to the
 * approximate distance between the heel and the big toe" — i.e. foot length ranges per Brazilian size.
 */

const BRAND = "havaianas";
const URL = "https://havaianas.ph/pages/size-guide";
const IMG = "https://cdn.shopify.com/s/files/1/2319/7559/files/Size_GuideUpdate_5_10_24.jpg";
const r = (...cells: string[]): SeedBound[] => cells.map((c) => { const [a, b] = c.split("-").map(Number); return [a, b] as [number, number]; });
const verification = (section: string) => ({ verifiedAt: "2026-12-05", status: "verified" as const, locale: "en-PH", evidenceLocator: `havaianas.ph size guide image ${IMG}, section '${section}'` });
const foot = (dept: PersonaDepartmentId) => leafKeysFor(dept, "footwear").filter((l) => !l.endsWith(":sock"));

const ADULT_BR = ["33/34", "35/36", "37/38", "39/40", "41/42", "43/44", "45/46", "47/48", "49/50"];
const ADULT_EU = ["35/36", "37/38", "39/40", "41/42", "43/44", "45/46", "47/48", "49/50", "51/52"];
const ADULT_CM = r("21.1-22.3", "22.4-23.6", "23.7-25.0", "25.1-26.3", "26.4-27.6", "27.7-29.0", "29.1-30.3", "30.4-31.6", "31.7-33.0");

const adult = (id: string, title: string, audience: Audience, _us: (string | null)[], dept: PersonaDepartmentId, variant: string): OfficialTable => ({
  brandKey: BRAND, sourceTableId: id, title, url: URL, audience, verification: verification(title),
  sizes: ADULT_BR, aliases: { eu: ADULT_EU }, bounds: { foot_length: ADULT_CM },
  scopes: [{ group: "footwear", variant, leaves: foot(dept) }],
  notes: ["Sizes are Brazilian double sizes. The 'Unisex' and USA columns are not stored (USA prints \"-\" on some rows). Rubber flip-flops may vary by up to 3 mm."],
});

const KIDS_BR = ["17/18", "19", "20", "21", "22", "23/24", "25/26", "27/28", "29/30", "31/32", "33/34"];
const kids = (dept: PersonaDepartmentId, audience: Audience, name: string): OfficialTable => ({
  brandKey: BRAND, sourceTableId: `kids-${dept}`, title: "kids", url: URL, audience, verification: verification("kids"),
  sizes: KIDS_BR,
  aliases: { eu: ["19/20", "21", "22", "23", "24", "25/26", "27/28", "29/30", "31/32", "33/34", "35/36"] },
  bounds: { foot_length: r("10.8-11.7", "11.8-12.7", "12.8-13.3", "13.4-14.0", "14.1-14.7", "14.8-15.7", "15.8-17.0", "17.1-18.3", "18.4-19.6", "19.7-21.0", "21.1-22.3") },
  scopes: [{ group: "footwear", variant: `${name} Kids Flip-flops`, leaves: foot(dept) }],
  notes: ["Sizes are Brazilian. The 'Unisex' (US) column is not stored: its last two rows both print '16M'."],
});

const unmodelled = (id: string, title: string, reason: string) => ({
  sourceTableId: id, sourceTitle: title, sourceUrl: URL, audience: "unisex" as Audience, sizingCategory: "footwear" as const,
  applicability: {}, decidingMeasurements: [], coversLeaves: [], expectedLabels: {}, verification: verification(title), state: "unsupported" as const, reason,
});

const APPAREL = (["men", "women", "unisex", "kids-boys", "kids-girls", "kids-unisex"] as const).flatMap((d) =>
  (["top", "bottom", "full-body", "outerwear"] as const).flatMap((c) => leafKeysFor(d, c)),
);
const SOCKS = (["men", "women", "unisex", "kids-boys", "kids-girls", "kids-unisex"] as const).flatMap((d) => leafKeysFor(d, "footwear").filter((l) => l.endsWith(":sock")));

export const HAVAIANAS: BrandSeed = {
  brandKey: BRAND,
  brandName: "Havaianas",
  charts: [
    adult("mens", "men's", "mens", [null, "5", "6/7", "8", "9/10", "11/12", "13", "14/15", "16"], "men", "Men Flip-flops"),
    adult("womens", "women's", "womens", ["3/4 Y", "6", "7/8", "9/10", "11/12", "13/14", "15/16", null, null], "women", "Women Flip-flops"),
    adult("unisex", "men's (unisex)", "unisex", [null, "5", "6/7", "8", "9/10", "11/12", "13", "14/15", "16"], "unisex", "Unisex Flip-flops"),
    kids("kids-boys", "boys", "Boys"),
    kids("kids-girls", "girls", "Girls"),
    kids("kids-unisex", "kids", "Kids"),
  ].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [],
    gaps: [
      { leaves: APPAREL, reason: "Havaianas publishes footwear size guides only; no clothing body chart." },
      { leaves: SOCKS, reason: "Havaianas publishes no sock size table." },
    ],
  },
  unmodelledTables: [
    unmodelled("sandals", "sandals", "Single Brazilian sizes 33-44 (21.4-29.3 cm) for sandals; not split from the flip-flop charts by department."),
    unmodelled("clogs", "clogs", "Kids' and small adult clog sizes 17/18-35/36 (10.5-23.7 cm); clog-specific and not modelled separately."),
    unmodelled("slide-stradi", "slide/stradi", "Slide/Stradi table repeats the flip-flop cm ranges from 29/30 to 47/48."),
    unmodelled("high-platform", "high platform", "High-platform sizes 33-39 (22.4-27.0 cm); style-specific."),
  ],
  sourcesChecked: [
    { url: "https://www.havaianas.com/pages/size-guide", result: "Cloudflare 'Sorry, you have been blocked' to automated browser." },
    { url: URL, result: "Size guide image: men's, women's, sandals, kids, clogs, slide/stradi, high platform (foot length cm)." },
  ],
};
