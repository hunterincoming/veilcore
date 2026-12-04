// Limits on a public endpoint that pays: per-address buckets, per-ticket quotas, a global
// daily budget, and a queue with a maximum depth. Every clock read goes through `now`,
// so the tests run on a fake clock.
//
// The sponsor ticket is a random token the visitor's browser makes for this purpose only.
// It is NOT the holder key: sending the holder key here would let one log join "this
// holder's records" to "this on-chain identity". Logs keep counters, never request
// bodies, and addresses are dropped when their window passes.
//
// SPDX-License-Identifier: Apache-2.0

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/**
 * The bucket an address falls in: /24 for IPv4, /48 for IPv6. One household or one cloud
 * host gets one bucket, so rotating through neighbouring addresses gains nothing. IPv6 was
 * /64 until 5 Nov 2026: a cheap server is routinely given a /48, which is 65,536 /64s, so an
 * ops review showed one machine could pose as that many networks.
 */
export const clientBucket = (ip: string): string => {
  const v4 = /^(?:::ffff:)?(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.\d{1,3}$/i.exec(
    ip.trim(),
  );
  if (v4) return `${v4[1]}.${v4[2]}.${v4[3]}.0/24`;
  const s = ip.trim().toLowerCase();
  if (s.includes(":")) {
    // Expand :: so the first three groups are the /48.
    const [head, tail = ""] = s.split("::");
    const h = head ? head.split(":") : [];
    const t = tail ? tail.split(":") : [];
    const groups = [
      ...h,
      ...Array<string>(Math.max(0, 8 - h.length - t.length)).fill("0"),
      ...t,
    ];
    return `${groups
      .slice(0, 3)
      .map((g) => g.replace(/^0+(?=.)/, ""))
      .join(":")}::/48`;
  }
  return "unknown";
};

/** Timestamps per key, kept only as long as the longest window that reads them. */
class EventLog {
  private readonly events = new Map<string, number[]>();
  constructor(private readonly keepMs: number) {}

  count(key: string, windowMs: number, now: number): number {
    const list = this.events.get(key);
    if (!list) return 0;
    return list.filter((t) => t > now - windowMs).length;
  }

  add(key: string, now: number): void {
    const list = (this.events.get(key) ?? []).filter(
      (t) => t > now - this.keepMs,
    );
    list.push(now);
    this.events.set(key, list);
  }

  /**
   * Seconds until `key` has fewer than `cap` events in the window again: when the event that
   * must leave the window does. Events are added in time order, so the list is sorted.
   */
  secondsUntilBelow(
    key: string,
    windowMs: number,
    cap: number,
    now: number,
  ): number {
    const inWindow = (this.events.get(key) ?? []).filter(
      (t) => t > now - windowMs,
    );
    if (inWindow.length < cap) return 0;
    const leaving = inWindow[Math.max(0, inWindow.length - cap)];
    return Math.max(1, Math.ceil((leaving + windowMs - now) / 1000));
  }

  /** Take back one event recorded at `at` (the undo of one add). */
  remove(key: string, at: number): void {
    const list = this.events.get(key);
    if (!list) return;
    const i = list.lastIndexOf(at);
    if (i < 0) return;
    list.splice(i, 1);
    if (list.length === 0) this.events.delete(key);
  }

  sweep(now: number): void {
    for (const [k, list] of this.events) {
      const kept = list.filter((t) => t > now - this.keepMs);
      if (kept.length === 0) this.events.delete(k);
      else this.events.set(k, kept);
    }
  }

  get size(): number {
    return this.events.size;
  }
}

export type LimitConfig = {
  /** Requests of any kind per address bucket per minute (the cheap first line). */
  readonly requestsPerMinute: number;
  /**
   * Sponsored transactions per address bucket per hour and per 24 hours. These are hard
   * ceilings: one network (an office Wi-Fi, or a carrier's shared addresses) can never take
   * more than this, however much work it does.
   */
  readonly perIpHour: number;
  readonly perIpDay: number;
  /** Sponsored transactions per ticket per 24 hours, by circuit (LIMIT_PER_BROWSER_DAY). */
  readonly perTicketDay: Readonly<Record<string, number>>;
  /**
   * Proof-of-work challenges a network gets at the normal difficulty each hour
   * (POW_EASY_PER_NETWORK_HOUR). Past that, every further this-many challenges in the hour
   * need one more bit of work (twice the hashing), up to the most the proof of work allows.
   * A busy network (a training session on one Wi-Fi, many phones behind one carrier address)
   * is slowed down a little instead of refused; a script asking over and over pays more and
   * more. 0 turns this off (every challenge at the normal difficulty).
   */
  readonly powEasyPerNetworkHour: number;
};

/**
 * Every circuit the sponsor pays for needs its own per-browser allowance here: a circuit
 * missing from perTicketDay gets 0, so its very first call is refused ("used its free
 * calls"). That is how the agreement calls were refused on the test site in the 27 October
 * test run; limits.test.ts now checks every paid circuit has one.
 *
 * The ticket is made by the browser, so a script can make a new one for every request: the
 * per-browser allowance only paces an honest visitor (and a browser stuck retrying). The
 * per-network ceilings, the rising proof of work and the daily budget are what limit abuse.
 */
export const DEFAULT_LIMITS: LimitConfig = {
  requestsPerMinute: 30,
  // Ten people on one Wi-Fi, three calls each, in one hour. Was 3 and 10 until 3 Dec 2026,
  // which refused a training session on one network within minutes.
  perIpHour: 30,
  perIpDay: 60,
  perTicketDay: {
    // Key date stamps: a breeder sealing a day's plants. Was 3 (hard-coded until 3 Dec 2026).
    anchor: 20,
    pairDna: 5,
    proveOwnership: 20,
    // Agreements (policy.ts AGREEMENT_CIRCUITS): a license, its hand-on, parentage and
    // obligations. A browser making a few deals a day stays well inside these.
    issueLicense: 10,
    countersignLicense: 10,
    proveLicense: 20,
    revokeLicense: 10,
    proposeTransfer: 10,
    approveTransfer: 10,
    withdrawTransfer: 10,
    proposeParent: 10,
    confirmParent: 10,
    withdrawParent: 10,
    proposeObligation: 10,
    withdrawObligation: 10,
    acceptObligation: 10,
    rejectObligation: 10,
    discharge: 10,
    // Claims (policy.ts CLAIMS_CIRCUITS): one number from a sealed certificate, a lab's
    // signature, or a claim about two records. Each range proved is public, so a holder rarely
    // needs many in a day.
    proveRange: 10,
    proveValue: 10,
    proveAttested: 10,
    proveDistinct: 10,
    proveUnchanged: 10,
  },
  powEasyPerNetworkHour: 10,
};

/**
 * The limit refusals a visitor can see, word for word. Each is also an app key in the site's
 * five languages (bboard-ui/src/i18n/app/en/errors.ts, app.err.sponsor.*), so the site says it
 * in the visitor's language; change both together (limits.test.ts checks). None says "today"
 * or "this hour": the wait that goes with each is exact (retryAfterSeconds), the site shows
 * it in minutes, and its key stamp retries after it (key-stamp.ts stampVerdict).
 */
export const REFUSAL = {
  rate: "Too many requests from your network. Wait a minute.",
  networkHour:
    "Many people on your network are using the free fee service right now.",
  networkDay:
    "Your network has used its free transactions for the last 24 hours.",
  browserDay:
    "This browser has used its free calls of this kind for the last 24 hours.",
} as const;

/** The other refusals a visitor can see when it is busy or the day is spent (also app keys). */
export const BUSY = {
  holds:
    "Many people are using the free fee service right now. Try again in a minute.",
  budget: "Today’s free transactions are used up. Try again tomorrow.",
  queue: "The network is busy. Try again in a few minutes.",
} as const;

export type LimitCheck =
  | { ok: true }
  | { ok: false; reason: string; retryAfterSeconds: number };

/** What `Limits.commit` counted, so exactly that can be taken back. */
export type QuotaClaim = {
  readonly bucket: string;
  readonly ticketKey: string;
  readonly at: number;
};

export const isTicket = (t: unknown): t is string =>
  typeof t === "string" && /^[0-9a-f]{32,64}$/.test(t);

export class Limits {
  private readonly requests = new EventLog(MINUTE);
  private readonly challenges = new EventLog(HOUR);
  private readonly sponsoredByIp = new EventLog(DAY);
  private readonly sponsoredByTicket = new EventLog(DAY);

  constructor(
    private readonly config: LimitConfig,
    private readonly now: () => number,
  ) {}

  /** Every request counts here, before anything is parsed. */
  request(bucket: string): LimitCheck {
    const t = this.now();
    if (
      this.requests.count(bucket, MINUTE, t) >= this.config.requestsPerMinute
    ) {
      return {
        ok: false,
        reason: REFUSAL.rate,
        retryAfterSeconds: this.requests.secondsUntilBelow(
          bucket,
          MINUTE,
          this.config.requestsPerMinute,
          t,
        ),
      };
    }
    this.requests.add(bucket, t);
    return { ok: true };
  }

  /**
   * A proof-of-work challenge is being given to this network: count it, and return how many
   * bits of work to add to the normal difficulty (0 while the network is inside its easy
   * share for the hour). Counted when the challenge is given, not when it is used, so asking
   * for many challenges in advance only makes the later ones harder.
   */
  challenge(bucket: string): number {
    const t = this.now();
    const easy = this.config.powEasyPerNetworkHour;
    const before = this.challenges.count(bucket, HOUR, t);
    this.challenges.add(bucket, t);
    if (easy <= 0 || before < easy) return 0;
    return Math.floor((before - easy) / easy) + 1;
  }

  /**
   * Whether this sponsorship would fit every quota. Consumes nothing, so the caller must
   * `commit` in the same synchronous step (no await in between), or a burst of
   * concurrent requests all pass this check before any of them is counted.
   */
  canSponsor(bucket: string, ticket: string, circuit: string): LimitCheck {
    const t = this.now();
    const { perIpHour, perIpDay } = this.config;
    if (this.sponsoredByIp.count(bucket, HOUR, t) >= perIpHour) {
      return {
        ok: false,
        reason: REFUSAL.networkHour,
        retryAfterSeconds: this.sponsoredByIp.secondsUntilBelow(
          bucket,
          HOUR,
          perIpHour,
          t,
        ),
      };
    }
    if (this.sponsoredByIp.count(bucket, DAY, t) >= perIpDay) {
      return {
        ok: false,
        reason: REFUSAL.networkDay,
        retryAfterSeconds: this.sponsoredByIp.secondsUntilBelow(
          bucket,
          DAY,
          perIpDay,
          t,
        ),
      };
    }
    const cap = this.config.perTicketDay[circuit] ?? 0;
    const key = `${ticket}:${circuit}`;
    if (this.sponsoredByTicket.count(key, DAY, t) >= cap) {
      return {
        ok: false,
        reason: REFUSAL.browserDay,
        // A circuit with no allowance never frees up: say a day, as before.
        retryAfterSeconds:
          cap > 0
            ? this.sponsoredByTicket.secondsUntilBelow(key, DAY, cap, t)
            : 86400,
      };
    }
    return { ok: true };
  }

  /** Count a sponsorship that is going ahead. Returns what was counted, for `uncommit`. */
  commit(bucket: string, ticket: string, circuit: string): QuotaClaim {
    const t = this.now();
    const ticketKey = `${ticket}:${circuit}`;
    this.sponsoredByIp.add(bucket, t);
    this.sponsoredByTicket.add(ticketKey, t);
    return { bucket, ticketKey, at: t };
  }

  /** Take back a sponsorship that was counted and then refused before anything was paid. */
  uncommit(claim: QuotaClaim): void {
    this.sponsoredByIp.remove(claim.bucket, claim.at);
    this.sponsoredByTicket.remove(claim.ticketKey, claim.at);
  }

  /** Forget everything older than its window (addresses are not kept past it). */
  sweep(): void {
    const t = this.now();
    this.requests.sweep(t);
    this.challenges.sweep(t);
    this.sponsoredByIp.sweep(t);
    this.sponsoredByTicket.sweep(t);
  }

  /** For tests: how many address buckets are remembered. */
  get trackedBuckets(): number {
    return this.requests.size + this.challenges.size + this.sponsoredByIp.size;
  }
}

/**
 * The part of the daily budget a payer needs: hold the most a payment may cost, lower the
 * hold to the real fee, then count it (settle) or give it back (release). Both the public
 * endpoint and the anchoring job pay from the one wallet, so both go through one budget.
 */
export interface FeeBudget {
  reserveUpTo(max: bigint): { id: number; amount: bigint } | undefined;
  /** Left today counting only what was actually spent (holds in flight not subtracted). */
  unspent(): bigint;
  shrink(id: number, amount: bigint): void;
  settle(id: number, actual?: bigint): void;
  release(id: number): void;
}

/** What the public endpoint needs from a budget: a fee budget it can also raise a hold in. */
export interface GrowableBudget extends FeeBudget {
  grow(id: number, amount: bigint): boolean;
  /** Left today for this payer. */
  remaining(): bigint;
  readonly limit: bigint;
  readonly spentToday: bigint;
}

/**
 * The public endpoint's view of the daily budget: everything but `keep`, which only the
 * anchoring and sealing jobs may spend. Without it, someone using up the day's budget
 * through the public endpoint also stopped that day's batch dating for everyone (ops
 * review, 5 Nov 2026). Holds and spending are the shared budget's; this only refuses
 * earlier.
 */
export class PublicBudget implements GrowableBudget {
  constructor(
    private readonly base: DailyBudget,
    readonly keep: bigint,
  ) {
    if (keep < 0n) throw new Error("negative amount");
  }

  private left(): bigint {
    const l = this.base.remaining() - this.keep;
    return l > 0n ? l : 0n;
  }

  /** Left today for the public endpoint: the shared budget's remainder, less the kept share. */
  remaining(): bigint {
    return this.left();
  }

  /** The whole day's budget (the kept share is part of it). */
  get limit(): bigint {
    return this.base.limit;
  }

  get spentToday(): bigint {
    return this.base.spentToday;
  }

  reserveUpTo(max: bigint): { id: number; amount: bigint } | undefined {
    if (max < 0n) throw new Error("negative amount");
    const left = this.left();
    if (left === 0n) return undefined;
    const amount = max < left ? max : left;
    const id = this.base.reserve(amount);
    return id === undefined ? undefined : { id, amount };
  }

  unspent(): bigint {
    const l = this.base.unspent() - this.keep;
    return l > 0n ? l : 0n;
  }

  grow(id: number, amount: bigint): boolean {
    const held = this.base.held(id);
    if (held === undefined) return false;
    if (amount <= held) return true;
    if (amount - held > this.left()) return false;
    return this.base.grow(id, amount);
  }

  shrink(id: number, amount: bigint): void {
    this.base.shrink(id, amount);
  }

  settle(id: number, actual?: bigint): void {
    this.base.settle(id, actual);
  }

  release(id: number): void {
    this.base.release(id);
  }
}

/** Saved budget state, so a restart does not reset the day's spending. */
export type BudgetState = { readonly day: string; readonly spent: string };

/**
 * A hard ceiling on DUST spent per UTC day, in SPECKs. Fees are reserved before paying
 * and settled after, so concurrent requests cannot together overshoot it.
 */
export class DailyBudget implements FeeBudget {
  private day: string;
  private spent: bigint;
  private reserved = 0n;
  private readonly holds = new Map<number, bigint>();
  private nextHold = 1;

  constructor(
    readonly limit: bigint,
    private readonly now: () => number,
    saved?: BudgetState,
    private readonly onChange?: (s: BudgetState) => void,
  ) {
    this.day = DailyBudget.dayOf(now());
    this.spent = saved && saved.day === this.day ? BigInt(saved.spent) : 0n;
  }

  static dayOf(ms: number): string {
    return new Date(ms).toISOString().slice(0, 10);
  }

  private roll(): void {
    const d = DailyBudget.dayOf(this.now());
    if (d !== this.day) {
      this.day = d;
      this.spent = 0n;
    }
  }

  /** Left today, after what is spent and what is reserved. */
  remaining(): bigint {
    this.roll();
    const left = this.limit - this.spent - this.reserved;
    return left > 0n ? left : 0n;
  }

  /**
   * Left today counting only what was actually spent, not holds still in flight. When this
   * is more than `remaining()`, a refusal is "busy, try in a minute", not "used up today".
   */
  unspent(): bigint {
    this.roll();
    const left = this.limit - this.spent;
    return left > 0n ? left : 0n;
  }

  /** Reserve `amount`; returns a hold id, or undefined when it does not fit. */
  reserve(amount: bigint): number | undefined {
    if (amount < 0n) throw new Error("negative amount");
    if (amount > this.remaining()) return undefined;
    const id = this.nextHold++;
    this.holds.set(id, amount);
    this.reserved += amount;
    return id;
  }

  /**
   * Reserve up to `max`: the whole of `max` when it fits, otherwise whatever is left.
   * Returns the hold and its size, or undefined when nothing is left at all. Used to
   * claim budget before the real fee is known; `shrink` it once it is.
   */
  reserveUpTo(max: bigint): { id: number; amount: bigint } | undefined {
    if (max < 0n) throw new Error("negative amount");
    const left = this.remaining();
    if (left === 0n) return undefined;
    const amount = max < left ? max : left;
    const id = this.reserve(amount);
    return id === undefined ? undefined : { id, amount };
  }

  /** What a hold holds now, or undefined. */
  held(id: number): bigint | undefined {
    return this.holds.get(id);
  }

  /** Lower a hold to `amount` (never raises it), giving the rest back. */
  shrink(id: number, amount: bigint): void {
    const held = this.holds.get(id);
    if (held === undefined || amount < 0n || amount >= held) return;
    this.holds.set(id, amount);
    this.reserved -= held - amount;
  }

  /**
   * Raise a hold to `amount` if the extra fits in what is left today. Returns false (and
   * changes nothing) when it does not; true when the hold is now at least `amount`.
   */
  grow(id: number, amount: bigint): boolean {
    const held = this.holds.get(id);
    if (held === undefined || amount < 0n) return false;
    if (amount <= held) return true;
    const extra = amount - held;
    if (extra > this.remaining()) return false;
    this.holds.set(id, amount);
    this.reserved += extra;
    return true;
  }

  /** The payment went out: count `actual` (defaults to what was reserved). */
  settle(id: number, actual?: bigint): void {
    const held = this.holds.get(id);
    if (held === undefined) return;
    this.holds.delete(id);
    this.reserved -= held;
    this.roll();
    this.spent += actual ?? held;
    try {
      this.onChange?.({ day: this.day, spent: this.spent.toString() });
    } catch {
      // Saving is best effort: the spend is counted in memory either way, and a failed
      // save must not make a payment that went out look like one that did not.
    }
  }

  /** Nothing was paid: give the reservation back. */
  release(id: number): void {
    const held = this.holds.get(id);
    if (held === undefined) return;
    this.holds.delete(id);
    this.reserved -= held;
  }

  get spentToday(): bigint {
    this.roll();
    return this.spent;
  }
}

export class QueueFullError extends Error {
  constructor() {
    super(BUSY.queue);
    this.name = "QueueFullError";
  }
}

/**
 * One job at a time, in arrival order, with a maximum number waiting. One wallet pays
 * one fee at a time (its DUST is spent one payment at a time), and the anchoring job
 * shares this queue with visitors.
 */
export class SingleFlight {
  private tail: Promise<unknown> = Promise.resolve();
  private depth = 0;

  constructor(private readonly maxDepth: number) {}

  get waiting(): number {
    return this.depth;
  }

  run<T>(
    job: () => Promise<T>,
    opts: { bypassLimit?: boolean } = {},
  ): Promise<T> {
    if (!opts.bypassLimit && this.depth >= this.maxDepth)
      return Promise.reject(new QueueFullError());
    this.depth++;
    const result = this.tail.then(job, job);
    this.tail = result.then(
      () => undefined,
      () => undefined,
    );
    return result.finally(() => {
      this.depth--;
    });
  }
}
