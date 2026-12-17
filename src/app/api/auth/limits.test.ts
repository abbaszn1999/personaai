import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startFakeRedis, type FakeRedis } from "@/lib/rate-limit/__fixtures__/fake-redis";
import { addSharedCounts, resetSharedCountsForTests } from "@/lib/rate-limit/shared-counts";
import { AUTH_LIMITS } from "@/modules/auth/lib/rate-limit";

const getUserByEmail = vi.hoisted(() => vi.fn(async () => null));
const emailExists = vi.hoisted(() => vi.fn(async () => true));
vi.mock("@/lib/db/users", () => ({ getUserByEmail, emailExists }));
vi.mock("@/lib/db/sessions", () => ({}));
vi.mock("@/modules/auth/lib/helpers", () => ({}));
vi.mock("@/modules/auth/lib/session", () => ({ sessionOptions: {} }));
vi.mock("@/modules/auth/lib/get-user", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));

import { POST as forgotPassword } from "./forgot-password/route";
import { POST as login } from "./login/route";
import { POST as register } from "./register/route";
import { POST as resendVerification } from "./resend-verification/route";
import { POST as resetPassword } from "./reset-password/route";
import { POST as verifyEmail } from "./verify-email/route";
import { POST as verifyResetCode } from "./verify-reset-code/route";

/**
 * The real limiter runs here, because what these tests are for is a route that forgets to await it: the
 * promise reads as "allowed", so the limit is gone and neither the type check nor the linter says so.
 */
interface Route {
  name: string;
  post: (req: NextRequest) => Promise<Response>;
  /** What the route answers to an unknown email, when it is not over a limit. */
  answer: number;
  perAddress: number;
  perEmail?: number;
}

const ROUTES: Route[] = [
  { name: "login", post: login, answer: 401, perAddress: AUTH_LIMITS.loginPerIp.max, perEmail: AUTH_LIMITS.loginPerEmail.max },
  { name: "register", post: register, answer: 400, perAddress: AUTH_LIMITS.registerPerIp.max },
  { name: "forgot-password", post: forgotPassword, answer: 200, perAddress: AUTH_LIMITS.codeSendPerIp.max, perEmail: AUTH_LIMITS.codeSendPerEmail.max },
  { name: "resend-verification", post: resendVerification, answer: 200, perAddress: AUTH_LIMITS.codeSendPerIp.max, perEmail: AUTH_LIMITS.codeSendPerEmail.max },
  { name: "verify-email", post: verifyEmail, answer: 400, perAddress: AUTH_LIMITS.codeCheckPerIp.max },
  { name: "verify-reset-code", post: verifyResetCode, answer: 400, perAddress: AUTH_LIMITS.codeCheckPerIp.max },
  { name: "reset-password", post: resetPassword, answer: 400, perAddress: AUTH_LIMITS.codeCheckPerIp.max },
];

let redis: FakeRedis;
let claims = 0;

function request(from: { email?: string; address?: string } = {}): NextRequest {
  const body = { email: from.email ?? "a@example.com", password: "long enough", newPassword: "long enough", code: "123456" };
  return new NextRequest("http://localhost/api/auth", {
    method: "POST",
    // As a script would: someone new in every request, by its own account.
    headers: { "true-client-ip": from.address ?? "203.0.113.1", "x-forwarded-for": `198.51.${(claims += 1) >> 8}.${claims % 256}` },
    body: JSON.stringify(body),
  });
}

const databaseCalls = () => getUserByEmail.mock.calls.length + emailExists.mock.calls.length;

beforeEach(async () => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  (globalThis as { __personaAttempts?: Map<string, unknown> }).__personaAttempts?.clear();
  redis = await startFakeRedis();
  vi.stubEnv("REDIS_URL", redis.url);
  resetSharedCountsForTests({ answerMs: 60, tcpMs: 150, connectMs: 300, retryMs: 5_000 });
  vi.clearAllMocks();
});

afterEach(async () => {
  resetSharedCountsForTests();
  await redis.stop();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const withRedis = () =>
  vi.waitFor(async () => expect(await addSharedCounts([{ key: "warm-up", windowMs: 1_000 }])).not.toBeNull());

describe.each(ROUTES)("POST /api/auth/$name", ({ post, answer, perAddress }) => {
  it.each([
    { mode: "with Redis", prepare: withRedis },
    { mode: "without Redis", prepare: () => vi.stubEnv("REDIS_URL", "") },
  ])("refuses an address over its limit, before doing any work, $mode", async ({ prepare }) => {
    await prepare();
    for (let index = 0; index < perAddress; index += 1) {
      expect((await post(request({ email: `user-${index}@example.com` }))).status).toBe(answer);
    }
    const before = databaseCalls();
    expect((await post(request({ email: "one-more@example.com" }))).status).toBe(429);
    expect(databaseCalls()).toBe(before);
    // Someone at another address is not held back.
    expect((await post(request({ email: "elsewhere@example.com", address: "203.0.113.2" }))).status).toBe(answer);
  });

  it("still answers, and quickly, when Redis is frozen or gone", async () => {
    await withRedis();
    for (const breakIt of [() => void (redis.frozen = true), () => redis.stop()]) {
      await breakIt();
      const from = performance.now();
      expect((await post(request())).status).toBe(answer);
      expect(performance.now() - from).toBeLessThan(150);
    }
    redis = await startFakeRedis(); // For the clean-up.
  });
});

describe.each(ROUTES.filter((route) => route.perEmail))("POST /api/auth/$name", ({ post, answer, perEmail }) => {
  it("refuses an email over its limit, from whatever address", async () => {
    await withRedis();
    for (let index = 0; index < perEmail!; index += 1) {
      expect((await post(request({ address: `203.0.113.${index}` }))).status).toBe(answer);
    }
    expect((await post(request({ address: "203.0.113.200" }))).status).toBe(429);
    expect((await post(request({ email: "b@example.com", address: "203.0.113.200" }))).status).toBe(answer);
  });
});
