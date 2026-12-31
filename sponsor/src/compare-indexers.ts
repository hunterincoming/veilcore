// Would the wallet's saved sync progress still fit on another indexer?
//
// The saved progress is a place in each of the indexer's own numbered lists: DUST events, shielded
// events (one shared numbering) and transactions. The numbers are given by each indexer, so they
// are only the same on two of them if both numbered the same things in the same order. If they
// are, a sponsor moved to the new one carries on from where it was. If not, it has to read the
// chain again from the start (about 2.5 million DUST events in December 2026).
//
// So this asks both for the same stretch of each list at several places (the start, a quarter,
// half and three quarters of the way, and near the end) and compares the numbers and the contents.
// It only reads, needs no wallet, and prints no address: `npm run check-endpoints -w sponsor --
// --saved-progress` (check-endpoints.ts).
//
// A provider with a small allowance counts every event it pushes and closes the socket when the
// number is passed. That is not a failure here: what arrived is used, and the rest is asked for
// again after a minute.
// SPDX-License-Identifier: Apache-2.0

import { createHash } from 'node:crypto';
import { WebSocket } from 'ws';

export type IndexerPair = { readonly indexer: string; readonly indexerWS: string };
export type Verdict = 'pass' | 'fail' | 'not-checked';
export type Comparison = { readonly verdict: Verdict; readonly lines: string[] };

export type CompareOptions = {
  /** Events compared at each place. */
  readonly count?: number;
  /** How far the new indexer may be behind the old one, in events. */
  readonly maxBehind?: number;
  readonly timeoutMs?: number;
  /** Waits after a provider's limit is reached, and how often that may happen in all. */
  readonly waitMs?: number;
  readonly maxWaits?: number;
  readonly say?: (line: string) => void;
};

type Event = { readonly id: number; readonly raw: string; readonly protocolVersion: number; readonly maxId: number };
type Side = 'old' | 'new';
type List = 'dustLedgerEvents' | 'zswapLedgerEvents';
const NAME: Record<List, string> = { dustLedgerEvents: 'DUST events', zswapLedgerEvents: 'shielded events' };

/** The provider's limit was reached: wait, then ask again. */
class Limited extends Error {}
/** The question could not be answered; the text is ours, with no address in it. */
class NoAnswer extends Error {}

const LIMIT_CLOSES = new Set([1008, 1013, 4429]);

const eventsQuery = (list: List): string => `subscription VEILCORE_COMPARE($id: Int) { ${list}(id: $id) { id raw protocolVersion maxId } }`;

/**
 * The events of a list from `from` on (null: from the first): `count` of them, or fewer when
 * number `upTo` is reached. Undefined when the list has none there.
 */
const readEvents = (url: string, list: List, from: number | null, count: number, upTo: number, timeoutMs: number): Promise<Event[]> =>
  new Promise((resolve, reject) => {
    const got: Event[] = [];
    let settled = false;
    const sock = new WebSocket(url, ['graphql-transport-ws'], { handshakeTimeout: timeoutMs });
    const end = (e?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      sock.terminate(); // at once: anything still on its way would be counted for nothing
      if (e) reject(e);
      else resolve(got);
    };
    const timer = setTimeout(() => (got.length > 0 ? end(new NoAnswer('it stopped answering part way')) : end()), timeoutMs);
    sock.on('unexpected-response', (_req, res) => {
      res.resume();
      const status = res.statusCode ?? 0;
      end(status === 429 || status === 503 ? new Limited() : new NoAnswer(`its websocket answered HTTP ${status}`));
    });
    sock.on('error', () => end(new NoAnswer('its websocket could not be reached')));
    sock.on('close', (code) => end(LIMIT_CLOSES.has(code) ? new Limited() : new NoAnswer(`its websocket closed (${code})`)));
    sock.on('open', () => sock.send(JSON.stringify({ type: 'connection_init', payload: {} })));
    sock.on('message', (raw) => {
      if (settled) return;
      let m: { type?: unknown; payload?: unknown };
      try {
        m = JSON.parse(String(raw)) as typeof m;
      } catch {
        return end(new NoAnswer('it answered something that is not JSON'));
      }
      if (m.type === 'ping') return sock.send(JSON.stringify({ type: 'pong' }));
      if (m.type === 'connection_ack')
        return sock.send(JSON.stringify({ type: 'subscribe', id: '1', payload: { query: eventsQuery(list), variables: { id: from } } }));
      // The provider's words are free text and could repeat its address: not shown.
      if (m.type === 'error') return end(/rate|limit|too many/i.test(JSON.stringify(m.payload)) ? new Limited() : new NoAnswer('it refused the question'));
      if (m.type === 'complete') return end();
      if (m.type !== 'next') return;
      const e = (m.payload as { data?: Record<string, Event | undefined> | null } | undefined)?.data?.[list];
      if (!e || !Number.isInteger(e.id) || typeof e.raw !== 'string') return end(new NoAnswer('it refused the question'));
      got.push({ ...e, raw: e.raw.toLowerCase().replace(/^0x/, '') });
      if (got.length >= count || e.id >= upTo) end();
    });
  });

