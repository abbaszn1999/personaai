/**
 * The caller's own internet address, or null.
 *
 * Render sits behind Cloudflare, whose first `x-forwarded-for` hop is not the shopper: counting by it
 * would put strangers together. The shopper's address is in the headers Cloudflare sets; the others are
 * only there for running without it.
 */
export function callerAddress(headers: Headers): string | null {
  return (
    headers.get("true-client-ip")?.trim() ||
    headers.get("cf-connecting-ip")?.trim() ||
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip")?.trim() ||
    null
  );
}
