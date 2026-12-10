import type { SizeAliasKey } from "./chart-schema";
import { normalizeBrandKey } from "./keys";

/**
 * Doc Part 2 — the sizing system the merchant's catalog is actually written in.
 *
 * This is a declaration, not a conversion instruction. The doc explicitly drops the old requirement
 * to generate US, UK and EU charts simultaneously: a store whose labels read `EU 38` is matched
 * against the EU column of a brand's guide, and no other column is synthesised. Generating all three
 * meant inventing two thirds of every chart from conversion tables that brands do not agree with,
 * and then filtering shoppers on the invented part.
 *
 * It becomes the fourth component of the resolved chart id in Phase 9 — `nike_tops_men_alpha` — so
 * two merchants selling the same brand in different label systems resolve to different charts
 * rather than quietly sharing one.
 */
export const SIZE_TYPES = [
  "US", "UK", "EU", "FR", "IT", "DE", "ES", "AU", "JP", "CN", "KR", "RU",
  "Alpha", "Numeric", "Age", "Neck", "Waist/Inseam", "Band/Cup",
] as const;

export type SizeType = (typeof SIZE_TYPES)[number];

/**
 * Default for a store that has never answered.
 *
 * `Alpha` rather than a region, because S/M/L is the one system that is not a claim about where the
 * store is: guessing `EU` from a `.gr` domain would be a regional assertion nobody made, and a wrong
 * one silently matches the wrong column of every chart. Alpha is also the most common labelling in
 * the catalogs this runs against.
 */
export const DEFAULT_SIZE_TYPE: SizeType = "Alpha";

export const SIZE_TYPE_LABELS: Record<SizeType, string> = {
  US: "US sizing",
  UK: "UK sizing",
  EU: "EU sizing",
  FR: "French sizing",
  IT: "Italian sizing",
  DE: "German sizing",
  ES: "Spanish sizing",
  AU: "Australian sizing",
  JP: "Japanese sizing",
  CN: "Chinese sizing",
  KR: "Korean sizing",
  RU: "Russian sizing",
  Alpha: "Alpha (S / M / L)",
  Numeric: "Numeric (28–38)",
  Age: "Age sizing",
  Neck: "Collar / neck sizing",
  "Waist/Inseam": "Waist / inseam sizing",
  "Band/Cup": "Band / cup sizing",
};

/** What each one looks like in a catalog, so the merchant recognises their own labels rather than
 *  having to reason about what the name means. */
export const SIZE_TYPE_EXAMPLES: Record<SizeType, string> = {
  US: "US 4, US 6, US 8 — US numeric and US footwear",
  UK: "UK 8, UK 10, UK 12 — UK numeric and UK footwear",
  EU: "EU 36, EU 38, EU 40 — continental numeric and EU footwear",
  FR: "FR 36, FR 38, FR 40",
  IT: "IT 40, IT 42, IT 44",
  DE: "DE 36, DE 38, DE 40",
  ES: "ES 36, ES 38, ES 40",
  AU: "AU 8, AU 10, AU 12",
  JP: "JP 7, JP 9, JP 11",
  CN: "CN 165/88A, CN 170/92A",
  KR: "KR 55, KR 66, KR 77",
  RU: "RU 42, RU 44, RU 46",
  Alpha: "XS, S, M, L, XL, XXL",
  Numeric: "28, 30, 32 — waist, dress or plain numeric grading",
  Age: "3–6M, 2–3Y, 8–9Y",
  Neck: "38, 39, 40 — collar sizes",
  "Waist/Inseam": "W32/L34, 32/34",
  "Band/Cup": "85B, 34DD",
};

/** Brand key to the system that brand is labelled in, for the brands that differ from the store
 *  default. Keyed on the normalized brand key rather than the display name, the same way coverage
 *  and `sizing_charts` are, so casing and punctuation in the catalog cannot orphan an override. */
export type SizeTypeOverrides = Record<string, SizeType>;

/**
 * The whole of Doc Part 2's sizing declaration, as one persisted value.
 *
 * Was two separate `store_connections` columns (`store_size_type`, `store_size_type_overrides`)
 * until the merge below — split for no reason that survived contact with the rest of the schema:
 * the two are read together everywhere (`sizeTypeFor` takes both), written together from the same
 * Stage 1 panel, and there is no case where one is meaningful without the other. One jsonb column
 * is one fewer thing for `rowToConnection`/`updateStoreConnection` to keep in sync.
 */
export interface SizeSettings {
  default: SizeType;
  overrides: SizeTypeOverrides;
  /** The merchant's own size-label rules: a label as the store writes it, and the label to read it
   *  as (`Size 1` -> `XS`). Absent when there are none, so stores without rules keep the exact
   *  stored value — and every fingerprint built from it — they had before rules existed. */
  labelRules?: SizeLabelRules;
}

/** Store label -> the label it should be read as. Keys are kept as typed; lookup is by normalized
 *  form (`sizeLabelRuleKey`), so case and spacing in the catalog cannot miss a rule. */
