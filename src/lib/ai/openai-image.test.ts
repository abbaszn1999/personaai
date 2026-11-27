import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
import { openAiImageCostNanos } from "@/lib/billing/pricing";
import {
  buildOpenAiImageEditBody,
  codeForOpenAiFailure,
  editOpenAiImage,
  fitToAspectRatio,
  parseOpenAiImageResponse,
  readOpenAiImageUsage,
} from "./openai-image";
import { ImageModelError } from "./image-model-error";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function solidJpeg(width: number, height: number): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: { r: 150, g: 183, b: 134 } } })
    .jpeg()
    .toBuffer();
}

describe("buildOpenAiImageEditBody", () => {
  it("uses Flare at medium quality, low complexity and the portrait size by default", () => {
    const body = buildOpenAiImageEditBody("dress them", ["data:image/png;base64,AAA", "data:image/jpeg;base64,BBB"]);
    expect(body).toEqual({
      model: "gpt-image-2.6-flare",
      prompt: "dress them",
      images: [{ image_url: "data:image/png;base64,AAA" }, { image_url: "data:image/jpeg;base64,BBB" }],
      size: "1024x1536",
      quality: "medium",
      complexity: "low",
      moderation: "auto",
      output_format: "jpeg",
      output_compression: 92,
      n: 1,
    });
  });

  it("reads the env settings and ignores values OpenAI would reject", () => {
    vi.stubEnv("OPENAI_IMAGE_MODEL", "gpt-image-2.6-sunburst");
    vi.stubEnv("OPENAI_IMAGE_QUALITY", "HIGH");
    vi.stubEnv("OPENAI_IMAGE_COMPLEXITY", "extreme");
    vi.stubEnv("OPENAI_IMAGE_SIZE", "huge");
    const body = buildOpenAiImageEditBody("p", ["x"]);
    expect(body.model).toBe("gpt-image-2.6-sunburst");
    expect(body.quality).toBe("high");
    expect(body.complexity).toBe("low");
    expect(body.size).toBe("1024x1536");
  });
});

describe("usage and cost", () => {
  it("splits text and image input and bills each at its own rate", () => {
    const usage = readOpenAiImageUsage({
      input_tokens: 3_300,
      input_tokens_details: { text_tokens: 300, image_tokens: 3_000 },
      output_tokens: 2_000,
      total_tokens: 5_300,
    });
    expect(usage).toEqual({ textInputTokens: 300, imageInputTokens: 3_000, outputTokens: 2_000 });
    // $5/M text in, $8/M image in, $30/M out.
    expect(openAiImageCostNanos(usage!)).toBe(300 * 5_000 + 3_000 * 8_000 + 2_000 * 30_000);
  });

  it("charges all input at the image rate when the breakdown is missing, and returns null for no usage", () => {
    expect(readOpenAiImageUsage({ input_tokens: 1_000, output_tokens: 10 })).toEqual({
      textInputTokens: 0,
      imageInputTokens: 1_000,
      outputTokens: 10,
    });
    expect(readOpenAiImageUsage(undefined)).toBeNull();
    expect(readOpenAiImageUsage({ input_tokens: 0, output_tokens: 0 })).toBeNull();
  });

  it("reads the picture from data[0].b64_json and fails cleanly without one", () => {
    const parsed = parseOpenAiImageResponse({ data: [{ b64_json: Buffer.from("img").toString("base64") }] });
    expect(parsed.image.toString()).toBe("img");
    expect(parsed.usage).toBeNull();
    expect(() => parseOpenAiImageResponse({ data: [] })).toThrow(ImageModelError);
  });
});

describe("codeForOpenAiFailure", () => {
  it("treats moderation as a refusal, an empty OpenAI wallet as unavailable, and overload as busy", () => {
    expect(codeForOpenAiFailure(400, JSON.stringify({ error: { code: "moderation_blocked" } }))).toBe("rejected");
    expect(codeForOpenAiFailure(429, JSON.stringify({ error: { code: "insufficient_quota" } }))).toBe("not_configured");
    expect(codeForOpenAiFailure(401, "nope")).toBe("not_configured");
    expect(codeForOpenAiFailure(429, "{}")).toBe("provider_busy");
    expect(codeForOpenAiFailure(503, "down")).toBe("provider_busy");
    expect(codeForOpenAiFailure(400, "bad")).toBe("rejected");
  });
});

describe("fitToAspectRatio", () => {
  it("widens a 2:3 render to 3:4 without cropping", async () => {
    const fitted = await fitToAspectRatio(await solidJpeg(1024, 1536), "3:4");
    const meta = await sharp(fitted.image).metadata();
    expect(meta.height).toBe(1536);
    expect(meta.width).toBe(1152);
    expect(fitted.mimeType).toBe("image/jpeg");
  });

  it("leaves a picture that already has the right shape untouched", async () => {
    const original = await solidJpeg(768, 1024);
    const fitted = await fitToAspectRatio(original, "3:4");
    expect(fitted.image).toBe(original);
  });
});

describe("editOpenAiImage", () => {
  it("refuses to run without a key", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    await expect(editOpenAiImage({ prompt: "p", images: [{ data: Buffer.from("x"), mimeType: "image/png" }] })).rejects.toMatchObject({
      code: "not_configured",
    });
  });

  it("sends the pictures as data URLs and returns a 3:4 picture with its usage", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-key");
    const rendered = await solidJpeg(1024, 1536);
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          data: [{ b64_json: rendered.toString("base64") }],
          usage: { input_tokens: 500, input_tokens_details: { text_tokens: 100, image_tokens: 400 }, output_tokens: 1_800 },
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await editOpenAiImage({
      prompt: "wear it",
      images: [{ data: Buffer.from("person"), mimeType: "image/png" }],
    });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.openai.com/v1/images/edits");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer test-key");
    const sent = JSON.parse(init.body as string);
    expect(sent.images).toEqual([{ image_url: `data:image/png;base64,${Buffer.from("person").toString("base64")}` }]);
    expect(result.usage).toEqual({ textInputTokens: 100, imageInputTokens: 400, outputTokens: 1_800 });
    const meta = await sharp(result.image).metadata();
    expect(meta.width! / meta.height!).toBeCloseTo(3 / 4, 2);
  });

  it("does not retry a moderation block", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-key");
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ error: { code: "moderation_blocked" } }), { status: 400 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      editOpenAiImage({ prompt: "p", images: [{ data: Buffer.from("x"), mimeType: "image/png" }] })
    ).rejects.toMatchObject({ code: "rejected" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
