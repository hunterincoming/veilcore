// A real two-party license, between two browsers, without codes copied by hand.
//
// On chain (contract veilcore.compact) a license takes three calls by two people:
//   1. the LICENSEE makes a license secret and, from it, the license commitment against the
//      issuer record's current head; the secret never leaves the licensee's browser;
//   2. the ISSUER sends issueLicense(commitment) from its record: PENDING;
//   3. the LICENSEE sends countersignLicense, proving the secret: ACTIVE.
// The registry's license invites (veilcore-api lineage/license-invites.mjs) carry the
// messages between them: the issuer posts an invite, the licensee answers with the
// commitment, each side posts its transaction id for the other.
//
// The registry is only a mailbox and is never believed. Every transaction id the other side
// posts is read from the network here (verifyIssued, verifyActivated): it must be the right
// call, on VeilCore's contract, leaving this license in the right state. The issuer checks the
// licensee's answer against its OWN current head, read from the chain (headNow), and issues
// only after both people have read each other the same 6-digit code (licenseCode). The registry
// carries the commitment and could otherwise swap in its own, so the code comes from a
// commit-then-reveal exchange: the licensee commits to a hash first, the issuer answers with a
// random nonce, then the licensee reveals. A swapped commitment had to be fixed before the
// issuer's nonce was known, so it can't be steered to the same code (a plain 8-character code
// could: the registry saw the real commitment first and ground its own to match).
// So the registry can stall a license but never make one look live, or slip in a licensee.
//
// Who may write: the issuer's browser makes two random tokens and sends the registry only
// their SHA-256. The ACCEPT token goes in the licensee's link fragment
// (/license-invite/LI-…#t=…), which browsers never send to a server; the ISSUER token stays
// with the issuer's agreement (sealed in its registry set). Knowing an invite id is enough to
// read it, never to write.
//
// The link works once (18 Dec 2026, registry PR 22). The link sits in browser history and in the
// message it came in, so its token can't be the licensee's credential for the later steps. The
// accept also carries `stepTokenHash`, the SHA-256 of a STEP token this browser makes from what
// it already keeps and backs up: SHA-256 over a fixed tag, the invite id and the license secret
// (stepTokenOf). It is never in a link, nothing new is stored, and a backup restored on a new
// phone makes the same token. After that accept the reveal, the activation and the deal channel
// take only the step token. It is sent only when the registry's /health lists
// "invite-step-token-v1"; an invite accepted without it keeps the old rule (the link's token),
// and which one an invite uses is kept with its license (held.step), so a retried accept sends
// exactly what the first did.
// SPDX-License-Identifier: Apache-2.0

import { isObject, isString, isNumber, readJson } from './json';
import { answerTokenHash, base64url, hashToPost, newAnswerToken } from './prove-relay';
import { e2eChain } from './chain/e2e-chain';
import { registryFeature } from './registry-features';
import { appEn } from '../i18n/app/en';

const BASE = import.meta.env.VITE_API_BASE ?? '';
const HEX64 = /^[0-9a-f]{64}$/;
export const INVITE_ID = /^LI-[0-9A-F]{32}$/;
const unreachable = 'could not reach the VeilCore registry; check your connection and try again';

export type LicenseInvite = {
  readonly id: string;
  /** The issuer record's on-chain identity (origin). */
  readonly identity: string;
  /** The issuer's words for the licensee. */
  readonly label: string;
  readonly createdAt: number;
  readonly expiresAt: number;
  /** The licensee's first step: SHA-256 of commitment, issuer record and its nonce. */
  readonly commitHash: string | null;
  readonly acceptedAt: number | null;
  /** The issuer's answer, a random nonce for the code. */
  readonly issuerNonce: string | null;
  /** The licensee's reveal: what it committed to. */
  readonly commitment: string | null;
  readonly issuerRecord: string | null;
  readonly licenseeNonce: string | null;
  readonly issueTx: string | null;
  readonly issuedAt: number | null;
  readonly activateTx: string | null;
  readonly activatedAt: number | null;
};

const hexOrNull = (v: unknown): v is string | null => v === null || (isString(v) && HEX64.test(v));
const numOrNull = (v: unknown): v is number | null => v === null || isNumber(v);

