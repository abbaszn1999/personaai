/**
 * Client for OpenAI GPT Image 2.6 Flare (`gpt-image-2.6-flare`) image editing through the Image API
 * (`POST /v1/images/edits`). It is the "Fast" image engine: the same avatars and try-on renders as
 * the Gemini client (gemini-image.ts), with the same prompt and reference pictures, in less time.
 *
 * One request carries the prompt and every reference image inline as base64 data URLs (up to 16),
 * and the response carries the finished picture plus the token usage OpenAI bills for it, which is
 * returned so each render is charged at its real cost (`openAiImageCostNanos`).
 *
 * Settings mirror the Gemini ones where the two APIs overlap. GPT Image 2.6 documents only
 * 1024x1536 for portrait, which is 2:3, so the result is widened to the requested aspect ratio (3:4
 * for every avatar and try-on) by continuing its own edge pixels: avatars and try-ons keep one shape
 * whichever engine drew them, and the studio backdrop simply extends.
 */
import sharp from "sharp";
import type { OpenAiImageTokenCounts } from "@/lib/billing/pricing";
import type { TryOnErrorCode } from "@/lib/try-on/errors";
import { requestNeverSent, WEAR_LIMITS, type GeminiRequestLimits } from "./gemini-image";
import { ImageModelError } from "./image-model-error";

const EDITS_URL = "https://api.openai.com/v1/images/edits";
const MIN_RETRY_MS = 12_000;
const RETRY_DELAY_MS = 1_500;
/** The edits endpoint takes at most 16 reference images per request. */
export const OPENAI_MAX_INPUT_IMAGES = 16;

export class OpenAiImageError extends ImageModelError {
  constructor(message: string, status?: number, code: TryOnErrorCode = "provider_busy") {
    super(message, status, code);
    this.name = "OpenAiImageError";
  }
}

/* ── Settings (env) ────────────────────────────────────────────────────── */

export const DEFAULT_OPENAI_IMAGE_MODEL = "gpt-image-2.6-flare";

/** `OPENAI_IMAGE_MODEL`, for moving to a newer snapshot without a deploy. */
export function openAiImageModel(): string {
  return process.env.OPENAI_IMAGE_MODEL?.trim() || DEFAULT_OPENAI_IMAGE_MODEL;
}

export type OpenAiImageQuality = "low" | "medium" | "high" | "auto";
const QUALITIES: readonly OpenAiImageQuality[] = ["low", "medium", "high", "auto"];

/**
 * Rendering quality. `medium` is the counterpart of the Gemini 1K setting: faces and fabric stay
 * crisp, and it is the level the pre-check estimates are built around. `OPENAI_IMAGE_QUALITY`
 * changes it; anything unrecognised means `medium`.
 */
export function openAiImageQuality(): OpenAiImageQuality {
  const raw = process.env.OPENAI_IMAGE_QUALITY?.trim().toLowerCase();
  return QUALITIES.find((q) => q === raw) ?? "medium";
}

export type OpenAiImageComplexity = "low" | "medium" | "high";
const COMPLEXITIES: readonly OpenAiImageComplexity[] = ["low", "medium", "high"];

/**
 * How much the model plans before it draws: the counterpart of Gemini's thinking level, which we
 * keep at `minimal`. OpenAI recommends `low` for focused edits (swapping clothes, keeping the rest),
 * and warns that higher levels add latency and unwanted changes. It is free either way.
 * `OPENAI_IMAGE_COMPLEXITY` changes it; anything unrecognised means `low`.
 */
export function openAiImageComplexity(): OpenAiImageComplexity {
  const raw = process.env.OPENAI_IMAGE_COMPLEXITY?.trim().toLowerCase();
  return COMPLEXITIES.find((c) => c === raw) ?? "low";
}

/** `OPENAI_IMAGE_SIZE`: `auto` or `WIDTHxHEIGHT`. Defaults to the documented portrait size. */
export function openAiImageSize(): string {
  const raw = process.env.OPENAI_IMAGE_SIZE?.trim().toLowerCase();
  if (raw === "auto" || (raw && /^\d{3,4}x\d{3,4}$/.test(raw))) return raw;
  return "1024x1536";
}

/** `OPENAI_IMAGE_MODERATION`: `auto` (OpenAI's default) or `low`. */
export function openAiImageModeration(): "auto" | "low" {
  return process.env.OPENAI_IMAGE_MODERATION?.trim().toLowerCase() === "low" ? "low" : "auto";
}

/* ── Request and response ──────────────────────────────────────────────── */

export interface OpenAiImageInput {
  /** Raw bytes of one reference image, in the order the prompt refers to them (image 1, 2, ...). */
  data: Buffer;
  mimeType: string;
}

export interface OpenAiImageEditInput {
  prompt: string;
  images: OpenAiImageInput[];
  /** The shape of the returned picture. Defaults to 3:4, the avatar framing. */
  aspectRatio?: string;
  limits?: GeminiRequestLimits;
}

