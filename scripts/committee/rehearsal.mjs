#!/usr/bin/env node
// The committee rehearsal in one command: three keys with the third as a spare in two parts,
// the handover, a change by both founders, a refusal with one key, and one full recovery.
//
//   node scripts/committee/rehearsal.mjs                 run it; ends "REHEARSAL PASSED" or "REHEARSAL FAILED"
//   node scripts/committee/rehearsal.mjs --log FILE      also write what it printed to FILE (never over a file)
//
// WHAT IT RUNS ON. Midnight's own Ledger 9 code (ledger-v9 1.0.2, the WebAssembly build of the
// code the node runs), holding two practice contracts in memory. Signatures, thresholds and
// counters are checked by that code, exactly as in committee.test.mjs. It is NOT a node, an
// indexer, a proof server or a wallet: nothing is sent anywhere, no Docker is needed, and it
// takes a few seconds. The run on a real local network is the longer walk-through in
// docs/committee-rehearsal.md.
//
// WHAT IT USES. The real offline tool (cli.mjs: keygen, spare-card, check, confirm, sign), run
// here the way a holder runs it, with the answers a holder would type. The online side (the
// request, the dry-run record, putting signatures together) is core.mjs, the same functions the
// launcher calls.
//
// KEYS. Every key is a PRACTICE key (keygen --practice), made here in a new folder under the
// system's temporary folder and deleted at the end. No real key, wallet phrase or network is
// involved, and none must ever be given to it. No key is printed: the log holds public keys,
// fingerprints and check codes only.
// SPDX-License-Identifier: Apache-2.0

import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { fileURLToPath } from 'node:url';
import * as L from 'ledger-v9-committee';
import {
  DRY_RUN_FORMAT,
  assembleSigned,
  authorityView,
  changeSummary,
  confirmationProblems,
  fingerprint,
  makeRequest,
  rebuildRequest,
  requestLanded,
  signRequest,
} from './core.mjs';
import { main, makeIo } from './cli.mjs';

const NET = 'undeployed';
const HERE = path.dirname(fileURLToPath(import.meta.url));
/** A compactc 0.36.1 verifier key (slot V4) from Midnight's examples; see committee.test.mjs. */
const V4_KEY_FILE = path.join(HERE, 'fixtures', 'zkir-v3-example.verifier');

const sk = (hex) => ({ tag: 'schnorr', value: hex });
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

/**
 * One practice contract on Midnight's ledger code, held by one temporary key, with `inserts`
 * verifier keys added one update at a time (so its counter starts where contract version 2's
 * does on mainnet: 24 for the main contract, 5 for the claims contract).
 */
