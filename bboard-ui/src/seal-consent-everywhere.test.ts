// Every screen that seals shows the consent line (components/flow/SealConsent.tsx; Argentina,
// Decreto 1558/2001 art. 12; reviews of #415).
//
// Where it starts: every function in veilcore/records.ts that puts a new record on the registry.
// They are found, not listed by hand: an exported function (with the private helpers it calls)
// that both makes a record the registry doesn't have yet (a new id, a new proof code, a new row
// at the head of the set) and sends (saveRecords, saveAll, putInOutbox). The list they make is
// checked below, so a new one in records.ts is noticed. From there the test follows every
// function that reaches one of them, through any helper module (bulk-import.ts sealRows,
// lab-result-sign.ts signResults, receive.ts, the Ask job's runner, a hook like useDateReport),
// until nothing new is found. Every component file that uses any of them must render
// <SealConsent>, unless it is in NOT_SENT_HERE with its reason. The screens found are listed too,
// so a screen that starts or stops sealing is noticed either way.
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const SRC = __dirname;

/** What records.ts's sealing functions are today, as found (see sinksIn below). */
const SINKS = [
  'createRecord',
  'createRecordSaved',
  'createRecords',
  'finishReceived',
  'importRecordRows',
  'issueCorrection',
];

/** The screens that seal today, as this test finds them. */
const SEALING_SCREENS = [
  'components/ClaimTransfer.tsx',
  'components/CorrectRecord.tsx',
  'components/FinishReceiving.tsx',
  'components/NextStep.tsx',
  'components/ask/AddIds.tsx',
  'components/ask/JobPage.tsx',
  'components/document/DocumentNew.tsx',
  'components/flow/AppHome.tsx',
  'components/flow/BatchFlow.tsx',
  'components/flow/LabResults.tsx',
  'components/flow/LogFlow.tsx',
  'components/lab-import/BulkImportPage.tsx',
  'components/lab/LabResultCheck.tsx',
  'components/lab/LabResultsPage.tsx',
  'components/request/RequestProof.tsx',
  'components/stage/DateLabReport.tsx',
];

/**
 * Every other exported function in records.ts that saves (saveRecords, saveAll, putInOutbox, or
 * anything that reaches them) and seals nothing new, with why. A saver in records.ts must be a
 * starting point above, call one, or be here: a new one fails until it is placed (review of #415).
 */
const NON_SEALING_SAVERS: Record<string, string> = {
  hydrate: 'reads the registry; sends again only what this browser already sealed',
  hydrateAnswered: 'the same read, saying whether the registry answered',
  refresh: 'the same read; resends this browser’s own newer copies',
  startRecordSync: 'sends what is already waiting, sealed earlier',
  noteSentTo: 'a note on a record already sealed',
  recordSecretSaved: 'keys saved onto a record already sealed',
  makeOwnFormSample: 'a sample number for a lab’s own form, in a record already sealed (its screen shows the line)',
  nameOwnFormSample: 'the lab’s name beside that number, in a record already sealed',
  markOwnFormAnswered: 'notes that a report was saved for that number, in a record already sealed',
  removeOwnFormSample: 'takes an unused number off a record already sealed',
  letGoNow: 'lets go of a record that was never sent',
  discardUnsaved: 'discards a record that was never sent',
  reloadInTime: 'reloads the list after a delete',
  deleteRecord: 'deletes',
  deleteLockedRecord: 'deletes',
  abandonLostKey: 'deletes what a lost key held',
  confirmGrant: 'an answer about sharing, on a record already sealed',
  pairDna: 'a DNA report’s code on a record already sealed',
  recordsForBackup: 'reads the set for the holder’s own backup file',
  addClaim: 'a note of a claim, on a record already sealed',
  addTwoClaim: 'a note of a claim, on records already sealed',
  setLabResultBinding: 'a lab’s binding, on a record already sealed',
  setLabSignature: 'a lab’s signature, on a record already sealed',
  setLabOnChain: 'a lab’s call on Midnight, on a record already sealed',
  renameTransactions: 'transaction names, on records already sealed',
  updateReceivedNotes: 'the receiver’s notes, on a record already received',
};