const isInvite = (v: unknown): v is LicenseInvite =>
  isObject(v) &&
  isString(v.id) &&
  INVITE_ID.test(v.id) &&
  isString(v.identity) &&
  HEX64.test(v.identity) &&
  isString(v.label) &&
  isNumber(v.createdAt) &&
  isNumber(v.expiresAt) &&
  hexOrNull(v.commitHash) &&
  hexOrNull(v.issuerNonce) &&
  hexOrNull(v.licenseeNonce) &&
  hexOrNull(v.commitment) &&
  hexOrNull(v.issuerRecord) &&
  numOrNull(v.acceptedAt) &&
  hexOrNull(v.issueTx) &&
  numOrNull(v.issuedAt) &&
  hexOrNull(v.activateTx) &&
  numOrNull(v.activatedAt);

const errorOf = async (res: Response): Promise<string> => {
  const body = await readJson(res).catch(() => undefined);
  return isObject(body) && isString(body.error) ? body.error : `the registry answered ${res.status}`;
};

/** The registry refused the token itself (403): wrong token for this step. */
export class RefusedToken extends Error {}

/** Thrown when the registry says, in a word, that this link was already used to accept (409 `reason: "link-used"`). */
export class LinkUsed extends Error {
  constructor() {
    // The English of app.lic.inv.linkUsed, so a page words it in the visitor's language (error-words.ts).
    super(appEn['app.lic.inv.linkUsed']);
    this.name = 'LinkUsed';
  }
}

const post = async (path: string, body: unknown): Promise<unknown> => {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(unreachable);
  }
  if (!res.ok) {
    const failed = res.status === 409 ? await readJson(res.clone()).catch(() => undefined) : undefined;
    if (isObject(failed) && failed.reason === 'link-used') throw new LinkUsed();
    const why = await errorOf(res);
    throw res.status === 403 ? new RefusedToken(why) : new Error(why);
  }
  return readJson(res);
};

const STEP_TAG = 'veilcore:invite-step-token:v1';

/**
 * The licensee's step token for one invite: SHA-256 over a fixed tag, the invite id (its text)
 * and the license secret (its 32 bytes), cut to the registry's token size (16 bytes, 22 characters
 * of base64url) like the link's own. The same invite and secret always make the same token, so a
 * restored backup (which holds the secret) can finish the license; without the secret nobody can.
 */
export const stepTokenOf = async (inviteId: string, secret: string): Promise<string> => {
  const tag = new TextEncoder().encode(STEP_TAG);
  const id = new TextEncoder().encode(inviteId);
  const key = bytes(secret);
  const all = new Uint8Array(tag.length + id.length + key.length);
  all.set(tag, 0);
  all.set(id, tag.length);
  all.set(key, tag.length + id.length);
  return base64url((await sha256(all)).slice(0, 16));
};

/**
 * The token for the licensee's later steps: its step token when the accept carried one, the link's
 * when it did not (an invite accepted before the registry knew step tokens, `held.step === false`).
 * An invite whose accept was sent before this site kept the choice has no `step` either way: the
 * step token is tried first, and the link's only if the registry says it never heard of one.
 */
const licenseeTokens = async (
  held: { inviteId: string; secret: string; step?: boolean },
  link: string,
): Promise<string[]> =>
  held.step === false
    ? [link]
    : [await stepTokenOf(held.inviteId, held.secret), ...(held.step === undefined ? [link] : [])];

/** A step the licensee takes with its token: the step token first, the link's only for an older invite. */
const licenseeStep = async (
  held: { inviteId: string; secret: string; step?: boolean },
  link: string,
  send: (token: string) => Promise<unknown>,
): Promise<unknown> => {
  const [first, ...rest] = await licenseeTokens(held, link);
  try {
    return await send(first);
  } catch (e) {
    // 403 on the step token of an invite that never had one: the link's token is the credential.
    if (rest.length === 0 || !(e instanceof RefusedToken)) throw e;
    return send(rest[0]);
  }
};

/** What the issuer keeps (with its agreement) to drive one invite. */
export type IssuerInvite = {
  readonly inviteId: string;
  /** The licensee's token, kept so the issuer can show the link again. */
  readonly acceptToken: string;
  /** The issuer's own token: only it can post the issue. */
  readonly issuerToken: string;
};

/**
 * Thrown by createInvite when the invite may or may not have been made: the request went out and
 * no clear answer came back (no connection, a server error, an answer without an id). The
 * registry makes the invite's id, so there is nothing to look up; and it has no way to list or
 * withdraw a holder's invites. A page says so plainly and makes another only when asked: an
 * invite made without its answer can't be opened by anyone (its link never reached this page)
 * and runs out by itself (30 days), but it does hold the label and the record's identity.
 */
