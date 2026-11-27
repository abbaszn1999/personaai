import { describe, expect, it } from "vitest";
import type { CatalogCandidate } from "@/lib/retrieval/types";
import { toProduct } from "./hydrate";

function candidate(overrides: Partial<CatalogCandidate> = {}): CatalogCandidate {
  return {
    externalId: "p1",
    productGroupId: null,
    title: "Field Jacket",
    brand: "Acme",
    categoryPaths: [["Men", "Jackets"]],
    price: 129,
    currency: "USD",
    inStock: true,
    productUrl: null,
    imageUrl: "https://cdn.example.com/jacket.jpg",
    enrichedDescription: "A rugged shell built for wet-weather commutes.",
    garmentCategory: "outerwear",
    garmentSubcategory: "jacket",
    ...overrides,
  };
}

describe("toProduct", () => {
  it("carries the candidate's description through unchanged", () => {
    const product = toProduct(candidate());
    expect(product.description).toBe("A rugged shell built for wet-weather commutes.");
  });

  it("carries whatever store-specific attributes the candidate has, unchanged", () => {
    const product = toProduct(candidate({ attributes: { collar_type: ["Mandarin"], inseam: ["30in", "32in"] } }));
    expect(product.attributes).toEqual({ collar_type: ["Mandarin"], inseam: ["30in", "32in"] });
  });

  it("leaves attributes undefined when the candidate has none", () => {
    const product = toProduct(candidate());
    expect(product.attributes).toBeUndefined();
  });
});

describe("toProduct garmentSlot", () => {
  it("takes the slot from the Persona path when the title names no garment the matcher knows", () => {
    const product = toProduct(candidate({
      title: "Dark Grey Slim Straight Single Button Closure Pant With Back Elastic Waistband",
      categoryPaths: [["persona", "men", "bottom", "trouser"]],
      garmentCategory: null,
      garmentSubcategory: null,
    }));
    expect(product.garmentSlot).toBe("bottom");
  });

  it("trusts the Persona path over a misleading title", () => {
    const product = toProduct(candidate({
      title: "Patent Black Leather Apron-Toe Derby Dress Shoes",
      categoryPaths: [["persona", "men", "footwear", "dress-shoe"]],
      garmentCategory: "dresses",
      garmentSubcategory: "dress",
    }));
    expect(product.garmentSlot).toBe("shoes");
  });

  it("puts full-body leaves such as suits in the dress slot", () => {
    const product = toProduct(candidate({
      title: "Beige Casual Linen Suit",
      categoryPaths: [["persona", "men", "full-body", "suit"]],
      garmentCategory: null,
      garmentSubcategory: null,
    }));
    expect(product.garmentSlot).toBe("dress");
  });

  it("reads the first Persona path, skipping the store's own category names", () => {
    const product = toProduct(candidate({
      categoryPaths: [["Men", "Pants"], ["persona", "men", "outerwear", "jacket"]],
      garmentCategory: null,
      garmentSubcategory: null,
    }));
    expect(product.garmentSlot).toBe("outerwear");
  });

  it("falls back to the title-derived slot without a Persona path, or on a custom category", () => {
    expect(toProduct(candidate()).garmentSlot).toBe("outerwear");
    const custom = toProduct(candidate({
      title: "Silk Tie",
      categoryPaths: [["persona", "men", "accessories-custom", "tie"]],
      garmentCategory: "accessories",
      garmentSubcategory: "tie",
    }));
    expect(custom.garmentSlot).toBe("other");
  });
});
