import { beforeEach, describe, expect, it, vi } from "vitest";

const editGeminiImage = vi.fn();
const editOpenAiImage = vi.fn();

vi.mock("@/lib/ai/gemini-image", () => ({ editGeminiImage: (...args: unknown[]) => editGeminiImage(...args) }));
vi.mock("@/lib/ai/openai-image", () => ({ editOpenAiImage: (...args: unknown[]) => editOpenAiImage(...args) }));

const { renderImage } = await import("./image-engine");
const { geminiImageCostNanos, openAiImageCostNanos } = await import("@/lib/billing/pricing");

const request = { prompt: "p", images: [{ data: Buffer.from("x"), mimeType: "image/png" }], aspectRatio: "3:4" };

beforeEach(() => {
  editGeminiImage.mockReset();
  editOpenAiImage.mockReset();
});

describe("renderImage", () => {
  it("sends studio renders to Gemini and bills them at Gemini's rates", async () => {
    const usage = { inputTokens: 2_000, thoughtTokens: 0, textOutputTokens: 0, imageOutputTokens: 1_120 };
    editGeminiImage.mockResolvedValue({ image: Buffer.from("g"), mimeType: "image/png", usage });
    const result = await renderImage({ engine: "studio", ...request });
    expect(editGeminiImage).toHaveBeenCalledWith(request);
    expect(editOpenAiImage).not.toHaveBeenCalled();
    expect(result.costNanos).toBe(geminiImageCostNanos(usage));
  });

  it("sends fast renders to OpenAI with the same prompt and pictures, at OpenAI's rates", async () => {
    const usage = { textInputTokens: 100, imageInputTokens: 2_000, outputTokens: 2_000 };
    editOpenAiImage.mockResolvedValue({ image: Buffer.from("o"), mimeType: "image/jpeg", usage });
    const result = await renderImage({ engine: "fast", ...request });
    expect(editOpenAiImage).toHaveBeenCalledWith(request);
    expect(editGeminiImage).not.toHaveBeenCalled();
    expect(result).toMatchObject({ mimeType: "image/jpeg", costNanos: openAiImageCostNanos(usage) });
  });

  it("returns no cost when the provider sent no usage, so the caller charges its estimate", async () => {
    editOpenAiImage.mockResolvedValue({ image: Buffer.from("o"), mimeType: "image/jpeg", usage: null });
    expect((await renderImage({ engine: "fast", ...request })).costNanos).toBeNull();
  });
});
