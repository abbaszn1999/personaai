import { describe, expect, it } from "vitest";
import { matchLabel, matchRawFormat } from "./canonical";
import { normalizeSizeLabel } from "./keys";
import { labelRegionKey, sizeLabelCandidates } from "./size-label-forms";

describe("sizeLabelCandidates", () => {
  it.each([
    ["XSMALL", "XS"],
    ["Extra Small", "XS"],
    ["x-small", "XS"],
    ["SMALL", "S"],
    ["Med", "M"],
    ["MEDIUM", "M"],
    ["Large", "L"],
    ["2XL", "XXL"],
    ["XX Large", "XXL"],
    ["one size", "ONE SIZE"],
    ["OSFA", "ONE SIZE"],
    ["Free Size", "ONE SIZE"],
    ["08", "8"],
    ["8 1/2", "8.5"],
    ["8,5", "8.5"],
    ["3-MOIS", "3M"],
    ["3 months", "3M"],
    ["newborn", "NB"],
    ["2 years", "2Y"],
    ["34/31", "3431"],
    ["34x31", "3431"],
  ])("maps %s to %s", (raw, expected) => {
    expect(sizeLabelCandidates(raw)).toContain(expected);
  });

  it("offers both sides of a compound label", () => {
    expect(sizeLabelCandidates("M (38)")).toEqual(["M (38)", "M", "38"]);
    expect(sizeLabelCandidates("38 / M")).toEqual(["38 / M", "38", "M"]);
  });

  it("strips only the declared regional prefix", () => {
    expect(sizeLabelCandidates("US 8", "us")).toContain("8");
    expect(sizeLabelCandidates("EU 38", "us")).toEqual(["EU 38"]);
  });

  it("does not conflate US plus sizing with XL multiples", () => {
    expect(sizeLabelCandidates("2X")).toEqual(["2X"]);
    expect(sizeLabelCandidates("2XL")).toContain("XXL");
  });

  it("does not change the stable coverage-key normalizer", () => {
    expect(normalizeSizeLabel(" medium ")).toBe("MEDIUM");
    expect(normalizeSizeLabel("x-small")).toBe("X-SMALL");
  });
});

describe("matchLabel with equivalent forms", () => {
  it("matches merchant words against chart abbreviations", () => {
    const match = matchLabel("medium", [{ size: "M", aliases: { alpha: "M" } }], "Alpha");
    expect(match.row?.size).toBe("M");
    expect(match.matchedVia).toBe("alpha");
  });

  it("treats a backslash pair like a slash or hyphen pair of ages", () => {
    expect(sizeLabelCandidates("3\\\\4")).toContain("3-4");
    expect(sizeLabelCandidates("11\\12")).toContain("11-12");
    expect(sizeLabelCandidates("3-4")).toContain("3-4");
    expect(sizeLabelCandidates("XXLARGE")).toContain("XXL");
  });

  it("matches a stocked age pair against the chart's hyphenated age row", () => {
    const rows = [{ size: "3-4", aliases: { age: "3-4" } }, { size: "4-5", aliases: { age: "4-5" } }];
    expect(matchLabel("4\\\\5", rows, "EU").row?.size).toBe("4-5");
  });

  it("expands a chart cell like 31-32 to both sizes, but never a stocked label or an age row", () => {
    const denim = [{ size: "S", aliases: { numeric: "31-32" } }, { size: "M", aliases: { numeric: "33-34" } }];
    expect(matchLabel("32", denim, "Numeric").row?.size).toBe("S");
    expect(matchLabel("34", denim, "Numeric").row?.size).toBe("M");
    const ages = [{ size: "3-4", aliases: { age: "3-4" } }, { size: "4-5", aliases: { age: "4-5" } }];
    expect(matchLabel("4", ages, "Age").row).toBeNull();
  });

  it("matches a label that names another system in that system's column, never the declared one", () => {
    const row = { size: "8", aliases: { us: "8", eu: "38" } };
    expect(matchLabel("EU 38", [row], "US")).toMatchObject({ row, matchedVia: "eu" });
    // `EU 38` must not land on a row whose 38 is the US size.
    expect(matchLabel("EU 38", [{ size: "38", aliases: { us: "38", eu: "48" } }], "US").row).toBeNull();
  });
});

