/**
 * The caller's own internet address, or null.
 *
 * Read from the headers Cloudflare sets in front of Render, which a caller cannot make up: it overwrites a
 * `true-client-ip` sent along and refuses a request that brings its own `cf-connecting-ip`. The first hop of
 * `x-forwarded-for` is whatever the caller claims, so a script could be someone new on every request. The last
 * two are only there for running without Cloudflare.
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
