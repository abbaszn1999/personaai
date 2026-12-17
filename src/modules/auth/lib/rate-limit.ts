import { allowAttempt, type AttemptLimit } from "@/lib/rate-limit/attempts";
import { callerAddress } from "@/lib/rate-limit/caller-address";

/**
 * Limits on the merchant auth endpoints. They slow down password guessing and email flooding; the hard
 * guarantee against guessing a six-digit code is the per-code check cap in `one-time-code.ts`.
 *
 * Per email is what protects an account. Per address is generous: an office shares one.
 */
export const AUTH_LIMITS = {
  loginPerIp: { max: 60, windowMs: 15 * 60_000 },
  loginPerEmail: { max: 10, windowMs: 15 * 60_000 },
  codeCheckPerIp: { max: 60, windowMs: 15 * 60_000 },
  codeSendPerIp: { max: 30, windowMs: 60 * 60_000 },
  codeSendPerEmail: { max: 5, windowMs: 60 * 60_000 },
  registerPerIp: { max: 30, windowMs: 60 * 60_000 },
} satisfies Record<string, AttemptLimit>;

/** Counts one attempt against every given key; false when any of them is over its limit. Always await it:
 *  an unawaited call is a promise, which reads as "allowed". */
export const allowAuthAttempt = allowAttempt;

export function clientIp(req: Request): string {
  return callerAddress(req.headers) ?? "unknown";
}

export function tooManyAttempts(): Response {
  return Response.json(
    { error: "Too many attempts. Please wait a few minutes and try again." },
    { status: 429 },
  );
}

export const MIN_PASSWORD_LENGTH = 8;

/** Null when acceptable, otherwise the message to show. */
export function passwordProblem(password: unknown): string | null {
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (password.length > 128) return "Password must be 128 characters or fewer.";
  return null;
}
