import { describe, expect, it } from "vitest";
import { callerAddress } from "./caller-address";

const SHOPPER = "203.0.113.5";
const address = (headers: Record<string, string>) => callerAddress(new Headers(headers));

describe("callerAddress", () => {
  it("is who Cloudflare names, whatever the caller claims to be", () => {
    const claimed = `198.51.100.7, ${SHOPPER}, 10.0.0.1`;
    expect(address({ "true-client-ip": SHOPPER, "x-forwarded-for": claimed, "x-real-ip": "198.51.100.8" })).toBe(SHOPPER);
    expect(address({ "cf-connecting-ip": SHOPPER, "x-forwarded-for": claimed, "x-real-ip": "198.51.100.8" })).toBe(SHOPPER);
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
