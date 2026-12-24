import { beforeEach, describe, expect, it, vi } from "vitest";

/** An in-memory stand-in for the tables and storage buckets the sweep reads. */
const fake = vi.hoisted(() => ({
  tables: {} as Record<string, Array<Record<string, unknown>>>,
  /** bucket → path → last update (ISO). */
  buckets: {} as Record<string, Record<string, string>>,
  failTable: null as string | null,
  failList: null as string | null,
  removed: [] as Array<{ bucket: string; paths: string[] }>,
}));

vi.mock("@/lib/supabase/server", () => {
  function list(bucket: string, folder: string, options: { limit: number; offset: number }) {
    if (fake.failList === bucket) return { data: null, error: { message: "storage is down" } };
    const files = fake.buckets[bucket];
    if (!files) return { data: null, error: { message: "Bucket not found" } };
    const prefix = folder ? `${folder}/` : "";
    const entries = new Map<string, { name: string; id: string | null; updated_at: string | null }>();
    for (const [path, updatedAt] of Object.entries(files)) {
      if (!path.startsWith(prefix)) continue;
      const [name, ...rest] = path.slice(prefix.length).split("/");
      entries.set(name, rest.length > 0 ? { name, id: null, updated_at: null } : { name, id: `id-${path}`, updated_at: updatedAt });
    }
    const sorted = [...entries.values()].sort((a, b) => a.name.localeCompare(b.name));
    return { data: sorted.slice(options.offset, options.offset + options.limit), error: null };
  }
  return {
    db: {
      from: (table: string) => ({
        select: () => ({
          order: () => ({
            range: async (from: number, to: number) =>
              fake.failTable === table
                ? { data: null, error: { message: "database is down" } }
                : { data: (fake.tables[table] ?? []).slice(from, to + 1), error: null },
          }),
        }),
      }),
      storage: {
        from: (bucket: string) => ({
          list: async (folder: string, options: { limit: number; offset: number }) => list(bucket, folder, options),
          remove: async (paths: string[]) => {
            fake.removed.push({ bucket, paths });
            for (const path of paths) delete fake.buckets[bucket]?.[path];
            return { data: paths.map((name) => ({ name })), error: null };
          },
        }),
      },
    },
  };
});

const { sweepOrphanedFiles } = await import("./orphan-sweep");

const NOW = Date.parse("2026-12-25T03:00:00Z");
const OLD = "2026-12-01T00:00:00Z";
const RECENT = "2026-12-24T20:00:00Z";
const LIVE_STORE = "dab4cb95-d31a-4f56-8e8e-499ccf6d7d96";
const GONE_STORE = "5c33e1cd-fc11-4351-bd2b-f8c86c934ef6";
const LIVE_SHOPPER = "2ef36946-d3f9-4609-aca7-965576d20cf2";
const GONE_SHOPPER = "07e3c38a-c464-4802-a279-f128b67c2cf1";
const PROFILE = "93466941-6068-43aa-972a-dd5932085edc";

function removedFrom(bucket: string): string[] {
  return fake.removed.filter((call) => call.bucket === bucket).flatMap((call) => call.paths).sort();
}

beforeEach(() => {
  fake.failTable = null;
  fake.failList = null;
  fake.removed = [];
  fake.tables = {
    store_connections: [{ id: LIVE_STORE }],
    shopper_accounts: [{ id: LIVE_SHOPPER }],
    users: [{ id: "u1", email: "Shop@Example.com", profile_image_url: null }],
  };
  fake.buckets = {
    "sizing-snapshots": {
      [`raw-products/${LIVE_STORE}.json.gz`]: OLD,
      [`raw-products/${GONE_STORE}.json.gz`]: OLD,
      [`stage-five-preview/${GONE_STORE}:sync:${PROFILE}.json.gz`]: OLD,
      [`acs-listing/${GONE_STORE}.json.gz`]: RECENT,
      "notes/readme.json.gz": OLD,
    },
    "shopper-avatars": {
      [`${LIVE_SHOPPER}/${PROFILE}.jpg`]: OLD,
      [`${GONE_SHOPPER}/${PROFILE}.jpg`]: OLD,
      [`${GONE_SHOPPER}/${LIVE_STORE}.png`]: OLD,
    },
  };
});

describe("sweepOrphanedFiles", () => {
  it("removes a deleted store's catalog caches and keeps a live store's, a recent file and one naming no store", async () => {
    const report = await sweepOrphanedFiles(NOW);

    expect(removedFrom("sizing-snapshots")).toEqual([
      `raw-products/${GONE_STORE}.json.gz`,
      `stage-five-preview/${GONE_STORE}:sync:${PROFILE}.json.gz`,
    ]);
    expect(Object.keys(fake.buckets["sizing-snapshots"]).sort()).toEqual([
      `acs-listing/${GONE_STORE}.json.gz`,
      "notes/readme.json.gz",
      `raw-products/${LIVE_STORE}.json.gz`,
    ]);
    expect(report.removedByBucket["sizing-snapshots"]).toBe(2);
  });

  it("removes a deleted shopper's photos and keeps a live shopper's", async () => {
    await sweepOrphanedFiles(NOW);
    expect(removedFrom("shopper-avatars")).toEqual([`${GONE_SHOPPER}/${PROFILE}.jpg`, `${GONE_SHOPPER}/${LIVE_STORE}.png`]);
    expect(Object.keys(fake.buckets["shopper-avatars"])).toEqual([`${LIVE_SHOPPER}/${PROFILE}.jpg`]);
  });

  it("keeps a merchant's picture while the merchant exists or a profile still points at it, and removes a deleted merchant's", async () => {
    fake.tables.users.push({
      id: "u2",
      email: "renamed@example.com",
      profile_image_url: "https://x.supabase.co/storage/v1/object/public/merchant-avatars/old_at_example.com/avatar.png?v=3",
    });
    fake.buckets["merchant-avatars"] = {
      "shop_at_example.com/avatar.webp": OLD,
      "old_at_example.com/avatar.png": OLD,
      "gone_at_example.com/avatar.jpg": OLD,
    };

    await sweepOrphanedFiles(NOW);

    expect(removedFrom("merchant-avatars")).toEqual(["gone_at_example.com/avatar.jpg"]);
  });

  it("counts what it looked at and what it removed", async () => {
    await expect(sweepOrphanedFiles(NOW)).resolves.toEqual({
      checked: 8,
      removed: 4,
      removedByBucket: { "sizing-snapshots": 2, "shopper-avatars": 2 },
    });
  });

  it("removes nothing when a table cannot be read", async () => {
    fake.failTable = "shopper_accounts";
    await expect(sweepOrphanedFiles(NOW)).rejects.toThrow(/cannot read shopper_accounts/);
    expect(fake.removed).toEqual([]);
  });

  it("removes nothing from a bucket it cannot list completely", async () => {
    fake.failList = "sizing-snapshots";
    await expect(sweepOrphanedFiles(NOW)).rejects.toThrow(/cannot list sizing-snapshots/);
    expect(fake.removed).toEqual([]);
  });

  it("reads every page of a large table before deciding", async () => {
    fake.tables.store_connections = Array.from({ length: 1500 }, (_, index) => ({
      id: `00000000-0000-0000-0000-${String(index).padStart(12, "0")}`,
    }));
    fake.tables.store_connections.push({ id: GONE_STORE });
    fake.buckets["sizing-snapshots"] = { [`raw-products/${GONE_STORE}.json.gz`]: OLD };

    await sweepOrphanedFiles(NOW);

    expect(removedFrom("sizing-snapshots")).toEqual([]);
  });
});