export class InviteOutcomeUnknown extends Error {
  constructor() {
    super('The invite may or may not have been made: no clear answer came back from the registry.');
    this.name = 'InviteOutcomeUnknown';
  }
}

const UNSURE_PREFIX = 'veilcore.invite-unsure.v1.';

/**
 * Whether the last link made for this (a license id, or a hand-on of one) may or may not exist:
 * kept in this browser, so a reload still says so and still asks before making another.
 */
export const inviteUnsure = (what: string): boolean => {
  try {
    return localStorage.getItem(UNSURE_PREFIX + what) !== null;
  } catch {
    return false;
  }
};

export const setInviteUnsure = (what: string, unsure: boolean): void => {
  try {
    if (unsure) localStorage.setItem(UNSURE_PREFIX + what, String(Date.now()));
    else localStorage.removeItem(UNSURE_PREFIX + what);
  } catch {
    /* this tab still shows it */
  }
};

/**
 * The issuer invites a licensee to a license on the record with this on-chain identity.
 * Returns what the issuer keeps; the link is inviteLink(...). A refusal (the registry said no:
 * nothing was made) throws its reason; an unclear outcome throws InviteOutcomeUnknown.
 */
export const createInvite = async (identity: string, label: string): Promise<IssuerInvite> => {
  const id = identity.trim().toLowerCase();
  if (!HEX64.test(id)) throw new Error('This record has no public ID on Midnight yet.');
  const acceptToken = newAnswerToken();
  const issuerToken = newAnswerToken();
  const body = JSON.stringify({
    identity: id,
    label: label.trim(),
    acceptTokenHash: await answerTokenHash(acceptToken),
    issuerTokenHash: await answerTokenHash(issuerToken),
  });
  let res: Response;
  try {
    res = await fetch(`${BASE}/license-invites`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
      cache: 'no-store',
    });
  } catch {
    // It may have reached the registry before the connection went.
    throw new InviteOutcomeUnknown();
  }
  // A 4xx is the registry refusing before it made anything; a 5xx may come after.
  if (res.status >= 400 && res.status < 500) throw new Error(await errorOf(res));
  if (!res.ok) throw new InviteOutcomeUnknown();
  const out = await readJson(res).catch(() => undefined);
  if (!isObject(out) || !isString(out.id) || !INVITE_ID.test(out.id)) throw new InviteOutcomeUnknown();
  return { inviteId: out.id, acceptToken, issuerToken };
};

/** The licensee's link: the accept token rides in the fragment, never sent to a server. */
export const invitePath = (inviteId: string, acceptToken: string): string =>
  `/license-invite/${encodeURIComponent(inviteId)}#t=${encodeURIComponent(acceptToken)}`;

/** Read an invite; undefined when it doesn't exist or has expired. */
export const getInvite = async (inviteId: string): Promise<LicenseInvite | undefined> => {
  if (!INVITE_ID.test(inviteId)) return undefined;
  let res: Response;
  try {
    res = await fetch(`${BASE}/license-invites/${encodeURIComponent(inviteId)}`, { cache: 'no-store' });
  } catch {
    throw new Error(unreachable);
  }
  if (res.status === 404) return undefined;
  if (!res.ok) throw new Error(await errorOf(res));
  const v = await readJson(res);
  if (!isInvite(v)) throw new Error('The registry did not answer as expected.');
  // The id it answered for must be the one asked for: a swapped invite would mislead a page.
  if (v.id !== inviteId) throw new Error('The registry did not answer as expected.');
  return v;
};

/** `stepTokenHash` only when the registry lists "invite-step-token-v1" (the caller decides, and keeps the choice). */
export const acceptInvite = (inviteId: string, commitHash: string, token: string, stepTokenHash?: string) =>
  post(`/license-invites/${encodeURIComponent(inviteId)}/accept`, {
    commitHash,
    token,
    ...(stepTokenHash ? { stepTokenHash } : {}),
  });

export const postNonce = (inviteId: string, issuerNonce: string, token: string) =>
  post(`/license-invites/${encodeURIComponent(inviteId)}/nonce`, { issuerNonce, token });

export const postReveal = (
  inviteId: string,
  r: { commitment: string; issuerRecord: string; licenseeNonce: string },
  token: string,
) => post(`/license-invites/${encodeURIComponent(inviteId)}/reveal`, { ...r, token });

