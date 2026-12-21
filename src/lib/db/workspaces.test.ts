import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Row = { id: string; embed_enabled: boolean; branding: Record<string, unknown> | null; embed_token?: string };
const rows = new Map<string, Row>();
const lookups: string[] = [];

/** Just enough of the client for the lookup by token and the writes that change a store's widget. */
vi.mock("@/lib/supabase/server", () => ({
  db: {
    from: () => {
      const filters: Record<string, string> = {};
      let patch: Record<string, unknown> | null = null;
      const query = {
        select: () => query,
        update: (value: Record<string, unknown>) => {
          patch = value;
          return query;
        },
        eq: (column: string, value: string) => {
          filters[column] = value;
          return query;
        },
        maybeSingle: async () => {
          lookups.push(filters.embed_token);
          const row = [...rows.values()].find((candidate) => candidate.embed_token === filters.embed_token);
          return { data: row ?? null, error: null };
        },
        single: async () => {
          const row = rows.get(filters.id);
          if (row && patch) Object.assign(row, patch);
          return { data: row ? { ...row, store_name: "Shop", store_status: "live", created_at: "", updated_at: "" } : null, error: null };
        },
        then: (resolve: (value: unknown) => unknown) => Promise.resolve({ error: null }).then(resolve),
      };
      return query;
    },
  },
}));

const { EMBED_TOKEN_MEMO_MS, getWorkspaceByEmbedToken, regenerateEmbedToken, updateWorkspace } = await import("./workspaces");

beforeEach(() => {
  (globalThis as { __personaEmbedTokens?: Map<string, unknown> }).__personaEmbedTokens?.clear();
  rows.clear();
  lookups.length = 0;
  rows.set("owner-1", { id: "owner-1", embed_enabled: true, branding: { primaryColor: "#111111" }, embed_token: "tok-1" });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("the widget's store lookup", () => {
  it("is read once for the many requests of the next seconds", async () => {
    for (let call = 0; call < 20; call += 1) expect((await getWorkspaceByEmbedToken("tok-1"))?.ownerId).toBe("owner-1");
    expect(lookups).toEqual(["tok-1"]);
  });

  it("is read again once its time is up", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    await getWorkspaceByEmbedToken("tok-1");
    vi.setSystemTime(Date.now() + EMBED_TOKEN_MEMO_MS + 1);
    await getWorkspaceByEmbedToken("tok-1");
    expect(lookups).toEqual(["tok-1", "tok-1"]);
  });

  it("sees a change the merchant saves at once", async () => {
    expect((await getWorkspaceByEmbedToken("tok-1"))?.embedEnabled).toBe(true);
    await updateWorkspace("owner-1", "owner-1", { embedEnabled: false });
    expect((await getWorkspaceByEmbedToken("tok-1"))?.embedEnabled).toBe(false);
  });

  it("stops answering for a token the merchant replaced", async () => {
    await getWorkspaceByEmbedToken("tok-1");
    await regenerateEmbedToken("owner-1", "owner-1");
    expect(await getWorkspaceByEmbedToken("tok-1")).toBeNull();
  });

  it("does not remember a token that matches no store", async () => {
    await getWorkspaceByEmbedToken("made-up");
    await getWorkspaceByEmbedToken("made-up");
    expect(lookups).toEqual(["made-up", "made-up"]);
  });

  it("is read every time while caching is switched off", async () => {
    vi.stubEnv("DISABLE_CACHE", "true");
    await getWorkspaceByEmbedToken("tok-1");
    await getWorkspaceByEmbedToken("tok-1");
    expect(lookups).toEqual(["tok-1", "tok-1"]);
  });
});
