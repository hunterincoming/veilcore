// "Prove it" without copying codes back and forth.
//
// The checker's browser makes the challenge (ownership-check.ts, kept for a week) and
// posts it to the registry with the record's on-chain identity. The registry hands back
// a request id; the checker sends the holder one link, /prove/<id>. The holder's browser
// reads the request, proves on chain, and posts the transaction id back. The checker's
// page reads it and checks the chain itself.
//
// The registry is only a mailbox. The checker checks against the challenge and identity
// its own browser kept, never the copy the registry hands back, so the registry can make
// a check fail but never pass. No holder key is sent either way: it would tie the
// holder's account to the record's on-chain identity.
//
// Only someone with the link can answer (round 2). The checker's browser makes a random
// answer token and puts it in the link's fragment, /prove/<id>#t=<token>; browsers never
// send a fragment to a server. The registry gets only the token's SHA-256 and takes an
// answer only with the token, so someone who saw just the id can't fill the answer slots
// with junk.
//
// A record that names its own key (key-binding.ts): the request keeps the record's
// fingerprint and the parts that tie the key to it, and every answer is checked against
// them too. A key that isn't the record's is refused before anything is asked.
// SPDX-License-Identifier: Apache-2.0

import { isObject, isString, isNumber, readJson } from './json';
import { enT, type Translator } from '../i18n/translate';
import { newChallenge } from './chain/challenge-book';
import { KEY_NOT_THIS_RECORDS, keyMatchesRecord, type KeyedRecord } from './key-binding';
import { localStamp } from './time';
import { canonicalUrl } from '../config/network';

const BASE = import.meta.env.VITE_API_BASE ?? '';
const ASKS = 'veilcore.prove-asks.v1';
const WEEK = 7 * 24 * 60 * 60_000;
const HEX64 = /^[0-9a-f]{64}$/;
export const PROVE_ID = /^PR-[0-9A-F]{32}$/;
/** The answer token: 16 random bytes, base64url without padding. */
const TOKEN = /^[A-Za-z0-9_-]{22}$/;

/** How long a transaction the network doesn't know yet is given to appear. */
export const NOT_INDEXED_GRACE_MS = 15 * 60_000;
/** Polling: every 5 seconds for 2 minutes after something new, then every 30 seconds. */
export const POLL_FAST_MS = 5_000;
export const POLL_SLOW_MS = 30_000;
export const POLL_FAST_FOR_MS = 2 * 60_000;

export type ProveAnswer = { readonly txId: string; readonly answeredAt: number };

export type ProveRequest = {
  readonly id: string;
  readonly identity: string;
  readonly challenge: string;
  readonly asker: string;
  readonly createdAt: number;
  readonly expiresAt: number;
  readonly answers: readonly ProveAnswer[];
};

/** What this browser remembers about a request it made. */
export type MyAsk = {
  readonly id: string;
  readonly identity: string;
  readonly challenge: string;
  /** The answer token in the link's fragment, so this browser can show the link again. */
  readonly token?: string;
  readonly recordId?: string;
  readonly anchorTx?: string;
  /**
   * 'license': prove a live license FROM this identity (proveLicense, rule 5), answered at
   * /prove-license/<id>. Absent: prove you hold the identity itself (proveOwnership, rule 8).
   * The registry is the same mailbox for both; only this browser and the link know which.
   */
  readonly kind?: 'license';
  /** The record named this key when it was sealed: what ties the two (key-binding.ts). */
  readonly record?: KeyedRecord;
  /**
   * What the record is about, from its check page, so the answer says "animal" or "strain"
   * where a plant's says "plant". Absent: a plant (and every request made before this).
   */
  readonly subject?: 'animal' | 'strain';
  readonly createdAt: number;
  /** Set once an answer checks out on chain. */
  readonly confirmed?: {
    readonly txId: string;
    readonly at: number;
    readonly anchor?: boolean;
    /** When the key's date stamp went in (block time, ms), when the check learned it. */
    readonly anchoredAt?: number;
  };
  /** Answers that were checked and refused, with the reason. */
  readonly refused?: Readonly<Record<string, string>>;
};