const sha256 = async (b: Uint8Array): Promise<Uint8Array> =>
  new Uint8Array(await crypto.subtle.digest('SHA-256', b as BufferSource));

/** What the licensee commits to first: SHA-256 of commitment, issuer record and nonce (raw bytes), hex. */
export const commitHashOf = async (commitment: string, issuerRecord: string, licenseeNonce: string): Promise<string> =>
  [...(await sha256(bytes(`${commitment}${issuerRecord}${licenseeNonce}`)))]
    .map((x) => x.toString(16).padStart(2, '0'))
    .join('');

/**
 * The 6-digit code both people read to each other, e.g. "482 913": from the commitment, the
 * issuer record it names, and both nonces, tagged so it is never any other hash.
 */
export const licenseCode = async (
  commitment: string,
  issuerRecord: string,
  licenseeNonce: string,
  issuerNonce: string,
): Promise<string> => {
  const tag = new TextEncoder().encode('veilcore:license-code:v1');
  const body = bytes(`${commitment}${issuerRecord}${licenseeNonce}${issuerNonce}`);
  const h = await sha256(new Uint8Array([...tag, ...body]));
  const n = ((h[0] << 24) | (h[1] << 16) | (h[2] << 8) | h[3]) >>> 0;
  const six = String(n % 1_000_000).padStart(6, '0');
  return `${six.slice(0, 3)} ${six.slice(3)}`;
};

/** The registry takes a transaction's 64-hex hash only: an identifier is turned into it first. */
const asPosted = async (txId: string, hashOf?: (id: string) => Promise<string>): Promise<string> => {
  const named = await hashToPost(txId, hashOf);
  if ('error' in named) throw new Error(named.error);
  return named.hash;
};

export const postIssued = async (
  inviteId: string,
  txId: string,
  token: string,
  hashOf?: (id: string) => Promise<string>,
) => post(`/license-invites/${encodeURIComponent(inviteId)}/issued`, { txId: await asPosted(txId, hashOf), token });

/** The licensee's activation, with the step token of its license (or the link's, for an older invite). */
export const activateAsLicensee = async (
  inviteId: string,
  txId: string,
  link: string,
  hashOf?: (id: string) => Promise<string>,
): Promise<unknown> => {
  const { heldLicense } = await import('./held-licenses');
  const held = heldLicense(inviteId);
  if (!held) return postActivated(inviteId, txId, link, hashOf);
  return licenseeStep(held, link, (token) => postActivated(inviteId, txId, token, hashOf));
};

export const postActivated = async (
  inviteId: string,
  txId: string,
  token: string,
  hashOf?: (id: string) => Promise<string>,
) => post(`/license-invites/${encodeURIComponent(inviteId)}/activated`, { txId: await asPosted(txId, hashOf), token });

// --- checks on chain -------------------------------------------------------------------

export type ChainVerdict = { readonly ok: boolean; readonly reason: string };

type StateAfter = (
  txId: string,
  entryPoint: string,
) => Promise<{
  licenseStatusOf: { member(k: Uint8Array): boolean; lookup(k: Uint8Array): unknown };
}>;

const bytes = (h: string): Uint8Array => Uint8Array.from(h.match(/../g) ?? [], (b) => parseInt(b, 16));

const defaultStateAfter: StateAfter = async (txId, entryPoint) => {
  const { callState } = await import('../../../api/src/presentation-lookup');
  const { CHAIN_CONTRACT, INDEXER_HTTP } = await import('./chain/config');
  return callState(INDEXER_HTTP ?? '', CHAIN_CONTRACT ?? '', txId, entryPoint);
};

const statusAfter = async (
  txId: string,
  entryPoint: 'issueLicense' | 'countersignLicense',
  commitment: string,
  issuerRecord: string,
  stateAfter: StateAfter,
): Promise<'PENDING' | 'ACTIVE' | 'none'> => {
  const t = txId.trim().toLowerCase().replace(/^0x/, '');
  if (!HEX64.test(t)) throw new Error('That is not a transaction id.');
  const { licenseKeyOf } = await import('./chain/actions');
  const { LicenseState } = await import('../../../contract/src/managed/veilcore/contract/index.js');
  const l = await stateAfter(t, entryPoint);
  const k = bytes(licenseKeyOf(commitment, issuerRecord));
  if (!l.licenseStatusOf.member(k)) return 'none';
  const s = l.licenseStatusOf.lookup(k);
  return s === LicenseState.ACTIVE ? 'ACTIVE' : s === LicenseState.PENDING ? 'PENDING' : 'none';
};

