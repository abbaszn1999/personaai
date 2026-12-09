import { informationalGuideSeed } from "./informational-guide";

/**
 * Coast (womenswear), transcribed from the brand's own size guide in the shared informational layout.
 *
 *   https://www.coastfashion.com/pages/informational/size-guide
 *
 * Captured in a real browser on 2026-12-04. Coast sells a girls' range, but its guide (the only one
 * the site links) has no kids table, and no other official kids guide was found.
 */
export const COAST = informationalGuideSeed({
  brandKey: "coast_fashion",
  brandName: "Coast",
  url: "https://www.coastfashion.com/pages/informational/size-guide",
  captureSha: "3f98fa8a1bd1912a",
  unsupportedDepartments: [
    { departments: ["men", "unisex"], reason: "Coast sells womenswear and girls' occasionwear only; the guide has no men's or unisex table." },
    {
      departments: ["kids-girls", "kids-boys", "kids-unisex"],
      reason: "Coast sells a girls' range, but its size guide (the only one linked from the site) publishes no kids table, and no other official kids guide was found.",
    },
  ],
  sourcesChecked: [
    { url: "https://www.coast-fashion.com/pages/informational/size-guide", result: "Domain does not resolve; the brand's site is coastfashion.com." },
    { url: "https://www.coastfashion.com/categories/kids-girls", result: "Girls' range exists; the site links only the main size guide, which has no kids table." },
  ],
});
