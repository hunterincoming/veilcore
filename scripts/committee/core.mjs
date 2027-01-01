// The maintenance committee: three keys, any two of which must sign a change to the
// main contract. Pure functions only: nothing here reads a network, a file or a key store.
//
// The third key may be a SPARE IN TWO PARTS (docs/maintenance-committee.md, "The spare key in
// two parts"): each founder makes one part as an ordinary key on his own computer, and the
// spare's public key is the sum of the two parts' public keys. Nobody holds the spare whole
// when it is made. See "The spare key in two parts" below.
//
// LEDGER 9. Midnight's mainnet moved to Ledger 9 on 6 November 2026, and what a holder signs
// changed with it: the bytes of the same update differ between Ledger 8 and Ledger 9
// ("midnight:contract-update:" became "midnight:contract-maintenance-update-..."), so a
// signature made with ledger-v8 is not valid on a Ledger 9 network. Everything here (building,
// signing, combining, checking) therefore uses Ledger 9 types, from @midnightntwrk/ledger-v9
// 1.0.2 (ledger 9.1.0.2; the key-removal fee fix has been in since 1.0.1). It is installed under
// the name `ledger-v9-committee`, at the same version as the plain name midnight-js 5.0.1 and the
// wallet use, so there is one version of Ledger 9 in this repository; the separate name keeps
// this tool's imports fixed if the two ever have to differ again.
// Keys did not change: a key made before the upgrade is the same key after it. Replacing the
// authority of a contract built with compactc 0.31 needs no recompile: the ledger checks the
// counter and the signatures, nothing about the compiler (the rehearsal in
// docs/committee-rehearsal.md, and committee.test.mjs).
//
// How Midnight's ledger treats a contract's maintenance authority, checked against the real
// ledger code in committee.test.mjs:
//
//  - The authority is ContractMaintenanceAuthority(committee, threshold, counter): a list of
//    public keys, how many of them must sign, and a replay counter.
//  - A change is a MaintenanceUpdate(address, [instructions], counter). Each signature is
//    [index into the CURRENT committee, signData(key, update.dataToSign)]. dataToSign covers
//    the address, the instructions and the counter, nothing else, so holders can sign on
//    separate machines at different times and one person adds the signatures and sends it.
//    Signatures must be for different members: the same index twice is refused.
//  - The update must carry the authority's current counter. Every update raises the counter
//    by one, so a signed update that has been used, or overtaken, can never be used again.
//  - Replacing the authority: the new authority's counter must be exactly current + 1.
//  - The ledger does NOT refuse a committee with the same key twice, or a threshold of 0
//    (which lets anyone change the contract with no signature at all), and a threshold of
//    2^32 silently becomes 0. This file refuses all three before anything is signed.
//
// midnight-js cannot build any of this (replaceAuthority takes one key and always installs a
// one-key committee with threshold 1, and midnight-js 5 refuses to maintain a pre-upgrade
// contract on a Ledger 9 network at all: a rule of the library, not of the chain), so the
// update is built here from the ledger's own types.
// SPDX-License-Identifier: Apache-2.0

import { createHash } from 'node:crypto';
import {
  ContractMaintenanceAuthority,
  ContractOperationVersion,
  ContractOperationVersionedVerifierKey,
  MaintenanceUpdate,
  ReplaceAuthority,
  VerifierKeyInsert,
  VerifierKeyRemove,
  signData,
  signatureVerifyingKey,
  verifySignature,
} from 'ledger-v9-committee';

/** VeilCore's committee: three keys, two signatures. Anything else is refused. */
export const COMMITTEE_SIZE = 3;
export const COMMITTEE_THRESHOLD = 2;

export const KEY_CARD_FORMAT = 'veilcore-committee-key/v1';
// v2: Ledger 9. A v1 request or signature was made with Ledger 8 types and can never be used
// on a Ledger 9 network; both are refused by name, and a Ledger 8 signature copied into a v2
// file does not verify.
export const REQUEST_FORMAT = 'veilcore-maintenance-request/v2';
export const SIGNATURE_FORMAT = 'veilcore-maintenance-signature/v2';
/** A new holder's signature over a change's check code, made before the change is sent. */
export const CONFIRMATION_FORMAT = 'veilcore-committee-confirmation/v1';
// v2: holds its creation time and the request it checked (bboard-cli/src/launcher/committee.ts).
export const DRY_RUN_FORMAT = 'veilcore-maintenance-dry-run/v2';
/** A dry-run record older than this is refused: make a new dry run. */
export const DRY_RUN_MAX_AGE_MS = 24 * 60 * 60 * 1000;
/** The third key as a spare in two parts: the two part cards and the sum of their public keys. */
export const SPARE_CARD_FORMAT = 'veilcore-committee-spare-key/v1';
/** One part's signature over a change's check code, in place of half of the spare's confirmation. */
export const PART_CONFIRMATION_FORMAT = 'veilcore-committee-part-confirmation/v1';
const LEDGER8_REQUEST_FORMAT = 'veilcore-maintenance-request/v1';
const LEDGER8_SIGNATURE_FORMAT = 'veilcore-maintenance-signature/v1';

export const NETWORKS = ['mainnet', 'preprod', 'preview', 'undeployed'];

const HEX64 = /^[0-9a-f]{64}$/;
const HOLDER = /^[a-z0-9][a-z0-9-]{0,31}$/;
/** Every practice card's holder name starts with this, and no real card's does. */
export const PRACTICE_PREFIX = 'practice-';
/** The one holder name a two-part spare card has (a practice one: "practice-spare"). */
export const SPARE_HOLDER = 'spare';
/** Every part card's holder name starts with this (a practice one: "practice-spare-part-"). */
export const PART_PREFIX = 'spare-part-';
const CIRCUIT = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;

const sha256Hex = (bytes) => createHash('sha256').update(bytes).digest('hex');

/**
 * The verifier-key slot (ContractOperationVersion) a key goes in. It follows the compiler a
 * contract was built with: v1 (compactc 0.31, ZKIR v2) is 'v3'; contract v2 (compactc 0.36,
 * ZKIR v3) is 'v4' (docs/contract-v2.md 1.2). A key in the wrong slot is never used, so
 * the slot is checked against the contract's own (the request's current.keySlot).
 */
export const KEY_SLOTS = ['v3', 'v4'];

/**
 * The slot one key action uses, checked against the contract's. An action that names no slot
 * is 'v3', so every request made before the slot existed rebuilds to the same bytes. A
 * contract whose slot is not stated is taken to be 'v3' (v1): 'v4' must be asked for.
 * @returns {{ slot: 'v3' | 'v4' } | { problem: string }}
 */
export const keySlotFor = (action, current) => {
  const slot = action.keySlot ?? 'v3';
  const contractSlot = current.keySlot ?? 'v3';
  if (!KEY_SLOTS.includes(slot)) return { problem: `Unknown key slot "${String(slot)}": it is v3 or v4.` };
  if (!KEY_SLOTS.includes(contractSlot))
    return { problem: `The request says the contract's keys are in an unknown slot "${String(contractSlot)}".` };
  if (slot !== contractSlot)
    return {
      problem:
        `This contract's keys are in slot ${contractSlot.toUpperCase()}, but the key action for ` +
        `"${String(action.circuit)}" uses ${slot.toUpperCase()}. A key in the wrong slot is never used. Do not sign.`,
    };
  return { slot };
};

/**
 * The slot a verifier key's own bytes are for, from their header: compactc 0.31 keys say
 * "midnight:verifier-key[v6]:" (slot v3), 0.36 keys "midnight:verifier-key[v7]:" (slot v4).
 * The ledger refuses a key in the other slot; this finds it before anyone signs.
 * @returns {'v3' | 'v4' | undefined} undefined when the header is not one of these
 */
