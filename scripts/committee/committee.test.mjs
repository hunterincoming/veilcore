// The committee tools against Midnight's real ledger code: ledger-v9 1.0.2 (ledger 9.1.0.2, the
// WebAssembly build of the code the node runs) holding a contract in a local LedgerState.
// Signatures, thresholds, counters and verifier-key rules are all checked by the ledger here;
// proofs and fees are switched off, because a maintenance update has no proof and there is no
// wallet to pay. Every key is made here and thrown away. Nothing touches a network.
// What this cannot show is a real node, indexer and wallet accepting it: that is the local
// rehearsal in docs/committee-rehearsal.md.
//
//   node --test scripts/committee/committee.test.mjs
//
// The Ledger 9 install tests need VeilCore's 24 compiled verifier keys (contract/src/managed/
// veilcore/keys after `npm run compact` in contract/, or COMMITTEE_TEST_KEYS=DIR); without them
// those tests are skipped. COMMITTEE_TEST_VK (one .verifier file) does the same for the older
// insert-key checks.
// SPDX-License-Identifier: Apache-2.0

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { after, test } from 'node:test';
import { createHash } from 'node:crypto';
import * as L from 'ledger-v9-committee';
import * as L8 from '@midnightntwrk/ledger-v8';
import * as LWallet from '@midnight-ntwrk/midnight-js-protocol/v9';
import {
  SerializedContractState,
  createMidnightProviderFromHandlers,
  createProofProviderFromHandlers,
  createWalletProviderFromHandlers,
} from '@midnight-ntwrk/midnight-js-types';
import {
  CONFIRMATION_FORMAT,
  DRY_RUN_FORMAT,
  PART_CONFIRMATION_FORMAT,
  PERMANENT_WARNING,
  SPARE_CARD_FORMAT,
  assembleSigned,
  authorityView,
  checkKeyCard,
  committeeProblems,
  confirmationProblems,
  describeRequest,
  isRetired,
  keySlotFor,
  makeConfirmation,
  makeKeyCard,
  makeRequest,
  makeSpareCard,
  ownPartProblems,
  partConfirmationMessage,
  partIndexOf,
  possessionMessage,
  rebuildRequest,
  requestLanded,
  signRequest,
  signWithSpare,
  slotOfKeyBytes,
  spareUseProblems,
  sumPublicKeys,
} from './core.mjs';
import { MAINNET_ADDRESSES, SECOND_PIN, isMainnetAddress, mainnetPinnedContracts } from './pins.mjs';
import { readMainnetPins } from '../mainnet-pins.mjs';
import { runRehearsal } from './rehearsal.mjs';
import {
  MAINNET_REFUSAL,
  assertReadableByWalletLedger,
  readAuthorityNow,
  sendMaintenanceUpdate,
} from './submit.mjs';
import { CANNOT_HIDE, MAINNET_AS_TEST, NOT_PINNED, main, makeIo, unsafeKeyPath } from './cli.mjs';

const NET = 'undeployed';
const REPO = path.resolve(import.meta.dirname, '..', '..');

const KEYS_DIR =
  process.env.COMMITTEE_TEST_KEYS ?? path.join(REPO, 'contract', 'src', 'managed', 'veilcore', 'keys');
const VK_FILE = process.env.COMMITTEE_TEST_VK ?? path.join(KEYS_DIR, 'anchor.verifier');
const HAVE_VK = existsSync(VK_FILE);

// Ledger 9 holds keys and signatures as { tag, value }; the tool's files hold plain hex.
const sk = (hex) => ({ tag: 'schnorr', value: hex });
/** A new throwaway signing key, as hex. */
const newKey = () => L.sampleSigningKey().value;
/** The public key of a signing key, as the ledger holds it. */
const pub = (key) => L.signatureVerifyingKey(sk(key));
/** A signature by `key`, as the ledger holds it. */
const sig = (key, bytes) => L.signData(sk(key), bytes);
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

/** A one-contract chain whose transactions are checked by the real ledger rules. */
const chain = (operations = [], from) => {
  let state = from?.state ?? L.LedgerState.blank(NET);
  const strict = new L.WellFormedStrictness();
  strict.enforceBalancing = false;
  strict.verifyContractProofs = false;
  strict.verifyNativeProofs = false;
  assert.equal(strict.verifySignatures, true, 'signatures ARE checked');
  const apply = (unproven) => {
    const now = BigInt(Math.floor(Date.now() / 1000));
    const v = unproven.eraseProofs().wellFormed(state, strict, new Date());
    const ctx = new L.TransactionContext(state, {
      secondsSinceEpoch: now,
      secondsSinceEpochErr: 30,
      parentBlockHash: '00'.repeat(32),
      lastBlockTime: now - 6n,
    });
    const [next, result] = state.apply(v, ctx);
    if (result.type !== 'success') throw new Error(`refused by the ledger: ${result.error ?? result.type}`);
    state = next;
  };
  const ttl = () => new Date(Date.now() + 3_600_000);
  const tx = (u) => L.Transaction.fromParts(NET, undefined, undefined, L.Intent.new(ttl()).addMaintenanceUpdate(u));
  let paperKey = from?.paperKey;
  let address = from?.address;
  if (from === undefined) {
    paperKey = newKey();
    const cs = new L.ContractState();
    cs.maintenanceAuthority = new L.ContractMaintenanceAuthority([pub(paperKey)], 1, 0n);
    const deploy = new L.ContractDeploy(cs);
    apply(L.Transaction.fromParts(NET, undefined, undefined, L.Intent.new(ttl()).addDeploy(deploy)));
    address = deploy.address;
  }
  const send = (u) => apply(tx(u));
  const authority = () => state.index(address).maintenanceAuthority;
  const c = {
    paperKey,
    address,
    apply,
    send,
    tx,
    authority,
    state: () => state,
    /** The contract's whole state, as bytes: unchanged bytes mean nothing changed. */
    bytes: () => Buffer.from(state.index(address).serialize()).toString('hex'),
    /** A throwaway copy at this point (a LedgerState is immutable). */
    fork: () => chain([], { state, paperKey, address }),
  };
  // The real contract has 16 key-adding updates behind it: bring the counter up the same way.
  if (HAVE_VK)
    for (const op of operations) {
      let u = new L.MaintenanceUpdate(
        address,
        [new L.VerifierKeyInsert(op, new L.ContractOperationVersionedVerifierKey('v3', vkBytes()))],
        authority().counter,
      );
      u = u.addSignature(0n, sig(paperKey, u.dataToSign));
      send(u);
    }
  return c;
};

const vkBytes = () => new Uint8Array(readFileSync(VK_FILE));

const holders = () => {
  const keys = { hunter: newKey(), mako: newKey(), backup: newKey() };
  const cards = Object.fromEntries(Object.entries(keys).map(([h, k]) => [h, makeKeyCard(h, k)]));
  return { keys, cards, list: [cards.hunter, cards.mako, cards.backup] };
};

/** The install: the single paper key replaces itself with the 2-of-3 committee. */
const install = (c, h) => {
  const req = makeRequest({
    network: NET,
    contractAddress: c.address,
    current: c.authority(),
    actions: [{ kind: 'replace-authority', committee: h.list, threshold: 2 }],
    reason: 'install the committee',
    forbid: authorityView(c.authority()).committee,
  });
  const s = signRequest(roundTrip(req), c.paperKey);
  const a = assembleSigned(roundTrip(req), [roundTrip(s)], c.authority());
  assert.ok(a.ok, a.ok ? '' : a.problems.join(' '));
  c.send(a.update);
  return req;
};

/** Through JSON and back, as a file sent between people would be. */
const roundTrip = (x) => JSON.parse(JSON.stringify(x));

const request = (c, actions, reason = 'test') =>
  roundTrip(makeRequest({ network: NET, contractAddress: c.address, current: c.authority(), actions, reason }));

const refusedBy = (c, update, re) => {
  const was = c.bytes();
  assert.throws(() => c.send(update), re);
  assert.equal(c.bytes(), was, 'the contract state is byte-identical after the refusal');
};

// ─────────────────────────────────────────────────────────────── key cards

test('a key card proves its key, and nothing else passes for one', () => {
  const key = newKey();
  const card = makeKeyCard('mako', key);
  assert.equal(card.publicKey, pub(key).value);
  assert.deepEqual(checkKeyCard(roundTrip(card)), {
    ok: true,
    holder: 'mako',
    publicKey: card.publicKey,
    practice: false,
  });
  assert.match(checkKeyCard({ ...card, holder: 'hunter' }).problem, /does not match/);
  const other = makeKeyCard('mako', newKey());
  assert.match(checkKeyCard({ ...card, publicKey: other.publicKey }).problem, /does not match/);
  assert.match(checkKeyCard({ ...card, publicKey: '00'.repeat(32) }).problem, /not a valid public key/);
  assert.match(checkKeyCard({ ...card, format: 'x' }).problem, /not a VeilCore committee key card/);
  assert.throws(() => makeKeyCard('Mako Steiner', key), /holder name/);
  // The proof can never double as an approval of a contract change.
  const u = new L.MaintenanceUpdate('ab'.repeat(32), [], 0n);
  assert.match(Buffer.from(u.dataToSign).toString('latin1'), /^midnight:contract-maintenance-update/);
});

// The ledger's own refusals, word for word (ledger 9.1.0.2), so a refusal for some other
// reason does not pass for the one a test is about.
const BAD_SIGNATURE = (place) => new RegExp(`^Error: signature for key id ${place} invalid for contract ContractAddress`);
const NOT_A_MEMBER = (place) =>
  new RegExp(`declared signture for key id ${place} does not correspond to a committee member`);
const SIGNATURE_TWICE = /committee signature used more than once in the transaction/;
const BELOW_THRESHOLD = (have) => new RegExp(`does not meet required threshold \\(${have}/2 signatures\\)`);
const WRONG_COUNTER = /the signed counter for ContractAddress\([0-9a-f]{64}\) did not match the expected one/;
const NOT_NORMAL_FORM = /^Error: transaction is not in normal form$/;

// ─────────────────────────────────────────────────────────── practice cards

/** Three practice holders, as a rehearsal makes them. */
const practiceHolders = () => {
  const keys = { hunter: newKey(), mako: newKey(), backup: newKey() };
  const list = Object.entries(keys).map(([h, k]) => makeKeyCard(`practice-${h}`, k, undefined, { practice: true }));
  return { keys, list };
};

test('a practice card is marked three ways, and the mark cannot be taken off', () => {
  const key = newKey();
  const card = makeKeyCard('practice-mako', key, undefined, { practice: true });
  assert.equal(card.practice, true);
  assert.deepEqual(checkKeyCard(roundTrip(card)), {
    ok: true,
    holder: 'practice-mako',
    publicKey: card.publicKey,
    practice: true,
  });
  // A real card has no such field, and its name cannot start with practice-.
  assert.equal('practice' in makeKeyCard('mako', key), false);
  assert.throws(() => makeKeyCard('practice-mako', key), /starts with "practice-" is for practice cards only/);
  assert.throws(() => makeKeyCard('mako', key, undefined, { practice: true }), /must start with "practice-"/);
  assert.throws(() => makeKeyCard('practice-mako', key, undefined, { practice: 'yes' }), /practice must be true or false/);
  // The mark taken off by hand: the name still gives it away.
  const { practice: _mark, ...unmarked } = card;
  assert.match(checkKeyCard(unmarked).problem, /starts with "practice-" is for practice cards only/);
  // The mark taken off and the card renamed: the proof was made over the practice message.
  assert.match(checkKeyCard({ ...unmarked, holder: 'mako' }).problem, /proof does not match the key/);
  // A real card marked as practice, or a practice proof under a real name: refused too.
  const real = makeKeyCard('mako', key);
  assert.match(checkKeyCard({ ...real, practice: true }).problem, /must start with "practice-"/);
  assert.match(checkKeyCard({ ...real, holder: 'practice-mako', practice: true }).problem, /proof does not match the key/);
  assert.match(checkKeyCard({ ...card, practice: 'true' }).problem, /"practice" must be true or left out/);
  assert.match(checkKeyCard({ ...card, practice: false }).problem, /"practice" must be true or left out/);
  // The two proofs are over different messages.
  assert.notDeepEqual(possessionMessage('practice-mako', card.publicKey, true), possessionMessage('practice-mako', card.publicKey));
});

test('practice cards are refused on mainnet on every path: request, read, sign, confirm, submit', () => {
  const c = chain();
  const p = practiceHolders();
  const refusal = /"practice-hunter" is a PRACTICE card.*never accepted on mainnet/s;
  const args = (network, committee) => ({
    network,
    contractAddress: c.address,
    current: c.authority(),
    actions: [{ kind: 'replace-authority', committee, threshold: 2 }],
  });
  // A test network takes them.
  const local = roundTrip(makeRequest(args(NET, p.list)));
  assert.ok(rebuildRequest(local).ok);
  // Mainnet does not: no request is made.
  assert.throws(() => makeRequest(args('mainnet', p.list)), refusal);
  // One practice card among real ones is enough.
  const h = holders();
  assert.throws(() => makeRequest(args('mainnet', [p.list[0], h.cards.mako, h.cards.backup])), refusal);
  // A request file written by hand for mainnet (the test-network one, relabelled, with or
  // without its data to sign): not read, not signed, not confirmed, not put together.
  for (const forged of [{ ...local, network: 'mainnet' }, { ...local, network: 'mainnet', dataToSign: undefined }]) {
    const r = rebuildRequest(forged);
    assert.equal(r.ok, false);
    assert.match(r.problems.join(' '), refusal);
    assert.throws(() => signRequest(forged, c.paperKey), refusal);
    assert.throws(() => makeConfirmation(forged, p.list[0], p.keys.hunter), refusal);
    assert.match(confirmationProblems(forged, []).join(' '), refusal);
    const put = assembleSigned(forged, [signRequest(local, c.paperKey)], c.authority());
    assert.equal(put.ok, false);
    assert.match(put.problems.join(' '), refusal);
  }
  // The same three real cards on mainnet are fine: only the mark is refused.
  assert.ok(rebuildRequest(roundTrip(makeRequest(args('mainnet', h.list)))).ok);
});

// ───────────────────────────────────────── the old single key is never a member

test('the single key in place cannot be a member of a new committee: request, sign, submit, with or without forbid', () => {
  const c = chain();
  const h = holders();
  const withPaper = [makeKeyCard('hunter', c.paperKey), h.cards.mako, h.cards.backup];
  const refusal = /"hunter" is the contract's current maintenance key .* cannot be a committee member\. Make a new key\./;
  const args = { network: NET, contractAddress: c.address, current: c.authority() };
  // `request --replace` gave no forbid list: refused all the same.
  assert.throws(
    () => makeRequest({ ...args, actions: [{ kind: 'replace-authority', committee: withPaper, threshold: 2 }] }),
    refusal,
  );
  // A request file written by hand, as `submit` and `sign` read it: refused at every step.
  const good = request(c, [{ kind: 'replace-authority', committee: h.list, threshold: 2 }]);
  const { dataToSign: _d, dataToSignSha256: _h, ...bare } = good;
  const forged = { ...bare, actions: [{ kind: 'replace-authority', committee: withPaper, threshold: 2 }] };
  assert.match(rebuildRequest(forged).problems.join(' '), refusal);
  assert.throws(() => signRequest(forged, c.paperKey), refusal);
  const put = assembleSigned(forged, [signRequest(good, c.paperKey)], c.authority());
  assert.equal(put.ok, false);
  assert.match(put.problems.join(' '), refusal);
  // Once a committee of three is in place, its members may stay through a rotation.
  install(c, h);
  const rotate = request(c, [
    { kind: 'replace-authority', committee: [h.cards.hunter, h.cards.mako, makeKeyCard('backup', newKey())], threshold: 2 },
  ]);
  assert.ok(rebuildRequest(rotate).ok);
});

// ─────────────────────────────── confirmations: the new holders sign the check code

