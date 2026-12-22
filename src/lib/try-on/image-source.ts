import sharp from "sharp";
import {
  fetchPublicImage,
  getCachedProductImage,
  isProductImageHostDown,
} from "@/lib/images/product-image";
import { PersonaAgentError } from "@/lib/try-on/errors";
import { preparePhotoForAvatar, type PreparedImage } from "@/lib/try-on/image-passthrough";

/**
 * Loading the pictures a render is built from.
 *
 * This used to be a bare `fetch` with no timeout, no size limit and no retry: one slow or
 * rate-limiting storefront CDN stalled the whole render until the platform cut the connection,
 * which the shopper saw as "Failed to fetch". It also fetched whatever URL the browser named,
 * from inside the server's network. Everything here is bounded and goes through
 * `fetchPublicImage`, which refuses non-public addresses.
 */

const IMAGE_FETCH_TIMEOUT_MS = 8_000;
const IMAGE_FETCH_ATTEMPTS = 2;
const IMAGE_RETRY_DELAY_MS = 400;
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
/** Rejects decompression bombs: a 12 MB PNG can describe a billion pixels. */
const MAX_INPUT_PIXELS = 50_000_000;
/** The longest side a garment is shrunk to when it has to be rewritten anyway. */
const GARMENT_MAX_PX = 1600;
/**
 * The longest side a garment may have and still be sent exactly as the store serves it. Both image
 * engines bill a picture the same whatever its size: the same render with garments at 1,600 px and
 * at 2,800 x 3,725 px was billed the same tokens on Gemini (4,515 input) and on OpenAI (5,808 image
 * input), December 2026. Shrinking was therefore only cost, and on a live server's one processor the
 * costliest part of a render (0.7 s for ten 2,560 px photos). Beyond this, or beyond the byte cap, a
 * picture is still shrunk, which keeps the request well within what either engine accepts.
 */
const GARMENT_PASS_MAX_PX = 4096;
/**
 * The formats asked for: the ones the model reads, so a picture can go on as it is. Asked for AVIF,
 * Shopify's CDN sends AVIF, which the model does not read, and every garment then had to be decoded
 * and re-encoded here, the most processor-heavy part of a render.
 */
const MODEL_READABLE_ACCEPT = "image/webp,image/jpeg,image/png,image/*;q=0.1";

// libvips keeps decoded operations in a cache and spawns a thread per core by default. Renders
// never reuse an input, so the cache is only memory held on a small instance, and a few threads
// per image already saturate it.
sharp.cache(false);
sharp.concurrency(2);

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * How many pictures one server downloads from one host at a time. Renders run many at once (see
 * render-gate.ts), each with up to ten garments, so a burst would otherwise open hundreds of new
 * connections to one store's CDN in the same instant. On a Render server, 480 at once to
 * cdn.shopify.com already timed out while connecting, and each timed-out garment fell back to its
 * large original, which then had to be shrunk here. Kept to this many, connections stay open and
 * are reused, and the rest wait their turn, which takes far less time than a timeout.
 */
export const MAX_DOWNLOADS_PER_HOST = 24;

const hostSlots = new Map<string, { active: number; waiting: Array<() => void> }>();

/** Runs `task` once one of the host's download places is free; the timeout starts with the task. */
export async function withHostSlot<T>(url: string, task: () => Promise<T>): Promise<T> {
  let host: string;
  try {
    host = new URL(url).host;
  } catch {
    return task();
  }
  let slots = hostSlots.get(host);
  if (!slots) {
    slots = { active: 0, waiting: [] };
    hostSlots.set(host, slots);
  }
  if (slots.active < MAX_DOWNLOADS_PER_HOST) {
    slots.active += 1;
  } else {
    // The place is handed over by the download that ends, so `active` stays put.
    await new Promise<void>((resolve) => slots.waiting.push(resolve));
  }
  try {
    return await task();
  } finally {
    const next = slots.waiting.shift();
    if (next) next();
    else {
      slots.active -= 1;
      if (slots.active === 0) hostSlots.delete(host);
    }
  }
}

/**
 * Fetches a public image, retrying once on a timeout, a network error or an unusable answer.
 * With a list, each attempt takes the next address (the last one repeats): a garment's ready-sized
 * copy first, then its original, so a sized copy that fails costs no extra attempt.
 */
async function fetchWithRetry(urls: string | readonly string[]): Promise<Buffer | null> {
  const candidates = typeof urls === "string" ? [urls] : urls;
  for (let attempt = 1; attempt <= IMAGE_FETCH_ATTEMPTS; attempt++) {
    try {
      const url = candidates[Math.min(attempt, candidates.length) - 1];
      const fetched = await withHostSlot(url, () =>
        fetchPublicImage(url, {
          maxBytes: MAX_IMAGE_BYTES,
          timeoutMs: IMAGE_FETCH_TIMEOUT_MS,
          accept: MODEL_READABLE_ACCEPT,
        }),
      );
      if (fetched) return fetched.body;
    } catch {
      // A timeout, a reset connection, or a refused private address; the next attempt decides.
    }
    if (attempt < IMAGE_FETCH_ATTEMPTS) await wait(IMAGE_RETRY_DELAY_MS);
  }
  return null;
}