export const slotOfKeyBytes = (vk) => {
  const m = /^midnight:verifier-key\[v(\d+)\]:/.exec(Buffer.from(vk.slice(0, 40)).toString('latin1'));
  return m?.[1] === '6' ? 'v3' : m?.[1] === '7' ? 'v4' : undefined;
};
const toHex = (bytes) => Buffer.from(bytes).toString('hex');
const fromHex = (hex) => new Uint8Array(Buffer.from(hex, 'hex'));

/** Ledger 9 holds a key or a signature as { tag, value }; VeilCore's keys are all Schnorr keys. */
const tagged = (hex) => ({ tag: 'schnorr', value: hex });

/** A key as people copy it: spaces, dashes and case do not matter. */
export const cleanHex = (text) =>
  String(text ?? '')
    .replace(/[\s-]/g, '')
    .toLowerCase();

/** A committee key as plain hex, from Ledger 9's { tag, value } or from hex. Only Schnorr keys. */
export const bareKey = (k) => {
  if (typeof k === 'string') return cleanHex(k);
  if (k?.tag === 'schnorr' && typeof k.value === 'string') return cleanHex(k.value);
  throw new Error("The contract's maintenance committee holds a key that is not a Schnorr key; refused.");
};

/** A public key shown for checking by eye or out loud: the first and last 8 characters. */
export const fingerprint = (publicKey) => `${publicKey.slice(0, 8)}…${publicKey.slice(-8)}`;

/** 64 hex characters in groups of 8, easier to copy onto paper and to read back. */
export const groupHex = (hex) => (hex.match(/.{1,8}/g) ?? []).join(' ');

/**
 * A signing key typed or read back: 64 hex characters that the ledger accepts as a key.
 * @returns {{ value: string, publicKey: string } | { problem: string }}
 */
export const parseSigningKey = (text) => {
  const raw = String(text ?? '').trim();
  if (/^0x/i.test(raw)) return { problem: 'Leave out the 0x at the start: type only the 64 characters.' };
  const t = cleanHex(raw);
  if (!HEX64.test(t)) return { problem: `That is ${t.length} characters; a key is exactly 64, each 0-9 or a-f.` };
  try {
    return { value: t, publicKey: signatureVerifyingKey(tagged(t)).value };
  } catch {
    return { problem: 'Those 64 characters are not a valid signing key. Check the copy for a typo.' };
  }
};

/**
 * A public (verifying) key: 64 hex characters the ledger accepts.
 * @returns {{ value: string } | { problem: string }}
 */
export const parsePublicKey = (text) => {
  const t = cleanHex(text);
  if (!HEX64.test(t))
    return { problem: `That is ${t.length} characters; a public key is exactly 64, each 0-9 or a-f.` };
  try {
    new ContractMaintenanceAuthority([tagged(t)], 1, 0n);
    return { value: t };
  } catch {
    return { problem: 'Those 64 characters are not a valid public key. Check the copy for a typo.' };
  }
};

/* **********************************************************************
 * Key cards: a holder's public key, with proof the holder's stored copy can sign.
 *
 * The card is public. Its proof is a signature over a VeilCore-only message naming the
 * holder and the key (it starts "veilcore:", and every maintenance update the ledger signs
 * starts "midnight:contract-", so the two can never be confused). A card made before the
 * Ledger 9 upgrade is still valid: the key and this message did not change. The proof shows the
 * key was copied correctly before it is given any power: a committee member whose paper copy
 * has a typo is a lost key, and with two lost keys the contract can never be maintained.
 * It does not show WHO made the card: confirm each public key with its holder in person or
 * on a call (the fingerprint, out loud), never only by message.
 *
 * PRACTICE CARDS. A card made for a rehearsal is marked three ways, and all three must agree:
 * `practice: true` in the card, a holder name that starts "practice-", and a proof made over a
 * different message (it says "practice"). So the mark cannot be taken off: a practice card with
 * `practice` removed, or renamed, no longer proves its key. Every mainnet path refuses a
 * practice card (rebuildRequest below), because a rehearsal ends by deleting its keys.
 */

export const possessionMessage = (holder, publicKey, practice = false) =>
  new TextEncoder().encode(`veilcore:committee-key:v1${practice ? ':practice' : ''}\n${holder}\n${publicKey}`);

/** Why this holder name does not fit this kind of card, or null. */
const holderNameProblem = (holder, practice) => {
  if (practice && !holder.startsWith(PRACTICE_PREFIX))
    return `A practice card's holder name must start with "${PRACTICE_PREFIX}" (like "${PRACTICE_PREFIX}mako").`;
  if (!practice && holder.startsWith(PRACTICE_PREFIX))
    return `A holder name that starts with "${PRACTICE_PREFIX}" is for practice cards only (keygen --practice).`;
  // "spare" is the name of the two-part spare's own card, which has no key of its own. A one-key
  // card under that name would read as the split spare while being one person's whole key.
  if (holder === SPARE_HOLDER || holder === PRACTICE_PREFIX + SPARE_HOLDER)
    return `"${holder}" is the name of a spare in two parts, which is built from two part cards (spare-card), never a key of its own. Choose another name.`;
  return null;
};

/** A new card for `holder`, signed by `signingKey`. `practice`: a rehearsal card (see above). */
export const makeKeyCard = (holder, signingKey, createdAt = new Date().toISOString(), { practice = false } = {}) => {
  if (!HOLDER.test(holder))
    throw new Error('The holder name must be 1-32 characters: small letters, digits and dashes (like "mako").');
  if (practice !== true && practice !== false) throw new Error('practice must be true or false.');
  const name = holderNameProblem(holder, practice);
  if (name !== null) throw new Error(name);
  const k = parseSigningKey(signingKey);
  if ('problem' in k) throw new Error(k.problem);
  return {
    format: KEY_CARD_FORMAT,
    holder,
    ...(practice ? { practice: true } : {}),
    publicKey: k.publicKey,
    fingerprint: fingerprint(k.publicKey),
    possessionProof: signData(tagged(k.value), possessionMessage(holder, k.publicKey, practice)).value,
    createdAt,
  };
};

/** Is this a practice card? (Only meaningful for a card that passed checkKeyCard.) */
export const isPracticeCard = (card) => card?.practice === true;

/**
 * A card checked: the right format, a valid key, and a proof made by that key.
 * @returns {{ ok: true, holder: string, publicKey: string, practice: boolean } | { ok: false, problem: string }}
 */
export const checkKeyCard = (card) => {
  if (card !== null && typeof card === 'object' && card.format === SPARE_CARD_FORMAT) return checkSpareCard(card);
  return checkSingleCard(card);
};

/** A one-key card (KEY_CARD_FORMAT) checked. A spare's two parts are each one of these. */
const checkSingleCard = (card) => {
  const who = typeof card?.holder === 'string' ? `"${card.holder}"` : 'this card';
  if (card === null || typeof card !== 'object' || card.format !== KEY_CARD_FORMAT)
    return { ok: false, problem: `${who} is not a VeilCore committee key card (${KEY_CARD_FORMAT}).` };
  if (typeof card.holder !== 'string' || !HOLDER.test(card.holder))
    return { ok: false, problem: `${who}: the holder name is missing or not small letters, digits and dashes.` };
  if (card.practice !== undefined && card.practice !== true)
    return { ok: false, problem: `${who}: "practice" must be true or left out.` };
  const practice = card.practice === true;
  const name = holderNameProblem(card.holder, practice);
  if (name !== null) return { ok: false, problem: `${who}: ${name}` };
  const pk = parsePublicKey(card.publicKey);
  if ('problem' in pk) return { ok: false, problem: `${who}: ${pk.problem}` };
  if (pk.value !== card.publicKey)
    return { ok: false, problem: `${who}: the public key must be written in small letters, no spaces.` };
  let proved = false;
  try {
    proved = verifySignature(
      tagged(pk.value),
      possessionMessage(card.holder, pk.value, practice),
      tagged(String(card.possessionProof ?? '')),
    );
  } catch {
    proved = false;
  }
  if (!proved)
    return {
      ok: false,
      problem:
        `${who}: the proof does not match the key. The card was edited (its key, its holder name or its ` +
        'practice mark), or made for another holder name.',
    };
  // The proof does not cover the card's own fingerprint text, which is what a founder may read by
  // eye on the call. A swapped key with the old fingerprint left in place must not pass.
  if (card.fingerprint !== fingerprint(pk.value))
    return {
      ok: false,
      problem: `${who}: the fingerprint written on the card is not its key's (${fingerprint(pk.value)}). The card was edited.`,
    };
  return { ok: true, holder: card.holder, publicKey: pk.value, practice };
};

