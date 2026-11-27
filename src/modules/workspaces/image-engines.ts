/**
 * The image engines a merchant can choose on the Branding page. One choice drives every picture
 * the widget renders, avatars and try-ons alike.
 *
 * Merchants and shoppers only ever see these ids and labels, never the model behind them:
 * "studio" is Gemini Nano Banana and "fast" is OpenAI GPT Image Flare (see
 * src/lib/ai/image-engine.ts, which is the only place the two are told apart). Browser-safe.
 */

export const IMAGE_ENGINE_OPTIONS = [
  {
    id: "studio",
    label: "Studio",
    tagline: "Most lifelike results",
    points: ["Finest likeness and fabric detail", "Best for premium and detailed pieces"],
    /** Relative, out of 3, for the picker's meters. */
    speed: 2,
    detail: 3,
  },
  {
    id: "fast",
    label: "Fast",
    tagline: "Shorter waits for shoppers",
    points: ["Avatars and try-ons arrive quicker", "Great for quick browsing and big catalogs"],
    speed: 3,
    detail: 2,
  },
] as const;

export type ImageEngineOption = (typeof IMAGE_ENGINE_OPTIONS)[number];
export type ImageEngine = ImageEngineOption["id"];

/** What every store used before engines could be chosen. */
export const DEFAULT_IMAGE_ENGINE: ImageEngine = "studio";

export function isImageEngine(value: unknown): value is ImageEngine {
  return typeof value === "string" && IMAGE_ENGINE_OPTIONS.some((option) => option.id === value);
}

/** A saved or requested engine, or the default when it is missing or unknown. */
export function resolveImageEngine(value: unknown): ImageEngine {
  return isImageEngine(value) ? value : DEFAULT_IMAGE_ENGINE;
}