/**
 * Steps outside records.ts that send the person's data to VeilCore's US hosts, each with the line
 * in its own words (SealConsent's action). Review of #415.
 */
const OTHER_SENDS: Record<string, string> = {
  'components/licensing/LicenseInvitePage.tsx': 'accept',
  'components/licensing/TermsBuilder.tsx': 'terms',
  'components/request/AnswerRequest.tsx': 'prove',
  'components/SendToLab.tsx': 'send',
  'components/OwnFormSample.tsx': 'keep',
  'components/flow/BackupStep.tsx': 'copy',
  'components/flow/KeepSafe.tsx': 'copyHere',
  'components/flow/AppHome.tsx': 'import',
  'components/ClaimTransfer.tsx': 'receive',
  'components/FinishReceiving.tsx': 'receive',
};

/**
 * Steps that send without a line by their button, because the privacy policy says them instead
 * (m.pp.ar.basis, "Two steps send data without a line"). Each with the call that sends.
 */
const POLICY_SENDS: Record<string, { call: string; why: string }> = {
  'components/AttesterSetup.tsx': {
    call: 'publishAttester',
    why: 'a lab registering its signing key sends its name and accreditation (attester-keys.ts)',
  },
  'components/wizard/Step5ProveDisclosure.tsx': {
    call: 'saveGrant',
    why: '"Choose what a stranger sees" sends the parts of a record the holder picks (disclosure.ts)',
  },
};

/**
 * Every module that writes to VeilCore's services (a fetch with POST, PUT, PATCH or DELETE), and
 * where what it sends is said. A new one fails until it is placed here.
 */
const REGISTRY_WRITERS: Record<string, string> = {
  'veilcore/account-copy.ts': 'the copy saved with VeilCore (registryCall): the copy lines (BackupStep, KeepSafe)',
  'veilcore/passkey-backup.ts': 'the passkey vault behind the saved copy (registryCall): the copy lines',
  'veilcore/hand-over.ts': 'changing the locks moves the holder’s own records, already sent, to new keys (call)',
  'veilcore/attesters.ts': 'reads a record’s attestations (a GET with its options handed in)',
  'veilcore/chain/zk-material.ts': 'passes proof-file downloads through (a GET with its options handed in)',
  'veilcore/chain/resumable-download.ts': 'proof-file download, a GET (fetchFn with a Range header or nothing)',
  'veilcore/device-wipe.ts': 'wipes this device and switches sendBeacon off; sends nothing',
  'veilcore/instant-stamp.ts': 'asks if a date stamp exists, a GET (headers spread into the options)',
  'veilcore/stamps.ts': 'asks if a date stamp exists, a GET (headers spread into the options)',
  'components/flow/LabResults.tsx': 'false match on fetchLockedResult, a GET that reads a locked result; sends nothing',
  'veilcore/api-store.ts': 'records, licenses and the saved copy: the walk above, and the terms, accept and copy lines',
  'veilcore/attester-keys.ts': 'a lab’s signing key: POLICY_SENDS',
  'veilcore/billing.ts': 'a paid plan’s checkout: the holder key’s plan only, nothing about the person',
  'veilcore/chain/anchor-check.ts': 'reads Midnight for a check page (a POST query), sends nothing of the person’s',
  'veilcore/chain/read-failure.ts': 'reads Midnight (a POST query), sends nothing of the person’s',
  'veilcore/chain/sponsor-client.ts':
    'the sponsor carries the transaction of a step that has its line (seal, prove, accept)',
  'veilcore/chain/tx-hash.ts': 'reads Midnight (a POST query), sends nothing of the person’s',
  'veilcore/chain/unconfirmed.ts': 'asks after a transaction already sent from a step with its line',
  'veilcore/deal-client.ts': 'a license’s messages: part of the license made or accepted with its line',
  'veilcore/disclosure.ts': '"Choose what a stranger sees": POLICY_SENDS',
  'veilcore/key-changed.ts': 'moving the holder’s own records to new keys, already sent',
  'veilcore/lab-results.ts': 'a lab’s results for a delivery: the lab-signing line (LabResultsPage)',
  'veilcore/license-invites.ts': 'a license invite: the terms and accept lines',
  'veilcore/license-notices.ts': 'a license’s royalty notices: automatic, said in the policy as part of the license',
  'veilcore/lineage.ts': 'a sealed record’s parents and obligations: part of the seal',
  'veilcore/onchain-pay.ts': 'royalties paid on Midnight: test networks only (config/copy.ts ONCHAIN_PAYMENTS)',
  'veilcore/prove-relay.ts': 'a proof, from a step with the prove or seal line',
  'veilcore/registry-via-body.ts': 'carries ids in a body instead of the address: no data of its own',
  'veilcore/transfers.ts': 'a lab delivery and its receipt: the send and receive lines',
};