export const PRACTICE_ON_MAINNET =
  'is a PRACTICE card, made for a rehearsal. Practice keys are thrown away, so a practice card is never ' +
  'accepted on mainnet. Each holder makes a real key (keygen without --practice).';

/** Does this signing key belong to this card? (Checking a stored copy against the card.) */
export const keyMatchesCard = (signingKey, card) => {
  const k = parseSigningKey(signingKey);
  return !('problem' in k) && k.publicKey === card.publicKey;
};

/* **********************************************************************
 * The spare key in two parts.
 *
 * The third committee key may be a spare that no one person holds. Each founder makes ONE PART
 * on his own computer, as an ordinary key with an ordinary card (keygen), named
 * "spare-part-<name>". The spare's public key is the SUM of the two parts' public keys, worked
 * out from the two public cards by anyone. The spare's signing key is the sum of the two
 * parts' signing keys, and nobody does that sum until a recovery, so the spare does not exist
 * in one piece when it is made.
 *
 * Why adding is safe here, and what makes it so:
 *  - A committee key is a BIP-340 Schnorr key on secp256k1: 32 bytes that are the secret number,
 *    and a public key that is the x coordinate of secret x G. Adding two secrets gives the key
 *    whose public point is the sum of the two public points (the basis of MuSig and FROST).
 *  - The one known attack on adding keys is a holder who picks his part AFTER seeing the
 *    other's, so that the sum is a key he knows alone. Every part card carries a proof that its
 *    maker can sign with that very part (the possession proof), which that attack cannot make.
 *    So a spare card is only valid with both part cards inside it, each proof checked.
 *  - One part alone says nothing about the spare: the other part is a full, independent
 *    256-bit secret. (Halving one key is NOT the same thing and is unsafe; this is not that.)
 *
 * What is added here is PUBLIC keys only (sumPublicKeys): plain whole-number arithmetic on two
 * numbers anyone may see. The two secrets are only ever added and subtracted modulo the group
 * order (combineParts), and the ledger's own code turns each candidate into its public key;
 * no secret goes through curve arithmetic written here. The result is checked against the
 * spare's public key, and against the ledger in committee.test.mjs.
 *
 * A part is marked by its holder name, which its proof covers: a part card cannot pass for a
 * committee member's own card, and a member's card cannot pass for a part.
 */

// secp256k1: the field prime and the group order (SEC 2, section 2.4.1).
const FIELD_P = (1n << 256n) - (1n << 32n) - 977n;
const GROUP_N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const modP = (a) => ((a % FIELD_P) + FIELD_P) % FIELD_P;
const powP = (base, exp) => {
  let r = 1n;
  let b = modP(base);
  for (let e = exp; e > 0n; e >>= 1n) {
    if (e & 1n) r = (r * b) % FIELD_P;
    b = (b * b) % FIELD_P;
  }
  return r;
};

/** The point with this x and an even y (BIP-340 lift_x), or null when x is on no point. */
const liftX = (hex) => {
  const x = BigInt(`0x${hex}`);
  if (x >= FIELD_P) return null;
  const c = modP(x * x * x + 7n);
  const y = powP(c, (FIELD_P + 1n) / 4n);
  if ((y * y) % FIELD_P !== c) return null;
  return { x, y: y & 1n ? FIELD_P - y : y };
};

/**
 * The public key that is the sum of two public keys (each as its even-y point). Public data
 * only. Two keys with the same x are refused: their sum is a doubling or nothing at all, and a
 * spare whose two parts are one key protects nothing.
 * @returns {{ value: string } | { problem: string }}
 */
export const sumPublicKeys = (a, b) => {
  const pa = parsePublicKey(a);
  if ('problem' in pa) return pa;
  const pb = parsePublicKey(b);
  if ('problem' in pb) return pb;
  if (pa.value === pb.value) return { problem: 'The two parts are the same key. Each founder makes his own part.' };
  const A = liftX(pa.value);
  const B = liftX(pb.value);
  if (A === null || B === null) return { problem: 'A part is not a valid public key.' };
  // Different x, so the line through the two points is never vertical.
  const slope = modP((B.y - A.y) * powP(B.x - A.x, FIELD_P - 2n));
  const x = modP(slope * slope - A.x - B.x);
  const sum = parsePublicKey(x.toString(16).padStart(64, '0'));
  if ('problem' in sum) return { problem: 'The two parts do not add up to a valid public key. Make new parts.' };
  return sum;
};

/**
 * The spare's signing key from its two parts' signing keys, or null when they are not the two
 * parts of `sparePublicKey`. A public key is only the x coordinate, so each part's secret counts
 * as itself or as its negative; the spare is therefore (a + b) or (a - b) modulo the group
 * order, and exactly one of the two has the spare's public key. The ledger's code does that
 * check. The result is a secret: callers sign with it and drop it; it is never returned to a
 * person, written or shown.
 */
const combineParts = (keyA, keyB, sparePublicKey) => {
  const a = BigInt(`0x${keyA}`);
  const b = BigInt(`0x${keyB}`);
  for (const sum of [(a + b) % GROUP_N, (((a - b) % GROUP_N) + GROUP_N) % GROUP_N]) {
    if (sum === 0n) continue;
    const k = parseSigningKey(sum.toString(16).padStart(64, '0'));
    if ('value' in k && k.publicKey === sparePublicKey) return k.value;
  }
  return null;
};

const partPrefix = (practice) => `${practice ? PRACTICE_PREFIX : ''}${PART_PREFIX}`;
const spareHolder = (practice) => `${practice ? PRACTICE_PREFIX : ''}${SPARE_HOLDER}`;

/** Is this holder name a part's ("spare-part-...", or the practice form)? */
export const isPartHolder = (holder) =>
  typeof holder === 'string' && (holder.startsWith(PART_PREFIX) || holder.startsWith(PRACTICE_PREFIX + PART_PREFIX));

/** Is this holder name the spare's own ("spare" or "practice-spare")? */
export const isSpareHolder = (holder) => holder === SPARE_HOLDER || holder === PRACTICE_PREFIX + SPARE_HOLDER;

/** Is this a two-part spare card? (Only meaningful for a card that passed checkKeyCard.) */
export const isSpareCard = (card) => card !== null && typeof card === 'object' && card.format === SPARE_CARD_FORMAT;

const SPARE_CARD_FIELDS = ['format', 'holder', 'practice', 'publicKey', 'fingerprint', 'parts', 'createdAt'];

/**
 * A two-part spare card checked. Nothing in it is trusted: both part cards are checked as key
 * cards (format, key, proof of possession), and the spare's public key is worked out again from
 * them and compared. So a card with one part swapped, a part's proof missing, or a public key
 * that is not the sum is refused.
 * @returns {{ ok: true, holder: string, publicKey: string, practice: boolean,
 *   parts: { holder: string, publicKey: string }[] } | { ok: false, problem: string }}
 */
