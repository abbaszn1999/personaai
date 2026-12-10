import {
  aliasLabels,
  preferredAliasLabel,
  rowLabels,
  type SizeAliasKey,
  type SizeChartRow,
} from "./chart-schema";
import { normalizeSizeLabel, splitRawSizeValue } from "./keys";
import { expandedRangeLabels, labelOwnSystem, sizeLabelCandidates } from "./size-label-forms";
import { sizeTypeAliasKey, type SizeType } from "./size-types";

/**
 * Phase 6's matcher — the piece that was missing while `rowLabels` was the only reader of
 * `aliases`.
 *
 * `rowLabels` flattens every alias into one list because the display table (`chart-review.ts`)
 * genuinely wants every label a chart carries, regardless of system. Matching a merchant's raw
 * stock string is a different question: the store has *declared* which system it writes in
 * (`SizeType`/`sizeTypeFor`), and a match against that declared key is a different quality of
 * evidence than a match found by ignoring it. A `US`-declared store whose stock says `41` and a
 * chart whose only `41` is printed under `eu` should not silently auto-match — the merchant may
 * have written a European size by habit, or the two `41`s may not be the same body at all.
 *
 * Three passes, most confident first:
 *   1. The store's declared system, checked against the row's primary `size` as well as its own
 *      alias key — `parseAliases` drops an alias equal to `size`, so a row's declared-system value
 *      sometimes lives in `size` itself, not in `aliases[declaredKey]`.
 *   2. `alpha`, unless that was already the declared system. S/M/L is not a claim about a market
 *      (`REGIONAL_ALIAS_KEYS` excludes it for the same reason), so it is worth trying before
 *      conceding — a store that declared `EU` but stocks `M` should still match the alpha column.
 *   3. Every other label the chart carries, `rowLabels`' full flatten. A hit here is a real label
 *      match, just not the declared system, so callers should treat it as needing confirmation
 *      rather than trusting it the way a declared-system hit is trusted.
 */
export interface LabelMatch {
  /** The merchant's own label, as normalized for comparison. */
  raw: string;
  row: SizeChartRow | null;
  /** Which key produced the match, or `null` for a pass-3 widened match that answered to no
   *  system in particular that the store declared. */
  matchedVia: SizeAliasKey | null;
  /** Placed only by the bracketed letter of a label that names another system (`UK 16 (L)` by its
   *  `L`): a weaker match than the number, so a chart placed by numbers is preferred over it. */
  viaBracket?: true;
  /** Set when a store label rule changed how this label was read: the label it was matched as. */
  readAs?: string;
}

/**
 * Whether `row.size` can stand in for `key` when the row has no explicit `aliases[key]`.
 *
 * `size` carries no tag of its own system, so trusting it for whichever key happens to be asked
 * would make every declared system match any row whose primary label equals the target — exactly
 * the key-blindness this module exists to fix, just moved one level down. The one case `size` is
 * safe to trust is when nothing else on the row claims that same value: a fresh single-request
 * chart deliberately sets `size` to the merchant's own observed system and, per `parseAliases`,
 * never duplicates it into `aliases`, so an explicit rival claim is the signal that `size` belongs
 * to that other system instead.
 */
function primaryClaimedByOtherKey(row: SizeChartRow, key: SizeAliasKey, sizeNormalized: string): boolean {
  for (const [otherKey, value] of Object.entries(row.aliases ?? {})) {
    if (otherKey === key) continue;
    if (aliasLabels(value).some((label) => normalizeSizeLabel(label) === sizeNormalized)) return true;
  }
  return false;
}

function labelsOverlap(
  left: string,
  leftKey: SizeAliasKey,
  right: string,
  rightKey: SizeAliasKey,
): boolean {
  const rightForms = new Set(sizeLabelCandidates(right, rightKey));
  // A chart cell like `31-32` stands for both sizes; the stock label is never expanded.
  for (const value of expandedRangeLabels(right, rightKey)) rightForms.add(value);
  return sizeLabelCandidates(left, leftKey).some((form) => rightForms.has(form));
}

