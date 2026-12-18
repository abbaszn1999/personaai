/**
 * How the quick check does against the full read, kept per store while both run side by side.
 *
 * Each hour the full read does the work and the quick check only says what it would have done. What the
 * full read found and the quick check did not is what switching over would cost.
 */
export interface SyncComparison {
  firstRoundAt: string;
  lastRoundAt: string;
  rounds: number;
  /** Rounds in which the quick check could not answer. The quick sync then reads everything. */
  quickFailed: number;
  /** Rounds in which the quick sync would have read everything as well, by why. Nothing is compared in them. */
  readAll?: Record<string, number>;
  /** Products the full reads found changed, and how many of them the quick check found too. */
  changed: number;
  found: number;
  /** Changed while the round was running: in the next check's window as well, so not missed. */
  later: number;
  /** Would have waited for the daily full read. */
  missed: number;
  /** The quick check wanted to write a product the full read found unchanged. */
  extra: number;
  /** Both would have written it, but not the same. */
  different: number;
  quickMs: number;
  fullMs: number;
  /** The latest of `missed`, `extra` and `different`. */
  examples: ComparisonExample[];
  /** `later` products of the last round, which the next check has to list. */
  awaiting: ComparisonExample[];
}

export interface ComparisonExample {
  kind: "missed" | "extra" | "different";
  at: string;
  id: string;
  title: string;
  /** When the store says the product last changed. */
  updatedAt: string | null;
  /** False when nothing is known to have been written for it: new in scope, or its write failed. */
  writtenBefore: boolean;
}

/** One product one of the two reads wants done something with. */
export interface FoundProduct {
  title: string;
  updatedAt: string | null;
  writtenBefore: boolean;
  /** Equal hashes are written the same. Null for a new product, which waits for the merchant's Sync. */
  hash: string | null;
}

export type Findings = ReadonlyMap<string, FoundProduct>;

export interface QuickCheck {
  findings: Findings;
  /** Products awaited since the last round that the store did not list although they are still on sale. */
  overdue: ReadonlyMap<string, { updatedAt: string | null }>;
  ms: number;
}

export interface ComparisonRound {
  at: string;
  /** The next check asks for changes from here on (epoch ms). */
  nextSince: number;
  quick: QuickCheck | null;
  full: { findings: Findings; ms: number };
}

const MAX_EXAMPLES = 50;
/** A bulk edit under way can leave thousands; these are enough to tell whether the next check lists them. */
const MAX_AWAITING = 500;

function nextRound(previous: SyncComparison | null, at: string): SyncComparison {
  const total: SyncComparison = previous
    ? { ...previous, readAll: { ...previous.readAll }, examples: [...previous.examples], awaiting: [] }
    : {
        firstRoundAt: at, lastRoundAt: at, rounds: 0, quickFailed: 0, readAll: {}, changed: 0, found: 0, later: 0,
        missed: 0, extra: 0, different: 0, quickMs: 0, fullMs: 0, examples: [], awaiting: [],
      };
  total.rounds += 1;
  total.lastRoundAt = at;
  return total;
}

/** A round the quick sync would have read everything in too. What was awaited is read, so none is missed. */
export function addReadAllRound(previous: SyncComparison | null, at: string, why: string): SyncComparison {
  const total = nextRound(previous, at);
  total.readAll![why] = (total.readAll![why] ?? 0) + 1;
  return total;
}

export function addComparisonRound(previous: SyncComparison | null, round: ComparisonRound): SyncComparison {
  const { at, quick, full } = round;
  const total = nextRound(previous, at);
  total.fullMs += full.ms;
  if (!quick) {
    total.quickFailed += 1;
    return total;
  }
  total.quickMs += quick.ms;

  const example = (kind: ComparisonExample["kind"], id: string, product: FoundProduct): ComparisonExample => ({
    kind, at, id, title: product.title, updatedAt: product.updatedAt, writtenBefore: product.writtenBefore,
  });
  const miss = (found: ComparisonExample) => {
    total.missed += 1;
    total.examples.push(found);
  };

  // What was still to come last time has to be here now, or it was missed after all.
  for (const awaited of previous?.awaiting ?? []) {
    const product = quick.overdue.get(awaited.id);
    if (!product) continue;
    if (changedLately(product, round.nextSince)) total.awaiting.push(awaited);
    else miss(awaited);
  }

  for (const [id, product] of full.findings) {
    total.changed += 1;
    const other = quick.findings.get(id);
    if (other) {
      total.found += 1;
      if (other.hash !== product.hash && !changedLately(product, round.nextSince)) {
        total.different += 1;
        total.examples.push(example("different", id, product));
      }
    } else if (changedLately(product, round.nextSince)) {
      total.later += 1;
      if (total.awaiting.length < MAX_AWAITING) total.awaiting.push(example("missed", id, product));
    } else {
      miss(example("missed", id, product));
    }
  }
  for (const [id, product] of quick.findings) {
    if (full.findings.has(id) || changedLately(product, round.nextSince)) continue;
    total.extra += 1;
    total.examples.push(example("extra", id, product));
  }

  total.examples = total.examples.slice(-MAX_EXAMPLES);
  return total;
}

function changedLately(product: { updatedAt: string | null }, nextSince: number): boolean {
  return product.updatedAt !== null && Date.parse(product.updatedAt) >= nextSince;
}