/**
 * The licensee checks the issuer's transaction: a single issueLicense call on VeilCore's
 * contract, after which this license (its commitment, on the issuer's head) exists.
 */
export const verifyIssued = async (
  txId: string,
  commitment: string,
  issuerRecord: string,
  stateAfter: StateAfter = defaultStateAfter,
): Promise<ChainVerdict> => {
  try {
    const s = await statusAfter(txId, 'issueLicense', commitment, issuerRecord, stateAfter);
    return s === 'none'
      ? { ok: false, reason: 'That transaction did not issue this license.' }
      : { ok: true, reason: 'Issued on chain.' };
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : String(e) };
  }
};

/** The issuer checks the licensee's transaction: a single countersignLicense call leaving this license ACTIVE. */
export const verifyActivated = async (
  txId: string,
  commitment: string,
  issuerRecord: string,
  stateAfter: StateAfter = defaultStateAfter,
): Promise<ChainVerdict> => {
  try {
    const s = await statusAfter(txId, 'countersignLicense', commitment, issuerRecord, stateAfter);
    return s === 'ACTIVE'
      ? { ok: true, reason: 'Countersigned on chain: the license is live.' }
      : { ok: false, reason: 'That transaction did not make this license live.' };
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : String(e) };
  }
};

/** The contract's state now, read through this site's indexer. Sends nothing. */
export const latestLedger = async () => {
  const { indexerPublicDataProvider } = await import('@midnight-ntwrk/midnight-js-indexer-public-data-provider');
  const { CHAIN_CONTRACT, INDEXER_HTTP, INDEXER_WS } = await import('./chain/config');
  const { ledger } = await import('../../../contract/src/managed/veilcore/contract/index.js');
  const { fromSerialized } = await import('../../../contract/src/contract-state');
  const read = await indexerPublicDataProvider(
    INDEXER_HTTP ?? '',
    INDEXER_WS ?? '',
    globalThis.WebSocket as never,
  ).queryContractState(CHAIN_CONTRACT ?? '');
  if (!read) throw new Error('VeilCore’s contract was not found on the network. Nothing was sent.');
  // Either ledger's bytes (before or after the network's fork): contract-state.ts.
  return ledger(fromSerialized(read.contractState).data);
};

const hexOf = (b: Uint8Array): string => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');

/**
 * The commitment a record's identity acts from NOW (its head after any rotation), hex. The
 * issuer checks the licensee's answer against this, never against what the registry says:
 * issueLicense files the license under the issuer's own head, so an answer naming any other
 * record could only be activated somewhere else (attack round, 20 Oct).
 */
export const headNow = async (identity: string, read = latestLedger): Promise<string> => {
  const { currentHead } = await import('../../../contract/src/verify');
  return hexOf(currentHead(await read(), bytes(identity)));
};

/** A license's status on chain now: what the issuer reads itself rather than wait on a posted transaction. */
export const licenseStatusNow = async (
  commitment: string,
  issuerRecord: string,
  read = latestLedger,
): Promise<'PENDING' | 'ACTIVE' | 'none'> => {
  // The end-to-end build's stand-in for Midnight (chain/e2e-chain.ts); undefined in every other build.
  const stand = e2eChain()?.status;
  if (stand) return stand(commitment, issuerRecord);
  const { licenseKeyOf } = await import('./chain/actions');
  const { LicenseState } = await import('../../../contract/src/managed/veilcore/contract/index.js');
  const l = await read();
  const k = bytes(licenseKeyOf(commitment, issuerRecord));
  if (!l.licenseStatusOf.member(k)) return 'none';
  const st = l.licenseStatusOf.lookup(k);
  return st === LicenseState.ACTIVE ? 'ACTIVE' : st === LicenseState.PENDING ? 'PENDING' : 'none';
};

/**
 * Whether this accept carries a step token: yes when the registry lists "invite-step-token-v1", no when
 * /health was read and doesn't (an older registry). When /health can't be read nothing is decided: the
 * accept stops with the plain "could not reach" error rather than store the weaker old rule for good.
 */
const stepChoice = async (): Promise<boolean> => {
  const feature = await registryFeature('invite-step-token-v1');
  if (feature === 'unknown') throw new Error(unreachable);
  return feature === 'listed';
};