export const checkSpareCard = (card) => {
  const bad = (problem) => ({ ok: false, problem: `The spare key card: ${problem}` });
  if (!isSpareCard(card)) return bad(`it is not a VeilCore two-part spare key card (${SPARE_CARD_FORMAT}).`);
  const extra = Object.keys(card).filter((k) => !SPARE_CARD_FIELDS.includes(k));
  if (extra.length > 0) return bad(`it has a field this tool does not know ("${extra[0]}"). Build it again with spare-card.`);
  if (card.practice !== undefined && card.practice !== true) return bad('"practice" must be true or left out.');
  const practice = card.practice === true;
  if (card.holder !== spareHolder(practice))
    return bad(`its holder name must be "${spareHolder(practice)}"${practice ? ' (a practice spare)' : ''}.`);
  if (!Array.isArray(card.parts) || card.parts.length !== 2)
    return bad('it must hold exactly two part cards, one from each founder.');
  const parts = [];
  for (const part of card.parts) {
    if (isSpareCard(part)) return bad('a part must be a one-key card, not another spare.');
    const c = checkSingleCard(part);
    if (!c.ok) return bad(`a part is not valid. ${c.problem}`);
    if (c.practice !== practice)
      return bad(
        `"${c.holder}" is a ${c.practice ? 'practice' : 'real'} part and the spare is ${practice ? 'practice' : 'real'}. ` +
          'Both parts and the spare must be the same kind.',
      );
    if (!c.holder.startsWith(partPrefix(practice)) || c.holder.length === partPrefix(practice).length)
      return bad(
        `"${c.holder}" is not a part: a part's holder name starts with "${partPrefix(practice)}" ` +
          `(keygen${practice ? ' --practice' : ''} --holder ${partPrefix(practice)}NAME). A committee member's own key is never a part.`,
      );
    parts.push({ holder: c.holder, publicKey: c.publicKey });
  }
  if (parts[0].holder === parts[1].holder) return bad(`both parts name the same holder ("${parts[0].holder}").`);
  const sum = sumPublicKeys(parts[0].publicKey, parts[1].publicKey);
  if ('problem' in sum) return bad(sum.problem);
  if (card.publicKey !== sum.value)
    return bad(
      'its public key is not the sum of its two parts. The card was edited, or a part was swapped. Build it again ' +
        'from the two part cards (spare-card).',
    );
  if (card.fingerprint !== fingerprint(sum.value)) return bad('its fingerprint is not its public key\'s. The card was edited.');
  return { ok: true, holder: card.holder, publicKey: sum.value, practice, parts };
};

/**
 * The spare's card, from the two founders' part cards. Public data only: no key is asked for.
 * The parts are kept in the order of their holder names, so both founders build the same file.
 */
export const makeSpareCard = (partCardA, partCardB, createdAt = new Date().toISOString()) => {
  for (const part of [partCardA, partCardB]) {
    if (isSpareCard(part)) throw new Error('A part must be a one-key card made with keygen, not a spare card.');
    const c = checkSingleCard(part);
    if (!c.ok) throw new Error(c.problem);
  }
  const practice = isPracticeCard(partCardA);
  const parts = [partCardA, partCardB].sort((x, y) => (x.holder < y.holder ? -1 : x.holder > y.holder ? 1 : 0));
  const sum = sumPublicKeys(parts[0].publicKey, parts[1].publicKey);
  if ('problem' in sum) throw new Error(sum.problem);
  const card = {
    format: SPARE_CARD_FORMAT,
    holder: spareHolder(practice),
    ...(practice ? { practice: true } : {}),
    publicKey: sum.value,
    fingerprint: fingerprint(sum.value),
    parts,
    createdAt,
  };
  const c = checkSpareCard(card);
  if (!c.ok) throw new Error(c.problem);
  return card;
};

/** Which part of this (checked) spare card a signing key is: 0, 1, or -1 for neither. */
export const partIndexOf = (signingKey, spareCard) => {
  const k = parseSigningKey(signingKey);
  if ('problem' in k || !isSpareCard(spareCard) || !Array.isArray(spareCard.parts)) return -1;
  return spareCard.parts.findIndex((p) => p?.publicKey === k.publicKey);
};

/** For a person reading a change: a spare says it is in two parts, and whose. Empty for a one-key card. */
const partsNote = (card) =>
  isSpareCard(card)
    ? `, in two parts: ${card.parts.map((p) => `${p.holder} (${fingerprint(p.publicKey)})`).join(' + ')}`
    : '';

/* **********************************************************************
 * The committee.
 */

/**
 * Problems with a proposed committee, in plain words; empty when it is acceptable.
 * `forbid`: public keys that must not be members (the current single key: both founders
 * hold copies of it, so as a member it would give one of them two votes).
 */
export const committeeProblems = (cards, threshold, { forbid = [] } = {}) => {
  const problems = [];
  if (!Array.isArray(cards)) return ['The committee must be a list of key cards.'];
  if (cards.length !== COMMITTEE_SIZE)
    problems.push(`The committee must have exactly ${COMMITTEE_SIZE} keys; this one has ${cards.length}.`);
  if (threshold !== COMMITTEE_THRESHOLD)
    problems.push(`The threshold must be exactly ${COMMITTEE_THRESHOLD} signatures; this one is ${threshold}.`);
  const keys = [];
  const holders = [];
  // A spare in two parts: its part keys, which must be nobody's own key and no other spare's part.
  const partKeys = [];
  let spares = 0;
  for (const [place, card] of cards.entries()) {
    const c = checkKeyCard(card);
    if (!c.ok) {
      problems.push(c.problem);
      continue;
    }
    if (c.parts !== undefined) {
      spares++;
      if (spares > 1) problems.push('Only one of the three keys may be a spare in two parts.');
      else if (place !== COMMITTEE_SIZE - 1)
        problems.push(
          `The spare in two parts must be the third key (it is key ${place + 1} here): each founder's own key comes first.`,
        );
      for (const part of c.parts) {
        if (forbid.map(cleanHex).includes(part.publicKey))
          problems.push(
            `"${part.holder}" is the contract's current maintenance key (${fingerprint(part.publicKey)}). It cannot ` +
              'be a part of the spare. Make a new part.',
          );
        partKeys.push(part);
      }
    } else if (isPartHolder(c.holder))
      problems.push(
        `"${c.holder}" (${fingerprint(c.publicKey)}) is one part of a spare key, not a key of its own. Give the ` +
          "spare's card (spare-card), which holds both parts.",
      );
    if (keys.includes(c.publicKey))
      problems.push(
        `The same public key appears twice (${fingerprint(c.publicKey)}): one holder would have two votes.`,
      );
    if (holders.includes(c.holder)) problems.push(`Two cards name the same holder ("${c.holder}").`);
    if (forbid.map(cleanHex).includes(c.publicKey))
      problems.push(
        `"${c.holder}" is the contract's current maintenance key (${fingerprint(c.publicKey)}). Both founders hold ` +
          'paper copies of it, so it cannot be a committee member. Make a new key.',
      );
    keys.push(c.publicKey);
    holders.push(c.holder);
  }
  for (const part of partKeys)
    if (keys.includes(part.publicKey))
      problems.push(
        `"${part.holder}" (${fingerprint(part.publicKey)}) is also one of the three keys. A part of the spare must ` +
          "be a key of its own, never a founder's own key: losing one would lose both.",
      );
  return problems;
};

/** The ledger's authority as plain data (committee as hex strings, counter as a bigint). */
export const authorityView = (a) => ({
  committee: [...a.committee].map(bareKey),
  threshold: Number(a.threshold),
  counter: BigInt(a.counter),
});

/** Nobody can sign for this authority (an empty committee, or more signatures than members). */
export const isRetired = (a) => a.threshold > a.committee.length;

/* **********************************************************************
 * Requests: one maintenance change, written down so each holder can check and sign it.
 *
 * A request holds what the change is (its actions) and what it is valid against (the
 * network, the contract, the authority as it stands). Every holder's tool rebuilds the
 * ledger update from those fields and signs what it rebuilt; the `dataToSign` in the file is
 * only compared, never trusted, so a file edited after it was made cannot get a signature
 * for something other than what the holder was shown.
 */

const sameKeys = (a, b) => a.length === b.length && a.every((k, i) => k === b[i]);

const plainCurrent = (current) => ({
  committee: [...current.committee].map(bareKey),
  threshold: Number(current.threshold),
  counter: String(BigInt(current.counter)),
  ...(current.keySlot === undefined ? {} : { keySlot: current.keySlot }),
});

