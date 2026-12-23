# Rate limits

Who may ask for what, how often. The limits stop scripts and password guessing; the hard limit on what a
merchant can spend is their wallet, not these.

## The limits

Widget requests, per store and minute:

| Kind | One signed-in shopper | One internet address | The whole store |
|---|---|---|---|
| Chat, try-on, avatars, live tokens | 30 | 120 | 6,000 (`EMBED_STORE_PAID_PER_MINUTE`) |
| Cart adds, profiles | 120 | 480 | 15,000 |
| Open-widget pings, analytics events | 60 | 600 | 80,000 |
| Sign-in | 20 | 80 | 3,000 |

Sign-in:

| What | Limit |
|---|---|
| Login codes to one shopper's email | 5 an hour, per store |
| Login codes asked for from one address | 100 an hour, per store |
| Merchant logins | 10 per email and 60 per address, in 15 minutes |
| Merchant reset and verification emails | 5 per email and 30 per address, an hour |
| Merchant code checks | 60 per address in 15 minutes (and 5 tries per code) |
| Merchant sign-ups | 30 per address, an hour |

An address is not a person: a mall's Wi-Fi or a mobile network puts many people behind one. That is why
addresses get more than a shopper does. The widget sends its pings, cart adds and sales events without a
session, so those are counted by address: 600 pings a minute is 150 open widgets.

A request that carries a shopper's sign-in token counts against both that shopper and its address (since
21 December 2026). The token is not checked before it is counted, so counting it alone would let a script
send a new made-up token with every request and never reach any limit.

## Counting across servers

Each web server has its own memory, so counting there alone multiplies every limit by the number of
servers and resets it with every deploy. With `REDIS_URL` set, the counts are kept in a small Redis (a
Render Key Value instance, `persona-limits`) that all servers share.

Redis holds counters and nothing else. Emails and addresses are hashed first, and every counter expires on
its own. Losing it only starts the counts again from zero, so the free plan, which may restart at any time,
is enough: its 25 MB holds about 240,000 counters, its 50 connections are one per server, and a count takes
about half a millisecond. Its eviction policy is `volatile-ttl`: if it ever fills up, the one-minute counters
make room before the hour-long sign-in ones.

## When Redis is down

Nothing waits for it. A server connects in the background, gives an answer a quarter of a second, and
otherwise counts in its own memory, as it would without Redis. After any trouble it leaves Redis alone for
ten seconds before trying again. The log says so, once per change:

- `[rate limits] counting together with the other servers through Redis`
- `[rate limits] Redis is not answering; this server counts on its own until it does: <why>`

Every server should log the first line when it starts. A new server counts on its own for its first second
or two, while it loads its pages.

## Turning it on and off

Set `REDIS_URL` on `personaai` to the internal address of `persona-limits` and deploy. To turn it off, remove
`REDIS_URL` and deploy.

## Code

- `src/lib/rate-limit/shared-counts.ts`: the connection, the time limit and the fallback.
- `src/lib/rate-limit/attempts.ts`: "at most N attempts in this long", for sign-in.
- `src/lib/rate-limit/caller-address.ts`: the caller's address, from the headers Cloudflare sets in front of
  Render. The first `x-forwarded-for` hop can be made up by the caller, which would dodge every limit per address.
- `src/lib/embed/rate-limiter.ts`: the widget's limits.

Every check must be awaited. A forgotten `await` is a promise, which reads as "allowed", and neither the type
check nor the linter notices; the route tests do (`src/app/api/auth/limits.test.ts`).