export interface OpenAiImageResult {
  image: Buffer;
  mimeType: string;
  /** Null only when the response carried no usable usage block. */
  usage: OpenAiImageTokenCounts | null;
}

/** The edits request for one render, kept pure so the exact body can be tested. */
export function buildOpenAiImageEditBody(prompt: string, imageUrls: readonly string[]) {
  return {
    model: openAiImageModel(),
    prompt,
    images: imageUrls.map((image_url) => ({ image_url })),
    size: openAiImageSize(),
    quality: openAiImageQuality(),
    complexity: openAiImageComplexity(),
    moderation: openAiImageModeration(),
    output_format: "jpeg",
    output_compression: 92,
    n: 1,
  };
}

function count(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

/**
 * Reads the billed token counts out of an Image API `usage` block. When the input breakdown is
 * missing, all input is counted at the (dearer) image rate so a render is never under-charged.
 * Returns null when no counts came back, so the caller charges the estimate rather than nothing.
 */
export function readOpenAiImageUsage(usage: unknown): OpenAiImageTokenCounts | null {
  if (!usage || typeof usage !== "object") return null;
  const u = usage as {
    input_tokens?: unknown;
    output_tokens?: unknown;
    input_tokens_details?: { text_tokens?: unknown; image_tokens?: unknown } | null;
  };
  const input = count(u.input_tokens);
  const outputTokens = count(u.output_tokens);
  if (input === 0 && outputTokens === 0) return null;

  const details = u.input_tokens_details;
  if (details && typeof details === "object") {
    const textInputTokens = count(details.text_tokens);
    const imageInputTokens = count(details.image_tokens);
    if (textInputTokens + imageInputTokens > 0) return { textInputTokens, imageInputTokens, outputTokens };
  }
  return { textInputTokens: 0, imageInputTokens: input, outputTokens };
}

/** Pure parse of a successful edits response, exported for tests. */
export function parseOpenAiImageResponse(json: unknown): { image: Buffer; usage: OpenAiImageTokenCounts | null } {
  const root = json as { data?: Array<{ b64_json?: unknown }>; usage?: unknown } | null;
  const b64 = root?.data?.[0]?.b64_json;
  if (typeof b64 !== "string" || b64.length === 0) {
    throw new OpenAiImageError("The image model returned no image. Please try again.", undefined, "no_image");
  }
  return { image: Buffer.from(b64, "base64"), usage: readOpenAiImageUsage(root?.usage) };
}

/**
 * The try-on code for a failed response. A moderation block and other refusals are final; running
 * out of OpenAI quota or a bad key means the engine is unavailable, not busy, so neither is retried.
 */
export function codeForOpenAiFailure(status: number, body: string): TryOnErrorCode {
  let errorCode = "";
  try {
    const parsed = JSON.parse(body) as { error?: { code?: unknown } };
    if (typeof parsed.error?.code === "string") errorCode = parsed.error.code;
  } catch {
    // Not JSON: decide from the status alone.
  }
  if (errorCode === "moderation_blocked") return "rejected";
  if (errorCode === "insufficient_quota" || errorCode === "billing_hard_limit_reached") return "not_configured";
  if (status === 401 || status === 403) return "not_configured";
  return status === 429 || status >= 500 ? "provider_busy" : "rejected";
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const ACCEPTED_INPUT_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

/** A base64 data URL OpenAI will read. Any other format (AVIF, GIF, HEIC...) is re-saved as JPEG. */
async function toDataUrl(image: OpenAiImageInput): Promise<string> {
  const mimeType = image.mimeType.toLowerCase() === "image/jpg" ? "image/jpeg" : image.mimeType.toLowerCase();
  if (ACCEPTED_INPUT_TYPES.has(mimeType)) return `data:${mimeType};base64,${image.data.toString("base64")}`;
  const jpeg = await sharp(image.data).rotate().flatten({ background: "#ffffff" }).jpeg({ quality: 92 }).toBuffer();
  return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
}

function parseAspectRatio(value: string | undefined): number {
  const match = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(value ?? "");
  const ratio = match ? Number(match[1]) / Number(match[2]) : NaN;
  return Number.isFinite(ratio) && ratio > 0 ? ratio : 3 / 4;
}

/**
 * Widens or heightens `image` to `aspectRatio` by repeating its outermost pixels, so a 2:3 render
 * becomes the 3:4 the widget lays out. Nothing is cropped: the person and every garment stay whole.
 */
export async function fitToAspectRatio(image: Buffer, aspectRatio?: string): Promise<{ image: Buffer; mimeType: string }> {
  const target = parseAspectRatio(aspectRatio);
  const { width, height } = await sharp(image).metadata();
  if (!width || !height || Math.abs(width / height - target) < 0.01) return { image, mimeType: "image/jpeg" };

  let extend: { top: number; bottom: number; left: number; right: number };
  if (width / height < target) {
    const extra = Math.round(height * target) - width;
    extend = { top: 0, bottom: 0, left: Math.floor(extra / 2), right: Math.ceil(extra / 2) };
  } else {
    const extra = Math.round(width / target) - height;
    extend = { top: Math.floor(extra / 2), bottom: Math.ceil(extra / 2), left: 0, right: 0 };
  }
  const fitted = await sharp(image)
    .extend({ ...extend, extendWith: "copy" })
    .jpeg({ quality: 92, chromaSubsampling: "4:4:4" })
    .toBuffer();
  return { image: fitted, mimeType: "image/jpeg" };
}

/**
 * Sends one render and returns the picture. Like the Gemini client it retries overload (429/5xx)
 * and connection failures that provably never reached OpenAI, and treats a timeout or a dropped
 * connection as final, because that request may already have been billed.
 */
async function requestOpenAiImage(
  body: string,
  apiKey: string,
  limits: GeminiRequestLimits
): Promise<{ image: Buffer; usage: OpenAiImageTokenCounts | null }> {
  const startedAt = Date.now();
  let lastError: OpenAiImageError | null = null;

  for (let attempt = 0; attempt < limits.attemptTimeoutsMs.length; attempt++) {
    const remaining = limits.totalBudgetMs - (Date.now() - startedAt);
    if (attempt > 0 && remaining < MIN_RETRY_MS) break;
    const timeoutMs = Math.min(limits.attemptTimeoutsMs[attempt], remaining);

    try {
      const res = await fetch(EDITS_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body,
        signal: AbortSignal.timeout(timeoutMs),
      });
      const text = await res.text();

      if (res.ok) {
        let json: unknown;
        try {
          json = JSON.parse(text);
        } catch {
          throw new OpenAiImageError("The image model returned an unreadable response. Please try again.", res.status, "no_image");
        }
        return parseOpenAiImageResponse(json);
      }

      lastError = new OpenAiImageError(
        `OpenAI image request failed (${res.status}): ${text.slice(0, 300)}`,
        res.status,
        codeForOpenAiFailure(res.status, text)
      );
    } catch (err) {
      if (err instanceof OpenAiImageError) throw err;
      const unreachable = new OpenAiImageError("Couldn't reach the image model. Please try again.", undefined, "unreachable");
      if (requestNeverSent(err)) {
        lastError = unreachable;
      } else {
        const timedOut = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
        throw timedOut
          ? new OpenAiImageError("The image model took too long to render the image. Please try again.", undefined, "timeout")
          : unreachable;
      }
    }

    if (!lastError.retryable) throw lastError;
    if (attempt < limits.attemptTimeoutsMs.length - 1) await wait(RETRY_DELAY_MS);
  }

  throw lastError ?? new OpenAiImageError("OpenAI image request failed.");
}

/**
 * Edits `images[0]` according to `prompt`, using the other images as references. The prompt names
 * images by position ("image 1", "image 2"), so the order of `images` is the contract.
 */
export async function editOpenAiImage(input: OpenAiImageEditInput): Promise<OpenAiImageResult> {
  if (input.images.length === 0) {
    throw new OpenAiImageError("Image editing requires at least one image.", undefined, "invalid_request");
  }
  if (input.images.length > OPENAI_MAX_INPUT_IMAGES) {
    throw new OpenAiImageError(`At most ${OPENAI_MAX_INPUT_IMAGES} images can be sent in one render.`, undefined, "invalid_request");
  }

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new OpenAiImageError("Image rendering is not configured (OPENAI_API_KEY).", undefined, "not_configured");
  }

  // Encoded once: a retry re-sends the same body.
  const body = JSON.stringify(buildOpenAiImageEditBody(input.prompt, await Promise.all(input.images.map(toDataUrl))));

  const startedAt = Date.now();
  const describe = (outcome: string, usage?: OpenAiImageTokenCounts | null) =>
    `[openai-image] ${outcome} model=${openAiImageModel()} quality=${openAiImageQuality()} complexity=${openAiImageComplexity()} ` +
    `size=${openAiImageSize()} images=${input.images.length} ` +
    `inputBytes=${input.images.reduce((sum, image) => sum + image.data.length, 0)} ms=${Date.now() - startedAt}` +
    (usage ? ` textIn=${usage.textInputTokens} imageIn=${usage.imageInputTokens} out=${usage.outputTokens}` : "");

  try {
    const { image, usage } = await requestOpenAiImage(body, apiKey, input.limits ?? WEAR_LIMITS);
    const fitted = await fitToAspectRatio(image, input.aspectRatio);
    console.info(describe("ok", usage));
    return { ...fitted, usage };
  } catch (err) {
    console.info(describe(`failed(${err instanceof ImageModelError ? err.code : "error"})`));
    throw err;
  }
}