const practiceContract = (inserts) => {
  let state = L.LedgerState.blank(NET);
  const strict = new L.WellFormedStrictness();
  strict.enforceBalancing = false;
  strict.verifyContractProofs = false;
  strict.verifyNativeProofs = false;
  if (strict.verifySignatures !== true) throw new Error('The ledger is not checking signatures.');
  const ttl = () => new Date(Date.now() + 3_600_000);
  const apply = (tx) => {
    const now = BigInt(Math.floor(Date.now() / 1000));
    const v = tx.eraseProofs().wellFormed(state, strict, new Date());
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
  const temporaryKey = L.sampleSigningKey().value;
  const cs = new L.ContractState();
  cs.maintenanceAuthority = new L.ContractMaintenanceAuthority([L.signatureVerifyingKey(sk(temporaryKey))], 1, 0n);
  const deploy = new L.ContractDeploy(cs);
  apply(L.Transaction.fromParts(NET, undefined, undefined, L.Intent.new(ttl()).addDeploy(deploy)));
  const address = deploy.address;
  const authority = () => state.index(address).maintenanceAuthority;
  /** Send a maintenance update. Throws with the ledger's own words when it refuses. */
  const send = (update) =>
    apply(L.Transaction.fromParts(NET, undefined, undefined, L.Intent.new(ttl()).addMaintenanceUpdate(update)));
  const vk = new Uint8Array(readFileSync(V4_KEY_FILE));
  for (let i = 0; i < inserts; i++) {
    let u = new L.MaintenanceUpdate(
      address,
      [new L.VerifierKeyInsert(`circuit${i + 1}`, new L.ContractOperationVersionedVerifierKey('v4', vk))],
      authority().counter,
    );
    u = u.addSignature(0n, L.signData(sk(temporaryKey), u.dataToSign));
    send(u);
  }
  return {
    address,
    temporaryKey,
    authority,
    send,
    current: () => ({ ...authorityView(authority()), keySlot: 'v4' }),
    circuits: () => [...state.index(address).operations()].map((n) => (typeof n === 'string' ? n : Buffer.from(n).toString('utf8'))),
  };
};

/**
 * Run the rehearsal. `say` gets every line. Returns { ok, steps, lines }.
 * Throws nothing: a step that does not do what it should is recorded as FAIL and the run stops.
 */
export const runRehearsal = async ({ say = (line) => process.stdout.write(`${line}\n`) } = {}) => {
  const lines = [];
  const out = (line = '') => {
    lines.push(line);
    say(line);
  };
  const steps = [];
  const dir = mkdtempSync(path.join(os.tmpdir(), 'veilcore-committee-rehearsal-'));
  const f = (name) => path.join(dir, name);
  const json = (name) => JSON.parse(readFileSync(f(name), 'utf8'));
  const write = (name, value) => writeFileSync(f(name), `${JSON.stringify(value, null, 2)}\n`, { flag: 'wx' });
  /** A practice key as a holder would type it from paper. Never printed. */
  const typed = (keyFile) => json(keyFile).signingKey;

  /** Run the offline tool as a holder does, typing `answers`. Returns its exit code and screen. */
  const tool = async (argv, answers = []) => {
    const input = new PassThrough();
    const output = new PassThrough();
    let screen = '';
    output.on('data', (d) => (screen += d));
    for (const a of answers) input.write(`${a}\n`);
    input.end();
    const code = await main(argv, makeIo(input, output));
    return { code, screen };
  };

  class Failed extends Error {}
  /** One thing that must be true. */
  const expect = (what, ok, detail = '') => {
    out(`    ${ok ? 'ok  ' : 'FAIL'}  ${what}${!ok && detail ? `\n          ${String(detail).trim().split('\n').join('\n          ')}` : ''}`);
    if (!ok) throw new Failed(what);
  };
  const ran = (what, r) => expect(what, r.code === 0, r.screen);
  const refused = (what, r, re) => expect(what, r.code === 1 && re.test(r.screen), r.screen);
  const step = async (title, body) => {
    const n = steps.length + 1;
    out('');
    out(`STEP ${n}. ${title}`);
    try {
      await body();
      steps.push({ n, title, pass: true });
      out(`  PASS  step ${n}`);
    } catch (e) {
      steps.push({ n, title, pass: false });
      out(`  FAIL  step ${n}: ${e instanceof Error ? e.message : String(e)}`);
      throw new Failed(title);
    }
  };
  const shown = (c) => {
    const a = authorityView(c.authority());
    return `${a.committee.length} key(s), ${a.threshold} signature(s) needed, counter ${a.counter}`;
  };

  // Keys: `gen` makes one practice key and card with the offline tool.
  const gen = async (holder, name) =>
    ran(`keygen --practice --holder ${holder}`, await tool(['keygen', '--practice', '--holder', holder, '--out', f(`${name}.key`), '--card', f(`${name}.json`)]));
  const dryRun = (c, name, cards, reason) => {
    const req = makeRequest({
      network: NET,
      contractAddress: c.address,
      current: c.current(),
      actions: [{ kind: 'replace-authority', committee: cards.map(json), threshold: 2 }],
      reason,
    });
    const rebuilt = rebuildRequest(req);
    const digest = sha256(rebuilt.update.dataToSign);
    write(`${name}-request.json`, req);
    write(`${name}-dry-run.json`, {
      format: DRY_RUN_FORMAT,
      what: 'A rehearsal dry run on Midnight ledger code in memory. Nothing was sent.',
      network: NET,
      contractAddress: req.contractAddress,
      counterBefore: String(req.current.counter),
      counterAfter: String(BigInt(req.current.counter) + 1n),
      dataToSignSha256: digest,
      change: changeSummary(req),
      createdAt: new Date().toISOString(),
      request: req,
    });
    return { req, code: digest.slice(0, 16) };
  };
  /** Each holder and each part confirms one dry run with the offline tool. */
  const confirmAll = async (name, who) => {
    for (const w of who) {
      const r = await tool(
        ['confirm', '--record', f(`${name}-dry-run.json`), '--card', f(`${w}.json`), '--key-file', f(`${w}.key`), '--out', f(`${name}-confirm-${w}.json`)],
        ['CONFIRM'],
      );
      ran(`confirm ${name}: ${w}`, r);
    }
    return who.map((w) => json(`${name}-confirm-${w}.json`));
  };
  /** `ownPart`: the signer's part of a NEW spare the change installs (sign --my-part-card). */
  const signWith = async (name, who, ownPart) => {
    const r = await tool(
      ['sign', '--request', f(`${name}-request.json`), '--key-file', f(`${who}.key`), '--out', f(`${name}-sig-${who}.json`), ...(ownPart ? ['--my-part-card', f(`${ownPart}.json`)] : [])],
      ['SIGN'],
    );
    ran(`sign ${name}: ${who}`, r);
    return json(`${name}-sig-${who}.json`);
  };

  out('VeilCore committee rehearsal: a spare key in two parts');
  out(`Started ${new Date().toISOString()}. Node ${process.version}, ${process.platform} ${process.arch}.`);
  out("Runs on Midnight's Ledger 9 code in memory (ledger-v9, the code the node runs). No node, indexer,");
  out('proof server or wallet; nothing is sent to any network. Every key is a practice key, deleted at the end.');

  let ok = true;
  try {
    const contracts = {};
    await step('Make the three keys: one for each founder, and a spare in two parts', async () => {
      await gen('practice-hunter', 'hunter');
      await gen('practice-mako', 'mako');
      await gen('practice-spare-part-hunter', 'part-hunter');
      await gen('practice-spare-part-mako', 'part-mako');
      refused(
        'nobody makes a key named "practice-spare": the spare is only ever built from two parts',
        await tool(['keygen', '--practice', '--holder', 'practice-spare', '--out', f('whole.key'), '--card', f('whole.json')]),
        /nobody makes a key for/,
      );
      // Each founder builds the spare's card on his own computer; both must get the same key.
      const a = await tool(['spare-card', '--mine', f('part-hunter.json'), '--theirs', f('part-mako.json'), '--out', f('spare.json')]);
      ran("spare-card on Hunter's computer", a);
      const b = await tool(['spare-card', '--mine', f('part-mako.json'), '--theirs', f('part-hunter.json'), '--out', f('spare-mako-side.json')]);
      ran("spare-card on Mako's computer", b);
      expect('both computers get the same spare key', json('spare.json').publicKey === json('spare-mako-side.json').publicKey);
      out(`      the spare's fingerprint, read out by both: ${json('spare.json').fingerprint}`);
      expect('the spare card holds no signing key', !/signingKey/.test(readFileSync(f('spare.json'), 'utf8')));
      // The yearly check, per part: nothing is put together.
      for (const w of ['part-hunter', 'part-mako']) {
        const r = await tool(['check', '--card', f(`${w}.json`), '--key-file', f(`${w}.key`)]);
        expect(`check ${w}: OK, and the spare was not put together`, r.code === 0 && /The spare was not put together/.test(r.screen), r.screen);
      }
      refused(
        "a founder's own key typed where his part is wanted is caught",
        await tool(['check', '--card', f('part-hunter.json'), '--key-file', f('hunter.key')]),
        /NOT the one on practice-spare-part-hunter's card/,
      );
    });

    await step('The handover: the temporary key hands both contracts to the three keys', async () => {
      contracts.main = practiceContract(24);
      contracts.claims = practiceContract(5);
      for (const [name, c] of Object.entries(contracts)) {
        out(`  ${name} contract ${fingerprint(c.address)}: ${shown(c)}`);
        const { req, code } = dryRun(c, `handover-${name}`, ['hunter.json', 'mako.json', 'spare.json'], 'Rehearsal: hand over to the three keys');
        out(`      dry run, check code ${code}`);
        const all = await confirmAll(`handover-${name}`, ['hunter', 'mako', 'part-hunter', 'part-mako']);
        expect('with one part\'s confirmation missing, the handover is refused',
          confirmationProblems(req, all.slice(0, 3)).some((p) => /No valid confirmation from "practice-spare-part-mako"/.test(p)));
        expect('the four confirmations (two founders, two parts) are accepted', confirmationProblems(req, all).length === 0, confirmationProblems(req, all).join('\n'));
        // The temporary key signs the one handover; the ledger checks it.
        const before = authorityView(c.authority()).counter;
        const sig = JSON.parse(JSON.stringify(signRequest(req, c.temporaryKey)));
        const a = assembleSigned(req, [sig], c.authority());
        expect('the handover is built and signed by the temporary key', a.ok, a.ok ? '' : a.problems.join('\n'));
        c.send(a.update);
        const now = authorityView(c.authority());
        expect(`the ledger accepted it: ${shown(c)}`, requestLanded(req, c.authority()) && now.committee.length === 3 && now.threshold === 2 && now.counter === before + 1n);
        expect("the third key on the ledger is the spare's", now.committee[2] === json('spare.json').publicKey);
        // The temporary key has no power left: the ledger itself refuses it.
        const retire = makeRequest({ network: NET, contractAddress: c.address, current: c.current(), actions: [{ kind: 'retire' }] });
        let u = rebuildRequest(retire).update;
        u = u.addSignature(0n, L.signData(sk(c.temporaryKey), u.dataToSign));
        let ledgerSaid = '';
        try {
          c.send(u);
        } catch (e) {
          ledgerSaid = String(e instanceof Error ? e.message : e);
        }
        expect('the temporary key alone is now refused by the ledger', /signature for key id 0 invalid for contract/.test(ledgerSaid), ledgerSaid);
      }
    });

    await step('A change signed by both founders is accepted', async () => {
      const c = contracts.main;
      const req = makeRequest({
        network: NET,
        contractAddress: c.address,
        current: c.current(),
        actions: [{ kind: 'remove-key', circuit: 'circuit24', keySlot: 'v4' }],
        reason: 'Rehearsal: switch one circuit off',
      });
      write('change-request.json', req);
      const sigs = [await signWith('change', 'hunter'), await signWith('change', 'mako')];
      const a = assembleSigned(req, sigs, c.authority());
      expect('two signatures, one from each founder, are accepted by the tool', a.ok, a.ok ? '' : a.problems.join('\n'));
      c.send(a.update);
      expect(`the ledger accepted it: ${shown(c)}`, authorityView(c.authority()).counter === 26n && !c.circuits().includes('circuit24'));
    });

    await step('One key alone is refused', async () => {
      const c = contracts.main;
      const req = makeRequest({
        network: NET,
        contractAddress: c.address,
        current: c.current(),
        actions: [{ kind: 'remove-key', circuit: 'circuit23', keySlot: 'v4' }],
        reason: 'Rehearsal: one founder alone',
      });
      write('alone-request.json', req);
      const one = await signWith('alone', 'hunter');
      const a = assembleSigned(req, [one], c.authority());
      expect('the tool refuses one signature', !a.ok && /1 valid signature\(s\) from different committee members; 2 are needed/.test(a.problems.join(' ')));
      let ledgerSaid = '';
      try {
        c.send(rebuildRequest(req).update.addSignature(BigInt(one.index), sk(one.signature)));
      } catch (e) {
        ledgerSaid = String(e instanceof Error ? e.message : e);
      }
      expect('the ledger itself refuses one signature', /does not meet required threshold \(1\/2 signatures\)/.test(ledgerSaid), ledgerSaid);
      // A founder with his own key and his own part still has one signature: a part is not a key.
      refused(
        "a founder's part is not a committee key: it cannot sign",
        await tool(['sign', '--request', f('alone-request.json'), '--key-file', f('part-hunter.key'), '--out', f('alone-sig-part.json')], ['SIGN']),
        /is not on the contract's current committee/,
      );
      // And the spare cannot be put together for an ordinary change, even with both parts at hand.
      const misuse = await tool(['sign', '--request', f('alone-request.json'), '--spare-card', f('spare.json'), '--out', f('alone-sig-spare.json')], ['REBUILD SPARE', typed('part-hunter.key'), typed('part-mako.key')]);
      expect('the spare is refused for a change that is not a recovery, before any part is asked for',
        misuse.code === 1 && /This request does not replace the committee/.test(misuse.screen) && !/REBUILD SPARE/.test(misuse.screen), misuse.screen);
      expect('nothing changed: ' + shown(c), authorityView(c.authority()).counter === 26n && c.circuits().includes('circuit23'));
    });

    await step("A recovery: Hunter's key is lost; the spare is rebuilt from its two parts, and the same change installs a new spare", async () => {
      // Before the day: Hunter makes a new key; both founders make new parts; a new spare card.
      await gen('practice-hunter', 'hunter-new');
      await gen('practice-spare-part-hunter', 'part-hunter-new');
      await gen('practice-spare-part-mako', 'part-mako-new');
      ran('spare-card for the new spare', await tool(['spare-card', '--mine', f('part-hunter-new.json'), '--theirs', f('part-mako-new.json'), '--out', f('spare-new.json')]));
      expect('the new spare is a different key', json('spare-new.json').publicKey !== json('spare.json').publicKey);
      const newCards = ['hunter-new.json', 'mako.json', 'spare-new.json'];
      const reqs = {};
      for (const [name, c] of Object.entries(contracts)) {
        const d = dryRun(c, `recovery-${name}`, newCards, "Rehearsal: Hunter's key is lost");
        reqs[name] = d.req;
        out(`  ${name} contract: dry run, check code ${d.code}`);
      }
      // What the tool must refuse.
      const keepOld = makeRequest({
        network: NET,
        contractAddress: contracts.main.address,
        current: contracts.main.current(),
        actions: [{ kind: 'replace-authority', committee: ['hunter-new.json', 'mako.json', 'spare.json'].map(json), threshold: 2 }],
      });
      write('keep-old-spare-request.json', keepOld);
      refused(
        'a recovery that keeps the old spare is refused',
        await tool(['sign', '--request', f('keep-old-spare-request.json'), '--spare-card', f('spare.json'), '--out', f('x1.json')], ['REBUILD SPARE', typed('part-hunter.key'), typed('part-mako.key')]),
        /does not install a new spare|keeps the old spare/,
      );
      ran('spare-card reusing one old part', await tool(['spare-card', '--mine', f('part-hunter.json'), '--theirs', f('part-mako-new.json'), '--out', f('spare-reused.json')]));
      const reuse = makeRequest({
        network: NET,
        contractAddress: contracts.main.address,
        current: contracts.main.current(),
        actions: [{ kind: 'replace-authority', committee: ['hunter-new.json', 'mako.json', 'spare-reused.json'].map(json), threshold: 2 }],
      });
      write('reuse-part-request.json', reuse);
      refused(
        'a new spare that reuses a part of the old one is refused',
        await tool(['sign', '--request', f('reuse-part-request.json'), '--spare-card', f('spare.json'), '--out', f('x2.json')], ['REBUILD SPARE', typed('part-hunter.key'), typed('part-mako.key')]),
        /A part of the old spare .* is used again/,
      );
      refused(
        'a wrong part (Hunter typing his new part for the old one) is refused, and nothing is signed',
        await tool(['sign', '--request', f('recovery-main-request.json'), '--spare-card', f('spare.json'), '--my-part-card', f('part-hunter-new.json'), '--second-request', f('recovery-claims-request.json'), '--out', f('x3.json'), '--second-out', f('x4.json')], ['REBUILD SPARE', typed('part-hunter-new.key'), typed('part-mako.key')]),
        /That is NOT practice-spare-part-hunter/,
      );
      expect('no signature file was written by any refusal', !['x1.json', 'x2.json', 'x3.json', 'x4.json'].some((n) => existsSync(f(n))));

      // Mako signs only a new spare that is built from HIS new part: he gives that part's card.
      refused(
        'Mako is refused if he does not give the card of his part of the new spare',
        await tool(['sign', '--request', f('recovery-main-request.json'), '--key-file', f('mako.key'), '--out', f('x7.json')], ['SIGN']),
        /Give the card of YOUR part of that new spare/,
      );
      await gen('practice-spare-part-mako', 'part-not-makos');
      ran('spare-card with a "Mako" part that Mako did not make', await tool(['spare-card', '--mine', f('part-hunter-new.json'), '--theirs', f('part-not-makos.json'), '--out', f('spare-without-mako.json')]));
      write('without-mako-request.json', makeRequest({
        network: NET,
        contractAddress: contracts.main.address,
        current: contracts.main.current(),
        actions: [{ kind: 'replace-authority', committee: ['hunter-new.json', 'mako.json', 'spare-without-mako.json'].map(json), threshold: 2 }],
      }));
      const leftOut = await tool(['sign', '--request', f('without-mako-request.json'), '--key-file', f('mako.key'), '--my-part-card', f('part-mako-new.json'), '--out', f('x8.json')], ['SIGN']);
      expect('a new spare that leaves Mako\'s part out is refused before he is asked to sign',
        leftOut.code === 1 && /is NOT built from your part practice-spare-part-mako/.test(leftOut.screen) && !/Type SIGN/.test(leftOut.screen), leftOut.screen);
      expect('no signature file was written by either refusal', !['x7.json', 'x8.json'].some((n) => existsSync(f(n))));
      // The day. Mako signs both requests with his own key.
      const makoSigs = { main: await signWith('recovery-main', 'mako', 'part-mako-new'), claims: await signWith('recovery-claims', 'mako', 'part-mako-new') };
      // Hunter, whose key is lost, types both parts once (his from paper, Mako's read out on the call).
      const rebuilt = await tool(
        ['sign', '--request', f('recovery-main-request.json'), '--spare-card', f('spare.json'), '--my-part-card', f('part-hunter-new.json'), '--second-request', f('recovery-claims-request.json'), '--out', f('recovery-main-sig-spare.json'), '--second-out', f('recovery-claims-sig-spare.json')],
        ['REBUILD SPARE', typed('part-hunter.key'), typed('part-mako.key')],
      );
      ran('sign --spare-card: the spare signs both requests, put together in memory from its two parts', rebuilt);
      expect('no key appears on the screen', ![typed('part-hunter.key'), typed('part-mako.key')].some((k) => rebuilt.screen.includes(k)));
      // The new committee confirms: Hunter's new key, Mako's key, and the two new parts.
      for (const [name, c] of Object.entries(contracts)) {
        const all = await confirmAll(`recovery-${name}`, ['hunter-new', 'mako', 'part-hunter-new', 'part-mako-new']);
        expect(`${name}: the new committee's four confirmations are accepted`, confirmationProblems(reqs[name], all).length === 0, confirmationProblems(reqs[name], all).join('\n'));
        const before = authorityView(c.authority()).counter;
        const a = assembleSigned(reqs[name], [makoSigs[name], json(`recovery-${name}-sig-spare.json`)], c.authority());
        expect(`${name}: Mako's signature and the spare's are accepted by the tool`, a.ok, a.ok ? '' : a.problems.join('\n'));
        c.send(a.update);
        const now = authorityView(c.authority());
        expect(`${name}: the ledger accepted it: ${shown(c)}`, requestLanded(reqs[name], c.authority()) && now.counter === before + 1n);
        expect(`${name}: the three keys are now Hunter's new key, Mako's key and the new spare`,
          now.committee.join() === newCards.map((n) => json(n).publicKey).join());
      }
      // Afterwards: the lost key and the old spare are worth nothing.
      const after = makeRequest({ network: NET, contractAddress: contracts.main.address, current: contracts.main.current(), actions: [{ kind: 'retire' }] });
      write('after-request.json', after);
      refused(
        "Hunter's lost key is no longer on the committee",
        await tool(['sign', '--request', f('after-request.json'), '--key-file', f('hunter.key'), '--out', f('x5.json')], ['SIGN']),
        /is not on the contract's current committee/,
      );
      refused(
        'the old spare is no longer on the committee',
        await tool(['sign', '--request', f('after-request.json'), '--spare-card', f('spare.json'), '--out', f('x6.json')], ['REBUILD SPARE', typed('part-hunter.key'), typed('part-mako.key')]),
        /This spare .* is not on the contract's current committee/,
      );
      for (const w of ['part-hunter-new', 'part-mako-new']) {
        const r = await tool(['check', '--card', f('spare-new.json'), '--key-file', f(`${w}.key`)]);
        expect(`check ${w} against the new spare's card: OK`, r.code === 0 && /one of the two parts of/.test(r.screen), r.screen);
      }
    });
  } catch (e) {
    ok = false;
    if (!(e instanceof Failed)) out(`  FAIL  stopped: ${e instanceof Error ? e.message : String(e)}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  out('');
  out(existsSync(dir) ? 'The practice keys could NOT be deleted: delete the folder by hand.' : 'The practice keys and every file of this run were deleted.');
  if (existsSync(dir)) ok = false;
  out(ok ? `REHEARSAL PASSED: ${steps.length} of ${steps.length} steps.` : `REHEARSAL FAILED at step ${steps.length}. Nothing real was touched. Send these lines to the team; they hold no secret.`);
  return { ok, steps, lines };
};

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--log');
  const log = at >= 0 ? args[at + 1] : undefined;
  if ((args.length > 0 && at !== 0) || (at === 0 && (log === undefined || args.length !== 2))) {
    process.stdout.write('Usage: node scripts/committee/rehearsal.mjs [--log FILE]\n');
    process.exitCode = 2;
  } else if (log !== undefined && existsSync(log)) {
    process.stdout.write(`${log} already exists; it is never written over. Choose another --log name.\n`);
    process.exitCode = 2;
  } else {
    const r = await runRehearsal();
    if (log !== undefined) writeFileSync(log, `${r.lines.join('\n')}\n`, { flag: 'wx' });
    process.exitCode = r.ok ? 0 : 1;
  }
}
