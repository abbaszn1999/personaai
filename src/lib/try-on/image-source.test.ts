import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchPublicImage = vi.fn();
const getCachedProductImage = vi.fn();
const isProductImageHostDown = vi.fn();

vi.mock("@/lib/images/product-image", () => ({
  fetchPublicImage: (...args: unknown[]) => fetchPublicImage(...args),
  getCachedProductImage: (...args: unknown[]) => getCachedProductImage(...args),
  isProductImageHostDown: (...args: unknown[]) => isProductImageHostDown(...args),
}));

import {
  MAX_DOWNLOADS_PER_HOST,
  loadGarmentReference,
  readImageBytes,
  shopifySizedGarmentUrl,
  withHostSlot,
} from "./image-source";
import { PersonaAgentError } from "./errors";

const BG = "#336699";

async function png(): Promise<Buffer> {
  return sharp({ create: { width: 8, height: 8, channels: 3, background: BG } }).png().toBuffer();
}

async function webp(width = 8, height = 8): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: BG } }).webp().toBuffer();
}

beforeEach(() => {
  fetchPublicImage.mockReset();
  getCachedProductImage.mockReset();
  isProductImageHostDown.mockReset().mockReturnValue(false);
  getCachedProductImage.mockResolvedValue(null);
});

afterEach(() => vi.unstubAllEnvs());