/**
 * Screens the walk finds that seal nothing that leaves the device, and why. Each needs a reason a
 * reviewer can check.
 */
const NOT_SENT_HERE: Record<string, string> = {
  // prepareJob seals an Ask job's records but holds them on this device (bulk-import.ts
  // holdForBackup); nothing is sent until "Do it" on the job's own page (ask/JobPage.tsx), which
  // carries the line.
  'components/ask/AskSheet.tsx': 'held for the job page',
};

/**
 * Functions that reach a sealing function but put back records already sealed, so the walk stops
 * there. Each needs a reason a reviewer can check.
 */
const NOT_SEALING: Record<string, string> = {
  // Restoring a backup (backup.ts) puts back records the holder sealed before, from their own
  // file, through importRecordRows: each was sealed, with the line by its button, when it was
  // made. Nothing new is sealed, and the keys it restores are the holder's own.
  restoreAny: 'puts back records sealed before',
};

const walk = (d: string): string[] =>
  readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

// Source as code: imports and comments out, so a name in a comment or an import line is no use.
const code = (f: string): string =>
  readFileSync(f, 'utf8')
    .replace(/^import[\s\S]*?;$/gm, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

const files = walk(SRC)
  .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$|\.d\.ts$/.test(f))
  // The browser tests' own pages and the test registry seal for the tests, not for a person.
  .filter((f) => !/[/\\](e2e-fixtures|fixtures)[/\\]/.test(f));
const source = new Map(files.map((f) => [f, code(f)]));
const RECORDS = join(SRC, 'veilcore', 'records.ts');

const uses = (name: string) => new RegExp(`(?<![\\w.$])${name}(?![\\w$])`);

/**
 * Each top-level declaration, whether it is exported, and its text up to the next one. Not only
 * exports: a helper's private constant can hold the sink (DateLabReport.tsx's DEPS hands
 * createRecordSaved on). A private name counts only inside its own file.
 */
const declarationsOf = (src: string): { name: string; exported: boolean; body: string }[] => {
  const found = [...src.matchAll(/^(export )?(?:const|let|async function|function) (\w+)/gm)];
  return found.map((m, i) => ({
    name: m[2],
    exported: Boolean(m[1]),
    body: src.slice(m.index + m[0].length, found[i + 1]?.index ?? src.length),
  }));
};

