// The new-user run on veilcore.org (15–16 Dec 2026): the states a first-time user saw disagree,
// each read from one source now.
// SPDX-License-Identifier: Apache-2.0
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { keysHeldBySealedCopy, sealedCopyCovers } from './flow/keys-only-here';
import { keyStampAllowed } from './chain/stamp-gate';
import {
  CADENCE_FRESH_MS,
  JOB_STALLED_AFTER_MS,
  __resetCadenceForTests,
  anchorCadence,
  cadenceFromStatus,
  nextBatchRow,
  usualWaitWords,
} from './flow/dating-words';
import {
  __forgetSealedCopyAnswers,
  holdsRecheckDelay,
  lookAtSealedCopy,
  sealedCopyAnswer,
  watchSealedCopy,
} from './flow/useSealedCopyHolds';
import { recordDateRow } from './flow/plant-status-words';
import {
  LIST_RECHECKS_PER_MINUTE,
  __resetListRechecks,
  dateSettled,
  DATE_REFRESH_MS,
  LIST_BURST_PER_MINUTE,
  LIST_RETRY_MS,
  listBatchLanded,
  listRecheckAllowed,
  recheckDelay,
  startRechecker,
  worthAskingAgain,
} from './verify/useAnchorCheck';
import { makeTranslator, enT } from '../i18n/translate';
import { appDe } from '../i18n/app/de';
import { appEn } from '../i18n/app/en';
import { appEs } from '../i18n/app/es';
import { appFr } from '../i18n/app/fr';
import { appJa } from '../i18n/app/ja';
import { progressWords } from './chain/progress-words';
import { downloadedLine, downloadedSoFarLine } from '../veilcore/chain/zk-material';
import type { ProofState } from '../veilcore/proofs';

const APPS = { en: appEn, de: appDe, es: appEs, fr: appFr, ja: appJa } as const;
const SECRET = 'ab'.repeat(32);
const HERE = path.dirname(fileURLToPath(import.meta.url));

