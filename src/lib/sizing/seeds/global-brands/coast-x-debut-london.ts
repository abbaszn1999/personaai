import { informationalGuideSeed } from "./informational-guide";

/**
 * Debut London by Coast — a Coast occasionwear line sold on coastfashion.com. Its product pages open
 * "Size Guide - Coast" (the same informational guide as Coast itself), so the Coast body tables apply.
 *
 *   https://www.coastfashion.com/pages/informational/size-guide
 *   PDP checked 2026-12-06: https://www.coastfashion.com/product/debut-london-debut-london-by-coast-v-neck-satin-midi-dress_ddd11284
 *   (evidence/coast_x_debut_london/pdp.txt)
 */
export const COAST_X_DEBUT_LONDON = informationalGuideSeed({
  brandKey: "coast_x_debut_london",
  brandName: "Debut London by Coast",
  url: "https://www.coastfashion.com/pages/informational/size-guide",
  captureSha: "3f98fa8a1bd1912a",
  unsupportedDepartments: [
    { departments: ["men", "unisex", "kids-girls", "kids-boys", "kids-unisex"], reason: "Debut London is Coast's women's occasionwear line; the Coast guide it links has women's tables only." },
  ],
  sourcesChecked: [
    { url: "https://www.coastfashion.com/categories/brands-debut", result: "Debut London listing on coastfashion.com (women's dresses)." },
    { url: "https://www.coastfashion.com/product/debut-london-debut-london-by-coast-v-neck-satin-midi-dress_ddd11284?colour=pink", result: "PDP 'Size Guide' opens 'Size Guide - Coast' (Coast own-brand body measurements)." },
  ],
});
