// Would the wallet's saved sync progress still fit on another indexer?
//
// The saved progress is a place in each of the indexer's own numbered lists: DUST events, shielded
// events (one shared numbering) and transactions. The numbers are given by each indexer, so they
// are only the same on two of them if both numbered the same things in the same order. If they
// are, a sponsor moved to the new one carries on from where it was. If not, it has to read the
// chain again from the start (about 2.5 million DUST events in December 2026).
//
// So this asks both for the same stretch of each list at several places (the start, a quarter,
// half and three quarters of the way, and the newest 200 numbers right up to the newest event both
// have, which is where a running wallet's saved place is) and compares the numbers and the
// contents. The newest stretch is read from the new indexer five times, each on a connection of
// its own: a provider may run several indexers behind one address, and if they number differently
// a wallet would meet another one after any reconnect. Five equal answers make that unlikely; they
// don't rule it out.
// It only reads, needs no wallet, and prints no address: `npm run check-endpoints -w sponsor --
// --saved-progress` (check-endpoints.ts).
//
// A provider with a small allowance counts every event it pushes and closes the socket when the
// number is passed. That is not a failure here: what arrived is used, and the rest is asked for
// again after a minute.
// SPDX-License-Identifier: Apache-2.0

import { createHash } from 'node:crypto';
import { indexerName } from './config.js';
import { type LedgerEvent as Event, type EventList as List, Limited, NoAnswer, readEvents } from './event-reader.js';

export type IndexerPair = { readonly indexer: string; readonly indexerWS: string };
export type Verdict = 'pass' | 'fail' | 'not-checked';
export type Comparison = { readonly verdict: Verdict; readonly lines: string[] };

export type CompareOptions = {
  /** Events compared at each place. */
  readonly count?: number;
  /** How far the new indexer may be behind the old one, in events. */
  readonly maxBehind?: number;
  readonly timeoutMs?: number;
  /** How often the newest stretch is read from the new indexer, each time on a new connection. */
  readonly repeats?: number;
  /** Blocks looked through, back from the newest both have, for one with a transaction in it. */
  readonly blocksBack?: number;
  /** Waits after a provider's limit is reached, and how often that may happen in all. */
  readonly waitMs?: number;
  readonly maxWaits?: number;
  readonly say?: (line: string) => void;
};

type Side = 'old' | 'new';
const NAME: Record<List, string> = { dustLedgerEvents: 'DUST events', zswapLedgerEvents: 'shielded events' };

type BlockAnswer = { height: number; hash: string; transactions: { id: number; hash: string }[] };
const BLOCK = 'query VEILCORE_COMPARE_BLOCK($offset: BlockOffset) { block(offset: $offset) { height hash transactions { id hash } } }';
const readBlock = async (url: string, height: number | undefined, timeoutMs: number): Promise<BlockAnswer | undefined> => {
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      // A connection of its own each time, so a repeated question can reach another of its indexers.
      headers: { 'content-type': 'application/json', accept: 'application/json', connection: 'close' },
      body: JSON.stringify({ query: BLOCK, variables: { offset: height === undefined ? null : { height } } }),
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new NoAnswer('it could not be reached');
  }
  if (res.status === 429 || res.status === 503) {
    await res.body?.cancel().catch(() => undefined);
    throw new Limited();
  }
  if (!res.ok) throw new NoAnswer(`it answered HTTP ${res.status}`);
  const body = (await res.json().catch(() => undefined)) as { data?: { block?: BlockAnswer | null }; errors?: unknown } | undefined;
  if (!body || Array.isArray(body.errors)) throw new NoAnswer('it refused the question');
  const b = body.data?.block;
  return b && Array.isArray(b.transactions) ? b : undefined;
};

const digest = (s: string): string => createHash('sha256').update(s).digest('hex').slice(0, 12);

/** Why two addresses can't be compared for a move, or undefined. Keys aside, one host is one provider. */
export const comparisonProblem = (old: IndexerPair, next: IndexerPair): string | undefined => {
  const isBlockfrost = (a: string) => /(^|\.)blockfrost\.io(:\d+)?$/.test(indexerName(a));
  if ([next.indexer, next.indexerWS].some(isBlockfrost))
    return 'INDEXER_URL is Blockfrost itself. It is the provider to move away from: put the new one there.';
  if (indexerName(old.indexer) === indexerName(next.indexer) || indexerName(old.indexerWS) === indexerName(next.indexerWS))
    return 'The old and the new indexer are the same provider, so comparing them says nothing.';
  return undefined;
};