describe('a record sealed after the full backup was checked (items 2 and 5)', () => {
  const record = { id: 'VEIL-2', secrets: { recordSecret: SECRET } };
  const safe = { vaultBackedUp: true, state: 'open', kept: false };

  it('its keys count as in the backup: its locked copy holds them under the backed-up vault key', () => {
    expect(keysHeldBySealedCopy(record, SECRET, safe)).toBe(true);
    // Not before the vault key is in a checked backup, not while the copy waits to be sent, and
    // never for other keys than the ones the copy holds.
    expect(keysHeldBySealedCopy(record, SECRET, { ...safe, vaultBackedUp: false })).toBe(false);
    expect(keysHeldBySealedCopy(record, SECRET, { ...safe, kept: true })).toBe(false);
    expect(keysHeldBySealedCopy(record, SECRET, { ...safe, state: undefined })).toBe(false);
    expect(keysHeldBySealedCopy(record, 'cd'.repeat(32), safe)).toBe(false);
  });

  it('never with a DNA pairing on Midnight: the locked copy holds the two secrets, not the pairing’s salt (review of #407)', () => {
    const paired = { recordSecret: SECRET, dnaOnChain: { salt: 'ee'.repeat(32), status: 'paired' } };
    expect(sealedCopyCovers(record, { recordSecret: SECRET }, safe)).toBe(true);
    expect(sealedCopyCovers(record, paired, safe)).toBe(false);
    expect(sealedCopyCovers(record, { ...paired, dnaOnChain: { status: 'sending' } }, safe)).toBe(false);
    // Home's rule and the page's rule are this one function (keysOnlyHere, keysInABackup).
    const src = fs.readFileSync(path.join(HERE, 'flow/keys-only-here.ts'), 'utf8');
    expect(src.match(/sealedCopyCovers\(/g)?.length).toBe(2);
    expect(src).not.toMatch(/keysWithoutBackup\(\)[\s\S]{0,80}keysHeldBySealedCopy/);
  });

  it('removing keys and "Download the backup again" still go by the file’s own mark, not by "covered"', () => {
    const panel = fs.readFileSync(path.join(HERE, 'chain/RecordKeysPanel.tsx'), 'utf8');
    expect(panel).toMatch(/const inFile = keys\?\.backedUpAt !== undefined;/);
    // Removing asks by what brings the keys back (keys-only-here.ts removeWordsFor): a downloaded
    // file's own mark, never "covered" or the passkey copy's mark.
    expect(panel).toMatch(/removeWordsFor\(\{ lockedCopy, inFile: downloadedFile, deviceOnly \}\)/);
    // "Again" only for a file that was downloaded: a passkey copy's mark isn't one.
    expect(panel).toMatch(/const downloadedFile = inFile && keys\?\.backedUpVia !== 'copy';/);
    expect(panel).toMatch(
      /downloadedFile \? t\('app\.plant\.keys\.downloadAgain'\) : t\('app\.plant\.keys\.download'\)/,
    );
    // The stamp's gate asks the strict question (no save in flight).
    expect(fs.readFileSync(path.join(HERE, 'flow/useSealedCopyHolds.ts'), 'utf8')).toMatch(/isStoredAsIs\(RECORDS_KEY/);
    expect(fs.readFileSync(path.join(HERE, 'chain/AnchorOnChainPanel.tsx'), 'utf8')).toMatch(
      /const inSealedCopy = useSealedCopyHolds\(record, keys\);/,
    );
  });

  it('is worded "covered by your backup", with what getting the keys back needs, in all five languages', () => {
    const BOTH =
      /both your backup file and the locked copy|beides: Ihre Sicherungsdatei und die verschlossene Kopie|las dos cosas: su archivo de copia de seguridad y la copia cifrada|les deux : votre fichier de sauvegarde et la copie verrouillée|バックアップファイルと、VeilCoreが保管するこの記録の鍵のかかった写しの両方/;
    for (const [lang, d] of Object.entries(APPS)) {
      expect(d['app.plant.keys.covered'], lang).toMatch(BOTH);
      expect(d['app.plant.coveredByBackup'], lang).toBeTruthy();
    }
    expect(appEn['app.plant.coveredByBackup']).toBe('covered by your backup');
    expect(appEn['app.plant.keys.covered']).toMatch(/^Covered by your backup\./);
  });

  it('its key date stamp is allowed without a second, per-record file', () => {
    const keys: { backedUpAt?: number } = {};
    expect(keyStampAllowed(keys, { deviceOnly: false, inCheckedFile: false })).toBe(false);
    expect(keyStampAllowed(keys, { deviceOnly: false, inCheckedFile: false, inSealedCopy: true })).toBe(true);
    expect(keyStampAllowed({ ...keys, backedUpAt: 1 }, { deviceOnly: false, inCheckedFile: false })).toBe(true);
    // A document kept on this device only still needs the checked file that holds it (B3).
    expect(keyStampAllowed(keys, { deviceOnly: true, inCheckedFile: false, inSealedCopy: true })).toBe(false);
    expect(keyStampAllowed(undefined, { deviceOnly: false, inCheckedFile: false, inSealedCopy: true })).toBe(false);
  });
});

describe('how long a record waits for its date (item 3)', () => {
  it('on the main network: how long it usually takes, from the job’s own interval', () => {
    expect(nextBatchRow(enT, 60, false)).toEqual({
      value: 'with the next group of records',
      sub: 'usually within the hour',
    });
    expect(usualWaitWords(enT, 30)).toBe('usually within 30 minutes');
    expect(usualWaitWords(enT, 120)).toBe('usually within 2 hours');
    expect(nextBatchRow(enT, undefined, false)).toEqual({ value: 'with the next group of records' });
    // On a test network it still says how often.
    expect(nextBatchRow(enT, 5, true).sub).toBe('about every 5 minutes on the test network');
    expect(recordDateRow({ status: 'none' }, undefined, enT, nextBatchRow(enT, 60, false))).toEqual({
      mark: 'wait',
      value: 'with the next group of records',
      sub: 'usually within the hour',
    });
  });

  it('is said in every language, with no placeholder left', () => {
    for (const [lang, d] of Object.entries(APPS)) {
      const tr = makeTranslator(lang as keyof typeof APPS, d);
      for (const n of [1, 5, 60, 90, 180]) expect(usualWaitWords(tr, n), `${lang} ${n}`).not.toMatch(/[{}]/);
    }
  });

  it('no estimate when the job isn’t running: off, alerting, the wallet stalled, or no run for half an hour', () => {
    const now = Date.parse('2026-12-16T22:20:00.000Z');
    const ok = { enabled: true, everyMinutes: 60, lastRunAt: '2026-12-16T22:16:02.575Z', alert: false };
    expect(cadenceFromStatus({ anchorer: ok }, now)).toBe(60);
    expect(cadenceFromStatus({ anchorer: { enabled: true, everyMinutes: 60 } }, now)).toBe(60);
    expect(cadenceFromStatus({ anchorer: { ...ok, enabled: false } }, now)).toBeUndefined();
    expect(cadenceFromStatus({ anchorer: { ...ok, alert: true } }, now)).toBeUndefined();
    expect(cadenceFromStatus({ syncStalled: true, anchorer: ok }, now)).toBeUndefined();
    const stale = new Date(now - JOB_STALLED_AFTER_MS - 1000).toISOString();
    expect(cadenceFromStatus({ anchorer: { ...ok, lastRunAt: stale } }, now)).toBeUndefined();
    expect(cadenceFromStatus({ anchorer: { ...ok, lastRunAt: 'not a date' } }, now)).toBeUndefined();
    expect(cadenceFromStatus(null, now)).toBeUndefined();
  });

  it('asks again less and less often, never once a minute for ever', () => {
    expect([0, 1, 2, 3, 4, 5, 50].map(recheckDelay)).toEqual([1, 2, 4, 8, 15, 15, 15].map((m) => m * 60_000));
  });

  it('a check page stops for a proof code the registry doesn’t know; the holder’s own page keeps asking', () => {
    const reported = {
      status: 'anchor-reported',
      proof: { root: 'ab', anchor: { txHash: 'cd' } },
    } as never as ProofState;
    expect(worthAskingAgain({ status: 'none' }, undefined, true)).toBe(false);
    expect(worthAskingAgain({ status: 'none' }, undefined, false)).toBe(true);
    // Couldn't be checked, in a batch, or reported and not yet confirmed: still worth asking, on both.
    for (const checker of [true, false]) {
      expect(worthAskingAgain({ status: 'none', unreachable: true }, undefined, checker)).toBe(true);
      expect(worthAskingAgain({ status: 'pending', proof: {} } as never, undefined, checker)).toBe(true);
      expect(worthAskingAgain(reported, { status: 'unreachable', reason: 'x' }, checker)).toBe(true);
      expect(worthAskingAgain(reported, { status: 'checked' } as never, checker)).toBe(false);
      expect(worthAskingAgain('checking', undefined, checker)).toBe(false);
    }
  });

  it('the records list shares a small allowance: a hundred waiting rows are a handful of requests a minute', () => {
    __resetListRechecks();
    const t0 = 1_000_000;
    const granted = Array.from({ length: 100 }, () => listRecheckAllowed(t0)).filter(Boolean).length;
    expect(granted).toBe(LIST_RECHECKS_PER_MINUTE);
    expect(listRecheckAllowed(t0 + 59_000)).toBe(false);
    expect(listRecheckAllowed(t0 + 60_000)).toBe(true);
    __resetListRechecks();
  });

  it('a page asks again until the date is settled on Midnight', () => {
    const reported = {
      status: 'anchor-reported',
      proof: { root: 'ab', anchor: { txHash: 'cd' } },
    } as never as ProofState;
    expect(dateSettled('checking', undefined)).toBe(false);
    expect(dateSettled({ status: 'none' }, undefined)).toBe(false);
    expect(dateSettled({ status: 'pending', proof: {} } as never, undefined)).toBe(false);
    expect(dateSettled(reported, 'checking')).toBe(false);
    expect(dateSettled(reported, { status: 'unreachable', reason: 'x' })).toBe(false);
    expect(dateSettled(reported, { status: 'failed', reason: 'x', notFound: true })).toBe(false);
    expect(dateSettled(reported, { status: 'checked' } as never)).toBe(true);
    expect(dateSettled(reported, { status: 'failed', reason: 'x' })).toBe(true);
  });
});

describe('plain words on the key date stamp (items 6 and 9)', () => {
  const JARGON = /anchor|on-chain|verank|anclad|ancr|アンカー|オンチェーン/i;
  it('the stamped key says what happened without "anchored" or "on-chain identity", in all five languages', () => {
    for (const [lang, d] of Object.entries(APPS))
      for (const k of [
        'app.plant.anchor.anchored',
        'app.plant.anchor.label',
        'app.plant.anchor.title',
        'app.plant.anchor.anchorTest',
        'app.plant.anchor.chainClock',
        'app.plant.keys.notIdentity',
        'app.prove.own.copyChecker',
        'app.prove.own.stampFirst',
        'app.err.chain.noIdentity',
        'app.err.chain.noIdentityToCheck',
      ] as const)
        expect(d[k], `${lang} ${k}`).not.toMatch(JARGON);
  });
  it('the chain’s time is said in UTC, like the record’s dates', () => {
    const panel = fs.readFileSync(path.join(HERE, 'chain/AnchorOnChainPanel.tsx'), 'utf8');
    expect(panel).toMatch(/chainClock', \{ when: utcStamp\(anchored\.anchoredAt\) \}/);
    expect(panel).not.toMatch(/localStamp/);
  });
});

describe('the proving files (item 7)', () => {
  it('never say "first time only": each kind of proof downloads its own once', () => {
    for (const d of Object.values(APPS))
      for (const k of [
        'app.chain.progress.keys',
        'app.chain.progress.params',
        'app.chain.progress.downloaded',
        'app.chain.progress.downloadedSoFar',
      ] as const)
        expect(d[k]).not.toMatch(
          /first time only|nur beim ersten Mal|solo la primera vez|la première fois seulement|初回のみ/,
        );
    // The English the prover says is matched, so it is said in the visitor's language.
    const ja = makeTranslator('ja', appJa);
    expect(progressWords(downloadedLine(3_100_000, 8_300_000), ja)).toBe(
      '証明用のファイルをダウンロードしています（証明の種類ごとに一度）：3.1 / 8.3 MB…',
    );
    expect(progressWords(downloadedSoFarLine(3_100_000), enT)).toBe(
      'Downloading the proving files (once for each kind of proof): 3.1 MB so far…',
    );
  });
});

/** A clock a test moves by hand: timers fire in order as it advances. */
const fakeClock = () => {
  let now = 0;
  let seq = 0;
  const due = new Map<number, { at: number; fn: () => void }>();
  return {
    timers: {
      set: (fn: () => void, ms: number) => {
        due.set(++seq, { at: now + ms, fn });
        return seq;
      },
      clear: (t: unknown) => void due.delete(t as number),
      now: () => now,
      random: () => 0.5,
    },
    now: () => now,
    waiting: () => due.size,
    advance: (ms: number) => {
      const end = now + ms;
      for (;;) {
        const next = [...due.entries()].filter(([, d]) => d.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        due.delete(next[0]);
        now = next[1].at;
        next[1].fn();
      }
      now = end;
    },
  };
};

describe('re-asking never stops by accident (second review of #407)', () => {
  it('hidden when the wait ends, then a quick return: it asks at once, and a timer is left running', () => {
    const c = fakeClock();
    let visible = true;
    let asks = 0;
    const r = startRechecker({ ask: () => asks++, able: () => visible, timers: c.timers });
    // The tab is hidden (the browser calls back on hide too), and the first wait ends while it is.
    c.advance(DATE_REFRESH_MS - 5000);
    visible = false;
    r.back();
    c.advance(10_000);
    expect(asks).toBe(0);
    expect(r.pending()).toBe(true);
    // Back 5 seconds after the wait ended, well inside a minute of the last call.
    visible = true;
    r.back();
    expect(asks).toBe(1);
    expect(c.waiting()).toBe(1);
    // And it carries on from there: the next wait is the second one.
    c.advance(recheckDelay(1));
    expect(asks).toBe(2);
    r.stop();
    expect(c.waiting()).toBe(0);
  });

  it('a call while it still can’t ask does nothing, and one while a wait runs asks early only after a minute', () => {
    const c = fakeClock();
    let able = false;
    let asks = 0;
    const r = startRechecker({ ask: () => asks++, able: () => able, timers: c.timers });
    r.back();
    r.back();
    expect(asks).toBe(0);
    expect(c.waiting()).toBe(1);
    able = true;
    c.advance(DATE_REFRESH_MS);
    expect(asks).toBe(1);
    // In and out of view within the minute: no extra asks, the wait keeps running.
    c.advance(10_000);
    r.back();
    expect(asks).toBe(1);
    expect(c.waiting()).toBe(1);
    // After a minute away, coming back asks without waiting for the rest of the two minutes.
    c.advance(55_000);
    r.back();
    expect(asks).toBe(2);
    expect(c.waiting()).toBe(1);
    r.stop();
  });

  it('offline when the wait ends: asked as soon as the connection is back', () => {
    const c = fakeClock();
    let online = false;
    let asks = 0;
    const r = startRechecker({ ask: () => asks++, able: () => online, timers: c.timers });
    c.advance(DATE_REFRESH_MS + 1000);
    expect(asks).toBe(0);
    online = true;
    r.back();
    expect(asks).toBe(1);
    r.stop();
  });
});

describe('the records list catches up within minutes of a batch landing (second review of #407)', () => {
  it('a hundred waiting rows: a handful of requests a minute while waiting, all asked within five minutes of the first dated row', () => {
    __resetListRechecks();
    const c = fakeClock();
    const asked = new Array<number>(100).fill(0);
    const perMinute = new Map<number, number>();
    let batchLanded = false;
    const rows: ReturnType<typeof startRechecker>[] = asked.map((_, i) =>
      startRechecker({
        ask: () => {
          asked[i] += 1;
          // Once the batch has landed a row's answer is its date: settled, so it stops asking.
          if (batchLanded) rows[i].stop();
          const m = Math.floor(c.now() / 60_000);
          perMinute.set(m, (perMinute.get(m) ?? 0) + 1);
        },
        able: () => true,
        allowed: () => listRecheckAllowed(c.now()),
        timers: { ...c.timers, random: () => (i % 10) / 10 },
      }),
    );
    // An hour of waiting: never more than the allowance in any minute.
    c.advance(60 * 60_000);
    expect(Math.max(...perMinute.values())).toBeLessThanOrEqual(LIST_RECHECKS_PER_MINUTE);
    // A refused row tries again shortly instead of backing off further.
    expect(LIST_RETRY_MS).toBeLessThan(DATE_REFRESH_MS);
    // One row comes back dated: the allowance opens and every row is told.
    const before = [...asked];
    perMinute.clear();
    batchLanded = true;
    listBatchLanded(c.now());
    rows.forEach((r) => r.soon(2 * 60_000));
    c.advance(5 * 60_000);
    expect(asked.filter((n, i) => n > before[i]).length).toBe(100);
    expect(Math.max(...perMinute.values())).toBeLessThanOrEqual(LIST_BURST_PER_MINUTE);
    rows.forEach((r) => r.stop());
    __resetListRechecks();
  });
});

describe('one answer about the backup on a page, kept up to date (second review of #407)', () => {
  it('every part of a page that says "covered" asks the strict question through one hook', () => {
    const read = (f: string) => fs.readFileSync(path.join(HERE, f), 'utf8');
    for (const f of ['flow/PlantParts.tsx', 'NextStep.tsx', 'RecordDetail.tsx', 'stage/LabReportOverview.tsx']) {
      expect(read(f), f).toMatch(/useKeysCovered\(record, keys\)/);
      expect(read(f), f).not.toMatch(/keysInABackup/);
    }
    for (const f of ['chain/RecordKeysPanel.tsx', 'chain/AnchorOnChainPanel.tsx'])
      expect(read(f), f).toMatch(/useSealedCopyHolds\(record, keys\)/);
    const hook = read('flow/useSealedCopyHolds.ts');
    expect(hook).toMatch(/useSyncExternalStore/);
    expect(hook).toMatch(/isStoredAsIs\(RECORDS_KEY/);
  });

  it('a save that lands late is still seen: it keeps asking, less often, and never gives up', async () => {
    __forgetSealedCopyAnswers();
    const c = fakeClock();
    let stored = false;
    let checks = 0;
    const w = watchSealedCopy({
      id: 'VEIL-LATE',
      secret: SECRET,
      loose: () => true,
      strict: () => {
        checks += 1;
        return Promise.resolve(stored);
      },
      could: () => true,
      set: c.timers.set,
      clear: c.timers.clear,
    });
    const step = async (ms: number) => {
      c.advance(ms);
      await new Promise((r) => setTimeout(r, 0));
    };
    await step(0);
    // Five minutes with the save still in flight (the old limit was 30 tries, about a minute).
    for (let i = 0; i < 300; i++) await step(1000);
    expect(checks).toBeGreaterThan(12);
    expect(checks).toBeLessThan(40);
    expect(c.waiting()).toBe(1);
    const sofar = checks;
    stored = true;
    await step(30_000);
    expect(checks).toBe(sofar + 1);
    expect(sealedCopyAnswer('VEIL-LATE')).toBe(true);
    // Still looked at after a yes, every 30 seconds, without the strict check.
    expect(c.waiting()).toBe(1);
    w.stop();
    expect(c.waiting()).toBe(0);
    expect([0, 1, 2, 50].map(holdsRecheckDelay)).toEqual([2000, 3000, 4500, 30_000]);
  });
});

describe('the wait estimate is read again while the page is open (second review of #407)', () => {
  it('a tab left open drops the estimate when the job stalls', async () => {
    __resetCadenceForTests();
    const t0 = Date.parse('2026-12-16T22:20:00.000Z');
    let status: unknown = {
      anchorer: { enabled: true, everyMinutes: 60, lastRunAt: new Date(t0 - 60_000).toISOString() },
    };
    let reads = 0;
    const fetchFn = (() => {
      reads += 1;
      return Promise.resolve({ ok: true, json: () => Promise.resolve(status) });
    }) as never as typeof fetch;
    const url = 'https://fee.test';
    expect(await anchorCadence(fetchFn, t0, url)).toBe(60);
    // Within five minutes: the same reading, no new request.
    expect(await anchorCadence(fetchFn, t0 + CADENCE_FRESH_MS - 1, url)).toBe(60);
    expect(reads).toBe(1);
    // The job stalls (its alert goes up); the next reading has no estimate.
    status = { anchorer: { enabled: true, everyMinutes: 60, alert: true } };
    expect(await anchorCadence(fetchFn, t0 + CADENCE_FRESH_MS, url)).toBeUndefined();
    expect(reads).toBe(2);
    // A reading that fails gives none either.
    const failing = (() => Promise.reject(new Error('down'))) as never as typeof fetch;
    expect(await anchorCadence(failing, t0 + 3 * CADENCE_FRESH_MS, url)).toBeUndefined();
    __resetCadenceForTests();
    const hook = fs.readFileSync(path.join(HERE, 'flow/dating-words.ts'), 'utf8');
    expect(hook).toMatch(/setInterval\(read, CADENCE_FRESH_MS\)/);
  });
});

describe('an established "covered" isn’t taken back by a save in flight (third review of #407)', () => {
  const OTHER = 'cd'.repeat(32);
  /** A page looking at one record: `said` is every answer it showed, in order. */
  const page = (id: string) => {
    const said: boolean[] = [];
    const facts = { loose: true, strict: true };
    const look = (secret: string | undefined = SECRET) =>
      lookAtSealedCopy({
        id,
        secret,
        loose: () => facts.loose,
        strict: () => Promise.resolve(facts.strict),
        say: (v) => said.push(v),
      });
    return { said, facts, look };
  };

  it('covered record, edited: the answer stays yes through the save, and the stamp stays on', async () => {
    __forgetSealedCopyAnswers();
    const p = page('VEIL-EDIT');
    // The first yes needs the strict check: a first save still in flight is a no.
    p.facts.strict = false;
    expect(await p.look()).toBe(false);
    p.facts.strict = true;
    expect(await p.look()).toBe(true);
    // An edit: a new record object, a save in flight, so the strict check is false for a while.
    p.facts.strict = false;
    p.said.length = 0;
    expect(await p.look()).toBe(true);
    expect(await p.look()).toBe(true);
    expect(p.said).toEqual([true, true]);
    // The stamp's gate reads this same answer.
    expect(keyStampAllowed({}, { deviceOnly: false, inCheckedFile: false, inSealedCopy: p.said[0] })).toBe(true);
    // The save lands: still yes.
    p.facts.strict = true;
    expect(await p.look()).toBe(true);
  });

  it('the secrets change: the answer goes no at once, and needs the strict check again', async () => {
    __forgetSealedCopyAnswers();
    const p = page('VEIL-SECRET');
    expect(await p.look()).toBe(true);
    p.facts.strict = false;
    p.said.length = 0;
    expect(await p.look(OTHER)).toBe(false);
    expect(p.said[0]).toBe(false);
    // Not carried over to the old secrets either: the yes was forgotten.
    expect(await p.look()).toBe(false);
    p.facts.strict = true;
    expect(await p.look(OTHER)).toBe(true);
    // No keys at all: no.
    expect(await p.look('')).toBe(false);
  });

  it('a pairing added mid-way (or the row no longer open, or the vault key no longer backed up): no at once', async () => {
    __forgetSealedCopyAnswers();
    const p = page('VEIL-PAIR');
    expect(await p.look()).toBe(true);
    // sealedCopyCovers is false with a pairing (above), which is what `loose` reads.
    const record = { id: 'VEIL-PAIR', secrets: { recordSecret: SECRET } };
    const safe = { vaultBackedUp: true, state: 'open', kept: false };
    const loose = (keys: { recordSecret: string; dnaOnChain?: unknown }, facts = safe) =>
      sealedCopyCovers(record, keys, facts);
    expect(loose({ recordSecret: SECRET })).toBe(true);
    p.facts.loose = loose({ recordSecret: SECRET, dnaOnChain: { status: 'sending' } });
    p.said.length = 0;
    expect(await p.look()).toBe(false);
    expect(p.said).toEqual([false]);
    // Taking the pairing away again doesn't bring the old yes back without the strict check.
    p.facts.loose = true;
    p.facts.strict = false;
    expect(await p.look()).toBe(false);
    p.facts.strict = true;
    expect(await p.look()).toBe(true);
    for (const facts of [
      { ...safe, kept: true },
      { ...safe, state: 'locked' },
      { ...safe, vaultBackedUp: false },
    ]) {
      p.facts.loose = loose({ recordSecret: SECRET }, facts);
      expect(await p.look()).toBe(false);
      p.facts.loose = true;
      expect(await p.look()).toBe(true);
    }
  });

  it('something changing while the first strict check runs doesn’t establish a yes', async () => {
    __forgetSealedCopyAnswers();
    let loose = true;
    const out = await lookAtSealedCopy({
      id: 'VEIL-RACE',
      secret: SECRET,
      loose: () => loose,
      strict: () => {
        loose = false;
        return Promise.resolve(true);
      },
    });
    expect(out).toBe(false);
  });

  it('the wipe screen asks the strict rule, and counts every unmarked record until it answers', () => {
    const read = (f: string) => fs.readFileSync(path.join(HERE, f), 'utf8');
    expect(read('flow/wipe-state.ts')).not.toMatch(/keysOnlyHere\(/);
    expect(read('flow/wipe-state.ts')).toMatch(/= keysWithoutBackup\(\)\.map\(\(k\) => k\.recordId\)/);
    expect(read('flow/WipeDialog.tsx')).toMatch(/keysOnlyHereStrict\(records\)/);
    expect(read('flow/useSealedCopyHolds.ts')).toMatch(/strict: \(\) => isStoredAsIs\(RECORDS_KEY, record\)/);
    // Home's line, the document warning and the flow's skip keep the looser rule.
    expect(read('flow/KeepSafe.tsx')).toMatch(/keysOnlyHere\(records\)/);
    expect(read('flow/way-back.ts')).toMatch(/keysOnlyHere\(allRecords\(\)\)/);
  });
});
