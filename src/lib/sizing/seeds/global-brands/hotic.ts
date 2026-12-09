import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import type { Audience } from "@/lib/sizing/keys";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * Hotiç (Turkish footwear), transcribed from the "BEDEN TABLOSU" accordion on the brand's own product
 * pages, which shows one image: "AYAKKABI BEDEN ÖLÇÜLERİ" with ERKEK and KADIN tables (TR/EU | US | UK |
 * AYAK UZUNLUĞU (cm)), plus "measure from heel to big toe" instructions.
 *
 *   https://www.hotic.com.tr/kahverengi-kadin-suet-deri-kahverengi-lastik-detayli-hafif-tabanli-duz-bot-01boh327940a480-p-36493
 *   https://img-phantomhotic-test.sm.mncdn.com/img/Upload/bedenolcum.jpg
 *
 * Captured in a real browser on 2026-12-05; image saved as evidence.
 */

const BRAND = "hotic";
const SOURCE_URL = "https://www.hotic.com.tr/kahverengi-kadin-suet-deri-kahverengi-lastik-detayli-hafif-tabanli-duz-bot-01boh327940a480-p-36493";
const VERIFIED = {
  verifiedAt: "2026-12-05",
  status: "verified" as const,
  locale: "tr-TR",
  evidenceLocator: "product page BEDEN TABLOSU accordion image bedenolcum.jpg (sha256 prefix e6ac088dbb76af0d)",
};
const base = (sourceTableId: string, title: string, audience: Audience) => ({ brandKey: BRAND, sourceTableId, title, url: SOURCE_URL, audience, verification: VERIFIED });
const shoes = (dept: PersonaDepartmentId) => leafKeysFor(dept, "footwear").filter((leaf) => !leaf.endsWith(":sock"));
const NOTE = "Labels are the TR/EU column; AYAK UZUNLUĞU (foot length, cm) stored as one value per size.";

const MEN: OfficialTable = {
  ...base("erkek", "Ayakkabı Beden Ölçüleri - Erkek", "mens"),
  sizes: ["39", "40", "41", "42", "43", "44", "45", "46", "47"],
  aliases: { us: ["6", "7", "8", "9", "10", "11", "12", "13", "14"], uk: ["5", "6", "7", "8", "9", "10", "11", "12", "13"] },
  bounds: { foot_length: exact([23.7, 24.6, 25.4, 26.2, 27.1, 27.9, 28.8, 29.6, 30.5]) },
  points: true,
  scopes: [{ group: "footwear", variant: "Men Shoes", leaves: shoes("men") }],
  notes: [NOTE],
};

const WOMEN: OfficialTable = {
  ...base("kadin", "Ayakkabı Beden Ölçüleri - Kadın", "womens"),
  sizes: ["35", "36", "37", "38", "39", "40", "41", "42"],
  aliases: { us: ["5", "6", "7", "8", "9", "10", "11", "12"], uk: ["2", "3", "4", "5", "6", "7", "8", "9"] },
  bounds: { foot_length: exact([22.5, 23, 23.5, 24.5, 25, 25.5, 26.5, 27.5]) },
  points: true,
  scopes: [{ group: "footwear", variant: "Women Shoes", leaves: shoes("women") }],
  notes: [NOTE],
};

const ALL: PersonaDepartmentId[] = ["women", "men"];

export const HOTIC: BrandSeed = {
  brandKey: BRAND,
  brandName: "Hotiç",
  charts: [MEN, WOMEN].flatMap(tableCharts),
  audit: {
    unsupportedDepartments: [{ departments: ["unisex", "kids-girls", "kids-boys", "kids-unisex"], reason: "The size chart has men's (Erkek) and women's (Kadın) shoe tables only." }],
    gaps: [
      { leaves: ALL.map((dept) => `${dept}:footwear:sock`), reason: "The size chart has no sock table." },
      { leaves: ALL.flatMap((dept) => [...leafKeysFor(dept, "top"), ...leafKeysFor(dept, "bottom"), ...leafKeysFor(dept, "full-body"), ...leafKeysFor(dept, "outerwear")]), reason: "Hotiç sells footwear, bags and accessories; no clothing size chart." },
    ],
  },
  unmodelledTables: [],
  sourcesChecked: [
    { url: SOURCE_URL, result: "BEDEN TABLOSU accordion image: men's 39-47 and women's 35-42 with US, UK and foot length (cm)." },
    { url: "https://www.hotic.com.tr/sss", result: "FAQ page rendered no size content." },
  ],
};