/** One action, checked. @returns {{ problem: string } | { instruction: unknown, describe: string }} */
const actionToInstruction = (action, current, opts) => {
  switch (action?.kind) {
    case 'replace-authority': {
      // A single key that can change the contract today can never be a member, on every path
      // (install, request, read, sign, submit): the request names the authority it is valid
      // against, so the rule needs nothing from the caller.
      const forbid = [...(opts.forbid ?? []), ...(current.committee.length === 1 ? current.committee : [])];
      const problems = committeeProblems(action.committee, action.threshold, { forbid });
      if (opts.network === 'mainnet' && Array.isArray(action.committee))
        for (const card of action.committee)
          if (isPracticeCard(card) || String(card?.holder ?? '').startsWith(PRACTICE_PREFIX))
            problems.push(`"${String(card?.holder)}" ${PRACTICE_ON_MAINNET}`);
      if (problems.length > 0) return { problem: problems.join(' ') };
      const keys = action.committee.map((c) => c.publicKey);
      if (sameKeys(keys, current.committee) && action.threshold === current.threshold)
        return { problem: 'That committee is the one already in place: nothing would change.' };
      return {
        instruction: new ReplaceAuthority(
          new ContractMaintenanceAuthority(keys.map(tagged), COMMITTEE_THRESHOLD, BigInt(current.counter) + 1n),
        ),
        describe:
          `Replace who can change the contract with a committee of ${keys.length} keys, any ${action.threshold} of ` +
          `which must sign: ${action.committee.map((c) => `${c.holder} (${fingerprint(c.publicKey)})${partsNote(c)}`).join(', ')}.`,
      };
    }
    case 'retire':
      return {
        instruction: new ReplaceAuthority(new ContractMaintenanceAuthority([], 1, BigInt(current.counter) + 1n)),
        describe:
          'RETIRE the authority for good: an empty committee, which no key can ever satisfy. Nobody, including ' +
          'the committee, can change this contract again. This cannot be undone.',
      };
    case 'remove-key': {
      if (typeof action.circuit !== 'string' || !CIRCUIT.test(action.circuit))
        return { problem: 'A remove-key action needs a circuit name (letters, digits, underscores).' };
      const s = keySlotFor(action, current);
      if ('problem' in s) return s;
      return {
        instruction: new VerifierKeyRemove(action.circuit, new ContractOperationVersion(s.slot)),
        describe: `Remove the verifier key of circuit "${action.circuit}" (slot ${s.slot.toUpperCase()}): it can no longer be called.`,
      };
    }
    case 'insert-key': {
      if (typeof action.circuit !== 'string' || !CIRCUIT.test(action.circuit))
        return { problem: 'An insert-key action needs a circuit name (letters, digits, underscores).' };
      const s = keySlotFor(action, current);
      if ('problem' in s) return s;
      const vkHex = cleanHex(action.verifierKey);
      if (!/^([0-9a-f]{2})+$/.test(vkHex)) return { problem: `The verifier key for "${action.circuit}" is not hex.` };
      const vk = fromHex(vkHex);
      const own = slotOfKeyBytes(vk);
      // A key whose header names no slot this tool knows is refused, not let through.
      if (own === undefined)
        return {
          problem: `The verifier key for "${action.circuit}" does not start with a V3 or V4 key header. Do not sign.`,
        };
      if (own !== s.slot)
        return {
          problem:
            `The verifier key for "${action.circuit}" is a ${own.toUpperCase()} key, but it would go in slot ` +
            `${s.slot.toUpperCase()}. The ledger refuses that. Do not sign.`,
        };
      if (sha256Hex(vk) !== cleanHex(action.verifierKeySha256))
        return {
          problem: `The verifier key for "${action.circuit}" does not match the SHA-256 written next to it. Do not sign.`,
        };
      return {
        instruction: new VerifierKeyInsert(action.circuit, new ContractOperationVersionedVerifierKey(s.slot, vk)),
        describe:
          `Insert a verifier key for circuit "${action.circuit}" (slot ${s.slot.toUpperCase()}, SHA-256 ` +
          `${sha256Hex(vk)}). Compare it with ${s.slot === 'v4' ? 'docs/fingerprints-v2.md' : 'docs/fingerprints.md'}, ` +
          'or with a build of the published source, before signing: a new key can change anything the contract stores.',
      };
    }
    default:
      return { problem: `Unknown action "${String(action?.kind)}".` };
  }
};

/**
 * Check a request and rebuild its ledger update.
 * @returns {{ ok: true, update: MaintenanceUpdate, lines: string[] } | { ok: false, problems: string[] }}
 */
export const rebuildRequest = (req, opts = {}) => {
  const problems = [];
  if (req?.format === LEDGER8_REQUEST_FORMAT)
    return {
      ok: false,
      problems: [
        "This request was made before Midnight's Ledger 9 upgrade. What a holder signs changed with that upgrade, " +
          'so it can never be used. Make a new request with this version of the tool.',
      ],
    };
  if (req === null || typeof req !== 'object' || req.format !== REQUEST_FORMAT)
    return { ok: false, problems: [`This is not a VeilCore maintenance request (${REQUEST_FORMAT}).`] };
  if (!NETWORKS.includes(req.network)) problems.push(`Unknown network "${String(req.network)}".`);
  const address = cleanHex(req.contractAddress);
  if (!HEX64.test(address)) problems.push('The contract address is not 64 hex characters.');
  let current;
  try {
    current = plainCurrent(req.current);
    if (!current.committee.every((k) => !('problem' in parsePublicKey(k))))
      problems.push('The current committee in the request has a key that is not valid.');
    if (!Number.isInteger(current.threshold) || current.threshold < 1)
      problems.push('The current threshold in the request is not a whole number of 1 or more.');
    if (isRetired(current)) problems.push('The contract in this request is retired: nobody can change it.');
  } catch {
    problems.push('The request does not say which authority it is valid against (committee, threshold, counter).');
  }
  const actions = Array.isArray(req.actions) ? req.actions : [];
  if (actions.length === 0) problems.push('The request has no actions.');
  const authorityActions = actions.filter((a) => a?.kind === 'replace-authority' || a?.kind === 'retire');
  if (authorityActions.length > 0 && actions.length > 1)
    problems.push('Replacing or retiring the authority must be the only action in its request.');
  if (problems.length > 0) return { ok: false, problems };

  const instructions = [];
  const lines = [];
  for (const a of actions) {
    const r = actionToInstruction(a, current, { ...opts, network: req.network });
    if ('problem' in r) problems.push(r.problem);
    else {
      instructions.push(r.instruction);
      lines.push(r.describe);
    }
  }
  if (problems.length > 0) return { ok: false, problems };
  const update = new MaintenanceUpdate(address, instructions, BigInt(current.counter));
  if (req.dataToSign !== undefined && cleanHex(req.dataToSign) !== toHex(update.dataToSign))
    return {
      ok: false,
      problems: [
        'The request says one thing and its data to sign says another: the file was changed after it was made. ' +
          'Do not sign it. Ask for a fresh request.',
      ],
    };
  return { ok: true, update, lines };
};

/** A new request. `current` is the authority as the chain shows it now. Throws when it is not acceptable. */
export const makeRequest = ({ network, contractAddress, current, actions, reason = '', forbid = [] }) => {
  const req = {
    format: REQUEST_FORMAT,
    network,
    contractAddress: cleanHex(contractAddress),
    current: plainCurrent(current),
    actions,
    reason: String(reason),
    createdAt: new Date().toISOString(),
  };
  const r = rebuildRequest(req, { forbid });
  if (!r.ok) throw new Error(r.problems.join(' '));
  return { ...req, dataToSign: toHex(r.update.dataToSign), dataToSignSha256: sha256Hex(r.update.dataToSign) };
};

export const PERMANENT_WARNING =
  'A wrong committee key is PERMANENT. After this change only these keys can change the contract. If two of ' +
  'them are not held by the people named (a typo, a lost copy, a key made by someone else), nobody can ever ' +
  'change or fix this contract again, and nothing can undo it. Check every key with its holder, out loud.';