const isRequest = (v: unknown): v is ProveRequest =>
  isObject(v) &&
  isString(v.id) &&
  isString(v.identity) &&
  isString(v.challenge) &&
  isString(v.asker) &&
  isNumber(v.createdAt) &&
  isNumber(v.expiresAt) &&
  Array.isArray(v.answers) &&
  v.answers.every((a) => isObject(a) && isString(a.txId) && isNumber(a.answeredAt));

const errorOf = async (res: Response): Promise<string> => {
  const body = await readJson(res).catch(() => undefined);
  return isObject(body) && isString(body.error) ? body.error : `the registry answered ${res.status}`;
};

const unreachable = 'could not reach the VeilCore registry; check your connection and try again';

// --- this browser's own requests ------------------------------------------------------

const readAsks = (): MyAsk[] => {
  try {
    const raw = localStorage.getItem(ASKS);
    const all = raw ? (JSON.parse(raw) as MyAsk[]) : [];
    return Array.isArray(all) ? all.filter((a) => isObject(a) && isString(a.id)) : [];
  } catch {
    return [];
  }
};
const writeAsks = (all: MyAsk[], now = Date.now()): void => {
  try {
    localStorage.setItem(ASKS, JSON.stringify(all.filter((a) => now - a.createdAt <= WEEK)));
  } catch {
    /* private window: this tab still has it in memory */
  }
};

/** What a request's record is about, for its words: an animal's, a strain's or (absent, or anything else) a plant's. */
export const askSubject = (ask: Pick<MyAsk, 'subject'> | undefined): 'plant' | 'animal' | 'strain' =>
  ask?.subject === 'animal' || ask?.subject === 'strain' ? ask.subject : 'plant';

/** Requests this browser made, newest first. */
export const myAsks = (): MyAsk[] => readAsks().sort((a, b) => b.createdAt - a.createdAt);
export const myAsk = (id: string): MyAsk | undefined => readAsks().find((a) => a.id === id);
export const updateMyAsk = (id: string, change: (a: MyAsk) => MyAsk): MyAsk | undefined => {
  const all = readAsks();
  const i = all.findIndex((a) => a.id === id);
  if (i < 0) return undefined;
  all[i] = change(all[i]);
  writeAsks(all);
  return all[i];
};

// --- the answer token -----------------------------------------------------------------

const base64url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

/** A fresh answer token: 128 random bits. */
export const newAnswerToken = (): string => base64url(crypto.getRandomValues(new Uint8Array(16)));

/** What the registry keeps instead of the token: SHA-256 of the token's text, as hex. */
export const answerTokenHash = async (token: string): Promise<string> => {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
  return Array.from(d, (b) => b.toString(16).padStart(2, '0')).join('');
};