test('a new committee is confirmed only when each of its three holders signs the check code with their key', () => {
  const c = chain();
  const h = holders();
  const req = request(c, [{ kind: 'replace-authority', committee: h.list, threshold: 2 }]);
  const digest = sha256(rebuildRequest(req).update.dataToSign);
  const confirm = (who) => roundTrip(makeConfirmation(req, h.cards[who], h.keys[who]));
  const all = ['hunter', 'mako', 'backup'].map(confirm);
  assert.equal(all[0].format, CONFIRMATION_FORMAT);
  assert.equal(all[0].dataToSignSha256, digest);
  assert.deepEqual(confirmationProblems(req, all), []);
  assert.deepEqual(confirmationProblems(req, [all[2], all[0], all[1]]), [], 'in any order');
  // The message can never count as a maintenance signature, and holds no key.
  for (const f of all) assert.doesNotMatch(JSON.stringify(f), new RegExp(Object.values(h.keys).join('|')));
  // None, one or two: each missing holder is named.
  const missing = (who) => new RegExp(`No valid confirmation from "${who}" \\(.{17}\\) for check code ${digest.slice(0, 16)}`);
  const none = confirmationProblems(req, []).join(' ');
  for (const who of ['hunter', 'mako', 'backup']) assert.match(none, missing(who));
  const two = confirmationProblems(req, [all[0], all[1]]);
  assert.equal(two.length, 1);
  assert.match(two[0], missing('backup'));
  assert.match(confirmationProblems(req, [all[0], all[0], all[1]]).join(' '), missing('backup'), 'the same holder twice');
  // A holder whose stored key is not the card's (a mistyped paper copy) cannot make one.
  assert.throws(() => makeConfirmation(req, h.cards.mako, newKey()), /That key is NOT the one on mako's card/);
  // A card that is not one of the three, and a card renamed, cannot either.
  const outsider = newKey();
  assert.throws(
    () => makeConfirmation(req, makeKeyCard('eve', outsider), outsider),
    /"eve" \(.{17}\) is not one of the keys this change installs/,
  );
  // A confirmation signed by another key under mako's name, or one edited, does not verify.
  const forged = { ...all[1], signature: makeConfirmation(req, h.cards.hunter, h.keys.hunter).signature };
  assert.match(confirmationProblems(req, [all[0], forged, all[2]]).join(' '), missing('mako'));
  // For another change (another counter, or one key different): refused, and the holder still missing.
  const other = { ...req, current: { ...req.current, counter: '7' }, dataToSign: undefined };
  const stale = confirmationProblems(other, all).join(' ');
  assert.match(stale, /Confirmation 1 was made for a different change \(check code [0-9a-f]{16}; this one is [0-9a-f]{16}\)/);
  assert.match(stale, /No valid confirmation from "hunter"/);
  const swapped = request(c, [
    { kind: 'replace-authority', committee: [h.cards.hunter, h.cards.mako, makeKeyCard('backup', newKey())], threshold: 2 },
  ]);
  assert.match(confirmationProblems(swapped, all).join(' '), /Confirmation 3 was made for a different change/);
  // The same change on another network is another message.
  const elsewhere = { ...req, network: 'preprod', dataToSign: undefined };
  assert.match(confirmationProblems(elsewhere, all).join(' '), /No valid confirmation from "hunter"/);
  // Not a confirmation file at all.
  assert.match(
    confirmationProblems(req, [all[0], all[1], { nonsense: true }]).join(' '),
    /Confirmation 3 is not a VeilCore committee confirmation file/,
  );
  // A maintenance signature is not a confirmation, and a confirmation is not a maintenance signature.
  const s = signRequest(req, c.paperKey);
  assert.match(confirmationProblems(req, [all[0], all[1], s]).join(' '), /Confirmation 3 is not a VeilCore committee confirmation file/);
  const asSig = assembleSigned(req, [{ ...s, signature: all[0].signature }], c.authority());
  assert.equal(asSig.ok, false);
  assert.match(asSig.problems.join(' '), /Signature 1 does not verify/);
  // A change that installs no committee needs none.
  assert.deepEqual(confirmationProblems(request(c, [{ kind: 'retire' }]), []), []);
  assert.throws(
    () => makeConfirmation(request(c, [{ kind: 'retire' }]), h.cards.mako, h.keys.mako),
    /is not one of the keys this change installs/,
  );
});

test('the committee must be three different keys with a threshold of two', () => {
  const h = holders();
  assert.deepEqual(committeeProblems(h.list, 2), []);
  assert.match(committeeProblems(h.list.slice(0, 2), 2).join(), /exactly 3 keys/);
  assert.match(committeeProblems([...h.list, makeKeyCard('x', newKey())], 2).join(), /exactly 3 keys/);
  for (const t of [0, 1, 3, 2 ** 32, 2.5, '2'])
    assert.match(committeeProblems(h.list, t).join(), /threshold must be exactly 2/, `threshold ${t}`);
  // The ledger itself would take this: one person, two votes.
  const twice = [h.cards.hunter, makeKeyCard('hunter2', h.keys.hunter), h.cards.mako];
  assert.match(committeeProblems(twice, 2).join(), /same public key appears twice/);
  assert.match(committeeProblems([h.cards.hunter, h.cards.hunter, h.cards.mako], 2).join(), /same public key/);
  assert.match(committeeProblems(h.list, 2, { forbid: [h.cards.mako.publicKey] }).join(), /current maintenance key/);
});

// ─────────────────────────────────────────────────── what the ledger itself allows

test('the ledger accepts committees VeilCore refuses (why core.mjs checks first)', () => {
  const c = chain();
  const A = newKey();
  const B = newKey();
  // threshold 0: anyone, no signature.
  let u = new L.MaintenanceUpdate(
    c.address,
    [new L.ReplaceAuthority(new L.ContractMaintenanceAuthority([A, B].map(pub), 0, 1n))],
    0n,
  );
  c.send(u.addSignature(0n, sig(c.paperKey, u.dataToSign)));
  const free = new L.MaintenanceUpdate(
    c.address,
    [new L.ReplaceAuthority(new L.ContractMaintenanceAuthority([], 1, 2n))],
    1n,
  );
  c.send(free); // no signature at all, and the ledger takes it
  assert.equal(c.authority().committee.length, 0);
  // A threshold of 2^32 wraps to 0.
  assert.equal(new L.ContractMaintenanceAuthority([pub(A)], 2 ** 32, 0n).threshold, 0);
  // The same key twice: one holder signs as two members.
  const d = chain();
  u = new L.MaintenanceUpdate(
    d.address,
    [new L.ReplaceAuthority(new L.ContractMaintenanceAuthority([A, A, B].map(pub), 2, 1n))],
    0n,
  );
  d.send(u.addSignature(0n, sig(d.paperKey, u.dataToSign)));
  u = new L.MaintenanceUpdate(d.address, [new L.ReplaceAuthority(new L.ContractMaintenanceAuthority([], 1, 2n))], 1n);
  d.send(u.addSignature(0n, sig(A, u.dataToSign)).addSignature(1n, sig(A, u.dataToSign)));
  assert.equal(d.authority().committee.length, 0, 'one person changed a "2 of 3" contract alone');
  // The new authority's counter must be exactly current + 1.
  const e = chain();
  for (const n of [0n, 2n, 5n]) {
    u = new L.MaintenanceUpdate(
      e.address,
      [new L.ReplaceAuthority(new L.ContractMaintenanceAuthority([pub(A)], 1, n))],
      0n,
    );
    refusedBy(e, u.addSignature(0n, sig(e.paperKey, u.dataToSign)), NOT_NORMAL_FORM);
  }
});

// ───────────────────────────────────────────────────────────── the install

test('install: the paper key hands the contract to the 2-of-3 committee, and loses all power', () => {
  const c = chain(['anchor', 'pairDna']);
  const before = c.authority();
  const h = holders();
  const req = install(c, h);
  const after = c.authority();
  assert.deepEqual(
    authorityView(after).committee,
    h.list.map((x) => x.publicKey),
  );
  assert.equal(after.threshold, 2);
  assert.equal(after.counter, before.counter + 1n);
  assert.ok(requestLanded(req, after));
  assert.equal(isRetired(after), false);

  // The old paper key can do nothing now, alone or with a member.
  const r = request(c, [{ kind: 'retire' }]);
  assert.throws(() => signRequest(r, c.paperKey), /not on the contract's current committee/);
  const raw = rebuildRequest(r);
  refusedBy(c, raw.update.addSignature(0n, sig(c.paperKey, raw.update.dataToSign)), BAD_SIGNATURE(0));
  // One committee member alone cannot either.
  const one = assembleSigned(r, [signRequest(r, h.keys.mako)], c.authority());
  assert.equal(one.ok, false);
  assert.match(one.problems.join(), /1 valid signature.*2 are needed/);
  refusedBy(c, raw.update.addSignature(1n, sig(h.keys.mako, raw.update.dataToSign)), BELOW_THRESHOLD(1));
  assert.equal(c.authority().counter, after.counter, 'nothing changed');
});

test('install refuses a committee that includes the paper key, and a wrong paper key', () => {
  const c = chain();
  const h = holders();
  const withPaper = [makeKeyCard('hunter', c.paperKey), h.cards.mako, h.cards.backup];
  assert.throws(
    () =>
      makeRequest({
        network: NET,
        contractAddress: c.address,
        current: c.authority(),
        actions: [{ kind: 'replace-authority', committee: withPaper, threshold: 2 }],
        forbid: authorityView(c.authority()).committee,
      }),
    /current maintenance key/,
  );
  const req = request(c, [{ kind: 'replace-authority', committee: h.list, threshold: 2 }]);
  assert.throws(() => signRequest(req, newKey()), /not on the contract's current committee/);
});

// ─────────────────────────────────────────────── later changes: two holders sign

test('any two holders can rotate a lost key out; the lost key is then useless', () => {
  const c = chain();
  const h = holders();
  install(c, h);
  const newHunter = newKey();
  const cards = [makeKeyCard('hunter', newHunter), h.cards.mako, h.cards.backup];
  const req = request(c, [{ kind: 'replace-authority', committee: cards, threshold: 2 }], 'hunter lost his key');
  // Signed in any order, on separate machines, sent by someone else.
  const sigs = [signRequest(req, h.keys.backup), signRequest(req, h.keys.mako)].map(roundTrip);
  const a = assembleSigned(req, sigs, c.authority());
  assert.ok(a.ok);
  c.send(a.update);
  assert.ok(requestLanded(req, c.authority()));
  assert.equal(authorityView(c.authority()).committee[0], cards[0].publicKey);
  // The lost key no longer counts, even together with a member.
  const r2 = request(c, [{ kind: 'retire' }]);
  assert.throws(() => signRequest(r2, h.keys.hunter), /not on the contract's current committee/);
  const raw = rebuildRequest(r2).update;
  refusedBy(
    c,
    raw
      .addSignature(0n, sig(h.keys.hunter, raw.dataToSign))
      .addSignature(1n, sig(h.keys.mako, raw.dataToSign)),
    BAD_SIGNATURE(0),
  );
  // The new key does.
  const ok = assembleSigned(r2, [signRequest(r2, newHunter), signRequest(r2, h.keys.mako)], c.authority());
  assert.ok(ok.ok);
  c.send(ok.update);
  assert.ok(isRetired(c.authority()), 'retired: an empty committee');
});

test('a signed change can be used once, and never after another change', () => {
  const c = chain();
  const h = holders();
  install(c, h);
  const D = makeKeyCard('backup', newKey());
  const req = request(c, [{ kind: 'replace-authority', committee: [h.cards.hunter, h.cards.mako, D], threshold: 2 }]);
  const sigs = [signRequest(req, h.keys.hunter), signRequest(req, h.keys.mako)];
  const a = assembleSigned(req, sigs, c.authority());
  assert.ok(a.ok);
  c.send(a.update);
  refusedBy(c, a.update, WRONG_COUNTER); // replayed as is
  const again = assembleSigned(req, sigs, c.authority());
  assert.equal(again.ok, false);
  assert.match(again.problems.join(), /can never be used/);
});

test('signatures that do not count are refused before anything is sent', () => {
  const c = chain();
  const h = holders();
  install(c, h);
  const req = request(c, [{ kind: 'retire' }]);
  const m = signRequest(req, h.keys.mako);
  const b = signRequest(req, h.keys.backup);
  const tally = (sigs) => assembleSigned(req, sigs, c.authority());

  assert.match(tally([m, m]).problems.join(), /second signature from the same key/);
  assert.match(tally([m, { ...b, signature: m.signature }]).problems.join(), /does not verify/);
  assert.match(tally([m, { ...b, index: 0 }]).problems.join(), /not on the committee at the place it claims/);
  const other = request(c, [{ kind: 'remove-key', circuit: 'anchor' }]);
  assert.match(tally([m, signRequest(other, h.keys.backup)]).problems.join(), /different request/);
  assert.match(tally([m, { nonsense: true }]).problems.join(), /not a VeilCore maintenance signature/);
  // Three valid signatures are fine (two are needed; the third is ignored by nobody).
  const all = tally([m, b, signRequest(req, h.keys.hunter)]);
  assert.ok(all.ok);
  assert.equal(all.update.signatures.length, 3);
  // Two good and one bad: sent, with a warning about the bad one.
  const warn = tally([m, b, { ...m, signature: b.signature }]);
  assert.ok(warn.ok);
  assert.equal(warn.warnings.length, 1);
  c.send(warn.update);
  assert.ok(isRetired(c.authority()));
});

test('a request edited after it was made cannot be signed', () => {
  const c = chain();
  const h = holders();
  install(c, h);
  const req = request(c, [{ kind: 'remove-key', circuit: 'anchor' }]);
  const swapped = { ...req, actions: [{ kind: 'retire' }] };
  assert.match(rebuildRequest(swapped).problems.join(), /changed after it was made/);
  assert.throws(() => signRequest(swapped, h.keys.mako), /changed after it was made/);
  // Without its dataToSign it rebuilds, and then shows what it really does.
  const { dataToSign: _ignored, ...bare } = swapped;
  const r = rebuildRequest(bare);
  assert.ok(r.ok);
  assert.match(describeRequest(bare, r).join('\n'), /RETIRE/);
  // Mixing an authority change with other changes is refused.
  assert.throws(
    () =>
      makeRequest({
        network: NET,
        contractAddress: c.address,
        current: c.authority(),
        actions: [{ kind: 'retire' }, { kind: 'remove-key', circuit: 'anchor' }],
      }),
    /only action/,
  );
  // A request against a retired authority is refused.
  const dead = { ...req, current: { committee: [], threshold: 1, counter: '9' } };
  assert.match(rebuildRequest(dead).problems.join(), /retired/);
});

test('mainnet requests say whether the address is the pinned VeilCore contract', () => {
  const c = chain();
  const req = request(c, [{ kind: 'remove-key', circuit: 'anchor' }]);
  const main = { ...req, network: 'mainnet' };
  const r = rebuildRequest(main);
  assert.match(describeRequest(main, r, { pinnedMainnetAddress: c.address }).join('\n'), /the pinned address/);
  assert.match(describeRequest(main, r, { pinnedMainnetAddress: 'ff'.repeat(32) }).join('\n'), /NOT the pinned/);
});

// ──────────────────────────────────────────────────────── circuit keys

test(
  'removing and inserting circuit keys needs two signatures',
  { skip: HAVE_VK ? false : `no verifier key file (${VK_FILE}); set COMMITTEE_TEST_VK` },
  () => {
    const c = chain(['anchor', 'pairDna']);
    const h = holders();
    install(c, h);
    const ops = () => c.state().index(c.address).operations();
    const rm = request(c, [{ kind: 'remove-key', circuit: 'anchor' }]);
    const one = rebuildRequest(rm).update;
    refusedBy(c, one.addSignature(0n, sig(h.keys.hunter, one.dataToSign)), BELOW_THRESHOLD(1));
    c.send(assembleSigned(rm, [signRequest(rm, h.keys.hunter), signRequest(rm, h.keys.backup)], c.authority()).update);
    assert.deepEqual(ops(), ['pairDna']);

    const vk = vkBytes();
    const sha = createHash('sha256').update(vk).digest('hex');
    const hex = Buffer.from(vk).toString('hex');
    assert.throws(
      () =>
        request(c, [{ kind: 'insert-key', circuit: 'anchor', verifierKey: hex, verifierKeySha256: '00'.repeat(32) }]),
      /does not match the SHA-256/,
    );
    const ins = request(c, [
      { kind: 'remove-key', circuit: 'pairDna' },
      { kind: 'insert-key', circuit: 'pairDna', verifierKey: hex, verifierKeySha256: sha },
      { kind: 'insert-key', circuit: 'anchor', verifierKey: hex, verifierKeySha256: sha },
    ]);
    assert.match(describeRequest(ins, rebuildRequest(ins)).join('\n'), new RegExp(sha));
    const before = c.authority().counter;
    c.send(assembleSigned(ins, [signRequest(ins, h.keys.mako), signRequest(ins, h.keys.hunter)], c.authority()).update);
    assert.deepEqual([...ops()].sort(), ['anchor', 'pairDna']);
    assert.equal(c.authority().counter, before + 1n, 'one update, one step of the counter, however many changes');
  },
);

// ─────────────────────── Ledger 9: the install, from the contract as it stands on mainnet
//
// The start is the main contract's shape on mainnet: VeilCore's 24 circuit names, each with
// its compactc 0.31.1 verifier key in the pre-upgrade slot ('v3'), one maintenance key,
// counter 16 (16 key-adding updates). The key files are checked against the hashes in
// deployments/mainnet.json, so these are the keys on chain, not stand-ins. The data is empty
// and the maintenance key is a throwaway: a maintenance update reads neither.

const MAINNET = JSON.parse(readFileSync(path.join(REPO, 'deployments', 'mainnet.json'), 'utf8')).contracts.find(
  (c) => c.name === 'veilcore',
);
const CIRCUITS = Object.keys(MAINNET.circuits);
const keyFile = (name) => path.join(KEYS_DIR, `${name}.verifier`);
const HAVE_KEYS = CIRCUITS.every((n) => existsSync(keyFile(n)));
const needKeys = {
  skip: HAVE_KEYS
    ? false
    : `VeilCore's compiled verifier keys are not in ${KEYS_DIR}: run "npm run compact" in contract/, or set COMMITTEE_TEST_KEYS`,
};

let mainnetShape;
/** A fresh copy of the contract as it stands on mainnet: 24 circuits, one key, counter 16. */
const asOnMainnet = () => {
  if (mainnetShape === undefined) {
    const c = chain();
    const insert = (names) => {
      const u = new L.MaintenanceUpdate(
        c.address,
        names.map((n) => {
          const vk = new Uint8Array(readFileSync(keyFile(n)));
          assert.equal(sha256(vk), MAINNET.circuits[n].verifierKey, `${n}: the key file is the one on mainnet`);
          return new L.VerifierKeyInsert(n, new L.ContractOperationVersionedVerifierKey('v3', vk));
        }),
        c.authority().counter,
      );
      c.send(u.addSignature(0n, sig(c.paperKey, u.dataToSign)));
    };
    // 16 updates, 24 keys: the first carries nine, the other fifteen one each.
    insert(CIRCUITS.slice(0, 9));
    for (const n of CIRCUITS.slice(9)) insert([n]);
    mainnetShape = c;
  }
  return mainnetShape.fork();
};

const operationHashes = (c) => {
  const cs = c.state().index(c.address);
  return Object.fromEntries(
    cs
      .operations()
      .map(String)
      .sort()
      .map((n) => [n, sha256(cs.operation(n).serialize())]),
  );
};

/** The install with the tool, from request to signed update, each file through JSON. */
const toolInstall = (c, h) => {
  const req = roundTrip(
    makeRequest({
      network: NET,
      contractAddress: c.address,
      current: c.authority(),
      actions: [{ kind: 'replace-authority', committee: h.list, threshold: 2 }],
      reason: 'install the committee',
      forbid: authorityView(c.authority()).committee,
    }),
  );
  const signed = assembleSigned(req, [roundTrip(signRequest(req, c.paperKey))], c.authority());
  assert.ok(signed.ok, signed.ok ? '' : signed.problems.join(' '));
  return { req, update: signed.update };
};

/** A change that leaves the contract as it was: one circuit's key removed and put back. */
const sameKeyAgain = (c) => {
  const vk = readFileSync(keyFile('anchor'));
  return request(c, [
    { kind: 'remove-key', circuit: 'anchor' },
    { kind: 'insert-key', circuit: 'anchor', verifierKey: vk.toString('hex'), verifierKeySha256: sha256(vk) },
  ]);
};

test('Ledger 9: the start is the contract as on mainnet (24 circuits, one key, counter 16)', needKeys, () => {
  const c = asOnMainnet();
  const a = authorityView(c.authority());
  assert.equal(CIRCUITS.length, 24);
  assert.deepEqual(c.state().index(c.address).operations().map(String).sort(), [...CIRCUITS].sort());
  assert.deepEqual(a, { committee: [pub(c.paperKey).value], threshold: 1, counter: 16n });
});

test('Ledger 9: the install the tool builds is accepted; the counter becomes 17', needKeys, () => {
  const c = asOnMainnet();
  const h = holders();
  const before = operationHashes(c);
  const { req, update } = toolInstall(c, h);
  // What the people signing and sending are shown: every key in full, the counter, the warning.
  const shown = describeRequest(req, rebuildRequest(req)).join('\n');
  assert.match(shown, new RegExp(`Now: +1 key\\(s\\), 1 signature\\(s\\) needed, counter 16\\.\\n +1\\. ${pub(c.paperKey).value}`));
  assert.match(shown, /After: +3 keys, 2 signatures needed, counter 17\./);
  for (const card of h.list) assert.ok(shown.includes(`${card.publicKey} (${card.holder})`));
  assert.ok(shown.includes(PERMANENT_WARNING));
  assert.match(PERMANENT_WARNING, /wrong committee key is PERMANENT/);

  c.send(update);
  assert.deepEqual(authorityView(c.authority()), {
    committee: h.list.map((x) => x.publicKey),
    threshold: 2,
    counter: 17n,
  });
  assert.ok(requestLanded(req, c.authority()));
  assert.deepEqual(operationHashes(c), before, 'all 24 circuit keys are unchanged');
});

test('Ledger 9: after the install the old key is refused', needKeys, () => {
  const c = asOnMainnet();
  const h = holders();
  const { update: installUpdate } = toolInstall(c, h);
  c.send(installUpdate);
  const req = sameKeyAgain(c);
  // The tool gives the old key no signature, and counts none from it.
  assert.throws(() => signRequest(req, c.paperKey), /not on the contract's current committee/);
  const forged = { ...signRequest(req, h.keys.hunter), signature: sig(c.paperKey, rebuildRequest(req).update.dataToSign).value };
  assert.equal(assembleSigned(req, [forged, signRequest(req, h.keys.mako)], c.authority()).ok, false);
  // The ledger refuses it in every place, alone, doubled, or beside a real member.
  const raw = rebuildRequest(req).update;
  const old = sig(c.paperKey, raw.dataToSign);
  for (const i of [0, 1, 2]) refusedBy(c, raw.addSignature(BigInt(i), old), BAD_SIGNATURE(i));
  refusedBy(c, raw.addSignature(3n, old), NOT_A_MEMBER(3));
  refusedBy(c, raw.addSignature(0n, old).addSignature(1n, old), SIGNATURE_TWICE);
  refusedBy(c, raw.addSignature(0n, old).addSignature(1n, sig(h.keys.mako, raw.dataToSign)), BAD_SIGNATURE(0));
  // The install itself cannot be sent a second time: its one signature is the old key's, and
  // place 0 is now a holder's.
  refusedBy(c, installUpdate, BAD_SIGNATURE(0));
  assert.equal(c.authority().counter, 17n);
});

test('Ledger 9: one signature is refused', needKeys, () => {
  const c = asOnMainnet();
  const h = holders();
  c.send(toolInstall(c, h).update);
  const req = sameKeyAgain(c);
  const raw = rebuildRequest(req).update;
  for (const [i, who] of ['hunter', 'mako', 'backup'].entries()) {
    const one = assembleSigned(req, [signRequest(req, h.keys[who])], c.authority());
    assert.equal(one.ok, false);
    assert.match(one.problems.join(), /1 valid signature.*2 are needed/);
    refusedBy(c, raw.addSignature(BigInt(i), sig(h.keys[who], raw.dataToSign)), BELOW_THRESHOLD(1));
  }
  refusedBy(c, raw, BELOW_THRESHOLD(0)); // and none at all
  assert.equal(c.authority().counter, 17n);
});

test('Ledger 9: the same holder signing twice is refused', needKeys, () => {
  const c = asOnMainnet();
  const h = holders();
  c.send(toolInstall(c, h).update);
  const req = sameKeyAgain(c);
  const m = signRequest(req, h.keys.mako);
  const twice = assembleSigned(req, [m, roundTrip(m)], c.authority());
  assert.equal(twice.ok, false);
  assert.match(twice.problems.join(), /second signature from the same key/);
  // Under another member's place: the tool refuses it, and so does the ledger.
  assert.equal(assembleSigned(req, [m, { ...m, index: 0, publicKey: h.cards.hunter.publicKey }], c.authority()).ok, false);
  const raw = rebuildRequest(req).update;
  const s = sig(h.keys.mako, raw.dataToSign);
  refusedBy(c, raw.addSignature(0n, s).addSignature(1n, s), SIGNATURE_TWICE);
  refusedBy(c, raw.addSignature(1n, s).addSignature(2n, s), SIGNATURE_TWICE);
  refusedBy(c, raw.addSignature(1n, s).addSignature(1n, s), SIGNATURE_TWICE);
  assert.equal(c.authority().counter, 17n);
});

test('Ledger 9: every pair of two holders is accepted', needKeys, () => {
  const base = asOnMainnet();
  const h = holders();
  base.send(toolInstall(base, h).update);
  const before = operationHashes(base);
  for (const [a, b] of [
    ['hunter', 'mako'],
    ['hunter', 'backup'],
    ['mako', 'backup'],
  ]) {
    const c = base.fork();
    const req = sameKeyAgain(c);
    // Signed in either order, on separate machines.
    const signed = assembleSigned(req, [signRequest(req, h.keys[b]), signRequest(req, h.keys[a])].map(roundTrip), c.authority());
    assert.ok(signed.ok, `${a} and ${b}`);
    c.send(signed.update);
    assert.equal(c.authority().counter, 18n, `${a} and ${b}`);
    assert.equal(c.authority().committee.length, 3);
    assert.deepEqual(operationHashes(c), before);
  }
  assert.equal(base.authority().counter, 17n, 'the copies did not touch the original');
});

test('Ledger 9: a wrong counter is refused', needKeys, () => {
  const c = asOnMainnet();
  const h = holders();
  const current = authorityView(c.authority());
  for (const counter of [15n, 17n, 0n]) {
    const req = roundTrip(
      makeRequest({
        network: NET,
        contractAddress: c.address,
        current: { ...current, counter },
        actions: [{ kind: 'replace-authority', committee: h.list, threshold: 2 }],
      }),
    );
    const s = signRequest(req, c.paperKey);
    // The tool refuses to put it together against the chain as it is.
    const put = assembleSigned(req, [s], c.authority());
    assert.equal(put.ok, false, `counter ${counter}`);
    assert.match(put.problems.join(), /chain's counter is 16.*can never be used/s);
    // And the ledger refuses it when it is sent anyway.
    const raw = rebuildRequest(req).update;
    refusedBy(c, raw.addSignature(0n, sk(s.signature)), WRONG_COUNTER);
  }
  // The right counter for the update, a wrong one inside the new authority (it must be 17).
  for (const next of [16n, 18n]) {
    const u = new L.MaintenanceUpdate(
      c.address,
      [new L.ReplaceAuthority(new L.ContractMaintenanceAuthority(h.list.map((x) => sk(x.publicKey)), 2, next))],
      16n,
    );
    refusedBy(c, u.addSignature(0n, sig(c.paperKey, u.dataToSign)), NOT_NORMAL_FORM);
  }
  assert.equal(c.authority().counter, 16n);
  assert.equal(c.authority().committee.length, 1);
});

test('Ledger 9: a signature made with ledger-v8 is refused', needKeys, () => {
  const c = asOnMainnet();
  const h = holders();
  const { req, update } = toolInstall(c, h);
  const raw = rebuildRequest(req).update;
  // The same change as Ledger 8 writes it, signed by the same key with ledger-v8.
  const u8 = new L8.MaintenanceUpdate(
    c.address,
    [new L8.ReplaceAuthority(new L8.ContractMaintenanceAuthority(h.list.map((x) => x.publicKey), 2, 17n))],
    16n,
  );
  assert.equal(L8.signatureVerifyingKey(c.paperKey), pub(c.paperKey).value, 'the key itself is the same on both');
  assert.notEqual(Buffer.from(u8.dataToSign).toString('hex'), Buffer.from(raw.dataToSign).toString('hex'));
  const sig8 = L8.signData(c.paperKey, u8.dataToSign);
  assert.ok(L8.verifySignature(L8.signatureVerifyingKey(c.paperKey), u8.dataToSign, sig8), 'valid on Ledger 8');
  // In a signature file of today's format: it does not verify.
  const good = signRequest(req, c.paperKey);
  const file8 = assembleSigned(req, [{ ...good, signature: sig8 }], c.authority());
  assert.equal(file8.ok, false);
  assert.match(file8.problems.join(), /does not verify.*Ledger 8/);
  // In a file the Ledger 8 tool wrote: refused by its format, as is a Ledger 8 request.
  const old = assembleSigned(req, [{ ...good, format: 'veilcore-maintenance-signature/v1', signature: sig8 }], c.authority());
  assert.equal(old.ok, false);
  assert.match(old.problems.join(), /before Midnight's Ledger 9 upgrade/);
  assert.match(
    rebuildRequest({ ...req, format: 'veilcore-maintenance-request/v1' }).problems.join(),
    /before Midnight's Ledger 9 upgrade/,
  );
  // Sent anyway: the ledger refuses it, and nothing changes.
  refusedBy(c, raw.addSignature(0n, sk(sig8)), BAD_SIGNATURE(0));
  assert.equal(c.authority().counter, 16n);
  // A Ledger 8 transaction is not even read by Ledger 9.
  const tx8 = L8.Transaction.fromParts(
    NET,
    undefined,
    undefined,
    L8.Intent.new(new Date(Date.now() + 3_600_000)).addMaintenanceUpdate(u8.addSignature(0n, sig8)),
  );
  assert.throws(() => L.Transaction.deserialize('signature', 'pre-proof', 'pre-binding', tx8.serialize()));
  // The Ledger 9 signature over the same change is accepted.
  c.send(update);
  assert.equal(c.authority().counter, 17n);
});

test('Ledger 9: the transaction is read and accepted by the wallet\'s copy of ledger-v9 too (what midnight-js 5.0.1 and the wallet use)', needKeys, () => {
  const c = asOnMainnet();
  const { update } = toolInstall(c, holders());
  const bytes = c.tx(update).serialize();
  const tx = LWallet.Transaction.deserialize('signature', 'pre-proof', 'pre-binding', bytes);
  const state = LWallet.LedgerState.deserialize(c.state().serialize());
  const strict = new LWallet.WellFormedStrictness();
  strict.enforceBalancing = false;
  strict.verifyContractProofs = false;
  strict.verifyNativeProofs = false;
  const now = BigInt(Math.floor(Date.now() / 1000));
  const [next, result] = state.apply(
    tx.eraseProofs().wellFormed(state, strict, new Date()),
    new LWallet.TransactionContext(state, {
      secondsSinceEpoch: now,
      secondsSinceEpochErr: 30,
      parentBlockHash: '00'.repeat(32),
      lastBlockTime: now - 6n,
    }),
  );
  assert.equal(result.type, 'success');
  assert.equal(next.index(c.address).maintenanceAuthority.counter, 17n);
  // The fee a replace-authority costs is computed the same by both versions.
  const fee = (Lx, t) => t.fees(Lx.LedgerParameters.initialParameters());
  assert.equal(fee(L, c.tx(update)), fee(LWallet, tx));
});

// ────────────────────────────────────────────── sending, against the same ledger

/**
 * midnight-js 5 providers over a local ledger on Ledger 9 (protocol version 2.x), whose
 * indexer hands over Ledger 9 state bytes. A maintenance update has no circuit to prove:
 * proving it only changes its stage.
 */
const framework = (c, { watch, submit, protocolVersion = 2_001_000, networkId = NET }) => {
  const placeholderProver = {
    check: async () => [],
    prove: async () => new L.Proof('0100').serialize(),
    lookupKey: async () => undefined,
  };
  const read9 = (tx) => tx.deserialize({ v9: L.Transaction });
  return {
    publicDataProvider: {
      queryContractState: async (a) => ({
        protocolVersion,
        contractState: SerializedContractState.fromBytes('v9', c.state().index(a).serialize()),
      }),
      queryLatestProtocolVersion: async () => protocolVersion,
      watchForTxData: async (txId) => {
        if (watch()) throw new Error('websocket closed');
        return { era: 'v9', txId, txHash: txId, blockHeight: 1, status: 'SucceedEntirely' };
      },
    },
    proofProvider: createProofProviderFromHandlers({
      v8: undefined,
      v9: (tx) => read9(tx).prove(placeholderProver, L.CostModel.initialCostModel()),
    }),
    walletProvider: createWalletProviderFromHandlers({
      v8: undefined,
      v9: async (tx) => read9(tx).bind(),
      getCoinPublicKey: () => '00'.repeat(32),
      getEncryptionPublicKey: () => '00'.repeat(32),
    }),
    midnightProvider: createMidnightProviderFromHandlers({
      v8: undefined,
      v9: async (tx) => submit(read9(tx)),
    }),
    config: { networkId, ttlSeconds: 3600 },
  };
};

const signedInstall = (c, h) => {
  const req = request(c, [{ kind: 'replace-authority', committee: h.list, threshold: 2 }]);
  const signed = assembleSigned(req, [signRequest(req, c.paperKey)], c.authority());
  assert.ok(signed.ok);
  return { req, update: signed.update, landed: (a) => requestLanded(req, a) };
};

test('sendMaintenanceUpdate: refused before anything is built on a network still on Ledger 8', async () => {
  const c = chain();
  const { update, landed } = signedInstall(c, holders());
  let submitted = 0;
  const notForked = framework(c, { watch: () => false, submit: () => `tx${++submitted}`, protocolVersion: 1_000_000 });
  await assert.rejects(
    () => sendMaintenanceUpdate(notForked, c.address, update, landed, { waitMs: 1 }),
    /not on Midnight Ledger 9.*Nothing was built or sent/s,
  );
  assert.equal(submitted, 0);
  assert.equal(c.authority().counter, 0n, 'nothing changed on chain');
});

test('sendMaintenanceUpdate: mainnet is refused unless the caller allows it', async () => {
  const c = chain();
  const { update, landed } = signedInstall(c, holders());
  let asked = 0;
  let submitted = 0;
  const mainnet = framework(c, { watch: () => false, submit: () => `tx${++submitted}`, networkId: 'mainnet' });
  const read = mainnet.publicDataProvider.queryContractState;
  mainnet.publicDataProvider.queryContractState = async (a) => (asked++, read(a));
  for (const options of [undefined, {}, { allowMainnet: false }, { allowMainnet: 'yes' }, { allowMainnet: 1 }])
    await assert.rejects(() => sendMaintenanceUpdate(mainnet, c.address, update, landed, options), (e) => e.message === MAINNET_REFUSAL);
  assert.equal(asked, 0, 'refused before the chain is even read');
  assert.equal(submitted, 0);
  assert.equal(c.authority().counter, 0n, 'nothing changed');
});

test("readAuthorityNow reads the authority from either ledger's state bytes", async () => {
  const c = chain();
  const read9 = await readAuthorityNow(framework(c, { watch: () => false, submit: () => '' }).publicDataProvider, c.address);
  assert.deepEqual(read9, { committee: [pub(c.paperKey).value], threshold: 1, counter: 0n });
  // A Ledger 8 state (a network not yet upgraded): keys are bare hex; the view is the same.
  const cs8 = new L8.ContractState();
  cs8.maintenanceAuthority = new L8.ContractMaintenanceAuthority([pub(c.paperKey).value], 1, 3n);
  const read8 = await readAuthorityNow(
    { queryContractState: async () => ({ contractState: SerializedContractState.fromBytes('v8', cs8.serialize()) }) },
    c.address,
  );
  assert.deepEqual(read8, { committee: read9.committee, threshold: 1, counter: 3n });
});

test('sendMaintenanceUpdate: sent once, confirmed from the chain, never twice', async () => {
  const c = chain();
  const h = holders();
  const { update, landed } = signedInstall(c, h);
  let submitted = 0;
  let loseConfirmation = false;
  const providers = framework(c, {
    watch: () => loseConfirmation,
    submit: (tx) => {
      submitted++;
      c.apply(tx);
      return `tx${submitted}`;
    },
  });
  const r = await sendMaintenanceUpdate(providers, c.address, update, landed, { waitMs: 1 });
  assert.equal(r.sent, true);
  assert.equal(submitted, 1);
  assert.equal(r.authority.threshold, 2);
  const again = await sendMaintenanceUpdate(providers, c.address, update, landed, { waitMs: 1 });
  assert.equal(again.sent, false, 'run again: the chain shows it, nothing is sent');
  assert.equal(submitted, 1);

  // Landed, but the confirmation was lost: the chain says it landed, so it is not an error.
  const d = chain();
  const second = signedInstall(d, h);
  loseConfirmation = true;
  const p2 = framework(d, { watch: () => loseConfirmation, submit: (tx) => (d.apply(tx), 'txL') });
  const lost = await sendMaintenanceUpdate(p2, d.address, second.update, second.landed, { waitMs: 1 });
  assert.equal(lost.sent, true);
  assert.ok(second.landed(d.authority()));

  // Refused by the network: the error comes back, nothing is claimed.
  loseConfirmation = false;
  const e = chain();
  const req3 = request(e, [{ kind: 'replace-authority', committee: h.list, threshold: 2 }]);
  const bad = rebuildRequest(req3).update.addSignature(0n, sig(newKey(), rebuildRequest(req3).update.dataToSign));
  const p3 = framework(e, { watch: () => false, submit: (tx) => (e.apply(tx), 'txR') });
  await assert.rejects(
    () => sendMaintenanceUpdate(p3, e.address, bad, (a) => requestLanded(req3, a), { waitMs: 1 }),
    // midnight-js 5 wraps a provider's failure (ProviderFailedError); the ledger's reason is its cause.
    (err) => /invalid/.test(String(err?.cause?.message ?? err?.message)),
  );
  assert.equal(e.authority().committee.length, 1);
});

test('before anything is sent: the transaction must read back the same in the ledger copy the wallet uses', async () => {
  const c = chain();
  const { update, landed } = signedInstall(c, holders());
  // `ledger-v9-committee` built it; @midnightntwrk/ledger-v9 (midnight-js 5.0.1, the wallet) reads the same bytes.
  // Both are 1.0.2, installed under two names.
  assert.equal(LWallet.Transaction === L.Transaction, false, 'two separate copies of the ledger');
  assert.doesNotThrow(() => assertReadableByWalletLedger(c.tx(update), update));
  const bytes = c.tx(update).serialize();
  const back = LWallet.Transaction.deserialize('signature', 'pre-proof', 'pre-binding', bytes);
  assert.deepEqual(Buffer.from(back.serialize()), Buffer.from(bytes));
  assert.deepEqual(
    Buffer.from(L.Transaction.deserialize('signature', 'pre-proof', 'pre-binding', back.serialize()).serialize()),
    Buffer.from(bytes),
  );
  // A wallet ledger that cannot read it, reads it differently, or reads another update: stopped.
  const cannot = { deserialize: () => { throw new Error('unknown tag'); } };
  const differs = { deserialize: () => ({ serialize: () => bytes.slice(1), intents: new Map() }) };
  const other = rebuildRequest(request(c, [{ kind: 'retire' }])).update;
  for (const [decoder, u, why] of [
    [cannot, update, /does not read this transaction as it was built \(it could not be read: unknown tag\)/],
    [differs, update, /does not read this transaction as it was built \(it reads back as different bytes\)/],
    [undefined, other, /does not read this transaction as it was built \(it does not hold this one maintenance update\)/],
  ])
    assert.throws(() => assertReadableByWalletLedger(c.tx(update), u, decoder), why);
  // In the sending path it comes before the proof server and the wallet: nothing is submitted.
  let submitted = 0;
  const providers = framework(c, { watch: () => false, submit: () => `tx${++submitted}` });
  await assert.rejects(
    () => sendMaintenanceUpdate(providers, c.address, update, landed, { waitMs: 1, walletLedgerTransaction: cannot }),
    /it could not be read: unknown tag\)\. The two ledger versions in this tool no longer agree\. Nothing was sent\./,
  );
  assert.equal(submitted, 0);
  assert.equal(c.authority().counter, 0n, 'nothing changed on chain');
});

// ──────────────────────────────────────────────────────────── the offline tool

// Every folder a test makes holds throwaway keys: each is removed when the run ends.
const TMP_DIRS = [];
const tmp = () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'committee-test-'));
  TMP_DIRS.push(dir);
  return dir;
};
after(() => {
  for (const dir of TMP_DIRS) rmSync(dir, { recursive: true, force: true });
});
/** Run cli.mjs main with these answers typed in; returns the exit code and the screen. */
const cli = async (argv, answers = [], cwd) => {
  const input = new PassThrough();
  const output = new PassThrough();
  let screen = '';
  output.on('data', (d) => (screen += d));
  for (const a of answers) input.write(`${a}\n`);
  input.end();
  const here = process.cwd();
  if (cwd) process.chdir(cwd);
  try {
    const code = await main(argv, makeIo(input, output));
    return { code, screen };
  } finally {
    process.chdir(here);
  }
};

test('keygen --out: the key goes to a 0600 file, never on screen; never over a file; never in a synced folder', async () => {
  const dir = tmp();
  const key = path.join(dir, 'mako.key.json');
  const r = await cli(['keygen', '--holder', 'mako', '--out', key], [], dir);
  assert.equal(r.code, 0, r.screen);
  assert.equal(statSync(key).mode & 0o777, 0o600);
  const stored = JSON.parse(readFileSync(key, 'utf8'));
  assert.doesNotMatch(r.screen, new RegExp(stored.signingKey));
  assert.match(stored.warning, /Never send it to anyone/);
  const card = JSON.parse(readFileSync(path.join(dir, 'committee-key-mako.json'), 'utf8'));
  assert.equal(checkKeyCard(card).ok, true);
  assert.doesNotMatch(JSON.stringify(card), new RegExp(stored.signingKey));
  // Never over an existing key file or card.
  const again = await cli(['keygen', '--holder', 'mako', '--out', key, '--card', 'other.json'], [], dir);
  assert.equal(again.code, 1);
  assert.match(again.screen, /already exists/);
  assert.equal(JSON.parse(readFileSync(key, 'utf8')).signingKey, stored.signingKey, 'untouched');
  // check: the stored copy against the card.
  assert.equal((await cli(['check', '--card', 'committee-key-mako.json', '--key-file', key], [], dir)).code, 0);
  assert.equal((await cli(['check', '--card', 'committee-key-mako.json'], [stored.signingKey], dir)).code, 0);
  const wrong = await cli(['check', '--card', 'committee-key-mako.json'], [newKey()], dir);
  assert.equal(wrong.code, 1);
  assert.match(wrong.screen, /NOT the one/);
  // Places a key file must not go.
  const home = '/Users/hunter';
  assert.match(unsafeKeyPath('/Users/hunter/Library/Mobile Documents/com~apple~CloudDocs/k.json', home), /iCloud/);
  assert.match(unsafeKeyPath('/Users/hunter/Dropbox/k.json', home), /cloud-synced/);
  assert.match(unsafeKeyPath('/Users/hunter/Desktop/k.json', home), /Desktop and Documents/);
  assert.match(unsafeKeyPath(path.resolve(import.meta.dirname, 'k.json'), home), /code folder/);
  assert.equal(unsafeKeyPath('/Volumes/KEYS/k.json', home), null);
});

test('keygen --paper: shown once, checked back from paper, written nowhere', async () => {
  const dir = tmp();
  const input = new PassThrough();
  const output = new PassThrough();
  let screen = '';
  let key;
  output.on('data', (d) => {
    screen += d;
    const m = String(d).match(/^ {2}((?:[0-9a-f]{8} ){7}[0-9a-f]{8})$/m);
    if (m && key === undefined) {
      key = m[1].replace(/ /g, '');
      input.write('WRITTEN\n');
      input.write(`${newKey()}\n`); // a copying mistake first
      input.write(`${m[1]}\n`); // then the right one, with its spaces
      input.end();
    }
  });
  const here = process.cwd();
  process.chdir(dir);
  let code;
  try {
    code = await main(['keygen', '--holder', 'backup', '--paper'], makeIo(input, output));
  } finally {
    process.chdir(here);
  }
  assert.equal(code, 0, screen);
  assert.match(screen, /does not match/);
  assert.match(screen, /Your paper copy matches/);
  const card = JSON.parse(readFileSync(path.join(dir, 'committee-key-backup.json'), 'utf8'));
  assert.equal(card.publicKey, pub(key).value);
  assert.doesNotMatch(readFileSync(path.join(dir, 'committee-key-backup.json'), 'utf8'), new RegExp(key));
});

test('sign: shows the change, asks for SIGN, writes a signature that counts', async () => {
  const c = chain();
  const h = holders();
  install(c, h);
  const dir = tmp();
  const req = request(c, [{ kind: 'remove-key', circuit: 'anchor' }], 'switch off a broken circuit');
  writeFileSync(path.join(dir, 'req.json'), JSON.stringify(req));
  const no = await cli(['sign', '--request', 'req.json'], ['no'], dir);
  assert.equal(no.code, 1);
  assert.match(no.screen, /Remove the verifier key of circuit "anchor"/);
  assert.match(no.screen, /switch off a broken circuit/);
  const yes = await cli(['sign', '--request', 'req.json', '--out', 'm.json'], ['SIGN', h.keys.mako], dir);
  assert.equal(yes.code, 0, yes.screen);
  assert.doesNotMatch(yes.screen, new RegExp(h.keys.mako));
  const s1 = JSON.parse(readFileSync(path.join(dir, 'm.json'), 'utf8'));
  const keyFile = path.join(tmp(), 'b.json');
  writeFileSync(keyFile, JSON.stringify({ signingKey: h.keys.backup }));
  assert.equal(
    (await cli(['sign', '--request', 'req.json', '--key-file', keyFile, '--out', 'b.json'], ['SIGN'], dir)).code,
    0,
  );
  const s2 = JSON.parse(readFileSync(path.join(dir, 'b.json'), 'utf8'));
  assert.ok(assembleSigned(req, [s1, s2], c.authority()).ok);
  // A key not on the committee gets no signature file.
  const out = await cli(['sign', '--request', 'req.json', '--out', 'x.json'], ['SIGN', c.paperKey], dir);
  assert.equal(out.code, 1);
  assert.match(out.screen, /not on the contract's current committee/);
  assert.equal(existsSync(path.join(dir, 'x.json')), false);
  // On mainnet it signs only for a pinned VeilCore contract (the three of them: see the tests
  // "on mainnet the offline tool signs and confirms for exactly the three pinned contracts").
  writeFileSync(path.join(dir, 'main.json'), JSON.stringify({ ...req, network: 'mainnet' }));
  const pin = await cli(['sign', '--request', 'main.json', '--out', 'y.json'], ['SIGN', h.keys.mako], dir);
  assert.equal(pin.code, 1);
  assert.match(pin.screen, /NOT one of the pinned VeilCore contracts/);
  assert.match(pin.screen, /on mainnet this tool signs only for a pinned VeilCore contract .* Nothing was signed\./);
  assert.equal(existsSync(path.join(dir, 'y.json')), false);
});

test('keygen --practice: a practice card needs the flag and the name, and says what it is', async () => {
  const dir = tmp();
  const key = path.join(dir, 'p.key');
  const made = await cli(['keygen', '--practice', '--holder', 'practice-mako', '--out', key], [], dir);
  assert.equal(made.code, 0, made.screen);
  assert.match(made.screen, /PRACTICE KEY: for a rehearsal only\. Its card is marked as practice and is refused on mainnet\./);
  const card = JSON.parse(readFileSync(path.join(dir, 'committee-key-practice-mako.json'), 'utf8'));
  assert.equal(card.practice, true);
  assert.deepEqual(checkKeyCard(card), { ok: true, holder: 'practice-mako', publicKey: card.publicKey, practice: true });
  assert.equal(JSON.parse(readFileSync(key, 'utf8')).practice, true);
  const checked = await cli(['check', '--card', 'committee-key-practice-mako.json', '--key-file', key], [], dir);
  assert.equal(checked.code, 0);
  assert.match(checked.screen, /This is a PRACTICE card: for a rehearsal only\. It is refused on mainnet\./);
  // The flag without the name, the name without the flag, the flag with a value: nothing is made.
  const noName = await cli(['keygen', '--practice', '--holder', 'mako', '--out', path.join(dir, 'a.key')], [], dir);
  assert.equal(noName.code, 1);
  assert.match(noName.screen, /A practice key's holder name must start with "practice-": --practice --holder practice-mako\. Nothing was made\./);
  const noFlag = await cli(['keygen', '--holder', 'practice-hunter', '--out', path.join(dir, 'b.key')], [], dir);
  assert.equal(noFlag.code, 1);
  assert.match(noFlag.screen, /A holder name that starts with "practice-" is for rehearsals: add --practice\. Nothing was made\./);
  const valued = await cli(['keygen', '--holder', 'practice-x', '--practice', 'yes', '--out', path.join(dir, 'c.key')], [], dir);
  assert.equal(valued.code, 1);
  assert.match(valued.screen, /--practice takes no value\. Nothing was made\./);
  for (const f of ['a.key', 'b.key', 'c.key', 'committee-key-mako.json', 'committee-key-practice-hunter.json'])
    assert.equal(existsSync(path.join(dir, f)), false, f);
  // A real key says nothing about practice.
  const real = await cli(['keygen', '--holder', 'mako', '--out', path.join(dir, 'm.key')], [], dir);
  assert.equal(real.code, 0);
  assert.doesNotMatch(real.screen, /PRACTICE/);
  assert.equal('practice' in JSON.parse(readFileSync(path.join(dir, 'committee-key-mako.json'), 'utf8')), false);
});

test('confirm: a new holder signs the check code from the dry-run record, offline, with the stored key', async () => {
  const c = chain();
  const h = holders();
  const dir = tmp();
  const req = request(c, [{ kind: 'replace-authority', committee: h.list, threshold: 2 }]);
  const digest = sha256(rebuildRequest(req).update.dataToSign);
  const record = { format: DRY_RUN_FORMAT, network: NET, dataToSignSha256: digest, request: req };
  const write = (name, value) => writeFileSync(path.join(dir, name), JSON.stringify(value));
  write('dry.json', record);
  for (const who of ['hunter', 'mako', 'backup']) write(`${who}.json`, h.cards[who]);
  const base = ['confirm', '--record', 'dry.json'];

  // Not typed: nothing signed. The change and its check code are shown first.
  const no = await cli([...base, '--card', 'mako.json', '--out', 'no.json'], ['yes'], dir);
  assert.equal(no.code, 1);
  assert.match(no.screen, new RegExp(`Check code: ${digest.slice(0, 16)}`));
  assert.match(no.screen, /After: +3 keys, 2 signatures needed, counter 1\./);
  assert.match(no.screen, /Not confirmed\. Nothing was signed\./);
  // Real cards on a test network: a warning for each, not a refusal. Practice cards: none.
  assert.equal(no.screen.match(/WARNING: "(hunter|mako|backup)" \(.{17}\) is NOT a practice card, and this is undeployed/g).length, 3);
  const quiet = practiceHolders();
  const pr = request(c, [{ kind: 'replace-authority', committee: quiet.list, threshold: 2 }]);
  write('p-req.json', pr);
  const shown = await cli(['read', '--request', 'p-req.json'], [], dir);
  assert.equal(shown.code, 0);
  assert.doesNotMatch(shown.screen, /NOT a practice card/);
  write('real-req.json', req);
  assert.match((await cli(['read', '--request', 'real-req.json'], [], dir)).screen, /WARNING: "hunter" .* is NOT a practice card/);
  // A stored copy that is not the card's key (the typo this step exists to find): nothing written.
  const typo = await cli([...base, '--card', 'mako.json', '--out', 'typo.json'], ['CONFIRM', newKey()], dir);
  assert.equal(typo.code, 1);
  assert.match(typo.screen, /That key is NOT the one on mako's card .* Nothing was signed\. Tell the person installing the committee: it must not be sent\./);
  // From paper, and from a key file: the key is never on screen or in the file.
  const yes = await cli([...base, '--card', 'mako.json', '--out', 'c-mako.json'], ['CONFIRM', h.keys.mako], dir);
  assert.equal(yes.code, 0, yes.screen);
  assert.match(yes.screen, new RegExp(`Confirmed by mako \\(.{17}\\) for check code ${digest.slice(0, 16)}\\.`));
  assert.doesNotMatch(yes.screen, new RegExp(h.keys.mako));
  assert.doesNotMatch(readFileSync(path.join(dir, 'c-mako.json'), 'utf8'), new RegExp(h.keys.mako));
  const files = [JSON.parse(readFileSync(path.join(dir, 'c-mako.json'), 'utf8'))];
  for (const who of ['hunter', 'backup']) {
    const keyFile = path.join(tmp(), `${who}.key`);
    writeFileSync(keyFile, JSON.stringify({ signingKey: h.keys[who] }));
    const r = await cli([...base, '--card', `${who}.json`, '--key-file', keyFile, '--out', `c-${who}.json`], ['CONFIRM'], dir);
    assert.equal(r.code, 0, r.screen);
    files.push(JSON.parse(readFileSync(path.join(dir, `c-${who}.json`), 'utf8')));
  }
  assert.deepEqual(confirmationProblems(req, files), [], 'the three files are what the sending tool needs');
  // A card that is not one of the three.
  const eve = newKey();
  write('eve.json', makeKeyCard('eve', eve));
  const out = await cli([...base, '--card', 'eve.json', '--out', 'eve-c.json'], ['CONFIRM', eve], dir);
  assert.equal(out.code, 1);
  assert.match(out.screen, /"eve" \(.{17}\) is not one of the keys this change installs\. .* Nothing was signed\./);
  // A record whose check code is not its request's, an old-format record, a change with no committee.
  write('edited.json', { ...record, dataToSignSha256: 'ab'.repeat(32) });
  const edited = await cli(['confirm', '--record', 'edited.json', '--card', 'mako.json'], ['CONFIRM', h.keys.mako], dir);
  assert.equal(edited.code, 1);
  assert.match(edited.screen, /The record says one check code and the change inside it gives another: the file was changed after it was made\./);
  write('v1.json', { ...record, format: 'veilcore-maintenance-dry-run/v1' });
  const v1 = await cli(['confirm', '--record', 'v1.json', '--card', 'mako.json'], ['CONFIRM', h.keys.mako], dir);
  assert.equal(v1.code, 1);
  assert.match(v1.screen, /v1\.json is not a dry-run record \(veilcore-maintenance-dry-run\/v2\)/);
  const retire = request(c, [{ kind: 'retire' }]);
  write('retire.json', { ...record, request: retire, dataToSignSha256: sha256(rebuildRequest(retire).update.dataToSign) });
  const none = await cli(['confirm', '--record', 'retire.json', '--card', 'mako.json'], ['CONFIRM', h.keys.mako], dir);
  assert.equal(none.code, 1);
  assert.match(none.screen, /This change installs no new committee, so there is nothing to confirm\. Nothing was signed\./);
  // On mainnet: only for the pinned contract, and never for practice cards.
  const main = { ...req, network: 'mainnet', dataToSign: undefined };
  write('main.json', { ...record, request: main, dataToSignSha256: sha256(rebuildRequest(main).update.dataToSign) });
  const pin = await cli(['confirm', '--record', 'main.json', '--card', 'mako.json'], ['CONFIRM', h.keys.mako], dir);
  assert.equal(pin.code, 1);
  assert.match(pin.screen, /on mainnet this tool confirms only for a pinned VeilCore contract .* Nothing was signed\./);
  const p = practiceHolders();
  const practice = { ...request(c, [{ kind: 'replace-authority', committee: p.list, threshold: 2 }]), network: 'mainnet', dataToSign: undefined };
  write('practice.json', { ...record, request: practice });
  write('p-hunter.json', p.list[0]);
  const refused = await cli(['confirm', '--record', 'practice.json', '--card', 'p-hunter.json'], ['CONFIRM', p.keys.hunter], dir);
  assert.equal(refused.code, 1);
  assert.match(refused.screen, /This change cannot be confirmed: "practice-hunter" is a PRACTICE card.*never accepted on mainnet/s);
  for (const f of ['no.json', 'typo.json', 'eve-c.json'])
    assert.equal(existsSync(path.join(dir, f)), false, f);
});

// ──────────────────────── the verifier-key slot: V3 for v1, V4 for contract v2
//
// compactc 0.31 (v1) keys go in ContractOperationVersion 'v3'; compactc 0.36 (contract v2,
// ZKIR v3) keys in 'v4' (docs/contract-v2.md 1.2). The tool used to hard-code 'v3'. The slot
// is now a parameter of each key action, checked against the contract's slot
// (request.current.keySlot) and against the key's own header, and the ledger agrees.
//
// fixtures/zkir-v3-example.verifier is a compactc 0.36.1 verifier key from Midnight's
// examples (midnightntwrk/midnight-examples, examples/leaderboard/contract/managed/leaderboard/
// keys/submitScore.verifier, Apache-2.0), SHA-256
// 7e2a95768e28411ef88624a96f8f857c53e662fd84b3fa00301b88bb819cbdba. The v1-format key is
// midnight-js's own ledger-8 test fixture.

const V4_KEY_FILE = path.join(path.dirname(new URL(import.meta.url).pathname), 'fixtures', 'zkir-v3-example.verifier');
const V3_KEY_FILE = path.join(
  REPO,
  'node_modules/@midnight-ntwrk/testkit-js/dist/fixtures/hf/counter-016/compiled/keys/increment.verifier',
);
const v4Key = () => new Uint8Array(readFileSync(V4_KEY_FILE));
const v3Key = () => new Uint8Array(readFileSync(V3_KEY_FILE));
const keyAction = (circuit, vk, keySlot) => ({
  kind: 'insert-key',
  circuit,
  verifierKey: Buffer.from(vk).toString('hex'),
  verifierKeySha256: sha256(vk),
  ...(keySlot === undefined ? {} : { keySlot }),
});
/** A fresh one-key contract on the local ledger, whose request says its keys are in `keySlot`. */
const slotted = (keySlot) => {
  const c = chain();
  const current = () => ({ ...authorityView(c.authority()), ...(keySlot === undefined ? {} : { keySlot }) });
  const req = (actions) =>
    roundTrip(makeRequest({ network: NET, contractAddress: c.address, current: current(), actions, reason: 'slot' }));
  const sendSigned = (r) => c.send(assembleSigned(r, [signRequest(r, c.paperKey)], c.authority()).update);
  return { c, req, sendSigned };
};

test('key slot: absent is v3; a slot must match the contract; unknown slots are refused', () => {
  assert.deepEqual(keySlotFor({ circuit: 'anchor' }, {}), { slot: 'v3' });
  assert.deepEqual(keySlotFor({ circuit: 'anchor', keySlot: 'v3' }, { keySlot: 'v3' }), { slot: 'v3' });
  assert.deepEqual(keySlotFor({ circuit: 'anchor', keySlot: 'v4' }, { keySlot: 'v4' }), { slot: 'v4' });
  assert.match(keySlotFor({ circuit: 'anchor', keySlot: 'v4' }, {}).problem, /keys are in slot V3, .* uses V4/);
  assert.match(keySlotFor({ circuit: 'anchor' }, { keySlot: 'v4' }).problem, /keys are in slot V4, .* uses V3/);
  assert.match(keySlotFor({ circuit: 'anchor', keySlot: 'v3' }, { keySlot: 'v4' }).problem, /wrong slot/);
  assert.match(keySlotFor({ circuit: 'anchor', keySlot: 'v5' }, { keySlot: 'v5' }).problem, /Unknown key slot/);
  assert.match(keySlotFor({ circuit: 'anchor' }, { keySlot: 'V4' }).problem, /unknown slot/);
});

test('key slot: a key says which slot it is for', () => {
  assert.equal(slotOfKeyBytes(v4Key()), 'v4');
  assert.equal(slotOfKeyBytes(v3Key()), 'v3');
  assert.equal(slotOfKeyBytes(new Uint8Array(64)), undefined);
});

test('key slot: a request with no slot rebuilds to the same bytes as before the slot existed', () => {
  const c = chain();
  const vk = v3Key();
  const r = request(c, [keyAction('anchor', vk), { kind: 'remove-key', circuit: 'pairDna' }]);
  const old = new L.MaintenanceUpdate(
    c.address,
    [
      new L.VerifierKeyInsert('anchor', new L.ContractOperationVersionedVerifierKey('v3', vk)),
      new L.VerifierKeyRemove('pairDna', new L.ContractOperationVersion('v3')),
    ],
    c.authority().counter,
  );
  assert.equal(r.dataToSign, Buffer.from(old.dataToSign).toString('hex'));
});

test('key slot: a v2 (0.36.1) key goes in V4 on a V4 contract, and the ledger accepts it', () => {
  const { c, req, sendSigned } = slotted('v4');
  const r = req([keyAction('proveAttested', v4Key(), 'v4')]);
  assert.match(describeRequest(r, rebuildRequest(r)).join('\n'), /slot V4, SHA-256 .*fingerprints-v2\.md/);
  sendSigned(r);
  assert.deepEqual(c.state().index(c.address).operations().map(String), ['proveAttested']);
  // The same bytes, built by hand in V4: what the tool signed is exactly that.
  const byHand = new L.MaintenanceUpdate(
    c.address,
    [new L.VerifierKeyInsert('x', new L.ContractOperationVersionedVerifierKey('v4', v4Key()))],
    0n,
  );
  const r2 = req([keyAction('x', v4Key(), 'v4')]);
  assert.notEqual(r2.dataToSign, Buffer.from(byHand.dataToSign).toString('hex'), 'counter moved on');
  const again = new L.MaintenanceUpdate(
    c.address,
    [new L.VerifierKeyInsert('x', new L.ContractOperationVersionedVerifierKey('v4', v4Key()))],
    c.authority().counter,
  );
  assert.equal(r2.dataToSign, Buffer.from(again.dataToSign).toString('hex'));
});

test('key slot: the wrong slot is refused before signing, and the ledger would refuse it too', () => {
  // A V4 key with no slot named (so V3) on a V3 contract: refused by the key's own header.
  const v3c = slotted(undefined);
  assert.throws(() => v3c.req([keyAction('a', v4Key())]), /is a V4 key, but it would go in slot V3/);
  // A V3 key named V4 on a V4 contract: refused by its header.
  const v4c = slotted('v4');
  assert.throws(() => v4c.req([keyAction('a', v3Key(), 'v4')]), /is a V3 key, but it would go in slot V4/);
  // A V3 action on a V4 contract, and a V4 action on a V3 contract: refused by the contract's slot.
  assert.throws(() => v4c.req([keyAction('a', v4Key())]), /keys are in slot V4, .* uses V3/);
  assert.throws(() => v4c.req([{ kind: 'remove-key', circuit: 'a' }]), /keys are in slot V4, .* uses V3/);
  assert.throws(() => v3c.req([keyAction('a', v4Key(), 'v4')]), /keys are in slot V3, .* uses V4/);
  // The ledger's own rule, which the checks above mirror: each slot takes only its own keys.
  const raw = (slot, vk) => {
    const u = new L.MaintenanceUpdate(
      v3c.c.address,
      [new L.VerifierKeyInsert('raw', new L.ContractOperationVersionedVerifierKey(slot, vk))],
      v3c.c.authority().counter,
    );
    return u.addSignature(0n, sig(v3c.c.paperKey, u.dataToSign));
  };
  assert.throws(() => v3c.c.send(raw('v3', v4Key())), /verifier-key\[v6\].*got 'midnight:verifier-key\[v7\]/);
  assert.throws(() => v3c.c.send(raw('v4', v3Key())), /verifier-key\[v7\].*got 'midnight:verifier-key\[v6\]/);
});

test('key slot: removing a V4 key needs the V4 slot', () => {
  const { c, req, sendSigned } = slotted('v4');
  sendSigned(req([keyAction('proveValue', v4Key(), 'v4')]));
  sendSigned(req([{ kind: 'remove-key', circuit: 'proveValue', keySlot: 'v4' }]));
  assert.deepEqual(c.state().index(c.address).operations().map(String), []);
});


// ───────────────────────────── mainnet: the three pinned contracts, and nothing else
//
// The offline tool used to sign and confirm on mainnet only for version 1's main contract, so
// the handover of contract version 2 (docs/runbooks/deploy-v2.md, step 18) could not be
// confirmed by any holder. It now accepts exactly the contracts pinned in
// deployments/mainnet.json: version 1's main contract, version 2's main contract and
// version 2's claims contract, each by its address.

const DEPLOYMENTS = JSON.parse(readFileSync(path.join(REPO, 'deployments', 'mainnet.json'), 'utf8'));
const pinnedEntry = (name, version) =>
  DEPLOYMENTS.contracts.find((c) => c.name === name && (c.contractVersion ?? 1) === version);
const V1_MAIN = pinnedEntry('veilcore', 1).address;
const V1_CLAIMS = pinnedEntry('veilcore-claims', 1).address;
const V2_MAIN = pinnedEntry('veilcore', 2).address;
const V2_CLAIMS = pinnedEntry('veilcore-claims', 2).address;

test('the pinned mainnet contracts are version 1 main, version 2 main and version 2 claims, and the list fails closed', () => {
  const p = mainnetPinnedContracts();
  assert.ok(p.ok, p.ok ? '' : p.problem);
  assert.deepEqual(
    p.contracts.map((c) => [c.name, c.version, c.address]),
    [
      ['veilcore', 1, V1_MAIN],
      ['veilcore', 2, V2_MAIN],
      ['veilcore-claims', 2, V2_CLAIMS],
    ],
  );
  assert.equal(V1_MAIN, readMainnetPins().veilcore, "version 1's address is the one in deploy-guard.ts");
  assert.equal(new Set([V1_MAIN, V1_CLAIMS, V2_MAIN, V2_CLAIMS]).size, 4);
  // Version 1's claims contract has no key: it is never in the list.
  assert.equal(p.contracts.some((c) => c.address === V1_CLAIMS), false);
  const guard = { ok: true, veilcore: V1_MAIN, claims: V1_CLAIMS };
  const copy = () => JSON.parse(JSON.stringify(DEPLOYMENTS));
  const refusedFor = (deployments, g = guard) => {
    const r = mainnetPinnedContracts({ deployments, guard: g });
    assert.equal(r.ok, false);
    assert.match(r.problem, /^No mainnet contract is pinned for this tool: /);
    assert.equal('contracts' in r, false);
    return r.problem;
  };
  assert.match(refusedFor(null), /not the mainnet deployment record/);
  assert.match(refusedFor({ ...copy(), network: 'preprod' }), /not the mainnet deployment record/);
  assert.match(refusedFor({ ...copy(), format: 'x' }), /not the mainnet deployment record/);
  assert.match(refusedFor({ ...copy(), contracts: 'none' }), /lists no contracts/);
  // The same contract named twice (a second "version 2 main" slipped in): nothing is pinned.
  const twice = copy();
  twice.contracts.push({ ...pinnedEntry('veilcore', 2), address: 'cd'.repeat(32) });
  assert.match(refusedFor(twice), /names VeilCore's main contract, version 2 2 times/);
  // Two contracts with one address, an address that is not one, an entry for another network.
  const same = copy();
  same.contracts.find((c) => c.name === 'veilcore-claims' && c.contractVersion === 2).address = V2_MAIN;
  assert.match(refusedFor(same), /not the one pinned in scripts\/committee\/pins\.mjs/);
  // (Two contracts with one address is also refused by its own check, reached when a file has no second pin to fail first.)
  const sameV1 = copy();
  sameV1.contracts = sameV1.contracts.filter((c) => !(c.name === 'veilcore-claims' && c.contractVersion === 2));
  sameV1.contracts.find((c) => c.name === 'veilcore' && c.contractVersion === 2).address = V1_MAIN;
  assert.match(refusedFor(sameV1), /not the one pinned in scripts\/committee\/pins\.mjs/);
  const short = copy();
  short.contracts.find((c) => c.name === 'veilcore' && c.contractVersion === 2).address = V2_MAIN.slice(2);
  assert.match(refusedFor(short), /is not a mainnet contract address/);
  const upper = copy();
  upper.contracts.find((c) => c.name === 'veilcore' && c.contractVersion === 2).address = V2_MAIN.toUpperCase();
  assert.match(refusedFor(upper), /is not a mainnet contract address/);
  const elsewhere = copy();
  elsewhere.contracts.find((c) => c.name === 'veilcore' && c.contractVersion === 2).network = 'preprod';
  assert.match(refusedFor(elsewhere), /is not a mainnet contract address/);
  // No version 1 at all, or one that deploy-guard.ts does not agree with.
  const noV1 = copy();
  noV1.contracts = noV1.contracts.filter((c) => !(c.name === 'veilcore' && (c.contractVersion ?? 1) === 1));
  assert.match(refusedFor(noV1), /names VeilCore's main contract, version 1 0 times/);
  assert.match(refusedFor(copy(), { ok: true, veilcore: 'ee'.repeat(32), claims: '' }), /disagree about version 1/);
  assert.match(refusedFor(copy(), { ok: false, problem: 'the guard could not be read' }), /the guard could not be read/);
  // A file from before version 2 was pinned: version 1 only.
  const old = copy();
  old.contracts = old.contracts.filter((c) => (c.contractVersion ?? 1) === 1);
  const v1Only = mainnetPinnedContracts({ deployments: old, guard });
  assert.deepEqual(v1Only.ok && v1Only.contracts.map((c) => c.address), [V1_MAIN]);
});

/** A mainnet request for `address`, with throwaway keys, as a file a holder would be sent. */
const onMainnet = (c, address, actions) =>
  roundTrip(makeRequest({ network: 'mainnet', contractAddress: address, current: c.authority(), actions, reason: 'test' }));
const dryRunRecord = (req) => ({
  format: DRY_RUN_FORMAT,
  network: req.network,
  dataToSignSha256: sha256(rebuildRequest(req).update.dataToSign),
  request: req,
});
/** Change one character of an address. */
const oneOff = (address) => (address[0] === '0' ? '1' : '0') + address.slice(1);

test('on mainnet the offline tool signs and confirms for exactly the three pinned contracts', async () => {
  const c = chain();
  const h = holders();
  const dir = tmp();
  const write = (name, value) => writeFileSync(path.join(dir, name), JSON.stringify(value));
  write('mako.json', h.cards.mako);
  const pinnedOnes = [
    ['v1-main', V1_MAIN, /VeilCore's main contract, version 1 on MAINNET \(the pinned address\)/],
    ['v2-main', V2_MAIN, /VeilCore's main contract, version 2 on MAINNET \(the pinned address\)/],
    ['v2-claims', V2_CLAIMS, /VeilCore's claims contract, version 2 on MAINNET \(the pinned address\)/],
  ];
  for (const [name, address, label] of pinnedOnes) {
    // confirm: the handover's dry-run record for this contract.
    const handover = onMainnet(c, address, [{ kind: 'replace-authority', committee: h.list, threshold: 2 }]);
    write(`${name}-dry.json`, dryRunRecord(handover));
    const yes = await cli(['confirm', '--record', `${name}-dry.json`, '--card', 'mako.json', '--out', `${name}-c.json`], ['CONFIRM', h.keys.mako], dir);
    assert.equal(yes.code, 0, yes.screen);
    assert.match(yes.screen, label);
    assert.doesNotMatch(yes.screen, /NOT/);
    const file = JSON.parse(readFileSync(path.join(dir, `${name}-c.json`), 'utf8'));
    assert.equal(file.contractAddress, address);
    assert.equal(file.network, 'mainnet');
    // sign: a change on this contract, by a key on its committee.
    const change = onMainnet(c, address, [{ kind: 'retire' }]);
    write(`${name}-req.json`, change);
    const signed = await cli(['sign', '--request', `${name}-req.json`, '--out', `${name}-s.json`], ['SIGN', c.paperKey], dir);
    assert.equal(signed.code, 0, signed.screen);
    assert.match(signed.screen, label);
    assert.equal(JSON.parse(readFileSync(path.join(dir, `${name}-s.json`), 'utf8')).contractAddress, address);
    // read says which contract it is, too.
    assert.match((await cli(['read', '--request', `${name}-req.json`], [], dir)).screen, label);
  }
  // Anything else on mainnet: refused, nothing written. Version 1's claims contract (pinned in
  // the file, but it has no key), a made-up address, each pinned address with one character
  // changed, and an address in capitals.
  const others = [
    ['v1-claims', V1_CLAIMS],
    ['unknown', 'ab'.repeat(32)],
    ['off-v1', oneOff(V1_MAIN)],
    ['off-v2', oneOff(V2_MAIN)],
    ['off-v2c', oneOff(V2_CLAIMS)],
  ];
  for (const [name, address] of others) {
    const handover = onMainnet(c, address, [{ kind: 'replace-authority', committee: h.list, threshold: 2 }]);
    write(`${name}-dry.json`, dryRunRecord(handover));
    const no = await cli(['confirm', '--record', `${name}-dry.json`, '--card', 'mako.json', '--out', `${name}-c.json`], ['CONFIRM', h.keys.mako], dir);
    assert.equal(no.code, 1, name);
    assert.match(no.screen, /a MAINNET contract that is NOT one of the pinned VeilCore contracts/);
    assert.ok(no.screen.includes(NOT_PINNED('confirms')), no.screen);
    assert.doesNotMatch(no.screen, /Type CONFIRM/, 'refused before anything is asked');
    write(`${name}-req.json`, onMainnet(c, address, [{ kind: 'retire' }]));
    const unsigned = await cli(['sign', '--request', `${name}-req.json`, '--out', `${name}-s.json`], ['SIGN', c.paperKey], dir);
    assert.equal(unsigned.code, 1, name);
    assert.ok(unsigned.screen.includes(NOT_PINNED('signs')), unsigned.screen);
    assert.doesNotMatch(unsigned.screen, /Type SIGN/);
    for (const f of [`${name}-c.json`, `${name}-s.json`]) assert.equal(existsSync(path.join(dir, f)), false, f);
  }
  // An address is signed as cleaned (no spaces, small letters), so the label and the refusal both
  // go by the cleaned address: a pinned address in capitals or with spaces is the pinned address,
  // and says so; an unpinned one in capitals is still refused. Never one answer on screen and
  // the other in the refusal.
  for (const [name, spelled] of [['caps', V2_MAIN.toUpperCase()], ['spaced', V2_MAIN.match(/.{8}/g).join(' ')]]) {
    const odd = { ...onMainnet(c, V2_MAIN, [{ kind: 'retire' }]), contractAddress: spelled };
    write(`${name}-req.json`, odd);
    const r = await cli(['sign', '--request', `${name}-req.json`, '--out', `${name}-s.json`], ['SIGN', c.paperKey], dir);
    assert.equal(r.code, 0, r.screen);
    assert.match(r.screen, /VeilCore's main contract, version 2 on MAINNET \(the pinned address\)/);
    assert.equal(JSON.parse(readFileSync(path.join(dir, `${name}-s.json`), 'utf8')).contractAddress, V2_MAIN);
  }
  write('caps-off-req.json', { ...onMainnet(c, V2_MAIN, [{ kind: 'retire' }]), contractAddress: oneOff(V2_MAIN).toUpperCase(), dataToSign: undefined });
  const capsOff = await cli(['sign', '--request', 'caps-off-req.json', '--out', 'caps-off-s.json'], ['SIGN', c.paperKey], dir);
  assert.equal(capsOff.code, 1);
  assert.match(capsOff.screen, /NOT one of the pinned VeilCore contracts/);
  assert.doesNotMatch(capsOff.screen, /the pinned address/);
  assert.equal(existsSync(path.join(dir, 'caps-off-s.json')), false);
  // Off mainnet the address is not gated (a test contract has any address), as before.
  write('test-req.json', request(c, [{ kind: 'retire' }]));
  assert.equal((await cli(['sign', '--request', 'test-req.json', '--out', 'test-s.json'], ['SIGN', c.paperKey], dir)).code, 0);
});

test('describeRequest names each pinned mainnet contract, and keeps its old answer without the list', () => {
  const c = chain();
  const pins = mainnetPinnedContracts().contracts;
  const said = (address, options) => {
    const req = { ...request(c, [{ kind: 'retire' }]), network: 'mainnet', contractAddress: address, dataToSign: undefined };
    return describeRequest(req, rebuildRequest(req), options).join('\n');
  };
  assert.match(said(V2_CLAIMS, { pinnedMainnet: pins }), /VeilCore's claims contract, version 2 on MAINNET \(the pinned address\)/);
  assert.match(said(V1_CLAIMS, { pinnedMainnet: pins }), /NOT one of the pinned VeilCore contracts/);
  assert.match(said(V1_MAIN, { pinnedMainnet: [] }), /NOT one of the pinned VeilCore contracts/, 'an empty list pins nothing');
  // The launcher's old call, with version 1's address only.
  assert.match(said(V1_MAIN, { pinnedMainnetAddress: V1_MAIN }), /VeilCore's main contract on MAINNET \(the pinned address\)/);
  assert.match(said(V2_MAIN, { pinnedMainnetAddress: V1_MAIN }), /NOT the pinned VeilCore main contract/);
});

// ─────────────────────────────────────────────── the spare key in two parts
//
// The third key as a spare nobody holds whole: each founder makes one part, and the spare's
// public key is the sum of the two parts' public keys (core.mjs, "The spare key in two parts").
// Everything here is checked against the ledger's own code: the summed key's signatures are
// verified by the ledger, and the handover and the recovery are applied to a local LedgerState.

const GROUP_ORDER = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
/**
 * The test's own way to put two parts together (core.mjs keeps its own private): the spare is
 * (a + b) or (a - b) modulo the group order, whichever has the spare's public key according to
 * the ledger.
 */
const wholeSpare = (a, b, sparePublicKey) => {
  const x = BigInt(`0x${a}`);
  const y = BigInt(`0x${b}`);
  for (const sum of [(x + y) % GROUP_ORDER, (((x - y) % GROUP_ORDER) + GROUP_ORDER) % GROUP_ORDER]) {
    const hex = sum.toString(16).padStart(64, '0');
    if (pub(hex).value === sparePublicKey) return hex;
  }
  throw new Error('the two parts do not add up to that spare');
};

/** Two founders' keys and a spare in two parts, as real cards or as a rehearsal makes them. */
const spareHolders = ({ practice = false } = {}) => {
  const pre = practice ? 'practice-' : '';
  const card = (holder, key) => makeKeyCard(pre + holder, key, undefined, { practice });
  const keys = { hunter: newKey(), mako: newKey(), partHunter: newKey(), partMako: newKey() };
  const cards = {
    hunter: card('hunter', keys.hunter),
    mako: card('mako', keys.mako),
    partHunter: card('spare-part-hunter', keys.partHunter),
    partMako: card('spare-part-mako', keys.partMako),
  };
  cards.spare = makeSpareCard(cards.partHunter, cards.partMako);
  return { keys, cards, list: [cards.hunter, cards.mako, cards.spare] };
};
/** After Hunter loses his key: a new key for him, Mako's key kept, a new spare in two new parts. */
const afterLoss = (h, options) => {
  const n = spareHolders(options);
  n.keys.mako = h.keys.mako;
  n.cards.mako = h.cards.mako;
  n.list = [n.cards.hunter, h.cards.mako, n.cards.spare];
  return n;
};
const CONFIRMERS = ['hunter', 'mako', 'partHunter', 'partMako'];
const confirmEach = (req, h) => CONFIRMERS.map((who) => roundTrip(makeConfirmation(req, h.cards[who], h.keys[who])));
const replaceWith = (c, list, reason = 'test') => request(c, [{ kind: 'replace-authority', committee: list, threshold: 2 }], reason);

test('spare: the sum of two parts signs, and the ledger verifies it, for 200 pairs of fresh parts', () => {
  const message = new TextEncoder().encode('veilcore:test:summed-key');
  for (let i = 0; i < 200; i++) {
    const a = newKey();
    const b = newKey();
    const sum = sumPublicKeys(pub(a).value, pub(b).value);
    assert.ok('value' in sum, sum.problem);
    assert.deepEqual(sumPublicKeys(pub(b).value, pub(a).value), sum, 'the order does not matter');
    // The ledger agrees: the secret (a + b) or (a - b) has exactly that public key...
    const whole = wholeSpare(a, b, sum.value);
    assert.equal(pub(whole).value, sum.value);
    // ...and what it signs verifies under the summed public key, and under neither part's.
    const s = sig(whole, message);
    assert.equal(L.verifySignature(sk(sum.value), message, s), true);
    assert.equal(L.verifySignature(pub(a), message, s), false);
    assert.equal(L.verifySignature(pub(b), message, s), false);
    // Neither part alone signs for the spare.
    assert.equal(L.verifySignature(sk(sum.value), message, sig(a, message)), false);
    assert.equal(L.verifySignature(sk(sum.value), message, sig(b, message)), false);
    // The card built from the two part cards carries that key, whichever founder builds it.
    const partA = makeKeyCard('spare-part-hunter', a);
    const partB = makeKeyCard('spare-part-mako', b);
    const card = makeSpareCard(partA, partB);
    assert.equal(card.publicKey, sum.value);
    assert.deepEqual(makeSpareCard(partB, partA, card.createdAt), card);
    assert.equal(partIndexOf(a, card), 0);
    assert.equal(partIndexOf(b, card), 1);
    assert.equal(partIndexOf(whole, card), -1, 'the whole spare is not a part');
  }
  // What cannot be added: the same key twice, and something that is not a public key.
  const k = pub(newKey()).value;
  assert.match(sumPublicKeys(k, k).problem, /The two parts are the same key/);
  assert.match(sumPublicKeys(k, '00'.repeat(32)).problem, /not a valid public key/);
  assert.match(sumPublicKeys('zz', k).problem, /a public key is exactly 64/);
  // Fixed points anyone can check: the curve's base point G is the key 1, and G + 2G = 3G.
  const one = '0'.repeat(63) + '1';
  const two = '0'.repeat(63) + '2';
  const three = '0'.repeat(63) + '3';
  assert.equal(pub(one).value, '79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798');
  assert.equal(sumPublicKeys(pub(one).value, pub(two).value).value, pub(three).value);
  assert.equal(pub(three).value, 'f9308a019258c31049344f85f89d5229b531c845836f99b08601f113bce036f9');
});

test('spare: signWithSpare signs for the spare from the two parts in either order, and the ledger applies it (25 recoveries)', () => {
  for (let i = 0; i < 25; i++) {
    const c = chain();
    const h = spareHolders();
    install(c, h);
    assert.deepEqual(authorityView(c.authority()).committee, h.list.map((x) => x.publicKey));
    const next = afterLoss(h);
    const req = replaceWith(c, next.list, 'hunter lost his key');
    // A public key is only an x coordinate, so a key and its negative (the group order minus
    // it) are the same key to the ledger. The ledger's own sampler always gives one of the two;
    // a part written the other way must still give the same spare, so some rounds use it.
    const negative = (key) => (GROUP_ORDER - BigInt(`0x${key}`)).toString(16).padStart(64, '0');
    assert.equal(pub(negative(h.keys.partHunter)).value, h.cards.partHunter.publicKey);
    const hunterPart = i % 4 >= 2 ? negative(h.keys.partHunter) : h.keys.partHunter;
    const makoPart = i % 3 === 0 ? negative(h.keys.partMako) : h.keys.partMako;
    const parts = i % 2 === 0 ? [hunterPart, makoPart] : [makoPart, hunterPart];
    const fromSpare = roundTrip(signWithSpare(req, roundTrip(h.cards.spare), ...parts));
    assert.equal(fromSpare.index, 2);
    assert.equal(fromSpare.publicKey, h.cards.spare.publicKey);
    assert.doesNotMatch(JSON.stringify(fromSpare), new RegExp([...Object.values(h.keys), hunterPart, makoPart].join('|')));
    // It is exactly what the whole key would sign (the test's own sum), so nothing else went in.
    assert.equal(
      L.verifySignature(sk(h.cards.spare.publicKey), rebuildRequest(req).update.dataToSign, sk(fromSpare.signature)),
      true,
    );
    // One signature is not enough; with Mako's it is, and the ledger applies it.
    const alone = assembleSigned(req, [fromSpare], c.authority());
    assert.equal(alone.ok, false);
    const a = assembleSigned(req, [fromSpare, roundTrip(signRequest(req, h.keys.mako))], c.authority());
    assert.ok(a.ok, a.ok ? '' : a.problems.join(' '));
    c.send(a.update);
    assert.ok(requestLanded(req, c.authority()));
    assert.deepEqual(authorityView(c.authority()).committee, next.list.map((x) => x.publicKey));
  }
});

test('spare: a spare card is two part cards and their sum; anything edited, swapped or mixed is refused', () => {
  const h = spareHolders();
  const card = roundTrip(h.cards.spare);
  assert.equal(card.format, SPARE_CARD_FORMAT);
  assert.equal(card.holder, 'spare');
  assert.equal('possessionProof' in card, false, 'nobody holds the spare, so nobody proves it: the parts do');
  assert.deepEqual(checkKeyCard(card), {
    ok: true,
    holder: 'spare',
    publicKey: card.publicKey,
    practice: false,
    parts: [
      { holder: 'spare-part-hunter', publicKey: h.cards.partHunter.publicKey },
      { holder: 'spare-part-mako', publicKey: h.cards.partMako.publicKey },
    ],
  });
  assert.doesNotMatch(JSON.stringify(card), new RegExp(Object.values(h.keys).join('|')), 'no secret in it');
  const refusal = (edited) => {
    const r = checkKeyCard(edited);
    assert.equal(r.ok, false);
    return r.problem;
  };
  const other = spareHolders();
  // The public key edited, to another valid key or to another spare's.
  assert.match(refusal({ ...card, publicKey: other.cards.hunter.publicKey }), /not the sum of its two parts/);
  assert.match(refusal({ ...card, publicKey: other.cards.spare.publicKey, fingerprint: other.cards.spare.fingerprint }), /not the sum of its two parts/);
  assert.match(refusal({ ...card, fingerprint: other.cards.spare.fingerprint }), /fingerprint is not its public key's/);
  // A part swapped for another founder-made part: the sum no longer matches.
  assert.match(refusal({ ...card, parts: [card.parts[0], other.cards.partMako] }), /not the sum of its two parts/);
  // A part whose proof was removed or belongs to another key (the attack that picks a part after
  // seeing the other's): the part card is not valid, so the spare is not.
  const { possessionProof: _proof, ...noProof } = card.parts[0];
  assert.match(refusal({ ...card, parts: [noProof, card.parts[1]] }), /a part is not valid\. .*proof does not match the key/);
  assert.match(
    refusal({ ...card, parts: [{ ...card.parts[0], possessionProof: card.parts[1].possessionProof }, card.parts[1]] }),
    /proof does not match the key/,
  );
  const rogue = { ...card.parts[0], publicKey: other.cards.partHunter.publicKey };
  assert.match(refusal({ ...card, parts: [rogue, card.parts[1]] }), /proof does not match the key/);
  // A part renamed (its name is under its proof), the spare renamed, a field added.
  assert.match(refusal({ ...card, parts: [{ ...card.parts[0], holder: 'spare-part-eve' }, card.parts[1]] }), /proof does not match the key/);
  assert.match(refusal({ ...card, holder: 'hunter' }), /its holder name must be "spare"/);
  assert.match(refusal({ ...card, holder: 'practice-spare' }), /its holder name must be "spare"/);
  assert.match(refusal({ ...card, possessionProof: 'ab'.repeat(64) }), /a field this tool does not know \("possessionProof"\)/);
  // One part, three parts, the same part twice, a spare inside a spare.
  assert.match(refusal({ ...card, parts: [card.parts[0]] }), /exactly two part cards/);
  assert.match(refusal({ ...card, parts: [...card.parts, other.cards.partMako] }), /exactly two part cards/);
  assert.match(refusal({ ...card, parts: [card.parts[0], card.parts[0]] }), /both parts name the same holder/);
  assert.match(refusal({ ...card, parts: [card, card.parts[1]] }), /a part must be a one-key card, not another spare/);
  // A committee member's own card is never a part, even under the same key.
  assert.match(refusal({ ...card, parts: [h.cards.hunter, card.parts[1]] }), /"hunter" is not a part: a part's holder name starts with "spare-part-"/);
  assert.throws(() => makeSpareCard(h.cards.hunter, h.cards.partMako), /"hunter" is not a part/);
  assert.throws(() => makeSpareCard(makeKeyCard('spare-part-', newKey()), h.cards.partMako), /is not a part/);
  assert.throws(() => makeSpareCard(card, h.cards.partMako), /not a spare card/);
  // Two parts made from one key under two names add up to nothing useful: refused.
  const k = newKey();
  assert.throws(() => makeSpareCard(makeKeyCard('spare-part-hunter', k), makeKeyCard('spare-part-mako', k)), /The two parts are the same key/);
  // Practice and real never mix, and a practice mark cannot be taken off.
  const p = spareHolders({ practice: true });
  assert.equal(p.cards.spare.holder, 'practice-spare');
  assert.equal(p.cards.spare.practice, true);
  assert.equal(checkKeyCard(roundTrip(p.cards.spare)).practice, true);
  assert.throws(() => makeSpareCard(p.cards.partHunter, h.cards.partMako), /Both parts and the spare must be the same kind/);
  assert.match(refusal({ ...card, parts: [card.parts[0], p.cards.partMako] }), /Both parts and the spare must be the same kind/);
  const { practice: _mark, ...unmarked } = p.cards.spare;
  assert.match(refusal(unmarked), /its holder name must be "spare"/);
  assert.match(refusal({ ...unmarked, holder: 'spare' }), /Both parts and the spare must be the same kind/);
  assert.match(refusal({ ...p.cards.spare, practice: 'yes' }), /"practice" must be true or left out/);
  // A one-key card is still exactly what it was.
  assert.deepEqual(checkKeyCard(roundTrip(h.cards.mako)), { ok: true, holder: 'mako', publicKey: h.cards.mako.publicKey, practice: false });
});

test('spare: it is the third key only; a part is nobody\'s own key and never a member by itself', () => {
  const h = spareHolders();
  assert.deepEqual(committeeProblems(h.list, 2), []);
  assert.match(committeeProblems([h.cards.spare, h.cards.hunter, h.cards.mako], 2).join(' '), /must be the third key \(it is key 1 here\)/);
  assert.match(committeeProblems([h.cards.hunter, h.cards.spare, h.cards.mako], 2).join(' '), /must be the third key \(it is key 2 here\)/);
  const second = spareHolders();
  assert.match(committeeProblems([h.cards.hunter, second.cards.spare, h.cards.spare], 2).join(' '), /Only one of the three keys may be a spare in two parts/);
  // A part given as a member: refused by its name, which its proof covers.
  assert.match(
    committeeProblems([h.cards.hunter, h.cards.mako, h.cards.partHunter], 2).join(' '),
    /"spare-part-hunter" \(.{17}\) is one part of a spare key, not a key of its own/,
  );
  // A founder who uses his own key as his part (a second card over the same key): losing one loses both.
  const lazy = makeSpareCard(makeKeyCard('spare-part-hunter', h.keys.hunter), h.cards.partMako);
  assert.match(
    committeeProblems([h.cards.hunter, h.cards.mako, lazy], 2).join(' '),
    /"spare-part-hunter" \(.{17}\) is also one of the three keys/,
  );
  // The single key in place cannot be a part of the new spare, on install or on any request.
  const c = chain();
  const withPaper = makeSpareCard(makeKeyCard('spare-part-hunter', c.paperKey), h.cards.partMako);
  assert.match(
    committeeProblems([h.cards.hunter, h.cards.mako, withPaper], 2, { forbid: authorityView(c.authority()).committee }).join(' '),
    /is the contract's current maintenance key .* It cannot be a part of the spare/,
  );
  assert.throws(
    () => makeRequest({ network: NET, contractAddress: c.address, current: c.authority(), actions: [{ kind: 'replace-authority', committee: [h.cards.hunter, h.cards.mako, withPaper], threshold: 2 }] }),
    /It cannot be a part of the spare/,
  );
  // A tampered spare card inside a request: the request cannot be made, read or signed.
  const edited = { ...h.cards.spare, parts: [h.cards.spare.parts[0], second.cards.partMako] };
  assert.throws(() => replaceWith(c, [h.cards.hunter, h.cards.mako, edited]), /not the sum of its two parts/);
  const good = replaceWith(c, h.list);
  const swapped = { ...good, actions: [{ ...good.actions[0], committee: [h.cards.hunter, h.cards.mako, edited] }] };
  assert.match(rebuildRequest(swapped).problems.join(' '), /not the sum of its two parts/);
  // What the person signing is shown: the spare, in two parts, and whose.
  const said = describeRequest(good, rebuildRequest(good)).join('\n');
  assert.match(said, /spare \(.{17}\), in two parts: spare-part-hunter \(.{17}\) \+ spare-part-mako \(.{17}\)\./);
  assert.match(said, new RegExp(`3\\. ${h.cards.spare.publicKey} \\(spare, in two parts: spare-part-hunter`));
  // A practice spare is refused on mainnet like any practice card.
  const p = spareHolders({ practice: true });
  assert.match(
    rebuildRequest({ ...replaceWith(c, p.list), network: 'mainnet', dataToSign: undefined }).problems.join(' '),
    /"practice-spare" is a PRACTICE card.*never accepted on mainnet/s,
  );
});

test('spare: the handover is confirmed by the two founders and by each part, in place of the spare itself', () => {
  const c = chain();
  const h = spareHolders();
  const req = replaceWith(c, h.list);
  const digest = sha256(rebuildRequest(req).update.dataToSign);
  const all = confirmEach(req, h);
  assert.deepEqual(all.map((f) => f.format), [CONFIRMATION_FORMAT, CONFIRMATION_FORMAT, PART_CONFIRMATION_FORMAT, PART_CONFIRMATION_FORMAT]);
  assert.deepEqual([all[2].place, all[2].part, all[3].part], [2, 0, 1]);
  assert.equal(all[2].sparePublicKey, h.cards.spare.publicKey);
  assert.deepEqual(confirmationProblems(req, all), []);
  assert.deepEqual(confirmationProblems(req, [all[3], all[1], all[2], all[0]]), [], 'in any order');
  for (const f of all) assert.doesNotMatch(JSON.stringify(f), new RegExp(Object.values(h.keys).join('|')));
  const missingPart = (who) =>
    new RegExp(`No valid confirmation from "${who}" \\(.{17}\\), one part of the spare key, for check code ${digest.slice(0, 16)}`);
  // One part missing, the other part twice, no parts at all: each missing part is named.
  assert.match(confirmationProblems(req, all.slice(0, 3)).join(' '), missingPart('spare-part-mako'));
  assert.equal(confirmationProblems(req, all.slice(0, 3)).length, 1);
  assert.match(confirmationProblems(req, [all[0], all[1], all[2], all[2]]).join(' '), missingPart('spare-part-mako'));
  const noParts = confirmationProblems(req, all.slice(0, 2)).join(' ');
  assert.match(noParts, missingPart('spare-part-hunter'));
  assert.match(noParts, missingPart('spare-part-mako'));
  // A founder's own confirmation is still needed: the parts stand in for the spare only.
  assert.match(confirmationProblems(req, all.slice(1)).join(' '), /No valid confirmation from "hunter"/);
  // The spare cannot be confirmed as a whole, even by someone who put it together.
  assert.throws(() => makeConfirmation(req, h.cards.spare, h.keys.partHunter), /confirmed by its two parts, never as a whole/);
  const whole = wholeSpare(h.keys.partHunter, h.keys.partMako, h.cards.spare.publicKey);
  assert.throws(() => makeConfirmation(req, h.cards.spare, whole), /confirmed by its two parts, never as a whole/);
  const wholeFile = {
    ...all[0],
    holder: 'spare',
    publicKey: h.cards.spare.publicKey,
    place: 2,
    signature: sig(whole, new TextEncoder().encode(
      `veilcore:committee-confirm:v1\n${NET}\n${c.address}\n${digest}\nspare\n${h.cards.spare.publicKey}`,
    )).value,
  };
  const withWhole = confirmationProblems(req, [all[0], all[1], wholeFile]).join(' ');
  assert.match(withWhole, missingPart('spare-part-hunter'));
  assert.match(withWhole, missingPart('spare-part-mako'));
  // WRONG PART: a key that is not the card's, a founder's own key under his part's card, a part
  // card from another spare.
  assert.throws(() => makeConfirmation(req, h.cards.partMako, newKey()), /That key is NOT the one on spare-part-mako's card/);
  assert.throws(() => makeConfirmation(req, h.cards.partHunter, h.keys.hunter), /That key is NOT the one on spare-part-hunter's card/);
  const other = spareHolders();
  assert.throws(
    () => makeConfirmation(req, other.cards.partMako, other.keys.partMako),
    /"spare-part-mako" \(.{17}\) is not one of the keys this change installs/,
  );
  // A part's confirmation signed by the other part, or by a founder's key, does not verify.
  const forged = { ...all[3], signature: all[2].signature };
  assert.match(confirmationProblems(req, [all[0], all[1], all[2], forged]).join(' '), missingPart('spare-part-mako'));
  const byFounder = { ...all[3], signature: sig(h.keys.mako, partConfirmationMessage({ ...all[3], dataToSignSha256: digest })).value };
  assert.match(confirmationProblems(req, [all[0], all[1], all[2], byFounder]).join(' '), missingPart('spare-part-mako'));
  // A part's confirmation relabelled as a holder's, and a holder's relabelled as a part's.
  const asHolder = { ...all[2], format: CONFIRMATION_FORMAT };
  const relabelled = confirmationProblems(req, [all[0], all[1], asHolder, all[3]]).join(' ');
  assert.match(relabelled, /Confirmation 3 is from a key that is not one of the three this change installs/);
  assert.match(relabelled, missingPart('spare-part-hunter'));
  const asPart = { ...all[0], format: PART_CONFIRMATION_FORMAT };
  const relabelled2 = confirmationProblems(req, [asPart, all[1], all[2], all[3]]).join(' ');
  assert.match(relabelled2, /Confirmation 1 is from a key that is not a part of the spare this change installs/);
  assert.match(relabelled2, /No valid confirmation from "hunter"/);
  // The two messages can never be confused with each other or with a maintenance signature.
  const partMessage = Buffer.from(partConfirmationMessage({ ...all[2] })).toString('latin1');
  assert.match(partMessage, /^veilcore:committee-confirm-part:v1\n/);
  assert.notEqual(partMessage, Buffer.from(partConfirmationMessage({ ...all[2], sparePublicKey: other.cards.spare.publicKey })).toString('latin1'));
  const asSig = assembleSigned(req, [{ ...signRequest(req, c.paperKey), signature: all[2].signature }], c.authority());
  assert.equal(asSig.ok, false);
  // REPLAY for a different change: another counter, another committee, another contract.
  const laterCounter = { ...req, current: { ...req.current, counter: '7' }, dataToSign: undefined };
  const stale = confirmationProblems(laterCounter, all).join(' ');
  assert.match(stale, /Confirmation 3 was made for a different change \(check code [0-9a-f]{16}; this one is [0-9a-f]{16}\)/);
  assert.match(stale, /Confirmation 4 was made for a different change/);
  assert.match(stale, /No valid confirmation from "spare-part-hunter"/);
  assert.match(stale, /No valid confirmation from "spare-part-mako"/);
  const otherHunter = replaceWith(c, [makeKeyCard('hunter', newKey()), h.cards.mako, h.cards.spare]);
  const replay = confirmationProblems(otherHunter, all).join(' ');
  assert.match(replay, /Confirmation 3 was made for a different change/);
  assert.match(replay, /No valid confirmation from "spare-part-hunter"/);
  assert.match(replay, /No valid confirmation from "spare-part-mako"/);
  const otherContract = { ...req, contractAddress: chain().address, dataToSign: undefined };
  assert.match(confirmationProblems(otherContract, all).join(' '), /No valid confirmation from "spare-part-hunter"/);
  // A replayed part confirmation with its check code rewritten to the new change's: the
  // signature is over the old one, so it still does not count.
  const newDigest = sha256(rebuildRequest(otherHunter).update.dataToSign);
  const rewritten = all.map((f) => ({ ...f, dataToSignSha256: newDigest }));
  assert.match(confirmationProblems(otherHunter, rewritten).join(' '), /No valid confirmation from "spare-part-mako"/);
  // A PART REUSED ACROSS SPARES: Hunter keeps his part and pairs it with a new part of Mako's.
  // That is another spare, so another change: his old confirmation does not carry over.
  const newMakoPart = newKey();
  const reusedSpare = makeSpareCard(h.cards.partHunter, makeKeyCard('spare-part-mako', newMakoPart));
  assert.notEqual(reusedSpare.publicKey, h.cards.spare.publicKey);
  const reusedReq = replaceWith(c, [h.cards.hunter, h.cards.mako, reusedSpare]);
  const carried = confirmationProblems(reusedReq, all).join(' ');
  assert.match(carried, /Confirmation 3 was made for a different change/);
  assert.match(carried, /No valid confirmation from "spare-part-hunter"/);
  // A PART FROM A DIFFERENT NETWORK: the same change confirmed for preprod does not count on
  // mainnet (or anywhere else), and the other way round.
  for (const [made, used] of [['preprod', 'mainnet'], ['mainnet', 'preprod'], ['undeployed', 'preprod']]) {
    const there = { ...req, network: made, dataToSign: undefined };
    const here = { ...req, network: used, dataToSign: undefined };
    assert.deepEqual(confirmationProblems(there, confirmEach(there, h)), []);
    const crossed = confirmationProblems(here, confirmEach(there, h)).join(' ');
    assert.match(crossed, /No valid confirmation from "spare-part-hunter"/, `${made} -> ${used}`);
    assert.match(crossed, /No valid confirmation from "spare-part-mako"/);
    assert.match(crossed, /No valid confirmation from "hunter"/);
  }
  // A practice part never confirms a mainnet change, and a change without a spare takes no part confirmation.
  const p = spareHolders({ practice: true });
  const practiceOnMain = { ...replaceWith(c, p.list), network: 'mainnet', dataToSign: undefined };
  assert.throws(() => makeConfirmation(practiceOnMain, p.cards.partHunter, p.keys.partHunter), /PRACTICE card.*never accepted on mainnet/s);
  const plain = holders();
  const plainReq = replaceWith(c, plain.list);
  assert.throws(() => makeConfirmation(plainReq, h.cards.partHunter, h.keys.partHunter), /is not one of the keys this change installs/);
  assert.match(
    confirmationProblems(plainReq, [all[2]]).join(' '),
    /Confirmation 1 is not a VeilCore committee confirmation file/,
  );
});

test('spare on the ledger: handover, both founders, one alone, and a recovery that installs a new spare', () => {
  const c = chain();
  const h = spareHolders();
  install(c, h);
  assert.deepEqual(authorityView(c.authority()), { committee: h.list.map((x) => x.publicKey), threshold: 2, counter: 1n });
  // Both founders: accepted.
  const next1 = afterLoss(h);
  const byFounders = replaceWith(c, [h.cards.hunter, h.cards.mako, next1.cards.spare], 'a new spare, signed by both founders');
  const two = assembleSigned(byFounders, [signRequest(byFounders, h.keys.hunter), signRequest(byFounders, h.keys.mako)], c.authority());
  assert.ok(two.ok);
  const fork = c.fork();
  fork.send(two.update);
  assert.equal(authorityView(fork.authority()).committee[2], next1.cards.spare.publicKey, 'one part lost: both founders replace the spare');
  // One founder alone: refused by the tool and by the ledger. His own part does not help him:
  // it is not a committee key, and with one part the spare cannot be made.
  const raw = rebuildRequest(byFounders).update;
  refusedBy(c, raw.addSignature(0n, sig(h.keys.hunter, raw.dataToSign)), BELOW_THRESHOLD(1));
  assert.throws(() => signRequest(byFounders, h.keys.partHunter), /not on the contract's current committee/);
  refusedBy(
    c,
    raw.addSignature(0n, sig(h.keys.hunter, raw.dataToSign)).addSignature(2n, sig(h.keys.partHunter, raw.dataToSign)),
    BAD_SIGNATURE(2),
  );
  // The recovery: Hunter's key is lost. Mako signs with his key; the spare signs from both parts.
  const next = afterLoss(h);
  const req = replaceWith(c, next.list, 'hunter lost his key');
  assert.deepEqual(spareUseProblems(req, h.cards.spare), []);
  // WRONG PART: one part twice, one part and a stranger, a founder's own key, the whole key as a part.
  assert.throws(() => signWithSpare(req, h.cards.spare, h.keys.partHunter, h.keys.partHunter), /The same part was given twice/);
  assert.throws(() => signWithSpare(req, h.cards.spare, h.keys.partHunter, newKey()), /Part 2 \(.{17}\) is NOT a part of this spare/);
  assert.throws(() => signWithSpare(req, h.cards.spare, h.keys.mako, h.keys.partMako), /Part 1 \(.{17}\) is NOT a part of this spare/);
  assert.throws(() => signWithSpare(req, h.cards.spare, next.keys.partHunter, h.keys.partMako), /Part 1 \(.{17}\) is NOT a part of this spare/);
  assert.throws(() => signWithSpare(req, h.cards.spare, 'not a key', h.keys.partMako), /Part 1: That is 7 characters; a key is exactly 64/);
  // The parts of another spare, with this spare's card: refused; with their own card, that spare is not on this committee.
  const stranger = spareHolders();
  assert.throws(() => signWithSpare(req, h.cards.spare, stranger.keys.partHunter, stranger.keys.partMako), /is NOT a part of this spare/);
  assert.throws(() => signWithSpare(req, stranger.cards.spare, stranger.keys.partHunter, stranger.keys.partMako), /is not on the contract's current committee/);
  // A tampered spare card (one part swapped): refused before any key is looked at.
  const tampered = { ...h.cards.spare, parts: [h.cards.spare.parts[0], stranger.cards.partMako] };
  assert.throws(() => signWithSpare(req, tampered, h.keys.partHunter, stranger.keys.partMako), /not the sum of its two parts/);
  const s = signWithSpare(req, h.cards.spare, h.keys.partHunter, h.keys.partMako);
  // The spare and the lost key's founder alone would be one person: still two signatures needed.
  assert.equal(assembleSigned(req, [s], c.authority()).ok, false);
  const a = assembleSigned(req, [roundTrip(s), roundTrip(signRequest(req, h.keys.mako))], c.authority());
  assert.ok(a.ok, a.ok ? '' : a.problems.join(' '));
  // The new committee's confirmations: Hunter's new key, Mako's key, the two new parts.
  assert.deepEqual(confirmationProblems(req, confirmEach(req, next)), []);
  // Confirmations made for the other change (the founders' new spare) do not count for this one.
  const forOther = confirmEach(byFounders, { keys: { ...h.keys, partHunter: next1.keys.partHunter, partMako: next1.keys.partMako }, cards: { ...h.cards, partHunter: next1.cards.partHunter, partMako: next1.cards.partMako } });
  assert.deepEqual(confirmationProblems(byFounders, forOther), []);
  assert.match(confirmationProblems(req, forOther).join(' '), /was made for a different change/);
  c.send(a.update);
  assert.ok(requestLanded(req, c.authority()));
  assert.deepEqual(authorityView(c.authority()), { committee: next.list.map((x) => x.publicKey), threshold: 2, counter: 2n });
  // USED ONCE: the old spare and the lost key are worth nothing now, to the tool and to the ledger.
  const later = request(c, [{ kind: 'retire' }]);
  assert.match(spareUseProblems(later, h.cards.spare).join(' '), /is not on the contract's current committee/);
  assert.throws(() => signWithSpare(later, h.cards.spare, h.keys.partHunter, h.keys.partMako), /is not on the contract's current committee/);
  assert.throws(() => signRequest(later, h.keys.hunter), /not on the contract's current committee/);
  const oldWhole = wholeSpare(h.keys.partHunter, h.keys.partMako, h.cards.spare.publicKey);
  const rawLater = rebuildRequest(later).update;
  refusedBy(
    c,
    rawLater.addSignature(1n, sig(h.keys.mako, rawLater.dataToSign)).addSignature(2n, sig(oldWhole, rawLater.dataToSign)),
    BAD_SIGNATURE(2),
  );
  // The used change cannot be sent again: its third signature is the old spare's, which is no
  // longer a member (the ledger says so before it gets to the counter, which has also moved on).
  refusedBy(c, a.update, BAD_SIGNATURE(2));
  // The new spare works the same way, for the next loss.
  const third = afterLoss(next);
  third.list = [next.cards.hunter, makeKeyCard('mako', newKey()), third.cards.spare];
  const makoLost = replaceWith(c, third.list, 'mako lost his key');
  const again = assembleSigned(
    makoLost,
    [signRequest(makoLost, next.keys.hunter), signWithSpare(makoLost, next.cards.spare, next.keys.partMako, next.keys.partHunter)],
    c.authority(),
  );
  assert.ok(again.ok, again.ok ? '' : again.problems.join(' '));
  c.send(again.update);
  assert.equal(authorityView(c.authority()).counter, 3n);
});

test('spare: the rebuilt spare signs one change only, a recovery that installs a new spare', () => {
  const c = chain();
  const h = spareHolders();
  install(c, h);
  const ONLY = /The spare is put together for one change only: replacing a lost or destroyed key, in a change that also installs a new spare\. Nothing was signed\./;
  const refusedUse = (req, re) => {
    const problems = spareUseProblems(req, h.cards.spare).join(' ');
    assert.match(problems, re);
    assert.match(problems, ONLY);
    assert.throws(() => signWithSpare(req, h.cards.spare, h.keys.partHunter, h.keys.partMako), re);
  };
  // Not a change of committee at all: a key removal, a retire.
  refusedUse(request(c, [{ kind: 'remove-key', circuit: 'anchor' }]), /This request does not replace the committee/);
  refusedUse(request(c, [{ kind: 'retire' }]), /This request does not replace the committee/);
  const next = afterLoss(h);
  // The old spare kept (with a new key for Hunter), so it would stay on the committee, whole in one person's hands.
  refusedUse(replaceWith(c, [next.cards.hunter, h.cards.mako, h.cards.spare]), /This change keeps the old spare/);
  // No new spare: the third key is one person's whole key.
  refusedUse(replaceWith(c, [next.cards.hunter, h.cards.mako, makeKeyCard('backup', newKey())]), /does not install a new spare in two parts/);
  // A PART REUSED ACROSS SPARES: the new spare keeps one old part (either founder's).
  for (const kept of ['partHunter', 'partMako']) {
    const fresh = kept === 'partHunter' ? next.cards.partMako : next.cards.partHunter;
    const reused = makeSpareCard(h.cards[kept], fresh);
    refusedUse(replaceWith(c, [next.cards.hunter, h.cards.mako, reused]), /A part of the old spare \(.{17}\) is used again in the new committee/);
  }
  // An old part's key coming back as a founder's own key (a new card over the same key).
  const promoted = makeKeyCard('hunter', h.keys.partHunter);
  refusedUse(replaceWith(c, [promoted, h.cards.mako, next.cards.spare]), /A part of the old spare \(.{17}\) is used again/);
  // Both founders' keys stay: nothing is lost, so they sign themselves.
  refusedUse(replaceWith(c, [h.cards.hunter, h.cards.mako, next.cards.spare]), /Both founders' own keys stay in the new committee, so no key is lost/);
  // Neither stays: the only signer would be whoever holds the spare.
  refusedUse(replaceWith(c, [next.cards.hunter, makeKeyCard('mako', newKey()), next.cards.spare]), /Neither founder's own key stays in the new committee/);
  // A one-key card in place of the spare's, and a practice spare on mainnet.
  assert.match(spareUseProblems(replaceWith(c, next.list), h.cards.mako).join(' '), /"mako" is a one-key card, not a spare in two parts/);
  const pc = chain();
  const p = spareHolders({ practice: true });
  install(pc, p);
  const pNext = afterLoss(p, { practice: true });
  const practiceRecovery = replaceWith(pc, pNext.list);
  assert.deepEqual(spareUseProblems(practiceRecovery, p.cards.spare), [], 'a practice spare recovers on a test network');
  const real = afterLoss(h);
  const mainnetShape = { ...replaceWith(pc, real.list.map((x, i) => (i === 1 ? makeKeyCard('mako', newKey()) : x))), network: 'mainnet', dataToSign: undefined };
  assert.match(spareUseProblems(mainnetShape, p.cards.spare).join(' '), /"practice-spare" is a PRACTICE card/);
  // The request itself must still be acceptable (an edited one is refused first).
  const good = replaceWith(c, next.list);
  assert.match(spareUseProblems({ ...good, reason: 'x', dataToSign: 'ab' }, h.cards.spare).join(' '), /the file was changed after it was made/);
  // And the one change it may sign, it signs.
  assert.deepEqual(spareUseProblems(good, h.cards.spare), []);
  assert.equal(signWithSpare(good, h.cards.spare, h.keys.partMako, h.keys.partHunter).index, 2);
});

test('a card whose written fingerprint is not its own key\'s is refused: a swapped key cannot wear the old fingerprint', () => {
  const real = makeKeyCard('hunter', newKey());
  const swapped = makeKeyCard('hunter', newKey());
  assert.equal(checkKeyCard(real).ok, true);
  const r = checkKeyCard({ ...swapped, fingerprint: real.fingerprint });
  assert.equal(r.ok, false);
  assert.match(r.problem, /fingerprint written on the card is not its key's/);
});

test('cards: the founders compare three fingerprints from one command; a missing, mixed, swapped or doubled card is said', async () => {
  const hunter = tmp();
  const mako = tmp();
  const own = { hunter, mako };
  const cardOf = (dir, name) => path.join(dir, `committee-key-${name}.json`);
  for (const who of ['hunter', 'mako'])
    for (const name of [who, `spare-part-${who}`])
      assert.equal((await cli(['keygen', '--holder', name, '--out', path.join(own[who], `${name}.key`)], [], own[who])).code, 0);
  const early = await cli(['cards'], [], hunter);
  assert.equal(early.code, 1);
  assert.match(early.screen, /Not complete yet: one founder's key card and one founder's spare-part card still to come\./);
  // Each sends the other his two cards, and each builds the spare's card.
  for (const [from, to] of [['hunter', mako], ['mako', hunter]])
    for (const name of [from, `spare-part-${from}`]) writeFileSync(cardOf(to, name), readFileSync(cardOf(own[from], name)));
  assert.match((await cli(['cards'], [], hunter)).screen, /now build the spare's card with spare-card/);
  for (const [me, other] of [['hunter', 'mako'], ['mako', 'hunter']])
    assert.equal(
      (await cli(['spare-card', '--mine', `committee-key-spare-part-${me}.json`, '--theirs', `committee-key-spare-part-${other}.json`], [], own[me])).code,
      0,
    );
  const a = await cli(['cards'], [], hunter);
  const b = await cli(['cards', '--dir', mako]);
  assert.equal(a.code, 0, a.screen);
  assert.equal(a.screen, b.screen, 'both computers show the same lines');
  for (const name of ['hunter', 'mako', 'spare'])
    assert.match(a.screen, new RegExp(`^ {2}${name} +${JSON.parse(readFileSync(cardOf(hunter, name), 'utf8')).fingerprint}$`, 'm'));
  for (const f of ['hunter.key', 'spare-part-hunter.key'])
    assert.doesNotMatch(a.screen, new RegExp(JSON.parse(readFileSync(path.join(hunter, f), 'utf8')).signingKey));
  // The same card twice (a browser's second download).
  const twin = path.join(hunter, 'committee-key-mako (1).json');
  writeFileSync(twin, readFileSync(cardOf(hunter, 'mako')));
  assert.match((await cli(['cards'], [], hunter)).screen, /STOP\. Two files are both the card of "mako"/);
  rmSync(twin);
  // A part changed after the spare's card was built.
  rmSync(cardOf(mako, 'spare-part-hunter'));
  assert.equal((await cli(['keygen', '--holder', 'spare-part-hunter', '--out', path.join(mako, 'x.key')], [], mako)).code, 0);
  const changed = await cli(['cards'], [], mako);
  assert.equal(changed.code, 1);
  assert.match(changed.screen, /STOP\. The spare's card was not built from the two part cards in this folder/);
  // An empty folder says where to go.
  assert.match((await cli(['cards'], [], tmp())).screen, /There are no cards in .*veilcore-v2\/keys/);
});

test('keygen: making a key again says to put the old card aside; typing back says which group is wrong, never what it is', async () => {
  const dir = tmp();
  const input = new PassThrough();
  const output = new PassThrough();
  let screen = '';
  let key;
  output.on('data', (d) => {
    screen += d;
    const m = String(d).match(/^ {2}((?:[0-9a-f]{8} ){7}[0-9a-f]{8})$/m);
    if (m && key === undefined) {
      key = m[1].replace(/ /g, '');
      const flip = (i) => key.slice(0, i) + (key[i] === '0' ? '1' : '0') + key.slice(i + 1);
      for (const line of ['WRITTEN', flip(17), key.slice(1), flip(0).slice(0, 8) + flip(63).slice(8), m[1]]) input.write(`${line}\n`);
      input.end();
    }
  });
  const card = path.join(dir, 'committee-key-mako.json');
  assert.equal(await main(['keygen', '--holder', 'mako', '--paper', '--card', card], makeIo(input, output)), 0, screen);
  assert.match(screen, /Group 3 of 8 does not match\./);
  assert.match(screen, /That is 63 characters; a key is exactly 64/);
  assert.match(screen, /Groups 1 and 8 of 8 do not match\./);
  assert.match(screen, /label both "my key"/);
  assert.doesNotMatch(screen.split('Now type the key back').slice(1).join(''), new RegExp(key));
  const again = await cli(['keygen', '--holder', 'mako', '--paper', '--card', card]);
  assert.equal(again.code, 1);
  assert.match(again.screen, /already exists: a key with this name was made before\. Nothing was made\..*rename the old card first/);
});

test('the real command: no key is shown or asked for where typing cannot be hidden; it runs through a linked folder', () => {
  const dir = tmp();
  const run = (script, argv, input = '') => spawnSync(process.execPath, [script, ...argv], { cwd: dir, input, encoding: 'utf8' });
  const real = path.join(REPO, 'scripts', 'committee', 'cli.mjs');
  const made = run(real, ['keygen', '--holder', 'mako', '--paper'], 'WRITTEN\n');
  assert.equal(made.status, 1);
  assert.ok(made.stdout.includes(CANNOT_HIDE), made.stdout);
  assert.doesNotMatch(made.stdout, /[0-9a-f]{8} [0-9a-f]{8}/);
  assert.equal(existsSync(path.join(dir, 'committee-key-mako.json')), false);
  writeFileSync(path.join(dir, 'c.json'), JSON.stringify(makeKeyCard('mako', newKey())));
  assert.ok(run(real, ['check', '--card', 'c.json'], `${newKey()}\n`).stdout.includes(CANNOT_HIDE));
  const link = path.join(dir, 'code');
  symlinkSync(REPO, link, 'dir');
  assert.match(run(path.join(link, 'scripts', 'committee', 'cli.mjs'), ['help']).stdout, /^Usage:/);
});

test('spare, offline tool: each founder makes a part, both build the same spare card, and check works per part', async () => {
  const dir = tmp();
  const made = {};
  for (const who of ['hunter', 'mako']) {
    const r = await cli(['keygen', '--holder', `spare-part-${who}`, '--out', path.join(dir, `part-${who}.key`)], [], dir);
    assert.equal(r.code, 0, r.screen);
    assert.match(r.screen, new RegExp(`Your part's public card written to .*committee-key-spare-part-${who}\\.json\\. It holds no secret: send it to the other founder\\.`));
    assert.match(r.screen, /Next, once you have the other founder's part card: spare-card --mine/);
    made[who] = JSON.parse(readFileSync(path.join(dir, `part-${who}.key`), 'utf8')).signingKey;
    assert.doesNotMatch(r.screen, new RegExp(made[who]));
  }
  // On paper, a part says what it is, so the two kinds of sheet are not mixed up.
  const paper = await (async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    let screen = '';
    output.on('data', (d) => {
      screen += d;
      const m = String(d).match(/^ {2}((?:[0-9a-f]{8} ){7}[0-9a-f]{8})$/m);
      if (m) {
        input.write('WRITTEN\n');
        input.write(`${m[1]}\n`);
        input.end();
      }
    });
    const here = process.cwd();
    process.chdir(tmp());
    try {
      return { code: await main(['keygen', '--holder', 'spare-part-hunter', '--paper'], makeIo(input, output)), screen };
    } finally {
      process.chdir(here);
    }
  })();
  assert.equal(paper.code, 0, paper.screen);
  assert.match(paper.screen, /YOUR PART OF THE SPARE KEY\. This is NOT your own committee key/);
  assert.match(paper.screen, /label both "spare, my part"/);
  // Nobody makes a key for the spare itself.
  const whole = await cli(['keygen', '--holder', 'spare', '--out', path.join(dir, 'whole.key')], [], dir);
  assert.equal(whole.code, 1);
  assert.match(whole.screen, /"spare" is the name of the spare's own card, which nobody makes a key for\..*Nothing was made\./);
  assert.equal(existsSync(path.join(dir, 'whole.key')), false);
  assert.equal(existsSync(path.join(dir, 'committee-key-spare.json')), false);
  // spare-card: public cards in, the spare's card out, no key asked; the same for both founders.
  const a = await cli(['spare-card', '--mine', 'committee-key-spare-part-hunter.json', '--theirs', 'committee-key-spare-part-mako.json'], [], dir);
  assert.equal(a.code, 0, a.screen);
  const card = JSON.parse(readFileSync(path.join(dir, 'committee-key-spare.json'), 'utf8'));
  assert.equal(checkKeyCard(card).ok, true);
  assert.equal(card.publicKey, pub(wholeSpare(made.hunter, made.mako, card.publicKey)).value);
  assert.match(a.screen, /It holds no secret, and no key was asked for\./);
  assert.match(a.screen, /It has not been put together:/);
  assert.match(a.screen, new RegExp(`Fingerprint to read out loud to the other founder: ${card.fingerprint}`));
  assert.doesNotMatch(a.screen + JSON.stringify(card), new RegExp(`${made.hunter}|${made.mako}`));
  const b = await cli(['spare-card', '--mine', 'committee-key-spare-part-mako.json', '--theirs', 'committee-key-spare-part-hunter.json', '--out', 'other-side.json'], [], dir);
  assert.equal(b.code, 0, b.screen);
  const otherSide = JSON.parse(readFileSync(path.join(dir, 'other-side.json'), 'utf8'));
  assert.equal(otherSide.publicKey, card.publicKey);
  assert.deepEqual(otherSide.parts, card.parts);
  // Never over a file; both cards needed; a card that is not a part refused.
  const again = await cli(['spare-card', '--mine', 'committee-key-spare-part-hunter.json', '--theirs', 'committee-key-spare-part-mako.json'], [], dir);
  assert.equal(again.code, 1);
  assert.match(again.screen, /already exists\. Nothing was made\./);
  assert.match((await cli(['spare-card', '--mine', 'committee-key-spare-part-hunter.json'], [], dir)).screen, /Give both part cards/);
  writeFileSync(path.join(dir, 'member.json'), JSON.stringify(makeKeyCard('mako', newKey())));
  const notPart = await cli(['spare-card', '--mine', 'committee-key-spare-part-hunter.json', '--theirs', 'member.json', '--out', 'bad.json'], [], dir);
  assert.equal(notPart.code, 1);
  assert.match(notPart.screen, /"mako" is not a part.*Nothing was made\./);
  assert.equal(existsSync(path.join(dir, 'bad.json')), false);
  // THE YEARLY CHECK, per part: against the part's own card, or against the spare's card.
  const own = await cli(['check', '--card', 'committee-key-spare-part-mako.json'], [made.mako], dir);
  assert.equal(own.code, 0, own.screen);
  assert.match(own.screen, /OK: this copy is spare-part-mako \(.{17}\), your part of the spare key, and the card's proof is valid\. Only your part was checked\. The spare was not put together\./);
  const viaSpare = await cli(['check', '--card', 'committee-key-spare.json'], [made.hunter], dir);
  assert.equal(viaSpare.code, 0, viaSpare.screen);
  assert.match(viaSpare.screen, /OK: this copy is spare-part-hunter \(.{17}\), one of the two parts of the spare key \(.{17}\)\./);
  assert.match(viaSpare.screen, /Only your part was checked\. The spare was not put together\./);
  assert.equal((await cli(['check', '--card', 'committee-key-spare.json', '--key-file', path.join(dir, 'part-mako.key')], [], dir)).code, 0);
  // The wrong sheet: the other founder's part against my part's card, a key that is no part.
  const wrong = await cli(['check', '--card', 'committee-key-spare-part-mako.json'], [made.hunter], dir);
  assert.equal(wrong.code, 1);
  assert.match(wrong.screen, /That key is NOT the one on spare-part-mako's card .* Check it is the sheet labelled "spare, my part" and not your own key\./);
  const stranger = await cli(['check', '--card', 'committee-key-spare.json'], [newKey()], dir);
  assert.equal(stranger.code, 1);
  assert.match(stranger.screen, /That is NOT either part of this spare/);
  // A spare card edited by hand is refused by check.
  writeFileSync(path.join(dir, 'edited.json'), JSON.stringify({ ...card, publicKey: pub(newKey()).value }));
  const edited = await cli(['check', '--card', 'edited.json'], [made.hunter], dir);
  assert.equal(edited.code, 1);
  assert.match(edited.screen, /not the sum of its two parts/);
  // A practice spare says so.
  const pdir = tmp();
  for (const who of ['hunter', 'mako'])
    assert.equal((await cli(['keygen', '--practice', '--holder', `practice-spare-part-${who}`, '--out', path.join(pdir, `${who}.key`)], [], pdir)).code, 0);
  const practice = await cli(['spare-card', '--mine', 'committee-key-practice-spare-part-hunter.json', '--theirs', 'committee-key-practice-spare-part-mako.json'], [], pdir);
  assert.equal(practice.code, 0, practice.screen);
  assert.match(practice.screen, /PRACTICE SPARE: for a rehearsal only/);
  assert.equal(JSON.parse(readFileSync(path.join(pdir, 'committee-key-practice-spare.json'), 'utf8')).practice, true);
  const mixed = await cli(['spare-card', '--mine', path.join(pdir, 'committee-key-practice-spare-part-hunter.json'), '--theirs', 'committee-key-spare-part-mako.json', '--out', 'mixed.json'], [], dir);
  assert.equal(mixed.code, 1);
  assert.match(mixed.screen, /Both parts and the spare must be the same kind/);
});

test('spare, offline tool: confirm with a part card; sign --spare-card for a recovery of both contracts, and nothing else', async () => {
  const h = spareHolders();
  const main1 = chain();
  const claims = chain();
  const dir = tmp();
  const write = (name, value) => writeFileSync(path.join(dir, name), JSON.stringify(value));
  const read = (name) => JSON.parse(readFileSync(path.join(dir, name), 'utf8'));
  for (const [name, card] of Object.entries(h.cards)) write(`${name}.json`, card);
  // The handover's dry run, confirmed by the two founders and by each part.
  const handover = replaceWith(main1, h.list);
  const digest = sha256(rebuildRequest(handover).update.dataToSign);
  write('dry.json', dryRunRecord(handover));
  const files = [];
  for (const who of CONFIRMERS) {
    const r = await cli(['confirm', '--record', 'dry.json', '--card', `${who}.json`, '--out', `c-${who}.json`], ['CONFIRM', h.keys[who]], dir);
    assert.equal(r.code, 0, r.screen);
    assert.doesNotMatch(r.screen, new RegExp(h.keys[who]));
    assert.match(r.screen, /3\. [0-9a-f]{64} \(spare, in two parts: spare-part-hunter \(.{17}\) \+ spare-part-mako \(.{17}\)\)/);
    if (who.startsWith('part')) {
      assert.match(r.screen, /one of the two parts of the\nspare key .{17}, and can sign with it/);
      assert.match(r.screen, /The spare is not put together/);
    }
    files.push(read(`c-${who}.json`));
  }
  assert.deepEqual(confirmationProblems(handover, files), [], 'the four files are what the sending tool needs');
  assert.equal(files[2].format, PART_CONFIRMATION_FORMAT);
  // The spare's own card cannot confirm; a founder's own key under his part's card is caught.
  const whole = await cli(['confirm', '--record', 'dry.json', '--card', 'spare.json', '--out', 'c-spare.json'], ['CONFIRM', h.keys.partHunter], dir);
  assert.equal(whole.code, 1);
  assert.match(whole.screen, /The spare is confirmed by its two parts, never as a whole\..*Nothing was signed\./);
  assert.doesNotMatch(whole.screen, /Type CONFIRM/);
  const mixup = await cli(['confirm', '--record', 'dry.json', '--card', 'partHunter.json', '--out', 'c-mixup.json'], ['CONFIRM', h.keys.hunter], dir);
  assert.equal(mixup.code, 1);
  assert.match(mixup.screen, /That key is NOT the one on spare-part-hunter's card/);
  for (const f of ['c-spare.json', 'c-mixup.json']) assert.equal(existsSync(path.join(dir, f)), false, f);
  assert.match(String(digest), /^[0-9a-f]{64}$/);

  // Installed on both contracts. Then Hunter loses his key.
  install(main1, h);
  install(claims, h);
  const next = afterLoss(h);
  const reqMain = replaceWith(main1, next.list, 'hunter lost his key');
  const reqClaims = replaceWith(claims, next.list, 'hunter lost his key');
  write('r-main.json', reqMain);
  write('r-claims.json', reqClaims);
  write('new-partHunter.json', next.cards.partHunter);
  write('new-partMako.json', next.cards.partMako);
  const recover = ['sign', '--spare-card', 'spare.json', '--my-part-card', 'new-partHunter.json', '--request', 'r-main.json', '--second-request', 'r-claims.json', '--out', 's-main.json', '--second-out', 's-claims.json'];
  const answers = ['REBUILD SPARE', h.keys.partHunter, h.keys.partMako];
  const noFiles = () => {
    for (const f of ['s-main.json', 's-claims.json', 'x.json']) assert.equal(existsSync(path.join(dir, f)), false, f);
  };
  // Not typed: nothing is put together or signed. Both requests are shown first.
  const no = await cli(recover, ['yes'], dir);
  assert.equal(no.code, 1);
  assert.match(no.screen, /Request 1 of 2:/);
  assert.match(no.screen, /Request 2 of 2:/);
  assert.match(no.screen, /RECOVERY\. You are about to put the spare key together from its two parts/);
  assert.match(no.screen, /Not signed\. The spare was not put together\./);
  noFiles();
  // WRONG PART: a typo, a founder's own key, the parts in the wrong order (each is asked for by name).
  for (const bad of [
    ['REBUILD SPARE', newKey(), h.keys.partMako],
    ['REBUILD SPARE', h.keys.hunter, h.keys.partMako],
    ['REBUILD SPARE', h.keys.partMako, h.keys.partHunter],
    ['REBUILD SPARE', h.keys.partHunter, next.keys.partMako],
  ]) {
    const r = await cli(recover, bad, dir);
    assert.equal(r.code, 1);
    assert.match(r.screen, /That is NOT spare-part-(hunter|mako) \(.{17}\)\. .* Nothing was signed\./);
    noFiles();
  }
  // Only one part typed, then the input ends.
  const half = await cli(recover, ['REBUILD SPARE', h.keys.partHunter], dir);
  assert.equal(half.code, 1);
  noFiles();
  // Not a recovery: refused before REBUILD SPARE is asked for.
  write('r-other.json', request(main1, [{ kind: 'remove-key', circuit: 'anchor' }]));
  const other = await cli(['sign', '--spare-card', 'spare.json', '--request', 'r-other.json', '--out', 'x.json'], answers, dir);
  assert.equal(other.code, 1);
  assert.match(other.screen, /Refused\. This request does not replace the committee\. The spare is put together for one change only/);
  assert.doesNotMatch(other.screen, /REBUILD SPARE/);
  // The second request must be the same committee on another contract.
  const differs = afterLoss(h);
  write('r-claims-differs.json', replaceWith(claims, differs.list));
  const two = await cli(['sign', '--spare-card', 'spare.json', '--my-part-card', 'new-partHunter.json', '--request', 'r-main.json', '--second-request', 'r-claims-differs.json', '--out', 'x.json'], answers, dir);
  assert.equal(two.code, 1);
  assert.match(two.screen, /The two requests install different committees\. .* Nothing was signed\./);
  const same = await cli(['sign', '--spare-card', 'spare.json', '--request', 'r-main.json', '--second-request', 'r-main.json', '--out', 'x.json'], answers, dir);
  assert.equal(same.code, 1);
  assert.match(same.screen, /must be for two different contracts on the same network/);
  // A one-key card as --spare-card, a tampered spare card, --key-file, --second-request without --spare-card.
  const oneKey = await cli(['sign', '--spare-card', 'mako.json', '--request', 'r-main.json', '--out', 'x.json'], answers, dir);
  assert.equal(oneKey.code, 1);
  assert.match(oneKey.screen, /"mako" is a one-key card, not a spare in two parts/);
  write('tampered.json', { ...h.cards.spare, parts: [h.cards.spare.parts[0], next.cards.partMako] });
  const tampered = await cli(['sign', '--spare-card', 'tampered.json', '--request', 'r-main.json', '--out', 'x.json'], answers, dir);
  assert.equal(tampered.code, 1);
  assert.match(tampered.screen, /not the sum of its two parts.*Nothing was signed\./);
  const keyFile = path.join(tmp(), 'k.json');
  writeFileSync(keyFile, JSON.stringify({ signingKey: h.keys.partHunter }));
  const withFile = await cli(['sign', '--spare-card', 'spare.json', '--request', 'r-main.json', '--key-file', keyFile, '--out', 'x.json'], answers, dir);
  assert.equal(withFile.code, 1);
  assert.match(withFile.screen, /--key-file is not used/);
  const stray = await cli(['sign', '--request', 'r-main.json', '--second-request', 'r-claims.json', '--out', 'x.json'], ['SIGN', h.keys.mako], dir);
  assert.equal(stray.code, 1);
  assert.match(stray.screen, /are for a recovery with --spare-card/);
  noFiles();
  // The recovery itself: both parts typed once, both requests signed, no key on screen or in a file.
  const yes = await cli(recover, answers, dir);
  assert.equal(yes.code, 0, yes.screen);
  assert.match(yes.screen, /Signed by the spare .{17} \(committee place 3\)\. Signature written to .*s-main\.json\./);
  assert.match(yes.screen, /Signature written to .*s-claims\.json\./);
  assert.match(yes.screen, /Neither part and no whole key was stored\./);
  assert.match(yes.screen, /The old spare is spent\. Once the change shows on chain, shred all four sheets of its two parts\./);
  const wholeKey = wholeSpare(h.keys.partHunter, h.keys.partMako, h.cards.spare.publicKey);
  const secrets = new RegExp([...Object.values(h.keys), wholeKey].join('|'));
  assert.doesNotMatch(yes.screen, secrets);
  for (const f of ['s-main.json', 's-claims.json']) assert.doesNotMatch(readFileSync(path.join(dir, f), 'utf8'), secrets);
  // Mako signs each with his own key the usual way, and the ledger applies both.
  for (const [c, req, name] of [[main1, reqMain, 'main'], [claims, reqClaims, 'claims']]) {
    const mako = await cli(['sign', '--request', `r-${name}.json`, '--my-part-card', 'new-partMako.json', '--out', `m-${name}.json`], ['SIGN', h.keys.mako], dir);
    assert.equal(mako.code, 0, mako.screen);
    assert.match(mako.screen, /Checked: the new spare in this change is built from your part, spare-part-mako \(.{17}\)\./);
    const a = assembleSigned(req, [read(`s-${name}.json`), read(`m-${name}.json`)], c.authority());
    assert.ok(a.ok, a.ok ? '' : a.problems.join(' '));
    c.send(a.update);
    assert.deepEqual(authorityView(c.authority()).committee, next.list.map((x) => x.publicKey));
  }
  // Afterwards the old spare signs nothing, and never over an existing file.
  write('r-after.json', request(main1, [{ kind: 'retire' }]));
  const after = await cli(['sign', '--spare-card', 'spare.json', '--request', 'r-after.json', '--out', 'x.json'], answers, dir);
  assert.equal(after.code, 1);
  assert.match(after.screen, /This spare \(.{17}\) is not on the contract's current committee/);
  assert.equal(existsSync(path.join(dir, 'x.json')), false);
  // One request alone is allowed (one contract), with a reminder that version 2 has two.
  const h2 = spareHolders();
  const lone = chain();
  install(lone, h2);
  for (const [name, card] of Object.entries(h2.cards)) write(`two-${name}.json`, card);
  const next2 = afterLoss(h2);
  write('r-lone.json', replaceWith(lone, next2.list));
  write('lone-part.json', next2.cards.partHunter);
  const single = await cli(['sign', '--spare-card', 'two-spare.json', '--my-part-card', 'lone-part.json', '--request', 'r-lone.json', '--out', 's-lone.json'], ['REBUILD SPARE', h2.keys.partHunter, h2.keys.partMako], dir);
  assert.equal(single.code, 0, single.screen);
  assert.match(single.screen, /ONE REQUEST ONLY\. If these three keys hold a second contract/);
  assert.doesNotMatch(yes.screen + no.screen, /ONE REQUEST ONLY/);
});

test('spare on mainnet: parts confirm and the spare signs for the pinned version 2 contracts only; practice parts never', async () => {
  const dir = tmp();
  const write = (name, value) => writeFileSync(path.join(dir, name), JSON.stringify(value));
  const h = spareHolders();
  for (const [name, card] of Object.entries(h.cards)) write(`${name}.json`, card);
  const c = chain();
  // The handover of version 2, as on the day: one temporary key hands over to the two founders and the spare.
  for (const [name, address, ok] of [['v2-main', V2_MAIN, true], ['v2-claims', V2_CLAIMS, true], ['other', oneOff(V2_MAIN), false]]) {
    const handover = onMainnet(c, address, [{ kind: 'replace-authority', committee: h.list, threshold: 2 }]);
    write(`${name}-dry.json`, dryRunRecord(handover));
    const files = [];
    for (const who of CONFIRMERS) {
      const r = await cli(['confirm', '--record', `${name}-dry.json`, '--card', `${who}.json`, '--out', `${name}-c-${who}.json`], ['CONFIRM', h.keys[who]], dir);
      assert.equal(r.code, ok ? 0 : 1, r.screen);
      if (ok) files.push(JSON.parse(readFileSync(path.join(dir, `${name}-c-${who}.json`), 'utf8')));
      else assert.ok(r.screen.includes(NOT_PINNED('confirms')));
    }
    if (ok) assert.deepEqual(confirmationProblems(handover, files), []);
  }
  // A recovery on mainnet: the spare signs both pinned version 2 contracts in one sitting, and no other address.
  const held = { committee: h.list.map((x) => x.publicKey), threshold: 2, counter: 25n };
  const next = afterLoss(h);
  const recovery = (address) =>
    roundTrip(makeRequest({ network: 'mainnet', contractAddress: address, current: { ...held, keySlot: 'v4' }, actions: [{ kind: 'replace-authority', committee: next.list, threshold: 2 }], reason: 'a lost key' }));
  write('r-main.json', recovery(V2_MAIN));
  write('r-claims.json', recovery(V2_CLAIMS));
  write('r-other.json', recovery(oneOff(V2_CLAIMS)));
  const answers = ['REBUILD SPARE', h.keys.partHunter, h.keys.partMako];
  write('new-part.json', next.cards.partHunter);
  const unpinned = await cli(['sign', '--spare-card', 'spare.json', '--my-part-card', 'new-part.json', '--request', 'r-main.json', '--second-request', 'r-other.json', '--out', 'a.json', '--second-out', 'b.json'], answers, dir);
  assert.equal(unpinned.code, 1);
  assert.ok(unpinned.screen.includes(NOT_PINNED('signs')));
  assert.doesNotMatch(unpinned.screen, /REBUILD SPARE/);
  assert.equal(existsSync(path.join(dir, 'a.json')), false);
  const yes = await cli(['sign', '--spare-card', 'spare.json', '--my-part-card', 'new-part.json', '--request', 'r-main.json', '--second-request', 'r-claims.json', '--out', 'a.json', '--second-out', 'b.json'], answers, dir);
  assert.equal(yes.code, 0, yes.screen);
  assert.match(yes.screen, /VeilCore's main contract, version 2 on MAINNET \(the pinned address\)/);
  assert.match(yes.screen, /VeilCore's claims contract, version 2 on MAINNET \(the pinned address\)/);
  for (const [f, address] of [['a.json', V2_MAIN], ['b.json', V2_CLAIMS]]) {
    const s = JSON.parse(readFileSync(path.join(dir, f), 'utf8'));
    assert.equal(s.contractAddress, address);
    assert.equal(s.index, 2);
    assert.equal(L.verifySignature(sk(h.cards.spare.publicKey), rebuildRequest(recovery(address)).update.dataToSign, sk(s.signature)), true);
  }
  // A practice spare, or a practice part, anywhere near mainnet: refused.
  const p = spareHolders({ practice: true });
  for (const [name, card] of Object.entries(p.cards)) write(`p-${name}.json`, card);
  const practiceHandover = { ...onMainnet(c, V2_MAIN, [{ kind: 'retire' }]), actions: [{ kind: 'replace-authority', committee: p.list, threshold: 2 }], dataToSign: undefined, dataToSignSha256: undefined };
  write('p-dry.json', { format: DRY_RUN_FORMAT, network: 'mainnet', request: practiceHandover });
  const refused = await cli(['confirm', '--record', 'p-dry.json', '--card', 'p-partHunter.json'], ['CONFIRM', p.keys.partHunter], dir);
  assert.equal(refused.code, 1);
  assert.match(refused.screen, /This change cannot be confirmed: .*"practice-spare" is a PRACTICE card.*never accepted on mainnet/s);
  const practiceHeld = { committee: p.list.map((x) => x.publicKey), threshold: 2, counter: 25n, keySlot: 'v4' };
  write('p-recovery.json', roundTrip(makeRequest({ network: 'mainnet', contractAddress: V2_MAIN, current: practiceHeld, actions: [{ kind: 'replace-authority', committee: next.list, threshold: 2 }] })));
  const practiceSign = await cli(['sign', '--spare-card', 'p-spare.json', '--request', 'p-recovery.json', '--out', 'p.json'], ['REBUILD SPARE', p.keys.partHunter, p.keys.partMako], dir);
  assert.equal(practiceSign.code, 1);
  assert.match(practiceSign.screen, /"practice-spare" is a PRACTICE card/);
  assert.equal(existsSync(path.join(dir, 'p.json')), false);
});

test('the rehearsal command runs every step and passes: three keys with a two-part spare, handover, both founders, one alone, a recovery', async () => {
  const lines = [];
  const r = await runRehearsal({ say: (l) => lines.push(l) });
  const text = lines.join('\n');
  assert.equal(r.ok, true, text);
  assert.deepEqual(r.steps.map((s) => s.pass), [true, true, true, true, true]);
  assert.match(text, /REHEARSAL PASSED: 5 of 5 steps\./);
  assert.doesNotMatch(text, /FAIL/);
  assert.match(text, /main: the ledger accepted it: 3 key\(s\), 2 signature\(s\) needed, counter 27/);
  assert.match(text, /claims: the ledger accepted it: 3 key\(s\), 2 signature\(s\) needed, counter 7/);
  assert.match(text, /The practice keys and every file of this run were deleted\./);
  // The log holds no key: nothing in it is 64 hex characters, in one run or in groups of eight.
  assert.doesNotMatch(text, /[0-9a-f]{64}/);
  assert.doesNotMatch(text, /([0-9a-f]{8} ){7}[0-9a-f]{8}/);
});

// ─────────────────────── what a signature does not cover: the network's name
//
// Found by the security review of this tool (14 December 2026). A holder signs the address, the
// change and the counter: NOT the network's name in the request file. So a request that says
// "preprod" but names a mainnet contract's address is, once signed, a mainnet signature, and it
// used to skip the pin check and the practice-card refusal, which went by that name. The offline
// tool now refuses any VeilCore mainnet address under any other network's name, before anything
// is asked for or any key is read.

const TEST_NETWORKS = ['preprod', 'preview', 'undeployed'];
const EVERY_MAINNET_ADDRESS = [
  ['version 1 main', V1_MAIN],
  ['version 1 claims', V1_CLAIMS],
  ['version 2 main', V2_MAIN],
  ['version 2 claims', V2_CLAIMS],
];

test('the written list of mainnet addresses is every contract in deployments/mainnet.json, and version 2 is pinned twice', () => {
  assert.deepEqual([...MAINNET_ADDRESSES].sort(), DEPLOYMENTS.contracts.map((c) => c.address).sort());
  assert.deepEqual([...MAINNET_ADDRESSES].sort(), EVERY_MAINNET_ADDRESS.map(([, a]) => a).sort());
  assert.deepEqual(SECOND_PIN, { 'veilcore@2': V2_MAIN, 'veilcore-claims@2': V2_CLAIMS });
  for (const [, a] of EVERY_MAINNET_ADDRESS) assert.equal(isMainnetAddress(a), true);
  assert.equal(isMainnetAddress(oneOff(V2_MAIN)), false);
  // The written list holds even when neither file can be read, and a contract pinned later in
  // either file is covered before the written list is updated.
  assert.equal(isMainnetAddress(V2_MAIN, { deployments: null, guard: { ok: false, problem: 'x' } }), true);
  assert.equal(isMainnetAddress('cd'.repeat(32), { deployments: { contracts: [{ address: 'CD'.repeat(32) }] }, guard: { ok: false, problem: 'x' } }), true);
  assert.equal(isMainnetAddress('ce'.repeat(32), { deployments: { contracts: [] }, guard: { ok: true, veilcore: V1_MAIN, claims: 'ce'.repeat(32) } }), true);
  // ONE SOURCE IS NOT ENOUGH: version 2's address swapped in deployments/mainnet.json pins nothing.
  const guard = { ok: true, veilcore: V1_MAIN, claims: V1_CLAIMS };
  for (const name of ['veilcore', 'veilcore-claims']) {
    const swapped = JSON.parse(JSON.stringify(DEPLOYMENTS));
    swapped.contracts.find((c) => c.name === name && c.contractVersion === 2).address = 'cd'.repeat(32);
    const r = mainnetPinnedContracts({ deployments: swapped, guard });
    assert.equal(r.ok, false);
    assert.match(r.problem, /an address that is not the one pinned in scripts\/committee\/pins\.mjs/);
    assert.equal('contracts' in r, false);
  }
});

test('a mainnet contract under a test network\'s name is refused by sign, confirm, sign --spare-card and read: every address, every name', async () => {
  const c = chain();
  const h = spareHolders();
  const next = afterLoss(h);
  const dir = tmp();
  const write = (name, value) => writeFileSync(path.join(dir, name), JSON.stringify(value));
  for (const [name, card] of Object.entries(h.cards)) write(`${name}.json`, card);
  write('new-part.json', next.cards.partHunter);
  const held = { committee: h.list.map((x) => x.publicKey), threshold: 2, counter: 25n, keySlot: 'v4' };
  let n = 0;
  for (const [what, address] of EVERY_MAINNET_ADDRESS)
    for (const network of TEST_NETWORKS)
      for (const spelled of [address, address.toUpperCase(), ` ${address.match(/.{8}/g).join(' ')} `]) {
        const id = `m${n++}`;
        const label = `${what} as ${network}`;
        const make = (current, actions) => ({
          ...roundTrip(makeRequest({ network, contractAddress: address, current, actions, reason: 'mislabelled' })),
          contractAddress: spelled,
        });
        // WHY IT MATTERS: the bytes to sign are the same whatever the file says the network is.
        const change = make(held, [{ kind: 'remove-key', circuit: 'anchor', keySlot: 'v4' }]);
        assert.equal(
          sha256(rebuildRequest(change).update.dataToSign),
          sha256(rebuildRequest({ ...change, network: 'mainnet', contractAddress: address }).update.dataToSign),
          label,
        );
        const refusal = MAINNET_AS_TEST(network);
        const refusedCleanly = (r, asked) => {
          assert.equal(r.code, 1, `${label}: ${r.screen}`);
          assert.ok(r.screen.includes(refusal), `${label}: ${r.screen}`);
          assert.doesNotMatch(r.screen, asked, `${label}: refused before anything is asked for`);
          assert.doesNotMatch(r.screen, /hidden/, `${label}: no key was asked for`);
        };
        // sign, with a real key on the committee.
        write(`${id}-req.json`, change);
        refusedCleanly(await cli(['sign', '--request', `${id}-req.json`, '--out', `${id}-s.json`], ['SIGN', h.keys.mako], dir), /Type SIGN/);
        // read: it must not describe it as a test contract and stop there.
        refusedCleanly(await cli(['read', '--request', `${id}-req.json`], [], dir), /Type SIGN/);
        // confirm: a handover of that contract, by a founder and by a part.
        const handover = make({ committee: [pub(c.paperKey).value], threshold: 1, counter: 24n, keySlot: 'v4' }, [
          { kind: 'replace-authority', committee: h.list, threshold: 2 },
        ]);
        write(`${id}-dry.json`, { format: DRY_RUN_FORMAT, network, dataToSignSha256: sha256(rebuildRequest(handover).update.dataToSign), request: handover });
        for (const who of ['mako', 'partMako'])
          refusedCleanly(
            await cli(['confirm', '--record', `${id}-dry.json`, '--card', `${who}.json`, '--out', `${id}-c-${who}.json`], ['CONFIRM', h.keys[who]], dir),
            /Type CONFIRM/,
          );
        // sign --spare-card: a recovery, alone and as the second request beside a well-labelled one.
        const recovery = make(held, [{ kind: 'replace-authority', committee: next.list, threshold: 2 }]);
        write(`${id}-rec.json`, recovery);
        const typedParts = ['REBUILD SPARE', h.keys.partHunter, h.keys.partMako];
        const spareArgs = ['sign', '--spare-card', 'spare.json', '--my-part-card', 'new-part.json'];
        refusedCleanly(await cli([...spareArgs, '--request', `${id}-rec.json`, '--out', `${id}-r.json`], typedParts, dir), /REBUILD SPARE/);
        const honest = roundTrip(makeRequest({ network, contractAddress: c.address, current: held, actions: [{ kind: 'replace-authority', committee: next.list, threshold: 2 }] }));
        write(`${id}-honest.json`, honest);
        refusedCleanly(
          await cli([...spareArgs, '--request', `${id}-honest.json`, '--second-request', `${id}-rec.json`, '--out', `${id}-r1.json`, '--second-out', `${id}-r2.json`], typedParts, dir),
          /REBUILD SPARE/,
        );
        for (const f of ['s', 'c-mako', 'c-partMako', 'r', 'r1', 'r2']) assert.equal(existsSync(path.join(dir, `${id}-${f}.json`)), false, `${label}: ${f}`);
      }
  assert.equal(n, 36);
  // The practice-card refusal can no longer be skipped that way either: practice cards for a
  // mainnet address under a test name are refused like any other request for that address.
  const p = spareHolders({ practice: true });
  const practice = { ...roundTrip(makeRequest({ network: 'preprod', contractAddress: V2_MAIN, current: { committee: [pub(c.paperKey).value], threshold: 1, counter: 24n }, actions: [{ kind: 'replace-authority', committee: p.list, threshold: 2 }] })) };
  write('p-dry.json', { format: DRY_RUN_FORMAT, network: 'preprod', dataToSignSha256: sha256(rebuildRequest(practice).update.dataToSign), request: practice });
  write('p-hunter.json', p.cards.hunter);
  const r = await cli(['confirm', '--record', 'p-dry.json', '--card', 'p-hunter.json', '--out', 'p-c.json'], ['CONFIRM', p.keys.hunter], dir);
  assert.equal(r.code, 1);
  assert.ok(r.screen.includes(MAINNET_AS_TEST('preprod')));
  // A test contract (any other address) on a test network signs as before.
  write('fine.json', request(c, [{ kind: 'retire' }]));
  assert.equal((await cli(['sign', '--request', 'fine.json', '--out', 'fine-s.json'], ['SIGN', c.paperKey], dir)).code, 0);
});

test('the name "spare" is only ever a spare in two parts: no one-key card may carry it', () => {
  const key = newKey();
  assert.throws(() => makeKeyCard('spare', key), /"spare" is the name of a spare in two parts/);
  assert.throws(() => makeKeyCard('practice-spare', key, undefined, { practice: true }), /"practice-spare" is the name of a spare in two parts/);
  // A one-key card named "spare" made by hand, with a proof that verifies: still refused, alone
  // and as a member, so a founder's own second key can never be shown as the split spare.
  const byHand = (holder, practice) => ({
    format: 'veilcore-committee-key/v1',
    holder,
    ...(practice ? { practice: true } : {}),
    publicKey: pub(key).value,
    fingerprint: `${pub(key).value.slice(0, 8)}…${pub(key).value.slice(-8)}`,
    possessionProof: sig(key, possessionMessage(holder, pub(key).value, practice)).value,
    createdAt: new Date().toISOString(),
  });
  assert.match(checkKeyCard(byHand('spare', false)).problem, /"spare" is the name of a spare in two parts/);
  assert.match(checkKeyCard(byHand('practice-spare', true)).problem, /is the name of a spare in two parts/);
  const h = holders();
  assert.match(committeeProblems([h.cards.hunter, h.cards.mako, byHand('spare', false)], 2).join(' '), /is the name of a spare in two parts/);
  const c = chain();
  assert.throws(() => replaceWith(c, [h.cards.hunter, h.cards.mako, byHand('spare', false)]), /is the name of a spare in two parts/);
  // The same card under an ordinary name is an ordinary card, and "spare-2" is not reserved.
  assert.equal(checkKeyCard(byHand('backup', false)).ok, true);
  assert.equal(makeKeyCard('spare-2', key).holder, 'spare-2');
});

test('spare: the old spare itself cannot come back as a part of the new spare', () => {
  const c = chain();
  const h = spareHolders();
  install(c, h);
  const next = afterLoss(h);
  // Hunter rebuilds the old spare, then cards the WHOLE old spare as "his part" of the new one.
  const whole = wholeSpare(h.keys.partHunter, h.keys.partMako, h.cards.spare.publicKey);
  const recarded = makeKeyCard('spare-part-hunter', whole);
  assert.equal(recarded.publicKey, h.cards.spare.publicKey);
  const sneaky = makeSpareCard(recarded, next.cards.partMako);
  const req = replaceWith(c, [next.cards.hunter, h.cards.mako, sneaky]);
  const why = spareUseProblems(req, h.cards.spare).join(' ');
  assert.match(why, /The old spare itself \(.{17}\) is a part of the new spare/);
  assert.throws(() => signWithSpare(req, h.cards.spare, h.keys.partHunter, h.keys.partMako), /The old spare itself/);
  // And as a founder's own new key: that is "keeps the old spare".
  const asKey = replaceWith(c, [makeKeyCard('hunter', whole), h.cards.mako, next.cards.spare]);
  assert.match(spareUseProblems(asKey, h.cards.spare).join(' '), /This change keeps the old spare/);
});

test('spare: a founder signs a new spare only when it is built from his own part', async () => {
  const c = chain();
  const h = spareHolders();
  install(c, h);
  const next = afterLoss(h);
  const req = replaceWith(c, next.list, 'hunter lost his key');
  // His part is in it: fine. No card, the wrong card, the other kind of card: each refused.
  assert.deepEqual(ownPartProblems(req, next.cards.partMako), []);
  assert.deepEqual(ownPartProblems(req, next.cards.partHunter), []);
  assert.match(ownPartProblems(req, undefined).join(' '), /Give the card of YOUR part of that new spare \(--my-part-card FILE/);
  assert.match(ownPartProblems(req, h.cards.partMako).join(' '), /is NOT built from your part spare-part-mako \(.{17}\)\. Its parts are spare-part-hunter \(.{17}\) and spare-part-mako \(.{17}\)\./);
  assert.match(ownPartProblems(req, next.cards.spare).join(' '), /is the card of your own part, not the spare's card/);
  assert.match(ownPartProblems(req, h.cards.mako).join(' '), /"mako" is not a part of a spare/);
  assert.match(ownPartProblems(req, { ...next.cards.partMako, holder: 'spare-part-eve' }).join(' '), /proof does not match the key/);
  // The attack it stops: the founder who lost his key proposes a new spare whose "Mako" part he
  // made himself. Mako's own part is not in it, so Mako's tool refuses before he is asked to sign.
  const notMakos = makeKeyCard('spare-part-mako', newKey());
  const without = replaceWith(c, [next.cards.hunter, h.cards.mako, makeSpareCard(next.cards.partHunter, notMakos)]);
  assert.match(ownPartProblems(without, next.cards.partMako).join(' '), /is NOT built from your part/);
  // A change that installs no spare needs none.
  assert.deepEqual(ownPartProblems(request(c, [{ kind: 'retire' }]), undefined), []);
  // The offline tool: plain sign and sign --spare-card both need it, before anything is asked.
  const dir = tmp();
  const write = (name, value) => writeFileSync(path.join(dir, name), JSON.stringify(value));
  write('req.json', req);
  write('without.json', without);
  write('retire.json', request(c, [{ kind: 'retire' }]));
  write('spare.json', h.cards.spare);
  write('mine.json', next.cards.partMako);
  write('hunters.json', next.cards.partHunter);
  write('old.json', h.cards.partMako);
  const none = await cli(['sign', '--request', 'req.json', '--out', 'a.json'], ['SIGN', h.keys.mako], dir);
  assert.equal(none.code, 1);
  assert.match(none.screen, /Refused\. This change installs a spare in two parts\. Give the card of YOUR part/);
  assert.doesNotMatch(none.screen, /Type SIGN/);
  for (const [card, re] of [['old.json', /is NOT built from your part/], ['spare.json', /not the spare's card/]]) {
    const r = await cli(['sign', '--request', 'req.json', '--my-part-card', card, '--out', 'a.json'], ['SIGN', h.keys.mako], dir);
    assert.equal(r.code, 1);
    assert.match(r.screen, re);
    assert.doesNotMatch(r.screen, /Type SIGN/);
  }
  const left = await cli(['sign', '--request', 'without.json', '--my-part-card', 'mine.json', '--out', 'a.json'], ['SIGN', h.keys.mako], dir);
  assert.equal(left.code, 1);
  assert.match(left.screen, /If you sign, the new spare could be put together without you\. Do not sign\./);
  const noSpare = await cli(['sign', '--request', 'retire.json', '--my-part-card', 'mine.json', '--out', 'a.json'], ['SIGN', h.keys.mako], dir);
  assert.equal(noSpare.code, 1);
  assert.match(noSpare.screen, /--my-part-card is for a change that installs a spare in two parts/);
  const parts = ['REBUILD SPARE', h.keys.partHunter, h.keys.partMako];
  const rebuildNone = await cli(['sign', '--spare-card', 'spare.json', '--request', 'req.json', '--out', 'a.json'], parts, dir);
  assert.equal(rebuildNone.code, 1);
  assert.match(rebuildNone.screen, /Give the card of YOUR part/);
  assert.doesNotMatch(rebuildNone.screen, /REBUILD SPARE/);
  assert.equal(existsSync(path.join(dir, 'a.json')), false);
  const ok = await cli(['sign', '--request', 'req.json', '--my-part-card', 'mine.json', '--out', 'm.json'], ['SIGN', h.keys.mako], dir);
  assert.equal(ok.code, 0, ok.screen);
  const rebuilt = await cli(['sign', '--spare-card', 'spare.json', '--my-part-card', 'hunters.json', '--request', 'req.json', '--out', 's.json'], parts, dir);
  assert.equal(rebuilt.code, 0, rebuilt.screen);
});

test('the test folders of throwaway keys are removed at the end of the run', () => {
  // Checked by the hook above; here only that every folder asked for is on its list.
  const before = TMP_DIRS.length;
  const dir = tmp();
  assert.equal(TMP_DIRS.length, before + 1);
  assert.equal(TMP_DIRS.at(-1), dir);
  assert.ok(dir.startsWith(os.tmpdir()));
});
