import { editGeminiImage, type GeminiRequestLimits } from "@/lib/ai/gemini-image";
import { editOpenAiImage } from "@/lib/ai/openai-image";
import { geminiImageCostNanos, openAiImageCostNanos } from "@/lib/billing/pricing";
import type { ImageEngine } from "@/modules/workspaces/image-engines";

/**
 * The one place an image engine becomes a model. Every avatar and try-on render goes through
 * `renderImage`, so a store's engine choice applies to both, and the rest of the code never has to
 * know which provider drew the picture:
 *
 *   studio  ->  Gemini Nano Banana 2.1 (gemini-image.ts)
 *   fast    ->  OpenAI GPT Image 2.6 Flare (openai-image.ts)
 *
 * Both take the same prompt and the same pictures in the same order, and both return a 3:4 image.
 */
export interface RenderImageInput {
  engine: ImageEngine;
  prompt: string;
  /** Reference pictures, in the order the prompt numbers them (image 1, image 2, ...). */
  images: { data: Buffer; mimeType: string }[];
  /** Defaults to 3:4, the avatar framing. */
  aspectRatio?: string;
  limits?: GeminiRequestLimits;
}

export interface RenderImageResult {
  image: Buffer;
  mimeType: string;
  /** What the provider billed for this render, or null when its response carried no usage (the
   *  caller then charges its estimate, so a render is never free). */
  costNanos: number | null;
}

export async function renderImage(input: RenderImageInput): Promise<RenderImageResult> {
  const { engine, ...request } = input;
  if (engine === "fast") {
    const result = await editOpenAiImage(request);
    return { image: result.image, mimeType: result.mimeType, costNanos: result.usage ? openAiImageCostNanos(result.usage) : null };
  }
  const result = await editGeminiImage(request);
  return { image: result.image, mimeType: result.mimeType, costNanos: result.usage ? geminiImageCostNanos(result.usage) : null };
}