function matchesKey(row: SizeChartRow, key: SizeAliasKey, rawLabel: string, rawKey: SizeAliasKey): boolean {
  const aliasValue = row.aliases?.[key];
  if (aliasValue !== undefined) {
    return aliasLabels(aliasValue).some((label) => labelsOverlap(rawLabel, rawKey, label, key));
  }

  const sizeNormalized = normalizeSizeLabel(row.size);
  if (primaryClaimedByOtherKey(row, key, sizeNormalized)) return false;
  return labelsOverlap(rawLabel, rawKey, row.size, key);
}

export function matchLabel(rawLabel: string, rows: readonly SizeChartRow[], sizeType: SizeType): LabelMatch {
  if (sizeLabelCandidates(rawLabel).length === 0) return { raw: rawLabel, row: null, matchedVia: null };

  const declaredKey = sizeTypeAliasKey(sizeType);

  for (const row of rows) {
    if (matchesKey(row, declaredKey, rawLabel, declaredKey)) {
      return { raw: rawLabel, row, matchedVia: declaredKey };
    }
  }

  // The label names its own system (`UK 16 (L)`, `EU 38 (M)`): match it in that column of the chart,
  // the number first. Only when no row carries that number is the bracketed letter tried against
  // the alpha column — `UK 14 (L)` and `UK 16 (L)` are both `L`, so the letter is the weaker answer.
  const own = labelOwnSystem(rawLabel);
  if (own && own.key !== declaredKey) {
    for (const row of rows) {
      if (matchesKey(row, own.key, own.sized, own.key)) return { raw: rawLabel, row, matchedVia: own.key };
    }
    if (own.letter) {
      for (const row of rows) {
        if (matchesKey(row, "alpha", own.letter, "alpha")) {
          return { raw: rawLabel, row, matchedVia: "alpha", viaBracket: true };
        }
      }
    }
  }

  if (declaredKey !== "alpha") {
    for (const row of rows) {
      if (matchesKey(row, "alpha", rawLabel, declaredKey)) {
        return { raw: rawLabel, row, matchedVia: "alpha" };
      }
    }
  }

  // A label that names its system, or a tailoring length (`38R`), is a number in one known scale:
  // it is never read from whichever other column happens to print the same digits.
  if ((own && own.key !== declaredKey) || LENGTHED_SIZE.test(normalizeSizeLabel(rawLabel))) return { raw: rawLabel, row: null, matchedVia: null };

  for (const row of rows) {
    if (rowLabels(row).some((label) => labelsOverlap(rawLabel, declaredKey, label, declaredKey))) {
      return { raw: rawLabel, row, matchedVia: null };
    }
  }

  return { raw: rawLabel, row: null, matchedVia: null };
}

const LENGTHED_SIZE = /^\d{2}\s*[RSL]$/;

/** One coverage row's raw format (`"S,M,L"`) resolved label-by-label against one chart. */
export interface RawFormatMatch {
  raw: string;
  matches: LabelMatch[];
  /** Every label in the format resolved to some row — declared system or not. */
  fullyMatched: boolean;
  /** At least one label only resolved on the widened, undeclared-system pass. */
  needsReview: boolean;
}

/** The label from the merchant's declared system that should be published back for this row. */
export function canonicalLabelForRow(row: SizeChartRow, sizeType: SizeType): string {
  return preferredAliasLabel(row.aliases?.[sizeTypeAliasKey(sizeType)]) ?? row.size;
}

/**
 * The label to publish for one matched stock label. A label that named its own system and was placed
 * by its number (`UK 6 (XS)`) is published as that number in that system (`6`): it is exactly the
 * size the shopper buys, where the declared system's label for the row (`XS`, or a chart cell such as
 * `4-6`) can be shared by neighbouring sizes.
 */
export function canonicalLabelForMatch(match: LabelMatch, sizeType: SizeType): string {
  const declaredKey = sizeTypeAliasKey(sizeType);
  if (match.row && match.matchedVia && !match.viaBracket && match.matchedVia !== declaredKey) {
    const own = labelOwnSystem(match.readAs ?? match.raw);
    if (own && own.key === match.matchedVia) {
      const sized = sizeLabelCandidates(own.sized, own.key)[0];
      if (sized) return sized;
    }
  }
  return canonicalLabelForRow(match.row!, sizeType);
}