type BlockAnswer = { height: number; hash: string; transactions: { id: number; hash: string }[] };
const BLOCK = 'query VEILCORE_COMPARE_BLOCK($offset: BlockOffset) { block(offset: $offset) { height hash transactions { id hash } } }';
const readBlock = async (url: string, height: number | undefined, timeoutMs: number): Promise<BlockAnswer | undefined> => {
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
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

/** Compare the two indexers. Never throws; no address and no provider's own words in the lines. */
export const compareSavedProgress = async (old: IndexerPair, next: IndexerPair, options: CompareOptions = {}): Promise<Comparison> => {
  const count = options.count ?? 20;
  const maxBehind = options.maxBehind ?? 2_000;
  const timeoutMs = options.timeoutMs ?? 20_000;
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
  const events = (side: Side, list: List, from: number | null, n: number, upTo: number) =>
    ask(side, () => readEvents(urls[side].indexerWS, list, from, n, upTo, timeoutMs));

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
    const places: [string, number | null][] = [
      ['the start', null],
      ['a quarter', Math.floor(end / 4)],
      ['half way', Math.floor(end / 2)],
      ['three quarters', Math.floor((end * 3) / 4)],
      ['near the end', Math.max(1, end - 10 * count)],
    ];
    for (const [where, from] of places) {
      const x = await events('old', list, from, count, end);
      const y = await events('new', list, from, count, end);
      const wrong = x.findIndex((e, i) => y[i]?.id !== e.id || y[i]?.raw !== e.raw || y[i]?.protocolVersion !== e.protocolVersion);
      if (x.length === 0 || (wrong < 0 && x.length === y.length)) {
        if (x.length === 0 && y.length === 0) {
          unchecked.push(NAME[list]);
          say(`  ??    ${NAME[list]}, ${where}: neither gave any`);
          continue;
        }
        if (x.length > 0) {
          compared++;
          say(`  same  ${NAME[list]}, ${where}: ${x.length} from number ${x[0].id}, same numbers and same contents`);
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
    const end = Math.min(a.height, b.height) - 30;
    let seen = 0;
    for (const [where, from] of [
      ['early', Math.max(1, Math.floor(end / 10))],
      ['half way', Math.max(1, Math.floor(end / 2))],
      ['near the end', Math.max(1, end - 25)],
    ] as const) {
      // The first block from there on with a transaction in it, within 25.
      let x: BlockAnswer | undefined;
      for (let h = from; h < from + 25 && !(x && x.transactions.length > 0); h++) x = await block('old', h);
      if (!x || x.transactions.length === 0) {
        say(`  --    transactions, ${where}: none in 25 blocks from ${from}`);
        continue;
      }
      const y = await block('new', x.height);
      const list = (t: BlockAnswer | undefined) => JSON.stringify((t?.transactions ?? []).map((i) => [i.id, String(i.hash).toLowerCase()]));
      if (list(x) !== list(y)) {
        failed.push('transactions');
        return say(
          `  DIFFERENT  transactions, ${where}: in block ${x.height} the first is number ${x.transactions[0].id} on the old indexer and ${y?.transactions[0]?.id ?? 'missing'} on the new one`,
        );
      }
      seen++;
      compared++;
      say(`  same  transactions, ${where}: ${x.transactions.length} in block ${x.height}, same numbers and same hashes`);
    }
    if (seen === 0) unchecked.push('transactions');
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