/** A record the registry doesn't have yet: a new id, a new proof code, a new row at the set's head. */
const MAKES_NEW =
  /fingerprintRecord\(|newRecordId\(\)|withNameSalt\(\{|records = \[(?:\.\.\.)?(?!records\b)\w+, \.\.\.records\b/;
/** Sent to the registry. */
const SENDS = /saveRecords\(|saveAll\(|putInOutbox\(/;

/** records.ts's exported functions that make a new record and send it, private helpers included. */
const sinksIn = (src: string): string[] => {
  const all = declarationsOf(src);
  const withHelpers = (d: { name: string; body: string }, seen = new Set<string>()): string => {
    if (seen.has(d.name)) return '';
    seen.add(d.name);
    return all
      .filter((o) => !o.exported && o.name !== d.name && new RegExp(`(?<![\\w.$])${o.name}\\(`).test(d.body))
      .reduce((text, o) => text + withHelpers(o, seen), d.body);
  };
  return all
    .filter((d) => d.exported)
    .filter((d) => {
      const text = withHelpers(d);
      return MAKES_NEW.test(text) && SENDS.test(text);
    })
    .map((d) => d.name)
    .sort();
};

/**
 * Every function that seals: the sinks, and every declaration (not a component) that reaches one.
 * Exported names are shared; a private one is kept as "file#name" and matched in its file only.
 */
const sealing = (): { shared: Map<string, string>; local: Map<string, Set<string>> } => {
  const shared = new Map(sinksIn(source.get(RECORDS)!).map((s) => [s, 'veilcore/records.ts']));
  const local = new Map<string, Set<string>>();
  const reaches = (f: string, text: string) =>
    [...shared.keys(), ...(local.get(f) ?? [])].some((s) => uses(s).test(text));
  for (let grew = true; grew; ) {
    grew = false;
    for (const [f, src] of source) {
      for (const { name, exported, body } of declarationsOf(src)) {
        // A component (PascalCase) renders its own line; its users don't seal through it.
        if (/^[A-Z][a-z]/.test(name) || name in NOT_SEALING) continue;
        if (exported ? shared.has(name) : local.get(f)?.has(name)) continue;
        if (!reaches(f, body)) continue;
        if (exported) shared.set(name, relative(SRC, f));
        else local.set(f, new Set([...(local.get(f) ?? []), name]));
        grew = true;
      }
    }
  }
  return { shared, local };
};

/** The second argument of the call whose "(" is at `open`, or null when there is only one. */
const secondArg = (src: string, open: number): string | null => {
  let depth = 0;
  let start = -1;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) {
      depth--;
      if (depth === 0) return start < 0 ? null : src.slice(start, i).trim();
    } else if (c === ',' && depth === 1 && start < 0) start = i + 1;
    else if (c === ',' && depth === 1) return src.slice(start, i).trim();
  }
  return null;
};

/**
 * Whether source code may write to a service (a module found here is listed below, readers included,
 * with why): a literal POST, PUT, PATCH or DELETE in any case; a request helper called with a
 * writing method or with a method held in a variable (`registryCall('put', …)`, `call(m, …)`);
 * sendBeacon or XMLHttpRequest; or any fetch (`fetch`, `fetchImpl`, `fetchFn`) whose second
 * argument is not a plain literal object without a method. Review of #415, rounds 5 and 6.
 */
const writes = (src: string): boolean => {
  if (/method:\s*['"](?:POST|PUT|PATCH|DELETE)['"]/i.test(src)) return true;
  if (/\b[A-Za-z_$][\w$]*\(\s*['"](?:POST|PUT|PATCH|DELETE)['"]\s*,/i.test(src)) return true;
  if (/(?<![.\w$])(?:call|\w+Call)\(\s*[A-Za-z_$][\w$]*\s*,/.test(src)) return true;
  if (/\bsendBeacon\b|\bXMLHttpRequest\b/.test(src)) return true;
  return [...src.matchAll(/\bfetch\w*\(/g)].some((m) => {
    const arg = secondArg(src, m.index + m[0].length - 1);
    return arg !== null && !(/^\{[^]*\}$/.test(arg) && !/\bmethod\b|\.\.\./.test(arg));
  });
};

describe('the writers check itself', () => {
  it('catches each way a write can hide, and leaves a plain read alone', () => {
    const caught = [
      "fetch(u, { method: 'post' })",
      "registryCall('put', path)",
      'fetchImpl(u, { method, body })',
      'fetchFn(u, init)',
      'fetch(u, makeInit(b))',
      'fetch(u, opts.init)',
      'fetch(url(x), init)',
      'call(m, path)',
      "navigator.sendBeacon('/x', b)",
      'new XMLHttpRequest()',
    ];
    for (const snippet of caught) expect(writes(snippet), snippet).toBe(true);
    for (const snippet of ['fetch(url)', "fetch(url(x), { headers: { a: 'b' } })", 'const call = 1;'])
      expect(writes(snippet), snippet).toBe(false);
  });
});

describe('the consent line on every screen that seals', () => {
  const { shared: fns, local } = sealing();
  const screens = files
    .filter((f) => f.endsWith('.tsx'))
    .filter((f) => [...fns.keys(), ...(local.get(f) ?? [])].some((s) => uses(s).test(source.get(f)!)))
    .map((f) => relative(SRC, f).split('\\').join('/'))
    .sort();

  it('starts from every function in records.ts that puts a new record on the registry', () => {
    expect(sinksIn(source.get(RECORDS)!)).toEqual([...SINKS].sort());
  });

  it('every records.ts function that saves is a starting point, calls one, or says why it seals nothing', () => {
    const src = source.get(RECORDS)!;
    const all = declarationsOf(src);
    const savers = new Set(['saveRecords', 'saveAll', 'putInOutbox']);
    for (let grew = true; grew; ) {
      grew = false;
      for (const d of all)
        if (!savers.has(d.name) && [...savers].some((n) => uses(n).test(d.body))) {
          savers.add(d.name);
          grew = true;
        }
    }
    const unplaced = all
      .filter((d) => d.exported && savers.has(d.name))
      .filter((d) => !SINKS.includes(d.name) && !(d.name in NON_SEALING_SAVERS))
      .filter((d) => !SINKS.some((s) => uses(s).test(d.body)))
      .map((d) => d.name);
    expect(unplaced).toEqual([]);
    // And the reasons list names only real savers, so it can't go stale.
    const stale = Object.keys(NON_SEALING_SAVERS).filter(
      (n) => !all.some((d) => d.exported && d.name === n && savers.has(n)),
    );
    expect(stale).toEqual([]);
  });

  it('the steps the privacy policy speaks for instead still send through the call it names', () => {
    for (const [f, { call }] of Object.entries(POLICY_SENDS)) expect(source.get(join(SRC, f)), f).toMatch(uses(call));
    const policy = readFileSync(join(SRC, 'i18n/privacy-policy/en.ts'), 'utf8');
    expect(policy).toMatch(/A lab that registers its signing key sends the lab’s name and accreditation/);
    expect(policy).toMatch(/“Choose what a stranger sees” sends the parts of a record you choose/);
  });

  it('every module that writes to VeilCore’s services is placed, with where its sending is said', () => {
    const writers = files
      .filter((f) => writes(source.get(f)!))
      .map((f) => relative(SRC, f).split('\\').join('/'))
      .sort();
    expect(writers).toEqual(Object.keys(REGISTRY_WRITERS).sort());
  });

  it('the other steps that send say so in their own words', () => {
    for (const [f, action] of Object.entries(OTHER_SENDS))
      expect(source.get(join(SRC, f)), f).toMatch(new RegExp(`<SealConsent\\b[^>]*action="${action}"`));
  });

  it('follows sealing from records.ts through the helpers that call it', () => {
    // The one stop is real: restoring a backup does reach a sealing function, and stops there.
    const backup = source.get(join(SRC, 'veilcore', 'backup.ts'))!;
    const restore = declarationsOf(backup).find((d) => d.name === 'restoreAny');
    expect(restore && uses('importRecordRows').test(restore.body)).toBe(true);
    expect(fns.has('restoreAny')).toBe(false);
    // The ones the review named, found by the walk rather than listed by hand.
    for (const via of [
      'sealRows',
      'signResults',
      'signInRuns',
      'prepareJob',
      'useDateReport',
      'runnerTick',
      'importRecords',
    ])
      expect(fns.has(via), via).toBe(true);
  });

  it('finds exactly the screens listed, so a new one is noticed', () => {
    expect(screens).toEqual([...SEALING_SCREENS, ...Object.keys(NOT_SENT_HERE)].sort());
  });

  it('every one of them renders the consent line', () => {
    const missing = screens
      .filter((f) => !(f in NOT_SENT_HERE))
      .filter((f) => !/<SealConsent\b/.test(source.get(join(SRC, f))!));
    expect(missing).toEqual([]);
  });

  it('the line itself is the one component, with its link, in the body text colour', () => {
    const line = readFileSync(join(SRC, 'components/flow/SealConsent.tsx'), 'utf8');
    expect(line).toMatch(/SEAL_CONSENT_HREF = '\/privacy#argentina'/);
    expect(line).toMatch(/color="text\.primary"/);
    expect(line).not.toMatch(/text\.secondary|fontWeight|Checkbox/);
  });
});