describe("loadGarmentReference", () => {
  it("sends a store's own PNG as it is when it is already fine", async () => {
    const original = await png();
    fetchPublicImage.mockResolvedValue({ body: original, contentType: "image/png" });
    const out = await loadGarmentReference("https://shop.example/a.png");
    expect(out.mimeType).toBe("image/png");
    expect(out.data).toBe(original);
    expect(fetchPublicImage).toHaveBeenCalledWith(
      "https://shop.example/a.png",
      expect.objectContaining({ timeoutMs: expect.any(Number), maxBytes: expect.any(Number) })
    );
  });

  it("asks only for formats the model reads, never AVIF", async () => {
    fetchPublicImage.mockResolvedValue({ body: await png(), contentType: "image/png" });
    await loadGarmentReference("https://shop.example/a.png");
    const { accept } = fetchPublicImage.mock.calls[0][1] as { accept: string };
    expect(accept).toMatch(/^image\/webp,image\/jpeg,image\/png/);
    expect(accept).not.toContain("avif");
  });

  it("asks Shopify's CDN for its ready-sized copy first, and sends it as it is", async () => {
    const sized = await webp(1203, 1600);
    fetchPublicImage.mockResolvedValue({ body: sized, contentType: "image/webp" });
    const out = await loadGarmentReference("https://cdn.shopify.com/s/files/1/04/files/coat.png?v=17");
    expect(fetchPublicImage).toHaveBeenCalledTimes(1);
    expect(fetchPublicImage.mock.calls[0][0]).toBe(
      "https://cdn.shopify.com/s/files/1/04/files/coat.png?v=17&width=1600&height=1600",
    );
    expect(out.data).toBe(sized);
    expect(out.mimeType).toBe("image/webp");
  });

  it("falls back to Shopify's original on the second attempt", async () => {
    const original = await webp(2400, 1800);
    fetchPublicImage.mockResolvedValueOnce(null).mockResolvedValueOnce({ body: original, contentType: "image/webp" });
    const out = await loadGarmentReference("https://cdn.shopify.com/s/files/1/04/files/coat.jpg?v=17");
    expect(fetchPublicImage.mock.calls.map((call) => call[0])).toEqual([
      "https://cdn.shopify.com/s/files/1/04/files/coat.jpg?v=17&width=1600&height=1600",
      "https://cdn.shopify.com/s/files/1/04/files/coat.jpg?v=17",
    ]);
    expect(out.data).toBe(original);
  });

  it("sends a store's WebP as it is, with its own type", async () => {
    const original = await webp();
    fetchPublicImage.mockResolvedValue({ body: original, contentType: "image/webp" });
    const out = await loadGarmentReference("https://shop.example/a.webp");
    expect(out.mimeType).toBe("image/webp");
    expect(out.data).toBe(original);
  });

  it("sends a large store photo as it is: the model bills it the same as a small one", async () => {
    const big = await webp(2560, 1924);
    fetchPublicImage.mockResolvedValue({ body: big, contentType: "image/webp" });
    const out = await loadGarmentReference("https://shop.example/wp-content/uploads/big.webp");
    expect(out.data).toBe(big);
    expect(out.mimeType).toBe("image/webp");
  });

  it("shrinks a garment photo over 4096 px to a JPEG within 1600px", async () => {
    fetchPublicImage.mockResolvedValue({ body: await webp(4200, 3000), contentType: "image/webp" });
    const out = await loadGarmentReference("https://shop.example/huge.webp");
    const meta = await sharp(out.data).metadata();
    expect(out.mimeType).toBe("image/jpeg");
    expect(meta.format).toBe("jpeg");
    expect(Math.max(meta.width ?? 0, meta.height ?? 0)).toBe(1600);
  });

  it("sends a garment carrying an EXIF rotation as it is", async () => {
    const rotated = await sharp({ create: { width: 8, height: 4, channels: 3, background: BG } })
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer();
    fetchPublicImage.mockResolvedValue({ body: rotated, contentType: "image/jpeg" });
    const out = await loadGarmentReference("https://shop.example/rotated.jpg");
    expect(out.data).toBe(rotated);
  });

  it("reads a garment sent as a data URL", async () => {
    const original = await png();
    const out = await loadGarmentReference(`data:image/png;base64,${original.toString("base64")}`);
    expect(out.mimeType).toBe("image/png");
    expect(out.data.equals(original)).toBe(true);
    expect(fetchPublicImage).not.toHaveBeenCalled();
  });

  it("retries one failed fetch before giving up on the original", async () => {
    fetchPublicImage
      .mockRejectedValueOnce(new Error("timeout"))
      .mockResolvedValueOnce({ body: await png(), contentType: "image/png" });
    const out = await loadGarmentReference("https://shop.example/a.png");
    expect(out.mimeType).toBe("image/png");
    expect(fetchPublicImage).toHaveBeenCalledTimes(2);
    expect(getCachedProductImage).not.toHaveBeenCalled();
  });

  it("falls back to the copy the widget already showed when the store's host is failing", async () => {
    fetchPublicImage.mockResolvedValue(null);
    const cached = Buffer.from("cached-jpeg");
    getCachedProductImage.mockResolvedValue({ body: cached, contentType: "image/jpeg" });
    await expect(loadGarmentReference("https://shop.example/a.png")).resolves.toEqual({
      data: cached,
      mimeType: "image/jpeg",
    });
  });

  it("skips the slow path entirely when the host is known to be down", async () => {
    isProductImageHostDown.mockReturnValue(true);
    const cached = Buffer.from("cached-jpeg");
    getCachedProductImage.mockResolvedValue({ body: cached, contentType: "image/jpeg" });
    await expect(loadGarmentReference("https://shop.example/a.png")).resolves.toEqual({
      data: cached,
      mimeType: "image/jpeg",
    });
    expect(fetchPublicImage).not.toHaveBeenCalled();
  });

  it("fails with a retryable garment error when nothing can be loaded", async () => {
    fetchPublicImage.mockResolvedValue(null);
    const error = (await loadGarmentReference("https://shop.example/a.png").catch((e) => e)) as PersonaAgentError;
    expect(error).toBeInstanceOf(PersonaAgentError);
    expect(error.code).toBe("garment_image");
  });

  it("falls back to the cached copy when the original cannot be decoded", async () => {
    fetchPublicImage.mockResolvedValue({ body: Buffer.from("not an image"), contentType: "image/png" });
    const cached = Buffer.from("cached-jpeg");
    getCachedProductImage.mockResolvedValue({ body: cached, contentType: "image/jpeg" });
    await expect(loadGarmentReference("https://shop.example/a.png")).resolves.toEqual({
      data: cached,
      mimeType: "image/jpeg",
    });
  });
});