/**
 * The licensee's accept, with nothing sent before the secret is kept: make the secret here,
 * build the commitment against the issuer's current head (read from the chain), keep both in
 * this browser (held-licenses.ts), then answer the invite. A retried accept reuses the secret
 * already kept for this invite.
 */
export const acceptAsLicensee = async (invite: LicenseInvite, token: string, handOnRecord?: string): Promise<void> => {
  const { heldLicense, keepHeldLicense, newLicenseSecret, updateHeldLicense } = await import('./held-licenses');
  let held = heldLicense(invite.id);
  if (!held) {
    // Asked first, before a secret is made or anything kept: a registry that can't be read stops here.
    const step = await stepChoice();
    const { licenseRequestAgainst, licenseRequestFor } = await import('./chain/actions');
    const secret = newLicenseSecret();
    // A hand-on is built against the record the license was issued from (hand-on.ts).
    const req = handOnRecord
      ? licenseRequestAgainst(bytes(secret), invite.identity, handOnRecord, await latestLedger())
      : licenseRequestFor(bytes(secret), invite.identity, await latestLedger());
    // This side's key for the deal: its public half is the nonce the code is made with.
    const { newPartyKey } = await import('./deal');
    const party = newPartyKey();
    held = keepHeldLicense({
      inviteId: invite.id,
      secret,
      commitment: req.commitment,
      identity: invite.identity,
      issuerRecord: req.issuerRecord,
      licenseeNonce: party.public,
      partySecret: party.secret,
      label: invite.label,
      acceptedAt: Date.now(),
      // Kept with the license before anything is sent (see below).
      step,
      ...(handOnRecord ? { handOn: true } : {}),
    });
  }
  // Whether this accept carries a step token is decided once and kept with the license, so a retry
  // (a lost reply, a reload) sends exactly the same hashes. A license kept before this site knew
  // step tokens, whose accept the registry already has, keeps the old rule.
  if (held.step === undefined) {
    const step = invite.commitHash ? false : await stepChoice();
    held = updateHeldLicense(invite.id, (h) => ({ ...h, step })) ?? { ...held, step };
  }
  await acceptInvite(
    invite.id,
    await commitHashOf(held.commitment, held.issuerRecord, held.licenseeNonce),
    token,
    held.step ? await answerTokenHash(await stepTokenOf(held.inviteId, held.secret)) : undefined,
  );
};

/**
 * The licensee's reveal, once the issuer has answered with its nonce. The first nonce this
 * browser sees is kept and is the one the code is made with: a mailbox that later showed
 * another could only make the codes differ.
 */
export const revealAsLicensee = async (invite: LicenseInvite, token: string): Promise<void> => {
  const { heldLicense, updateHeldLicense } = await import('./held-licenses');
  const held = heldLicense(invite.id);
  if (!held || !invite.issuerNonce) return;
  if (!held.issuerNonce) updateHeldLicense(invite.id, (h) => ({ ...h, issuerNonce: invite.issuerNonce! }));
  await licenseeStep(held, token, (t) =>
    postReveal(
      invite.id,
      { commitment: held.commitment, issuerRecord: held.issuerRecord, licenseeNonce: held.licenseeNonce },
      t,
    ),
  );
};

/**
 * The commitment a live license is proposed to move to (proposeTransfer), read from the chain
 * now, hex; undefined when no move is proposed. What the issuer checks before approving.
 */
export const pendingTransferNow = async (
  commitment: string,
  issuerRecord: string,
  read = latestLedger,
): Promise<string | undefined> => {
  const { licenseKeyOf } = await import('./chain/actions');
  const l = await read();
  const k = bytes(licenseKeyOf(commitment, issuerRecord));
  return l.pendingTransferOf.member(k) ? hexOf(l.pendingTransferOf.lookup(k)) : undefined;
};

/**
 * A hand-on link (hand-on.ts): the invite link, plus the issuing record the new holder's
 * commitment must be built against (the license's own, not the issuer's head now: a moved
 * license keeps its key in the contract). In the fragment, so it never reaches a server.
 */
export const handOnPath = (inviteId: string, acceptToken: string, issuerRecord: string): string =>
  `${invitePath(inviteId, acceptToken)}&h=${encodeURIComponent(issuerRecord)}`;

/** The issuing record a hand-on link names, if it is one. */
export const handOnRecordFromHash = (hash: string): string | undefined => {
  const m = /[#&]h=([0-9a-f]{64})(?:&|$)/.exec(hash);
  return m ? m[1] : undefined;
};