/** The token from a link's fragment (`location.hash`, e.g. "#t=…"); undefined when it has none. */
export const tokenFromHash = (hash: string): string | undefined => {
  const t = new URLSearchParams(hash.replace(/^#/, '')).get('t') ?? '';
  return TOKEN.test(t) ? t : undefined;
};

// --- the checker ----------------------------------------------------------------------

/** Ask the holder of an on-chain identity to prove it. Returns the link to send them. */
export const askToProve = async (input: {
  identity: string;
  asker?: string;
  recordId?: string;
  anchorTx?: string;
  /** For a record that names its key: checked here, before anything is asked. */
  record?: KeyedRecord;
  kind?: 'license';
  /** What the record is about (its check page's subjectKind); a plant when absent. */
  subject?: 'animal' | 'strain';
}): Promise<{ ask: MyAsk; link: string } | { error: string }> => {
  const identity = input.identity.trim().toLowerCase();
  if (!HEX64.test(identity)) return { error: 'this link names no public ID on Midnight to check' };
  if (input.record && !keyMatchesRecord(identity, input.record))
    return { error: KEY_NOT_THIS_RECORDS.charAt(0).toLowerCase() + KEY_NOT_THIS_RECORDS.slice(1) };
  const challenge = newChallenge(Date.now(), { lasting: true });
  const token = newAnswerToken();
  let res: Response;
  try {
    res = await fetch(`${BASE}/prove-requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identity,
        challenge,
        answerTokenHash: await answerTokenHash(token),
        asker: input.asker?.trim() ?? '',
      }),
    });
  } catch {
    return { error: unreachable };
  }
  if (!res.ok) return { error: await errorOf(res) };
  const body = await readJson(res).catch(() => undefined);
  if (!isObject(body) || !isString(body.id) || !PROVE_ID.test(body.id)) {
    return { error: 'unexpected response from the registry' };
  }
  const ask: MyAsk = {
    id: body.id,
    identity,
    challenge,
    token,
    ...(input.recordId ? { recordId: input.recordId } : {}),
    ...(input.anchorTx ? { anchorTx: input.anchorTx } : {}),
    ...(input.record ? { record: input.record } : {}),
    ...(input.kind ? { kind: input.kind } : {}),
    ...(input.subject === 'animal' || input.subject === 'strain' ? { subject: input.subject } : {}),
    createdAt: Date.now(),
  };
  writeAsks([...readAsks(), ask]);
  return { ask, link: proveLink(ask.id, token, input.kind) };
};

/** The holder's link. The token rides in the fragment, which is never sent to a server. */
export const proveLink = (id: string, token?: string, kind?: 'license'): string =>
  canonicalUrl(`/${kind === 'license' ? 'prove-license' : 'prove'}/${id}${token ? `#t=${token}` : ''}`);

// --- both sides -----------------------------------------------------------------------

/** The request as the registry has it; null when it is unknown or expired. */
export const getProveRequest = async (id: string): Promise<ProveRequest | null | { error: string }> => {
  if (!PROVE_ID.test(id)) return null;
  let res: Response;
  try {
    res = await fetch(`${BASE}/prove-requests/${id}`, { cache: 'no-store' });
  } catch {
    return { error: unreachable };
  }
  if (res.status === 404) return null;
  if (!res.ok) return { error: await errorOf(res) };
  const body = await readJson(res).catch(() => undefined);
  if (!isRequest(body) || body.id !== id) return { error: 'unexpected response from the registry' };
  return body;
};

// --- the holder -----------------------------------------------------------------------

/**
 * The hash to post for a transaction named by its hash or its identifier (chain/tx-hash.ts):
 * the registry takes only the 64-hex hash. A hash is returned as it is, without loading or
 * asking anything; an identifier (66 hex, what the sponsor answers with) is looked up.
 */
export const hashToPost = async (
  txId: string,
  hashOf?: (id: string) => Promise<string>,
): Promise<{ hash: string } | { error: string }> => {
  const t = txId.trim().toLowerCase().replace(/^0x/, '');
  if (HEX64.test(t)) return { hash: t };
  if (!/^[0-9a-f]+$/.test(t)) return { error: 'that is not a transaction id' };
  try {
    return { hash: await (hashOf ?? (await import('./chain/tx-hash')).txHashOf)(t) };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
};

/**
 * Send the hash of the holder's proveOwnership (or proveLicense) transaction back to the
 * checker, with the token from the link's fragment (tokenFromHash). An identifier is turned
 * into its hash first (hashToPost).
 */
export const answerProveRequest = async (
  id: string,
  txId: string,
  token: string,
  hashOf?: (id: string) => Promise<string>,
): Promise<{ ok: true } | { error: string }> => {
  if (!TOKEN.test(token)) return { error: 'the link is missing its last part; open the whole link you were sent' };
  const named = await hashToPost(txId, hashOf);
  if ('error' in named) return named;
  const t = named.hash;
  let res: Response;
  try {
    res = await fetch(`${BASE}/prove-requests/${id}/answers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ txId: t, token }),
    });
  } catch {
    return { error: unreachable };
  }
  return res.ok ? { ok: true } : { error: await errorOf(res) };
};

/**
 * A refusal worth trying again: the network or the indexer was not ready. Anything else
 * is a verdict about that answer, except "No such transaction" (notIndexedYet).
 */
