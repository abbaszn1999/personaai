import { leafKeysFor, type PersonaDepartmentId } from "@/modules/store/mapping/persona-taxonomy";
import { tableCharts, type BrandSeed, type OfficialTable } from "../build";
import { exact } from "../types";

/**
 * The womenswear size guide several brands publish at `/pages/informational/size-guide` in one shared
 * layout (Coast, Dorothy Perkins, Oasis, Warehouse ...): a "Main Range (CM)" body table (UK 4-24, one
 * number per size), a "Dual Size Chart" mapping XS ... XXXL onto UK pairs, an international
 * conversion table (UK 2-24) and a shoe conversion. Each brand's file supplies its own URL, capture
 * and audit; the values below were checked against each brand's capture before use.
 *
 * The chart joins the tables on the UK size: body values from the main table, alpha from the
 * dual-size chart, US/EU/IT/AU from the conversion table.
 */

const UK = ["4", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24"];
const ALPHA = ["XS", "XS", "S", "S", "M", "M", "L", "L", "XL", "XL", "XXL"];
const US = ["0", "2", "4", "6", "8", "10", "12", "14", "16", "18", "20"];
const EU = ["32", "34", "36", "38", "40", "42", "44", "46", "48", "50", "52"];
const IT = ["36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56"];

export interface InformationalGuideBrand {
  brandKey: string;
  brandName: string;
  url: string;
  captureSha: string;
  /** Departments the brand does not cover, with the source-based reason. */
  unsupportedDepartments: { departments: PersonaDepartmentId[]; reason: string }[];
  sourcesChecked?: { url: string; result: string }[];
}

export function informationalGuideSeed(brand: InformationalGuideBrand): BrandSeed {
  const verification = {
    verifiedAt: "2026-12-04",
    status: "verified" as const,
    locale: "en-GB",
    evidenceLocator: `Size guide tables 'Main Range (CM)', 'DUAL SIZE CHART' and 'CLOTHING: INTERNATIONAL SIZING CONVERSION' (capture sha256 prefix ${brand.captureSha})`,
  };
  const chart: OfficialTable = {
    brandKey: brand.brandKey,
    sourceTableId: "main-range",
    title: "Main Range (CM)",
    url: brand.url,
    audience: "womens",
    verification,
    sizes: UK,
    aliases: { uk: UK, alpha: ALPHA, us: US, eu: EU, it: IT, au: UK },
    bounds: {
      chest: exact([80, 82.5, 85, 90, 95, 100, 105, 111, 117, 123, 129]),
      waist: exact([62, 64.5, 67, 72, 77, 82, 87, 93, 99, 105, 111]),
      hip: exact([88, 90.5, 93, 98, 103, 108, 113, 119, 125, 131, 137]),
    },
    points: true,
    scopes: [
      { group: "tops", variant: "Women", leaves: leafKeysFor("women", "top").filter((leaf) => leaf !== "women:top:bra") },
      { group: "bottoms", variant: "Women", leaves: leafKeysFor("women", "bottom") },
      { group: "dresses", variant: "Women", leaves: leafKeysFor("women", "full-body") },
      { group: "outerwear", variant: "Women", leaves: leafKeysFor("women", "outerwear") },
    ],
    notes: [
      "Body values are printed as one number per UK size (point values).",
      "Alpha comes from the Dual Size Chart (XS = UK 4-6, S = 8-10 ... XXL = 24-26), so each alpha label answers two rows; XXL's UK 26 and XXXL (UK 28-30) have no body values and are not stored.",
      "The CM table runs to UK 24; the INCH table stops at UK 18 and is not stored.",
      "The guide states Petite key measurements do not differ from standard sizes, so this chart serves Petite styles too.",
      "The guide defines inside leg but prints no inside-leg values, so bottoms carry waist and hip only.",
    ],
  };
  return {
    brandKey: brand.brandKey,
    brandName: brand.brandName,
    charts: tableCharts(chart),
    audit: {
      unsupportedDepartments: brand.unsupportedDepartments,
      gaps: [
        { leaves: ["women:top:bra"], reason: "No bra table is published, and Persona does not carry lingerie." },
        { leaves: leafKeysFor("women", "footwear"), reason: "'Shoes' is a UK/EU/US conversion table with no foot length." },
      ],
    },
    unmodelledTables: [
      {
        sourceTableId: "shoes",
        sourceTitle: "Shoes",
        sourceUrl: brand.url,
        audience: "womens",
        sizingCategory: "footwear",
        applicability: {},
        decidingMeasurements: [],
        coversLeaves: [],
        expectedLabels: { primary: ["2", "3", "4", "5", "6", "7", "8", "9", "10"] },
        verification,
        state: "unsupported",
        reason: "UK 2-10 / EU 35-42.5 / US 4-12 conversion only; no foot length.",
      },
    ],
    sourcesChecked: [
      { url: brand.url, result: "Main Range body table (CM to UK 24, INCH to UK 18), dual size chart, international conversion, shoe conversion." },
      ...(brand.sourcesChecked ?? []),
    ],
  };
}

const WOMEN_ONLY = (brandName: string) => [
  { departments: ["men", "unisex"] as PersonaDepartmentId[], reason: `${brandName} is a womenswear brand; the guide has women's tables only.` },
  { departments: ["kids-girls", "kids-boys", "kids-unisex"] as PersonaDepartmentId[], reason: "The size guide publishes no kids table." },
];

export const DOROTHY_PERKINS = informationalGuideSeed({
  brandKey: "dorothy_perkins",
  brandName: "Dorothy Perkins",
  url: "https://www.dorothyperkins.com/pages/informational/size-guide",
  captureSha: "27d3b63cab6011c6",
  unsupportedDepartments: WOMEN_ONLY("Dorothy Perkins"),
});

export const OASIS = informationalGuideSeed({
  brandKey: "oasis",
  brandName: "Oasis",
  url: "https://www.oasisfashion.com/pages/informational/size-guide",
  captureSha: "ffe75a19aea89eba",
  unsupportedDepartments: WOMEN_ONLY("Oasis"),
  sourcesChecked: [{ url: "https://www.oasis-stores.com/pages/informational/size-guide", result: "Serves the same guide (oasisfashion.com)." }],
});

export const WAREHOUSE = informationalGuideSeed({
  brandKey: "warehouse",
  brandName: "Warehouse",
  url: "https://www.warehousefashion.com/pages/informational/size-guide",
  captureSha: "b9301b9be6c51176",
  unsupportedDepartments: WOMEN_ONLY("Warehouse"),
});

export const WALLIS = informationalGuideSeed({
  brandKey: "wallis",
  brandName: "Wallis",
  url: "https://www.wallis.co.uk/pages/informational/size-guide",
  captureSha: "452032e219541516",
  unsupportedDepartments: WOMEN_ONLY("Wallis"),
  sourcesChecked: [{ url: "https://www.wallis.com/pages/informational/size-guide", result: "404; the brand's site is wallis.co.uk." }],
});

export const MISSPAP = informationalGuideSeed({
  brandKey: "misspap",
  brandName: "Misspap",
  url: "https://www.misspap.com/pages/informational/size-guide",
  captureSha: "ca474325ce53d459",
  unsupportedDepartments: WOMEN_ONLY("Misspap"),
});