/**
 * Exactly what a request changes: every key that can change the contract now, every key that
 * can afterwards, and the counter before and after. Keys are written in full.
 */
export const changeSummary = (req) => {
  const c = plainCurrent(req.current);
  const before = BigInt(c.counter);
  const first = Array.isArray(req.actions) ? req.actions[0] : undefined;
  const lines = [
    `Now:       ${c.committee.length} key(s), ${c.threshold} signature(s) needed, counter ${before}.`,
    ...c.committee.map((k, i) => `           ${i + 1}. ${k}`),
  ];
  if (first?.kind === 'replace-authority')
    lines.push(
      `After:     ${first.committee.length} keys, ${first.threshold} signatures needed, counter ${before + 1n}.`,
      ...first.committee.map((card, i) => `           ${i + 1}. ${card.publicKey} (${card.holder}${partsNote(card)})`),
      `WARNING:   ${PERMANENT_WARNING}`,
    );
  else if (first?.kind === 'retire')
    lines.push(`After:     no keys at all (retired for good), counter ${before + 1n}.`);
  else lines.push(`After:     the same key(s) and threshold, counter ${before + 1n}.`);
  return lines;
};

/** What a request does, in plain words, for the person about to sign or send it. */
export const describeRequest = (req, rebuilt, { pinnedMainnetAddress, pinnedMainnet } = {}) => {
  const address = cleanHex(req.contractAddress);
  // `pinnedMainnet`: every pinned mainnet contract a holder may sign for, each { address, label }
  // (pins.mjs). Without it, only `pinnedMainnetAddress` (version 1's main contract) is known.
  const named = Array.isArray(pinnedMainnet) ? pinnedMainnet.find((c) => c.address === address) : undefined;
  const which =
    req.network !== 'mainnet'
      ? `a contract on ${req.network} (a test network)`
      : Array.isArray(pinnedMainnet)
        ? named !== undefined
          ? `${named.label} on MAINNET (the pinned address)`
          : 'a MAINNET contract that is NOT one of the pinned VeilCore contracts'
        : address === pinnedMainnetAddress
          ? "VeilCore's main contract on MAINNET (the pinned address)"
          : 'a MAINNET contract that is NOT the pinned VeilCore main contract';
  const c = plainCurrent(req.current);
  return [
    `Network:   ${req.network}`,
    `Contract:  ${address}`,
    `           ${which}`,
    `Valid for: the authority as it stands now, ${c.committee.length} key(s), ${c.threshold} signature(s) needed, counter ${c.counter}.`,
    '           Once any other change is made, this request can never be used.',
    ...rebuilt.lines.map((l, i) => `Change ${i + 1}:  ${l}`),
    ...changeSummary(req),
    ...(req.reason ? [`Reason:    ${req.reason}`] : []),
    `Check code: ${sha256Hex(rebuilt.update.dataToSign).slice(0, 16)} (compare with the other signers)`,
  ];
};

/* **********************************************************************
 * Signatures: each holder signs on their own machine; one person collects and sends.
 */

/**
 * Sign a request with one holder's key. The key must be a member of the request's CURRENT
 * committee; its place in that list is the signature's index.
 */
export const signRequest = (req, signingKey, opts = {}) => {
  const rebuilt = rebuildRequest(req, opts);
  if (!rebuilt.ok) throw new Error(rebuilt.problems.join(' '));
  const k = parseSigningKey(signingKey);
  if ('problem' in k) throw new Error(k.problem);
  const index = plainCurrent(req.current).committee.indexOf(k.publicKey);
  if (index < 0)
    throw new Error(
      `This key (${fingerprint(k.publicKey)}) is not on the contract's current committee, so its signature would ` +
        'not count. Check you used the right key, and that the request is for the right contract.',
    );
  return {
    format: SIGNATURE_FORMAT,
    network: req.network,
    contractAddress: cleanHex(req.contractAddress),
    counter: String(BigInt(req.current.counter)),
    dataToSignSha256: sha256Hex(rebuilt.update.dataToSign),
    index,
    publicKey: k.publicKey,
    signature: signData(tagged(k.value), rebuilt.update.dataToSign).value,
  };
};

/**
 * Why the rebuilt spare may NOT sign this request; empty when it may.
 *
 * Putting the spare together makes one person hold it whole, so it is for one thing only: the
 * founder who lost (or destroyed) his own key replaces it, with the other founder signing with his
 * own key, and that same change installs a NEW spare in two new parts. Checked here, before any
 * part is asked for:
 *  - the spare is on the contract's current committee;
 *  - the request's one action replaces the committee;
 *  - the old spare is not in the new committee, and no part of it is used again there;
 *  - the new committee's third key is a new spare in two parts;
 *  - exactly one of the two founders' own keys stays (the one who signs with it). If both stay,
 *    no key is lost and the two founders sign themselves; if neither stays, nobody but the
 *    spare's holder would be signing.
 */
export const spareUseProblems = (req, spareCard, opts = {}) => {
  const rebuilt = rebuildRequest(req, opts);
  if (!rebuilt.ok) return rebuilt.problems;
  const s = checkKeyCard(spareCard);
  if (!s.ok) return [s.problem];
  if (s.parts === undefined)
    return [`"${s.holder}" is a one-key card, not a spare in two parts. Sign with that key the usual way.`];
  if (req.network === 'mainnet' && s.practice) return [`"${s.holder}" ${PRACTICE_ON_MAINNET}`];
  const current = plainCurrent(req.current).committee;
  if (!current.includes(s.publicKey))
    return [
      `This spare (${fingerprint(s.publicKey)}) is not on the contract's current committee, so its signature would ` +
        'not count. Check you have the right spare card, and that the request is for the right contract.',
    ];
  const ONLY =
    'The spare is put together for one change only: replacing a lost or destroyed key, in a change that also ' +
    'installs a new spare. Nothing was signed.';
  const cards = newCommittee(req);
  if (cards.length === 0) return [`This request does not replace the committee. ${ONLY}`];
  const problems = [];
  const newKeys = cards.map((c) => c.publicKey);
  if (newKeys.includes(s.publicKey))
    problems.push(`This change keeps the old spare (${fingerprint(s.publicKey)}) on the committee.`);
  const newSpare = cards.find((c) => isSpareCard(c));
  if (newSpare === undefined) problems.push('This change does not install a new spare in two parts.');
  // Spent once the spare is put together: both old parts, and the old spare itself, which the
  // founder who rebuilt it could otherwise bring back as his "part" of the new spare.
  const spent = [...s.parts.map((p) => p.publicKey), s.publicKey];
  const reused = [...newKeys, ...(newSpare?.parts ?? []).map((p) => p.publicKey)].filter(
    (k) => spent.includes(k) && k !== s.publicKey,
  );
  if (reused.length > 0)
    problems.push(
      `A part of the old spare (${fingerprint(reused[0])}) is used again in the new committee. Once the spare ` +
        'has been put together, both of its parts are spent: each founder makes a new part.',
    );
  if ((newSpare?.parts ?? []).some((p) => p.publicKey === s.publicKey))
    problems.push(
      `The old spare itself (${fingerprint(s.publicKey)}) is a part of the new spare. Whoever put the old spare ` +
        'together would then hold that part whole. Each founder makes a new part.',
    );
  const kept = current.filter((k) => k !== s.publicKey && newKeys.includes(k));
  if (kept.length !== 1)
    problems.push(
      kept.length === 0
        ? "Neither founder's own key stays in the new committee. The founder who still has his key keeps it, and signs with it."
        : "Both founders' own keys stay in the new committee, so no key is lost: the two founders sign this change with their own keys.",
    );
  return problems.length === 0 ? [] : [...problems, ONLY];
};