export const worthRetrying = (reason: string): boolean =>
  /could not reach|could not read|try again|indexer answered 5|timed? ?out/i.test(reason);

/** The network doesn't know the transaction (yet): fine just after it was sent, not for long. */
export const notIndexedYet = (reason: string): boolean => /No such transaction/i.test(reason);

export const NEVER_APPEARED =
  'The network still has no such transaction, 15 minutes after the answer came in. It may not be real.';

/**
 * When to look again: every 5 seconds for 2 minutes after `since` (the watch started, or
 * a new answer came in), then every 30 seconds. Null once the request has expired.
 */
export const nextPollMs = (since: number, now: number, expiresAt: number): number | null =>
  now >= expiresAt ? null : now - since < POLL_FAST_FOR_MS ? POLL_FAST_MS : POLL_SLOW_MS;

export type AnswerCheck = {
  readonly checkOwnership: (input: {
    txId: string;
    identity: string;
    challenge: string;
    record?: KeyedRecord;
  }) => Promise<{ accepted: boolean; reason: string }>;
  readonly checkAnchor: (txId: string, identity: string) => Promise<boolean | undefined>;
  /** Mark the challenge used by the answer that passed: called only after that is saved. */
  readonly markUsed?: (challenge: string, txId: string) => void;
};

/**
 * Check the answers the registry holds for one of this browser's requests, and return
 * the request as it now stands (also saved). Each answer is checked against the
 * challenge and identity this browser kept, never the registry's copy, so a registry
 * that lies can make a check fail but never pass. Each answer is checked at most once a
 * call (the caller calls once per poll). An answer refused for a passing reason (the
 * indexer not reachable) is left to try again; one the network doesn't know is given 15
 * minutes from when it came in (answeredAt), then refused.
 */
export const checkAnswers = async (
  ask: MyAsk,
  answers: readonly ProveAnswer[],
  check: AnswerCheck,
  clock: () => number = Date.now,
): Promise<MyAsk> => {
  let now = ask;
  if (now.confirmed) {
    check.markUsed?.(ask.challenge, now.confirmed.txId);
    return now;
  }
  const seen = new Set<string>();
  for (const a of answers) {
    const txId = a.txId.trim().toLowerCase().replace(/^0x/, '');
    if (seen.has(txId) || now.refused?.[txId]) continue;
    seen.add(txId);
    const v = await check.checkOwnership({
      txId,
      identity: ask.identity,
      challenge: ask.challenge,
      ...(ask.record ? { record: ask.record } : {}),
    });
    if (v.accepted) {
      const anchor = ask.anchorTx ? await check.checkAnchor(ask.anchorTx, ask.identity) : undefined;
      now = { ...now, confirmed: { txId, at: clock(), ...(anchor === undefined ? {} : { anchor }) } };
      break;
    }
    if (notIndexedYet(v.reason)) {
      if (clock() - a.answeredAt > NOT_INDEXED_GRACE_MS)
        now = { ...now, refused: { ...now.refused, [txId]: NEVER_APPEARED } };
    } else if (!worthRetrying(v.reason)) now = { ...now, refused: { ...now.refused, [txId]: v.reason } };
  }
  if (now !== ask) {
    const result = now;
    updateMyAsk(ask.id, () => result);
  }
  // Only now, with the confirmation saved, is the challenge marked used: a reload or a closed tab
  // before this point leaves the same answer to be checked again, never refused as "used".
  if (now.confirmed) check.markUsed?.(ask.challenge, now.confirmed.txId);
  return now;
};

/**
 * What the key's date stamp shows (round 5): a date for the key, never for the record.
 * The date is shown when the check learned it; otherwise the plain fallback.
 */
export const keyStampWords = (bound: boolean, anchoredAt?: number, tr: Translator = enT): string =>
  anchoredAt
    ? tr.t(bound ? 'app.prove.watch.stampedYour' : 'app.prove.watch.stampedThat', {
        when: localStamp(anchoredAt, tr.locale),
      })
    : tr.t(bound ? 'app.prove.watch.stampedThisEarlier' : 'app.prove.watch.stampedThatEarlier');
