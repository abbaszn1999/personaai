import { describe, expect, it } from "vitest";
import { callerAddress } from "./caller-address";

const SHOPPER = "203.0.113.5";
const address = (headers: Record<string, string>) => callerAddress(new Headers(headers));

describe("callerAddress", () => {
  it("is the shopper Cloudflare names, not the first hop, which is another proxy on Render", () => {
    const hops = "198.51.100.7, 10.0.0.1";
    expect(address({ "true-client-ip": SHOPPER, "x-forwarded-for": hops })).toBe(SHOPPER);
    expect(address({ "cf-connecting-ip": SHOPPER, "x-forwarded-for": hops })).toBe(SHOPPER);
  });

  it("falls back to the proxy headers when there is no Cloudflare in front", () => {
    expect(address({ "x-forwarded-for": ` ${SHOPPER} , 10.0.0.1` })).toBe(SHOPPER);
    expect(address({ "x-real-ip": SHOPPER })).toBe(SHOPPER);
  });

  it("is null when nothing names the caller", () => {
    expect(address({})).toBeNull();
    expect(address({ "true-client-ip": " ", "x-forwarded-for": "" })).toBeNull();
  });
});