describe("withHostSlot", () => {
  function deferred() {
    let resolve!: () => void;
    const promise = new Promise<void>((r) => (resolve = r));
    return { promise, resolve };
  }

  it("downloads at most MAX_DOWNLOADS_PER_HOST at a time from one host, the rest in turn", async () => {
    const gates = Array.from({ length: MAX_DOWNLOADS_PER_HOST + 5 }, deferred);
    let running = 0;
    let peak = 0;
    const all = gates.map((gate, i) =>
      withHostSlot(`https://cdn.shopify.com/s/files/${i}.jpg`, async () => {
        running += 1;
        peak = Math.max(peak, running);
        await gate.promise;
        running -= 1;
        return i;
      }),
    );
    await new Promise((r) => setTimeout(r, 0));
    expect(running).toBe(MAX_DOWNLOADS_PER_HOST);
    gates.forEach((gate) => gate.resolve());
    expect(await Promise.all(all)).toEqual(gates.map((_, i) => i));
    expect(peak).toBe(MAX_DOWNLOADS_PER_HOST);
  });

  it("does not make one host wait behind another", async () => {
    const busy = deferred();
    const blocking = Array.from({ length: MAX_DOWNLOADS_PER_HOST }, () =>
      withHostSlot("https://cdn.shopify.com/a.jpg", () => busy.promise),
    );
    await expect(withHostSlot("https://shop.example/b.jpg", async () => "other host")).resolves.toBe("other host");
    busy.resolve();
    await Promise.all(blocking);
  });

  it("frees the place when a download fails", async () => {
    for (let i = 0; i < MAX_DOWNLOADS_PER_HOST + 1; i++) {
      await expect(
        withHostSlot("https://cdn.shopify.com/a.jpg", async () => {
          throw new Error("timeout");
        }),
      ).rejects.toThrow("timeout");
    }
    await expect(withHostSlot("https://cdn.shopify.com/a.jpg", async () => "ok")).resolves.toBe("ok");
  });
});

describe("shopifySizedGarmentUrl", () => {
  it("fits a Shopify CDN picture inside the cap, keeping its own query and dropping a crop", () => {
    expect(shopifySizedGarmentUrl("https://cdn.shopify.com/s/files/1/2/files/a.jpg?v=9&width=400&crop=center")).toBe(
      "https://cdn.shopify.com/s/files/1/2/files/a.jpg?v=9&width=1600&height=1600",
    );
  });

  it("leaves every other address alone: WordPress, other hosts, look-alike hosts, plain http, junk", () => {
    for (const url of [
      "https://shop.example/wp-content/uploads/2026/09/a.webp",
      "https://cdn.shopify.com.evil.example/s/files/a.jpg",
      "https://cdn.shopify.com/other/a.jpg",
      "http://cdn.shopify.com/s/files/a.jpg",
      "not a url",
    ]) {
      expect(shopifySizedGarmentUrl(url)).toBeNull();
    }
  });
});

describe("readImageBytes", () => {
  it("decodes a data URL without touching the network", async () => {
    const bytes = await readImageBytes(`data:image/png;base64,${Buffer.from("abc").toString("base64")}`);
    expect(bytes.toString()).toBe("abc");
    expect(fetchPublicImage).not.toHaveBeenCalled();
  });

  it("raises an avatar error when the picture cannot be fetched", async () => {
    fetchPublicImage.mockResolvedValue(null);
    const error = (await readImageBytes("https://cdn.example/avatar.png").catch((e) => e)) as PersonaAgentError;
    expect(error.code).toBe("avatar_image");
  });
});