/**
 * The size labels two charts both answer to, compared the way stock labels are matched (`2XL` is
 * `XXL`, `M` is `Medium`). Returned as the first chart's own spelling.
 *
 * Two charts of one brand may cover the same subcategory only when this is empty. A product resolves
 * to the chart holding every label it is sold in, so charts in different size systems (S-XXL, EU
 * 46-58, inch 29-44) never compete for a product, while two charts that both print `M` would leave
 * every product sold in `M` ambiguous.
 */
export function sharedSizeLabels(left: readonly SizeChartRow[], right: readonly SizeChartRow[]): string[] {
  const formsOf = (rows: readonly SizeChartRow[]) => {
    const forms = new Map<string, string>();
    for (const row of rows) {
      for (const label of rowLabels(row)) {
        for (const form of sizeLabelCandidates(label)) if (!forms.has(form)) forms.set(form, label);
      }
    }
    return forms;
  };
  const leftForms = formsOf(left);
  const shared = new Set<string>();
  for (const form of formsOf(right).keys()) {
    const label = leftForms.get(form);
    if (label) shared.add(label);
  }
  return [...shared];
}

export function matchRawFormat(
  raw: string,
  rows: readonly SizeChartRow[],
  sizeType: SizeType,
  /** The store's own label rules (`Size 1` -> `XS`): each label is matched as its rule reads it,
   *  and keeps the store's label as `raw`, so stock, cart and published rows still name it. */
  readAs?: (label: string) => string | undefined,
): RawFormatMatch {
  const labels = splitRawSizeValue(raw).map((label) => ({ label, read: readAs?.(label) ?? label }));
  // One size run is written in one system. When every label that names a system names the same one
  // (`36R UK (XL)`, then plain `38R`, `40R`), the plain labels are read in it first: otherwise `44`
  // falls through to whichever column happens to print a 44 (EU 44 is UK 28).
  const named = new Set(labels.map(({ read }) => labelOwnSystem(read)?.key).filter((key) => key !== undefined));
  const runKey = named.size === 1 ? [...named][0] : null;
  let matches = labels.map(({ label, read }): LabelMatch => {
    if (runKey && runKey !== sizeTypeAliasKey(sizeType) && !labelOwnSystem(read)) {
      const prefixed = `${runKey.toUpperCase()} ${read}`;
      const inRun = matchLabel(prefixed, rows, sizeType);
      if (inRun.row && !inRun.viaBracket) return { ...inRun, raw: label, readAs: prefixed };
      // A plain number in a UK run is a UK number too; it is not looked up in other columns.
      if (/\d/.test(read)) return { raw: label, row: null, matchedVia: null };
    }
    if (read === label) return matchLabel(label, rows, sizeType);
    return { ...matchLabel(read, rows, sizeType), raw: label, readAs: read };
  });
  // The bracketed letter stands in only for a chart that reads none of the product's numbers. Mixed
  // (`EU 40` by its number, `EU 42 (M)` by its M) would publish one size run in two systems, with
  // neighbouring sizes collapsing onto one letter, so those labels are left unplaced instead.
  if (matches.some((match) => match.viaBracket)) {
    const declaredKey = sizeTypeAliasKey(sizeType);
    const byNumber = matches.some(
      (match) => match.row && !match.viaBracket && match.matchedVia !== null &&
        match.matchedVia !== declaredKey && labelOwnSystem(match.readAs ?? match.raw)?.key === match.matchedVia,
    );
    if (byNumber) {
      matches = matches.map((match) => (match.viaBracket ? { raw: match.raw, row: null, matchedVia: null, readAs: match.readAs } : match));
    }
  }
  return {
    raw,
    matches,
    fullyMatched: matches.length > 0 && matches.every((match) => match.row !== null),
    needsReview: matches.some((match) => match.row !== null && match.matchedVia === null),
  };
}