/**
 * Why a founder must not sign this request, given the card of HIS OWN part of the new spare;
 * empty when his part is in it, and when the request installs no two-part spare.
 *
 * A change that installs a spare in two parts is only safe for a founder if one of the two parts
 * is the one he made: then nobody else can put the new spare together without him. A new spare
 * built from two parts that are both the other founder's would be that founder's own key. Only
 * the founder can tell which part is his, so he gives the card keygen wrote for it, and the new
 * spare must hold exactly that card's key and name. Checked before he is asked to sign.
 */
export const ownPartProblems = (req, partCard) => {
  const spare = newSpareOf(req);
  if (spare === undefined) return [];
  if (partCard === undefined || partCard === null)
    return [
      'This change installs a spare in two parts. Give the card of YOUR part of that new spare ' +
        '(--my-part-card FILE, the card keygen wrote when you made it), so the tool can check the new spare ' +
        'is built from it. Nothing was signed.',
    ];
  if (isSpareCard(partCard)) return ["--my-part-card is the card of your own part, not the spare's card. Nothing was signed."];
  const c = checkSingleCard(partCard);
  if (!c.ok) return [`${c.problem} Nothing was signed.`];
  if (!isPartHolder(c.holder)) return [`"${c.holder}" is not a part of a spare: give the card of your part (spare-part-...). Nothing was signed.`];
  if (!spare.card.parts.some((p) => p.publicKey === c.publicKey && p.holder === c.holder))
    return [
      `The new spare in this change (${fingerprint(spare.card.publicKey)}) is NOT built from your part ` +
        `${c.holder} (${fingerprint(c.publicKey)}). Its parts are ` +
        `${spare.card.parts.map((p) => `${p.holder} (${fingerprint(p.publicKey)})`).join(' and ')}. If you sign, ` +
        'the new spare could be put together without you. Do not sign. Nothing was signed.',
    ];
  return [];
};

/**
 * Sign a request with the spare, put together in memory from its two parts, for the one change
 * it may sign (spareUseProblems). The two keys may come in either order. The spare's signing key
 * exists only inside this call: it is not returned, written or shown. The result is an ordinary
 * signature file, at the spare's place on the current committee.
 */
export const signWithSpare = (req, spareCard, partKeyA, partKeyB, opts = {}) => {
  const problems = spareUseProblems(req, spareCard, opts);
  if (problems.length > 0) throw new Error(problems.join(' '));
  const keys = [];
  for (const [n, typed] of [partKeyA, partKeyB].entries()) {
    const k = parseSigningKey(typed);
    if ('problem' in k) throw new Error(`Part ${n + 1}: ${k.problem}`);
    keys.push(k);
  }
  const places = keys.map((k) => spareCard.parts.findIndex((p) => p.publicKey === k.publicKey));
  for (const [n, place] of places.entries())
    if (place < 0)
      throw new Error(
        `Part ${n + 1} (${fingerprint(keys[n].publicKey)}) is NOT a part of this spare. Check the copy for a typo, ` +
          'and that it is the part and not a key. Nothing was signed.',
      );
  if (places[0] === places[1])
    throw new Error('The same part was given twice. The spare needs both parts, one from each founder. Nothing was signed.');
  const whole = combineParts(keys[0].value, keys[1].value, spareCard.publicKey);
  if (whole === null) throw new Error('The two parts do not add up to this spare. Nothing was signed.');
  return signRequest(req, whole, opts);
};

/**
 * Put a request and its signatures together into the update to send, checked against the
 * authority as the chain shows it NOW. Refuses rather than send something the chain refuses.
 * @returns {{ ok: true, update: MaintenanceUpdate, signers: string[] } | { ok: false, problems: string[] }}
 */
export const assembleSigned = (req, signatureFiles, onChain, opts = {}) => {
  const rebuilt = rebuildRequest(req, opts);
  if (!rebuilt.ok) return rebuilt;
  const chain = authorityView(onChain);
  const asked = plainCurrent(req.current);
  if (BigInt(asked.counter) !== chain.counter)
    return {
      ok: false,
      problems: [
        `The chain's counter is ${chain.counter}; this request was made for ${asked.counter}. Something changed the ` +
          'contract since, so this request can never be used. Make a new one from the chain as it is now.',
      ],
    };
  if (!sameKeys(asked.committee, chain.committee) || asked.threshold !== chain.threshold)
    return { ok: false, problems: ["The request's committee is not the one on chain. Make a new request."] };
  const digest = sha256Hex(rebuilt.update.dataToSign);
  const problems = [];
  const byIndex = new Map();
  for (const [n, s] of signatureFiles.entries()) {
    const label = `Signature ${n + 1}`;
    if (s?.format === LEDGER8_SIGNATURE_FORMAT) {
      problems.push(
        `${label} was made before Midnight's Ledger 9 upgrade (with Ledger 8). It is not valid on Ledger 9: ` +
          'the holder must sign this request again with this version of the tool.',
      );
      continue;
    }
    if (s?.format !== SIGNATURE_FORMAT) {
      problems.push(`${label} is not a VeilCore maintenance signature file.`);
      continue;
    }
    if (s.dataToSignSha256 !== digest) {
      problems.push(
        `${label} was made for a different request (check code ${String(s.dataToSignSha256).slice(0, 16)}).`,
      );
      continue;
    }
    const index = Number(s.index);
    const member = chain.committee[index];
    if (!Number.isInteger(index) || member === undefined || member !== cleanHex(s.publicKey)) {
      problems.push(`${label} is from a key that is not on the committee at the place it claims.`);
      continue;
    }
    let valid = false;
    try {
      valid = verifySignature(tagged(member), rebuilt.update.dataToSign, tagged(String(s.signature)));
    } catch {
      valid = false;
    }
    if (!valid) {
      problems.push(
        `${label} does not verify: it was damaged or edited, or made with the Ledger 8 tool (not valid on Ledger 9).`,
      );
      continue;
    }
    if (byIndex.has(index)) {
      problems.push(`${label} is a second signature from the same key (${fingerprint(member)}): it counts once.`);
      continue;
    }
    byIndex.set(index, String(s.signature));
  }
  if (byIndex.size < chain.threshold)
    problems.push(
      `${byIndex.size} valid signature(s) from different committee members; ${chain.threshold} are needed. Nothing was sent.`,
    );
  if (byIndex.size < chain.threshold) return { ok: false, problems };
  let update = rebuilt.update;
  for (const index of [...byIndex.keys()].sort((a, b) => a - b))
    update = update.addSignature(BigInt(index), tagged(byIndex.get(index)));
  return {
    ok: true,
    update,
    signers: [...byIndex.keys()].map((i) => fingerprint(chain.committee[i])),
    warnings: problems,
  };
};

/* **********************************************************************
 * Confirmations: before a new committee is sent, each of its holders signs the change's
 * check code with their stored key.
 *
 * A card's proof was made when the key was made. This is made at the last moment, from the
 * copy the holder actually kept (the paper, the USB drive), over the hash of the exact bytes
 * the change signs: the address, the three keys, the threshold and both counters. So a card
 * with a mistyped key, a paper copy that no longer reads, or a holder who cannot sign is found
 * while it is still harmless. The message starts "veilcore:", so it can never count as a
 * maintenance signature (those start "midnight:contract-"). A confirmation holds no secret.
 */

/** The cards of the committee a request installs; empty when it installs none. */
export const newCommittee = (req) => {
  const a = Array.isArray(req?.actions) ? req.actions[0] : undefined;
  return a?.kind === 'replace-authority' && Array.isArray(a.committee) ? a.committee : [];
};

export const confirmationMessage = ({ network, contractAddress, dataToSignSha256, holder, publicKey }) =>
  new TextEncoder().encode(
    `veilcore:committee-confirm:v1\n${network}\n${contractAddress}\n${dataToSignSha256}\n${holder}\n${publicKey}`,
  );

/**
 * What ONE PART of a two-part spare signs to confirm a change. The spare itself cannot sign (it
 * is never put together for this), so each founder signs with his own part, and the two part
 * confirmations stand in for the spare's one. The message names the spare as well as the part,
 * and starts differently from a holder's confirmation, so neither can pass for the other.
 */