export type SizeLabelRules = Record<string, string>;

/** At most this many rules per store, each label at most this long: a rule list is a handful of a
 *  store's odd labels, not a second catalog. */
export const MAX_SIZE_LABEL_RULES = 300;
const MAX_SIZE_LABEL_LENGTH = 60;

/** The form a store label and a rule's key are compared in. */
export function sizeLabelRuleKey(label: string): string {
  return label.replace(/[‐-―−]/g, "-").replace(/\s+/g, " ").trim().toUpperCase();
}

function parseSizeLabelRules(value: unknown): SizeLabelRules | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const parsed: SizeLabelRules = {};
  const seen = new Set<string>();
  for (const [from, to] of Object.entries(value as Record<string, unknown>)) {
    if (Object.keys(parsed).length >= MAX_SIZE_LABEL_RULES) break;
    if (typeof to !== "string") continue;
    const source = from.trim();
    const target = to.trim();
    const key = sizeLabelRuleKey(source);
    if (!source || !target || seen.has(key)) continue;
    if (source.length > MAX_SIZE_LABEL_LENGTH || target.length > MAX_SIZE_LABEL_LENGTH) continue;
    // `,` separates sizes in a stored size run, so a rule containing one could never match a label.
    if (source.includes(",") || target.includes(",")) continue;
    seen.add(key);
    parsed[source] = target;
  }
  return Object.keys(parsed).length > 0 ? parsed : undefined;
}

export const DEFAULT_SIZE_SETTINGS: SizeSettings = { default: DEFAULT_SIZE_TYPE, overrides: {} };

export function isSizeType(value: unknown): value is SizeType {
  return typeof value === "string" && (SIZE_TYPES as readonly string[]).includes(value);
}

/**
 * The alias key a declared size type is matched against.
 *
 * This is the map the module comment above already promised — "matched against the EU column" —
 * and until now nothing actually built it: `rowLabels` flattens every alias into one list, so a
 * store declaring `EU` and one declaring `US` were compared against the exact same set of labels.
 * `matchLabel` in `canonical.ts` is the reader; this is the one place the mapping is written down.
 */
export const SIZE_TYPE_ALIAS_KEYS: Record<SizeType, SizeAliasKey> = {
  US: "us",
  UK: "uk",
  EU: "eu",
  FR: "fr",
  IT: "it",
  DE: "de",
  ES: "es",
  AU: "au",
  JP: "jp",
  CN: "cn",
  KR: "kr",
  RU: "ru",
  Alpha: "alpha",
  Numeric: "numeric",
  Age: "age",
  Neck: "neck",
  "Waist/Inseam": "waist_inseam",
  "Band/Cup": "band_cup",
};

export function sizeTypeAliasKey(type: SizeType): SizeAliasKey {
  return SIZE_TYPE_ALIAS_KEYS[type];
}

/**
 * The system one brand's labels are in: its override if it has one, otherwise the store default.
 *
 * The single reader of both fields. Phase 9 keys charts on the answer, so a second place deciding it
 * would produce two different chart ids for one product.
 */
export function sizeTypeFor(brand: string | null | undefined, settings: SizeSettings): SizeType {
  const override = settings.overrides[normalizeBrandKey(brand)];
  return isSizeType(override) ? override : settings.default;
}

/** Validates a store size type arriving over the wire, falling back to the default rather than
 *  rejecting: an unrecognised value is a stale tab, and refusing the whole save would also lose the
 *  brand overrides sent alongside it. */
function parseSizeType(value: unknown): SizeType {
  return isSizeType(value) ? value : DEFAULT_SIZE_TYPE;
}

/**
 * Same contract as the parent-map parsers: entries naming a system this build does not have are
 * dropped, and those brands fall back to the store default.
 *
 * Keys are normalized on the way in as well as on the way out. `sizeTypeFor` looks up the normalized
 * key, so an override stored under a display name — `{"Levi's": "EU"}` — would save without
 * complaint and then never match the brand it names. Stage 1 already sends normalized keys; doing it
 * here means no other writer can get it wrong.
 */
function parseSizeTypeOverrides(value: unknown): SizeTypeOverrides {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};

  const parsed: SizeTypeOverrides = {};
  for (const [brand, system] of Object.entries(value as Record<string, unknown>)) {
    const brandKey = normalizeBrandKey(brand);
    if (brandKey && isSizeType(system)) parsed[brandKey] = system;
  }
  return parsed;
}

/** Parses the `store_size_settings` jsonb column, tolerating a missing/malformed half rather than
 *  discarding the whole value — the same "fall back, don't reject" contract the two halves had
 *  separately before the merge. */
export function parseSizeSettings(value: unknown): SizeSettings {
  const record = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const labelRules = parseSizeLabelRules(record.labelRules);
  return {
    default: parseSizeType(record.default),
    overrides: parseSizeTypeOverrides(record.overrides),
    ...(labelRules ? { labelRules } : {}),
  };
}