/** True when `url` points at this app, which `fetchPublicImage` refuses on a private network. */
function isOwnOrigin(url: string): boolean {
  try {
    const appUrl = process.env.APP_URL;
    return Boolean(appUrl) && new URL(url).host === new URL(appUrl as string).host;
  } catch {
    return false;
  }
}

/** Reads a `data:` URL or a remote image URL into raw bytes. */
export async function readImageBytes(urlOrDataUrl: string): Promise<Buffer> {
  const dataUrlMatch = /^data:[^;]+;base64,(.+)$/.exec(urlOrDataUrl);
  if (dataUrlMatch) {
    const bytes = Buffer.from(dataUrlMatch[1], "base64");
    if (bytes.length === 0) throw new PersonaAgentError("Your avatar picture is empty.", "avatar_image");
    return bytes;
  }

  const fetched = await fetchWithRetry(urlOrDataUrl);
  if (fetched) return fetched;

  if (isOwnOrigin(urlOrDataUrl)) {
    try {
      const res = await fetch(urlOrDataUrl, { signal: AbortSignal.timeout(IMAGE_FETCH_TIMEOUT_MS) });
      if (res.ok) return Buffer.from(await res.arrayBuffer());
    } catch {
      // Falls through to the error below.
    }
  }

  throw new PersonaAgentError("Couldn't load your avatar picture. Please try again.", "avatar_image");
}

/**
 * The garment as the model will receive it. A picture the model reads as it is (JPEG, PNG or WebP,
 * at most `GARMENT_PASS_MAX_PX` and the byte cap, an ordinary colour space, one frame) is passed on
 * untouched, an EXIF rotation included: store product photos are not phone shots. Only a picture
 * that would otherwise fail is shrunk to `GARMENT_MAX_PX` and saved as a JPEG.
 */
function prepareGarment(source: Buffer): Promise<PreparedImage> {
  return preparePhotoForAvatar(source, {
    maxSidePx: GARMENT_MAX_PX,
    passMaxSidePx: GARMENT_PASS_MAX_PX,
    maxInputPixels: MAX_INPUT_PIXELS,
    sendRotated: true,
  });
}

/**
 * The address of a Shopify product picture already brought within the garment cap, or null when the
 * picture is not on Shopify's CDN. Shopify's CDN resizes on request and keeps the result: `width`
 * and `height` together fit the picture inside that box with its proportions kept (nothing is
 * cropped, so any `crop` is dropped) and never enlarge a smaller one. The model bills the same
 * either way; the smaller copy is a third of the bytes to download, hold and send, and the render
 * has nothing to shrink. Whatever comes back still goes through `prepareGarment`.
 */
export function shopifySizedGarmentUrl(imageUrl: string): string | null {
  let url: URL;
  try {
    url = new URL(imageUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.hostname !== "cdn.shopify.com" || !url.pathname.startsWith("/s/files/")) {
    return null;
  }
  url.searchParams.delete("crop");
  url.searchParams.set("width", String(GARMENT_MAX_PX));
  url.searchParams.set("height", String(GARMENT_MAX_PX));
  return url.toString();
}

/**
 * Fetches one garment reference, ready to send to the model.
 *
 * The model is sent the bytes rather than the merchant's URL, because many storefronts block
 * hotlinking and the render's success should not depend on the merchant's CDN policy. The bytes are
 * only rewritten when they have to be (see `prepareGarment`): a store's own WebP or JPEG that is
 * already a sensible size goes through as it is, and anything oversized or in
 * a format the model does not read becomes an upright JPEG, so the model sees the garment the way a
 * shopper does.
 *
 * The store's own picture is tried first, for detail: on Shopify the copy its CDN has already sized
 * to the cap (see `shopifySizedGarmentUrl`), then the original; elsewhere the original. If the
 * store's image host is down or slow, the copy the widget already displayed (cached by the
 * product-image proxy) is used instead, so a flaky CDN costs resolution rather than the whole render.
 */
export async function loadGarmentReference(imageUrl: string): Promise<PreparedImage> {
  if (imageUrl.startsWith("data:")) {
    try {
      return await prepareGarment(await readImageBytes(imageUrl));
    } catch {
      throw new PersonaAgentError("One of the item pictures could not be read.", "garment_image");
    }
  }

  if (!isProductImageHostDown(imageUrl)) {
    const sized = shopifySizedGarmentUrl(imageUrl);
    const original = await fetchWithRetry(sized ? [sized, imageUrl] : imageUrl);
    if (original) {
      try {
        return await prepareGarment(original);
      } catch {
        // An undecodable original is treated like an unreachable one; the cached copy may differ.
      }
    }
  }

  // The proxy always stores its copy as a JPEG.
  const cached = await getCachedProductImage(imageUrl);
  if (cached) return { data: cached.body, mimeType: "image/jpeg" };

  throw new PersonaAgentError(
    "Couldn't load one of the item pictures from the store. Please try again.",
    "garment_image",
  );
}