export const partConfirmationMessage = ({ network, contractAddress, dataToSignSha256, spare, sparePublicKey, holder, publicKey }) =>
  new TextEncoder().encode(
    `veilcore:committee-confirm-part:v1\n${network}\n${contractAddress}\n${dataToSignSha256}\n${spare}\n${sparePublicKey}\n${holder}\n${publicKey}`,
  );

/** The two-part spare a request installs, with its place; undefined when it installs none. */
const newSpareOf = (req) => {
  const cards = newCommittee(req);
  const place = cards.findIndex((c) => isSpareCard(c));
  return place < 0 ? undefined : { card: cards[place], place };
};

/**
 * One new holder's confirmation of the change in `req`, signed with their stored key.
 * Throws when the request is not acceptable, the card is not one of the new committee's, or
 * the key is not the card's.
 */
export const makeConfirmation = (req, card, signingKey, opts = {}) => {
  const rebuilt = rebuildRequest(req, opts);
  if (!rebuilt.ok) throw new Error(rebuilt.problems.join(' '));
  const c = checkKeyCard(card);
  if (!c.ok) throw new Error(c.problem);
  if (c.parts !== undefined)
    throw new Error(
      'The spare is confirmed by its two parts, never as a whole: each founder confirms with his own part card ' +
        '(the card keygen wrote for his part). Nothing was signed.',
    );
  const place = newCommittee(req).findIndex((m) => m.publicKey === c.publicKey && m.holder === c.holder);
  const spare = newSpareOf(req);
  const part =
    place < 0 && spare !== undefined
      ? spare.card.parts.findIndex((p) => p.publicKey === c.publicKey && p.holder === c.holder)
      : -1;
  if (place < 0 && part < 0)
    throw new Error(
      `"${c.holder}" (${fingerprint(c.publicKey)}) is not one of the keys this change installs. Check you have ` +
        'the right card and the right dry-run record.',
    );
  const k = parseSigningKey(signingKey);
  if ('problem' in k) throw new Error(k.problem);
  if (k.publicKey !== c.publicKey)
    throw new Error(
      `That key is NOT the one on ${c.holder}'s card (${fingerprint(c.publicKey)}). Check the copy for a typo. ` +
        'Nothing was signed. Tell the person installing the committee: it must not be sent.',
    );
  if (part >= 0) {
    const partBody = {
      network: req.network,
      contractAddress: cleanHex(req.contractAddress),
      dataToSignSha256: sha256Hex(rebuilt.update.dataToSign),
      spare: spare.card.holder,
      sparePublicKey: spare.card.publicKey,
      holder: c.holder,
      publicKey: c.publicKey,
    };
    return {
      format: PART_CONFIRMATION_FORMAT,
      ...partBody,
      counter: String(BigInt(req.current.counter)),
      place: spare.place,
      part,
      signature: signData(tagged(k.value), partConfirmationMessage(partBody)).value,
      createdAt: new Date().toISOString(),
    };
  }
  const body = {
    network: req.network,
    contractAddress: cleanHex(req.contractAddress),
    dataToSignSha256: sha256Hex(rebuilt.update.dataToSign),
    holder: c.holder,
    publicKey: c.publicKey,
  };
  return {
    format: CONFIRMATION_FORMAT,
    ...body,
    counter: String(BigInt(req.current.counter)),
    place,
    signature: signData(tagged(k.value), confirmationMessage(body)).value,
    createdAt: new Date().toISOString(),
  };
};

/**
 * Why the new committee in `req` is not confirmed by all of its holders; empty when every
 * one of them has a valid confirmation among `files` for exactly this change (and when the
 * request installs no committee). Only the signature is trusted: every other field of a
 * confirmation file is rebuilt from the request.
 */
export const confirmationProblems = (req, files, opts = {}) => {
  const rebuilt = rebuildRequest(req, opts);
  if (!rebuilt.ok) return rebuilt.problems;
  const cards = newCommittee(req);
  if (cards.length === 0) return [];
  const digest = sha256Hex(rebuilt.update.dataToSign);
  const list = Array.isArray(files) ? files : [];
  const problems = [];
  const spare = newSpareOf(req);
  for (const [n, f] of list.entries()) {
    const label = `Confirmation ${n + 1}`;
    // A part's confirmation counts only for a change that installs a spare in two parts.
    if (spare !== undefined && f !== null && typeof f === 'object' && f.format === PART_CONFIRMATION_FORMAT) {
      if (f.dataToSignSha256 !== digest)
        problems.push(
          `${label} was made for a different change (check code ${String(f.dataToSignSha256).slice(0, 16)}; this ` +
            `one is ${digest.slice(0, 16)}).`,
        );
      else if (!spare.card.parts.some((p) => p.publicKey === f.publicKey))
        problems.push(`${label} is from a key that is not a part of the spare this change installs.`);
      continue;
    }
    if (f === null || typeof f !== 'object' || f.format !== CONFIRMATION_FORMAT)
      problems.push(`${label} is not a VeilCore committee confirmation file (${CONFIRMATION_FORMAT}).`);
    else if (f.dataToSignSha256 !== digest)
      problems.push(
        `${label} was made for a different change (check code ${String(f.dataToSignSha256).slice(0, 16)}; this ` +
          `one is ${digest.slice(0, 16)}).`,
      );
    else if (!cards.some((c) => c.publicKey === f.publicKey))
      problems.push(`${label} is from a key that is not one of the three this change installs.`);
  }
  for (const card of cards) {
    if (isSpareCard(card)) {
      // The spare is never put together to confirm: each of its two parts signs instead.
      for (const part of card.parts) {
        const message = partConfirmationMessage({
          network: req.network,
          contractAddress: cleanHex(req.contractAddress),
          dataToSignSha256: digest,
          spare: card.holder,
          sparePublicKey: card.publicKey,
          holder: part.holder,
          publicKey: part.publicKey,
        });
        const confirmed = list.some((f) => {
          if (f?.format !== PART_CONFIRMATION_FORMAT || f.publicKey !== part.publicKey) return false;
          try {
            return verifySignature(tagged(part.publicKey), message, tagged(String(f.signature ?? '')));
          } catch {
            return false;
          }
        });
        if (!confirmed)
          problems.push(
            `No valid confirmation from "${part.holder}" (${fingerprint(part.publicKey)}), one part of the spare ` +
              `key, for check code ${digest.slice(0, 16)}. Each founder must sign it with his part of the spare ` +
              '(cli.mjs confirm, with the part\'s card) before this change is sent.',
          );
      }
      continue;
    }
    const message = confirmationMessage({
      network: req.network,
      contractAddress: cleanHex(req.contractAddress),
      dataToSignSha256: digest,
      holder: card.holder,
      publicKey: card.publicKey,
    });
    const confirmed = list.some((f) => {
      if (f?.format !== CONFIRMATION_FORMAT || f.publicKey !== card.publicKey) return false;
      try {
        return verifySignature(tagged(card.publicKey), message, tagged(String(f.signature ?? '')));
      } catch {
        return false;
      }
    });
    if (!confirmed)
      problems.push(
        `No valid confirmation from "${card.holder}" (${fingerprint(card.publicKey)}) for check code ` +
          `${digest.slice(0, 16)}. Each of the three new holders must sign it with their stored key ` +
          '(cli.mjs confirm) before this change is sent.',
      );
  }
  return problems;
};

/** Is the change in `req` visible on chain? (The counter moved on, and a new authority is the one asked for.) */
export const requestLanded = (req, onChain) => {
  const chain = authorityView(onChain);
  const before = BigInt(req.current.counter);
  if (chain.counter <= before) return false;
  const a = req.actions[0];
  if (a?.kind === 'replace-authority')
    return (
      chain.counter === before + 1n &&
      sameKeys(
        chain.committee,
        a.committee.map((c) => c.publicKey),
      ) &&
      chain.threshold === a.threshold
    );
  if (a?.kind === 'retire')
    return chain.counter === before + 1n && chain.committee.length === 0 && chain.threshold === 1;
  return true;
};