/** Compare the two indexers. Never throws; no address and no provider's own words in the lines. */
export const compareSavedProgress = async (old: IndexerPair, next: IndexerPair, options: CompareOptions = {}): Promise<Comparison> => {
  const count = options.count ?? 20;
  const maxBehind = options.maxBehind ?? 2_000;
  const timeoutMs = options.timeoutMs ?? 20_000;
  const repeats = options.repeats ?? 5;
  const blocksBack = options.blocksBack ?? 300;
  const waitMs = options.waitMs ?? 61_000;
  let waitsLeft = options.maxWaits ?? 60;
  const lines: string[] = [];
  const say = (line: string) => {
    lines.push(line);
    options.say?.(line);
  };
  const urls: Record<Side, IndexerPair> = { old, new: next };
  const failed: string[] = [];
  const unchecked: string[] = [];
  let compared = 0;

  /** Ask one side, waiting out its limit as often as it takes (within reason). */
  const ask = async <T>(side: Side, question: () => Promise<T>): Promise<T> => {
    for (;;) {
      try {
        return await question();
      } catch (e) {
        if (!(e instanceof Limited)) throw new NoAnswer(`the ${side} indexer: ${e instanceof NoAnswer ? e.message : 'no answer'}`);
        if (waitsLeft-- <= 0) throw new NoAnswer(`the ${side} indexer: its limit was reached too often`);
        options.say?.(`  ..    the ${side} indexer's limit for this minute is used up; waiting ${Math.round(waitMs / 1000)} seconds`);
        await new Promise((r) => setTimeout(r, waitMs));
      }
    }
  };
  const events = async (side: Side, list: List, from: number | null, n: number, upTo: number): Promise<Event[]> => {
    const all: Event[] = [];
    const add = (got: readonly Event[]) => {
      for (const e of got) if (all.length < n && (all.length === 0 || e.id > all[all.length - 1].id)) all.push(e);
    };
    const enough = () => all.length >= n || (all.length > 0 && all[all.length - 1].id >= upTo);
    return ask(side, async () => {
      // After a limit, from the last one that arrived (the cursor is inclusive, so one more than are missing).
      if (enough()) return all;
      const last = all[all.length - 1]?.id;
      try {
        add(await readEvents(urls[side].indexerWS, list, last ?? from, n - all.length + (last === undefined ? 0 : 1), upTo, timeoutMs));
      } catch (e) {
        if (e instanceof Limited) add(e.got);
        if (!(e instanceof Limited && enough())) throw e;
      }
      return all;
    });
  };

  const compareList = async (list: List, required: boolean): Promise<void> => {
    const [a] = await events('old', list, null, 1, Infinity);
    const [b] = await events('new', list, null, 1, Infinity);
    if (!a && !b && !required) return say(`  --    ${NAME[list]}: none on either`);
    if (!a || !b) {
      unchecked.push(NAME[list]);
      return say(`  ??    ${NAME[list]}: ${!a && !b ? 'neither indexer' : `the ${a ? 'new' : 'old'} indexer`} gave none`);
    }
    if (a.maxId - b.maxId > maxBehind) {
      unchecked.push(NAME[list]);
      return say(`  ??    ${NAME[list]}: the new indexer is at ${b.maxId}, the old one at ${a.maxId}. It has not caught up; ask again later`);
    }
    const end = Math.min(a.maxId, b.maxId);
    // At the newest, everything up to the newest number both have, not a few from before it.
    const newest = ['the newest', Math.max(1, end - 200), Infinity] as const;
    const places: (readonly [string, number | null, number])[] = [
      ['the start', null, count],
      ['a quarter', Math.floor(end / 4), count],
      ['half way', Math.floor(end / 2), count],
      ['three quarters', Math.floor((end * 3) / 4), count],
      ...Array.from({ length: repeats }, (_, i) => (i === 0 ? newest : ([`the newest, read again (${i + 1} of ${repeats})`, newest[1], newest[2]] as const))),
    ];
    let x: Event[] = [];
    for (const [where, from, many] of places) {
      if (!where.includes('read again')) x = await events('old', list, from, many, end);
      const y = await events('new', list, from, many, end);
      const wrong = x.findIndex((e, i) => y[i]?.id !== e.id || y[i]?.raw !== e.raw || y[i]?.protocolVersion !== e.protocolVersion);
      if (x.length === 0 || (wrong < 0 && x.length === y.length)) {
        if (x.length === 0 && y.length === 0) {
          unchecked.push(NAME[list]);
          say(`  ??    ${NAME[list]}, ${where}: neither gave any`);
          continue;
        }
        if (x.length > 0) {
          compared++;
          say(`  same  ${NAME[list]}, ${where}: ${x.length} from number ${x[0].id} to ${x[x.length - 1].id}, same numbers and same contents`);
          continue;
        }
      }
      failed.push(NAME[list]);
      const o = x[Math.max(0, wrong)];
      const n = y[Math.max(0, wrong)];
      const show = (e: Event | undefined) => (e ? `number ${e.id}, contents ${digest(e.raw)}` : 'nothing');
      return say(`  DIFFERENT  ${NAME[list]}, ${where}: the old indexer has ${show(o)}; the new one has ${show(n)}`);
    }
  };

  const compareTransactions = async (): Promise<void> => {
    const block = (side: Side, height?: number) => ask(side, () => readBlock(urls[side].indexer, height, timeoutMs));
    const a = await block('old');
    const b = await block('new');
    if (!a || !b) throw new NoAnswer('an indexer gave no latest block');
    let newestWithOne: BlockAnswer | undefined;
    const end = Math.min(a.height, b.height);
    for (const [where, from, step, within] of [
      ['early', Math.max(1, Math.floor(end / 10)), 1, 25],
      ['half way', Math.max(1, Math.floor(end / 2)), 1, 25],
      ['the newest', end, -1, Math.min(blocksBack, end)],
      ...Array.from({ length: repeats - 1 }, (_, i) => [`the newest, read again (${i + 2} of ${repeats})`, 0, 0, 0] as const),
    ] as const) {
      // The first block from there with a transaction in it: onwards, or back from the newest.
      if (step !== 0) {
        newestWithOne = undefined;
        for (let n = 0; n < within && !(newestWithOne && newestWithOne.transactions.length > 0); n++) newestWithOne = await block('old', from + n * step);
      }
      const x = newestWithOne;
      if (!x || x.transactions.length === 0) {
        if (step === 1) {
          say(`  --    transactions, ${where}: none in ${within} blocks from ${from}`);
          continue;
        }
        unchecked.push('transactions');
        return say(`  ??    transactions, ${where}: none in the ${within} blocks up to ${end}, so the newest could not be compared`);
      }
      const y = await block('new', x.height);
      const list = (t: BlockAnswer | undefined) => JSON.stringify((t?.transactions ?? []).map((i) => [i.id, String(i.hash).toLowerCase()]));
      if (list(x) !== list(y)) {
        failed.push('transactions');
        return say(
          `  DIFFERENT  transactions, ${where}: in block ${x.height} the first is number ${x.transactions[0].id} on the old indexer and ${y?.transactions[0]?.id ?? 'missing'} on the new one`,
        );
      }
      compared++;
      say(`  same  transactions, ${where}: ${x.transactions.length} in block ${x.height}, same numbers and same hashes`);
    }
  };

  for (const [name, run] of [
    [NAME.dustLedgerEvents, () => compareList('dustLedgerEvents', true)],
    [NAME.zswapLedgerEvents, () => compareList('zswapLedgerEvents', false)],
    ['transactions', compareTransactions],
  ] as const) {
    try {
      await run();
    } catch (e) {
      unchecked.push(name);
      say(`  ??    ${name}: ${e instanceof NoAnswer ? e.message : 'could not be compared'}`);
    }
  }
  if (failed.length > 0) return { verdict: 'fail', lines };
  if (unchecked.length > 0 || compared === 0) return { verdict: 'not-checked', lines };
  return { verdict: 'pass', lines };
};