describe("labels that name their own system (Alpha store)", () => {
  const boohoo = [
    { size: "14", aliases: { eu: "42", us: "10", alpha: "L" } },
    { size: "16", aliases: { eu: "44", us: "12", alpha: "L" } },
    { size: "18", aliases: { eu: "46", us: "14", alpha: "XL" } },
  ];

  it.each([
    ["UK 16 (L)", "16"],
    ["UK16 (L)", "16"],
    ["UK 14 (L)", "14"],
    ["UK 18 (XL)", "18"],
    ["EU 44 (L)", "16"],
    ["UK 16", "16"],
    ["16 UK (L)", "16"],
  ])("%s -> row %s by its number, not its letter", (label, size) => {
    expect(matchLabel(label, boohoo, "Alpha").row?.size).toBe(size);
  });

  it("falls back to the bracketed letter only when no row carries the number", () => {
    const alphaOnly = [{ size: "S", aliases: { alpha: "S" } }, { size: "M", aliases: { alpha: "M" } }];
    expect(matchLabel("UK 12 (M)", alphaOnly, "Alpha").row?.size).toBe("M");
  });

  it("reads jeans waists written as 30R UK (S)", () => {
    const waist = [{ size: "30", aliases: { eu: "46" } }, { size: "32", aliases: { eu: "48" } }];
    expect(matchLabel("30R UK (S)", waist, "Alpha").row?.size).toBe("30");
    expect(matchLabel("32L UK (M)", waist, "Alpha").row?.size).toBe("32");
  });

  it("leaves a wrong number unmatched rather than guessing", () => {
    expect(matchLabel("UK 40 (XXL)", boohoo, "Alpha").row).toBeNull();
  });

  it("never reads the bracketed letter as a UK size on a letters-only chart", () => {
    const letters = [{ size: "XS" }, { size: "S" }, { size: "M" }];
    const match = matchLabel("UK4 (XS)", letters, "Alpha");
    expect(match.row?.size).toBe("XS");
    expect(match.viaBracket).toBe(true);
  });

  it("never mixes number and bracket-letter matches in one size run", () => {
    const rows = [{ size: "36", aliases: { eu: "36", alpha: "S" } }, { size: "38", aliases: { eu: "38", alpha: "M" } }, { size: "M2", aliases: { alpha: "L" } }];
    const result = matchRawFormat("EU 36 (S),EU 38 (M),EU 42 (L)", rows, "Alpha");
    expect(result.fullyMatched).toBe(false);
    expect(result.matches[2].row).toBeNull();
  });

  it("reads plain sizes in the system the rest of the run names", () => {
    const rows = [
      { size: "28", aliases: { eu: "44" } }, { size: "30", aliases: { eu: "46" } },
      { size: "44", aliases: { eu: "60" } },
    ];
    const result = matchRawFormat("28R UK (XS),30R UK (S),44R", rows, "Alpha");
    expect(result.matches.map((match) => match.row?.size)).toEqual(["28", "30", "44"]);
  });

  it("never reads a length size or a UK-run number from another country's column", () => {
    const rows = [{ size: "28", aliases: { eu: "44" } }, { size: "30", aliases: { eu: "46" } }];
    expect(matchLabel("44R", rows, "Alpha").row).toBeNull();
    expect(matchRawFormat("28R UK (XS),44R", rows, "Alpha").matches[1].row).toBeNull();
  });

  it("does not read small numbers with a letter as lengths", () => {
    expect(sizeLabelCandidates("10L")).not.toContain("10");
  });

  it.each([
    ["9–10 YEARS", "9-10Y"], ["9—10 years", "9-10Y"], ["X S", "XS"], ["X L", "XL"], ["2X-LARGE", "XXL"],
    ["3X Large", "XXXL"], ["2XL.", "XXL"], ["38R", "38"], ["38 R", "38"], ["36L", "36"],
  ])(
    "%s reads as %s",
    (label, form) => expect(sizeLabelCandidates(label)).toContain(form),
  );

  it("names the system a label carries", () => {
    expect(labelRegionKey("UK 16 (L)")).toBe("uk");
    expect(labelRegionKey("UK10 (S/M)")).toBe("uk");
    expect(labelRegionKey("36R UK (XL)")).toBe("uk");
    expect(labelRegionKey("EU 38 (M)")).toBe("eu");
    expect(labelRegionKey("M")).toBeNull();
    expect(labelRegionKey("32")).toBeNull();
  });
});
