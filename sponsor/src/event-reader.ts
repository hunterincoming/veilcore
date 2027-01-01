// A stretch of an indexer's numbered list of DUST or shielded events, read on a socket of its own
// and closed as soon as it is there. For the saved-progress check (compare-indexers.ts) and for
// the wallet's question "is the indexer delivering at all?" (wallet.ts). Never prints an address.
// SPDX-License-Identifier: Apache-2.0

import { WebSocket } from 'ws';

export type LedgerEvent = { readonly id: number; readonly raw: string; readonly protocolVersion: number; readonly maxId: number };
export type EventList = 'dustLedgerEvents' | 'zswapLedgerEvents';

/** The provider's limit was reached: wait, then ask again. */
export class Limited extends Error {
  /** What had arrived by then: the next question goes on from there. */
  got: LedgerEvent[] = [];
}
/** The question could not be answered; the text is ours, with no address in it. */
export class NoAnswer extends Error {}

const LIMIT_CLOSES = new Set([1008, 1013, 4429]);

const eventsQuery = (list: EventList): string => `subscription VEILCORE_COMPARE($id: Int) { ${list}(id: $id) { id raw protocolVersion maxId } }`;

/**
 * The events of a list from `from` on (null: from the first): `count` of them, or fewer when
 * number `upTo` is reached. Empty when the list has none there.
 */
export const readEvents = (url: string, list: EventList, from: number | null, count: number, upTo: number, timeoutMs: number): Promise<LedgerEvent[]> =>
  subscribe<LedgerEvent>(url, eventsQuery(list), { id: from }, timeoutMs, (data, got) => {
    const e = data?.[list] as LedgerEvent | undefined;
    if (!e || !Number.isInteger(e.id) || typeof e.raw !== 'string') throw new NoAnswer('it refused the question');
    got.push({ ...e, raw: e.raw.toLowerCase().replace(/^0x/, '') });
    return got.length >= count || e.id >= upTo;
  });

const UNSHIELDED = `subscription VEILCORE_UNSHIELDED($address: UnshieldedAddress!, $transactionId: Int) {
  unshieldedTransactions(address: $address, transactionId: $transactionId) {
    ... on UnshieldedTransaction { transaction { id } }
    ... on UnshieldedTransactionsProgress { highestTransactionId }
  }
}`;

/**
 * An address's transactions from number `from` on, as the wallet asks for them: the numbers that
 * came, until one after `from`. The indexer says its "highest" number first and then sends the
 * transactions, so only a highest that is not above `from` ends it: nothing later will come.
 */
export const readUnshielded = async (url: string, address: string, from: number, timeoutMs: number): Promise<{ readonly ids: number[]; readonly highest?: number }> => {
  type Item = { transaction?: { id?: number }; highestTransactionId?: number };
  const got = await subscribe<Item>(url, UNSHIELDED, { address, transactionId: from }, timeoutMs, (data, all) => {
    const x = data?.unshieldedTransactions as Item | undefined;
    if (!x) throw new NoAnswer('it refused the question');
    all.push(x);
    return (x.highestTransactionId ?? Infinity) <= from || (x.transaction?.id ?? 0) > from;
  });
  return { ids: got.flatMap((x) => (x.transaction?.id === undefined ? [] : [x.transaction.id])), highest: got.find((x) => x.highestTransactionId !== undefined)?.highestTransactionId };
};

/** One subscription on a socket of its own: `take` keeps what it needs of each answer and says when that is enough. */
const subscribe = <T>(
  url: string,
  query: string,
  variables: Record<string, unknown>,
  timeoutMs: number,
  take: (data: Record<string, unknown> | null | undefined, got: T[]) => boolean,
): Promise<T[]> =>
  new Promise((resolve, reject) => {
    const got: T[] = [];
    let settled = false;
    const sock = new WebSocket(url, ['graphql-transport-ws'], { handshakeTimeout: timeoutMs });
    const end = (e?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      sock.terminate(); // at once: anything still on its way would be counted for nothing
      if (e instanceof Limited) e.got = got as never;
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
        return sock.send(JSON.stringify({ type: 'subscribe', id: '1', payload: { query, variables } }));
      // The provider's words are free text and could repeat its address: not shown.
      if (m.type === 'error') return end(/rate|limit|too many/i.test(JSON.stringify(m.payload)) ? new Limited() : new NoAnswer('it refused the question'));
      if (m.type === 'complete') return end();
      if (m.type !== 'next') return;
      try {
        if (take((m.payload as { data?: Record<string, unknown> | null } | undefined)?.data, got)) end();
      } catch (e) {
        end(e instanceof NoAnswer ? e : new NoAnswer('it answered something unexpected'));
      }
    });
  });
