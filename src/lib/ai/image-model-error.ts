import { isRetryableTryOnError, type TryOnErrorCode } from "@/lib/try-on/errors";

/**
 * A failed render from any image model (Gemini or OpenAI). Callers check this base class, so a
 * route reports the same `code` whichever engine the store uses. The message is for logs: shoppers
 * are shown wording chosen from `code`, never a provider's own text.
 */
export class ImageModelError extends Error {
  constructor(
    message: string,
    public status?: number,
    public code: TryOnErrorCode = "provider_busy"
  ) {
    super(message);
    this.name = "ImageModelError";
  }

  /** Whether asking the model again can help. */
  get retryable(): boolean {
    return isRetryableTryOnError(this.code);
  }
}
