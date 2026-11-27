/**
 * The studio backdrops a merchant can put behind each of the three avatars a shopper gets at
 * sign-up (one per outfit style, see AVATAR_STYLE_LABELS). Chosen per avatar on the Branding page,
 * so a store can match the backdrops to the season it is selling.
 *
 * This file is the single source for the colours: the dashboard swatches read `hex`, and
 * scripts/build-avatar-backgrounds.ts renders the JPEG that Gemini receives from `rgb`. The server
 * side (src/lib/try-on/avatar-backgrounds.ts) maps each id to that JPEG. Browser-safe: no node imports.
 */

export const AVATAR_BACKDROP_OPTIONS = [
  {
    id: "magenta",
    label: "Magenta",
    season: "Party",
    rgb: [214, 64, 159],
    hex: "#d6409f",
    /** How the backdrop is lit: an even colour sweep, or the warm grey studio lit from the left. */
    lighting: "sweep",
  },
  { id: "sage", label: "Sage", season: "Spring", rgb: [150, 183, 134], hex: "#96b786", lighting: "sweep" },
  { id: "studio-grey", label: "Studio grey", season: "Winter", rgb: [134, 129, 123], hex: "#86817b", lighting: "studio" },
  { id: "powder-blue", label: "Powder blue", season: "Summer", rgb: [138, 175, 209], hex: "#8aafd1", lighting: "sweep" },
  { id: "terracotta", label: "Terracotta", season: "Autumn", rgb: [194, 110, 80], hex: "#c26e50", lighting: "sweep" },
] as const;

export type AvatarBackdropOption = (typeof AVATAR_BACKDROP_OPTIONS)[number];
export type AvatarBackdropId = AvatarBackdropOption["id"];

/** One backdrop per avatar, in avatar order. These are the colours avatars always had. */
export const DEFAULT_AVATAR_BACKDROPS: readonly AvatarBackdropId[] = ["magenta", "sage", "studio-grey"];

/** How many avatars a shopper gets, and so how many backdrops a merchant picks. */
export const AVATAR_BACKDROP_SLOTS = DEFAULT_AVATAR_BACKDROPS.length;

const IDS = new Set<string>(AVATAR_BACKDROP_OPTIONS.map((o) => o.id));

export function isAvatarBackdropId(value: unknown): value is AvatarBackdropId {
  return typeof value === "string" && IDS.has(value);
}

export function avatarBackdropOption(id: AvatarBackdropId): AvatarBackdropOption {
  return AVATAR_BACKDROP_OPTIONS.find((o) => o.id === id) ?? AVATAR_BACKDROP_OPTIONS[0];
}

/** A PATCH value: exactly one known backdrop per avatar, or nothing (the field is left alone). */
export function sanitizeAvatarBackdrops(value: unknown): AvatarBackdropId[] | undefined {
  if (!Array.isArray(value) || value.length !== AVATAR_BACKDROP_SLOTS) return undefined;
  return value.every(isAvatarBackdropId) ? [...value] : undefined;
}

/** The backdrop for every avatar slot. A missing or unknown entry falls back to that slot's default. */
export function resolveAvatarBackdrops(value?: readonly unknown[] | null): AvatarBackdropId[] {
  return DEFAULT_AVATAR_BACKDROPS.map((fallback, index) => {
    const candidate = value?.[index];
    return isAvatarBackdropId(candidate) ? candidate : fallback;
  });
}

/**
 * CSS that looks like the rendered backdrop: a flat colour (so it can transition) with the
 * lighting laid over it as gradients.
 */
export function avatarBackdropStyle(id: AvatarBackdropId): { backgroundColor: string; backgroundImage: string } {
  const option = avatarBackdropOption(id);
  const floor = "linear-gradient(to bottom, transparent 80%, rgba(255,255,255,0.10) 88%, rgba(255,255,255,0.14))";
  const lighting =
    option.lighting === "studio"
      ? "linear-gradient(to right, rgba(255,255,255,0.02), rgba(255,255,255,0.10) 22%, rgba(0,0,0,0) 50%, rgba(0,0,0,0.26) 100%)"
      : "radial-gradient(ellipse 85% 75% at 50% 38%, rgba(255,255,255,0.06), rgba(0,0,0,0) 55%, rgba(0,0,0,0.16) 100%)";
  return { backgroundColor: option.hex, backgroundImage: `${floor}, ${lighting}` };
}
