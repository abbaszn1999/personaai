import net from "node:net";

/**
 * A Redis good enough for the rate limits, on this computer: real sockets and the real protocol, so
 * the real client is tested, and it can be broken in the ways a real one breaks.
 */
export interface FakeRedis {
  url: string;
  port: number;
  /** Accepts everything and answers nothing, like a server that hangs; answers all of it once set back. */
  frozen: boolean;
  /** Sent in place of every answer, like a server that is out of memory. */
  refuseWith: string | null;
  /** Called once everything received so far is answered. */
  onAnswered: (() => void) | null;
  commands: string[][];
  values: Map<string, { total: number; endsAt: number | null }>;
  /** Open right now. */
  connections(): number;
  /** Opened since the start. */
  accepted: number;
  /** Closes every connection and stops listening. */
  stop(): Promise<void>;
}

export async function startFakeRedis(port = 0): Promise<FakeRedis> {
  const sockets = new Set<net.Socket>();
  const readers = new Set<() => void>();
  let frozen = false;
  const server = net.createServer((socket) => {
    sockets.add(socket);
    redis.accepted += 1;
    socket.on("close", () => {
      sockets.delete(socket);
      readers.delete(read);
    });
    socket.on("error", () => {});
    let queued: string[][] | null = null;
    let unread = "";
    const read = () => {
      while (!frozen) {
        const parsed = readCommand(unread);
        if (!parsed) {
          redis.onAnswered?.();
          return;
        }
        unread = unread.slice(parsed.length);
        redis.commands.push(parsed.args);

        const name = parsed.args[0]!.toUpperCase();
        let answer: string;
        if (name === "MULTI") {
          queued = [];
          answer = "+OK\r\n";
        } else if (name === "EXEC") {
          const replies: string[] = (queued ?? []).map((args) => run(redis, args));
          answer = `*${replies.length}\r\n${replies.join("")}`;
          queued = null;
        } else if (queued) {
          queued.push(parsed.args);
          answer = "+QUEUED\r\n";
        } else {
          answer = run(redis, parsed.args);
        }
        socket.write(answer);
      }
    };
    readers.add(read);
    socket.on("data", (chunk) => {
      unread += chunk.toString("utf8");
      read();
    });
  });
  await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", resolve));

  const address = server.address() as net.AddressInfo;
  const redis: FakeRedis = {
    url: `redis://127.0.0.1:${address.port}`,
    port: address.port,
    get frozen() {
      return frozen;
    },
    set frozen(value) {
      frozen = value;
      for (const read of readers) read();
    },
    refuseWith: null,
    onAnswered: null,
    commands: [],
    values: new Map(),
    connections: () => sockets.size,
    accepted: 0,
    stop: () =>
      new Promise((resolve) => {
        for (const socket of sockets) socket.destroy();
        server.close(() => resolve());
      }),
  };
  return redis;
}

function run(redis: FakeRedis, [name, key = "", amount = "", mode = ""]: string[]): string {
  if (redis.refuseWith) return `-${redis.refuseWith}\r\n`;
  const now = Date.now();
  const held = redis.values.get(key);
  if (held?.endsAt != null && held.endsAt <= now) redis.values.delete(key);
  const value = redis.values.get(key);
  switch (name!.toUpperCase()) {
    case "INCRBY": {
      const total = (value?.total ?? 0) + Number(amount);
      redis.values.set(key, { total, endsAt: value?.endsAt ?? null });
      return `:${total}\r\n`;
    }
    case "PEXPIRE": {
      if (!value || (mode.toUpperCase() === "NX" && value.endsAt !== null)) return ":0\r\n";
      value.endsAt = now + Number(amount);
      return ":1\r\n";
    }
    default:
      return "+OK\r\n";
  }
}

function readCommand(text: string): { args: string[]; length: number } | null {
  if (text[0] !== "*") return null;
  let end = text.indexOf("\r\n");
  if (end < 0) return null;
  const count = Number(text.slice(1, end));
  let at = end + 2;
  const args: string[] = [];
  for (let index = 0; index < count; index += 1) {
    end = text.indexOf("\r\n", at);
    if (end < 0) return null;
    const size = Number(text.slice(at + 1, end));
    const start = end + 2;
    if (text.length < start + size + 2) return null;
    args.push(text.slice(start, start + size));
    at = start + size + 2;
  }
  return { args, length: at };
}
