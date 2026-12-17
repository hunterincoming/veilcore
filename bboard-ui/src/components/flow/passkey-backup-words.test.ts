// "Your backup", never "your backup file", for someone whose backup is their passkey copy
// (keys-only-here.ts keyBackupWords; RecordKeysPanel.tsx), and what "Remove from this browser"
// asks (keyBackupWords' neighbour removeWordsFor): what brings the keys back after it, as
// removed-keys.test.ts shows it. In all five languages.
// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keyBackupWords, removedHereWords, removeWordsFor } from './keys-only-here';
import { PASSKEY_WORDS, VAULT_STORE, restoreKey, wayBackFrom } from '../../veilcore/way-back';
import { describeRefusals } from '../../veilcore/save-status';
import { makeTranslator } from '../../i18n/translate';
import type { AppKey } from '../../i18n/app/en';
import { appEn } from '../../i18n/app/en';
import { appDe } from '../../i18n/app/de';
import { appEs } from '../../i18n/app/es';
import { appFr } from '../../i18n/app/fr';
import { appJa } from '../../i18n/app/ja';

const stored = new Map<string, string>();
beforeEach(() => {
  stored.clear();
  vi.stubGlobal('localStorage', {
    get length() {
      return stored.size;
    },
    key: (i: number) => [...stored.keys()][i] ?? null,
    getItem: (k: string) => stored.get(k) ?? null,
    setItem: (k: string, v: string) => void stored.set(k, v),
    removeItem: (k: string) => void stored.delete(k),
  });
});
afterEach(() => vi.unstubAllGlobals());

const DICTS = { en: appEn, de: appDe, es: appEs, fr: appFr, ja: appJa } as Record<string, Record<string, string>>;

/** "Backup file" in each language, as the site's own words say it. */
const FILE: Record<string, RegExp> = {
  en: /backup file/i,
  de: /Sicherungsdatei/,
  es: /archivo de copia de seguridad/,
  fr: /fichier de sauvegarde/,
  ja: /バックアップファイル/,
};

describe('a passkey user is never told about a backup file they don’t have', () => {
  it('"covered by your backup" follows where the vault key’s backup came from', () => {
    expect(keyBackupWords('copy')).toEqual({ covered: 'app.plant.keys.coveredPasskey' });
    expect(keyBackupWords('file')).toEqual({ covered: 'app.plant.keys.covered' });
    expect(keyBackupWords(undefined)).toEqual({ covered: 'app.plant.keys.covered' });
  });

  it('in every language, the passkey "covered" line says "your backup" and the file one still says the file', () => {
    for (const [lang, d] of Object.entries(DICTS)) {
      expect(d['app.plant.keys.coveredPasskey'], lang).toBeTruthy();
      expect(d['app.plant.keys.coveredPasskey'], lang).not.toMatch(FILE[lang]);
      expect(d['app.plant.keys.covered'], lang).toMatch(FILE[lang]);
    }
    expect(appEn['app.plant.keys.coveredPasskey']).toMatch(/needs both your backup and the locked copy/);
  });

  it('the record’s key section uses them', () => {
    const panel = readFileSync(new URL('../chain/RecordKeysPanel.tsx', import.meta.url), 'utf8');
    expect(panel).toContain('keyBackupWords(vaultBackedUpVia())');
    expect(panel).toContain('t(words.covered)');
    expect(panel).not.toContain("t('app.plant.keys.covered')");
  });
});

// ---- "Remove from this browser": what it asks says what is true after it (removed-keys.test.ts) -----

describe('removing a record’s keys from this browser', () => {
  it('asks by what brings them back: the locked copy on another device, a downloaded file, or no copy at all', () => {
    const ask = (lockedCopy: boolean, inFile: boolean, deviceOnly: boolean) =>
      removeWordsFor({ lockedCopy, inFile, deviceOnly });
    // The locked copy first: another device gets them back from it, with or without a file.
    expect(ask(true, true, false)).toBe('app.plant.keys.removeLocked');
    expect(ask(true, false, false)).toBe('app.plant.keys.removeLocked');
    expect(ask(false, true, false)).toBe('app.plant.keys.removeBacked');
    expect(ask(false, true, true)).toBe('app.plant.keys.removeBacked');
    // Kept on this device only, no file: no locked copy anywhere.
    expect(ask(false, false, true)).toBe('app.plant.keys.removeGone');
    // A locked copy not known to be saved yet: never "gone" while a save could still carry them.
    expect(ask(false, false, false)).toBe('app.plant.keys.removePending');
    expect(removedHereWords(true)).toBe('app.plant.keys.notHeldRemoved');
    expect(removedHereWords(false)).toBe('app.plant.keys.notHeldRemovedGone');
  });

  it('a passkey user is told the other device’s two ways; nobody is told the passkey brings them back here', () => {
    expect(restoreKey('app.plant.keys.removeLocked', 'passkey')).toBe('app.plant.keys.removeLockedPasskey');
    expect(restoreKey('app.plant.keys.notHeldRemoved', 'passkey')).toBe('app.plant.keys.notHeldRemovedPasskey');
    expect(restoreKey('app.plant.keys.removeGone', 'passkey')).toBe('app.plant.keys.removeGone');
    expect(restoreKey('app.plant.keys.notHeldRemovedGone', 'passkey')).toBe('app.plant.keys.notHeldRemovedGone');
    const how = appEn['app.account.how.passkey'];
    // One tap's worth: the question, one sentence for the case, and the Settings link.
    const dialog = (k: string, vars: Record<string, string> = {}) =>
      [appEn['app.plant.keys.removeAsk'], appEn[k as AppKey], appEn['app.plant.keys.removeNotWipe']]
        .join(' ')
        .replace('{how}', vars.how ?? '')
        .replace('{settings}', appEn['app.settings.title']);
    expect(appEn['app.plant.keys.removeAsk']).toBe('Remove these keys from this browser?');
    expect(appEn['app.plant.keys.removeLockedPasskey'].replace('{how}', how)).toBe(
      'Another device brings them back with a passkey or a backup file. This browser won’t take them back on its own.',
    );
    expect(appEn['app.plant.keys.removeLocked']).toBe(
      'Another device brings them back with a backup file. This browser won’t take them back on its own.',
    );
    expect(appEn['app.plant.keys.removeBacked']).toBe('You can restore them from your backup file.');
    expect(appEn['app.plant.keys.removeGone']).toBe(
      'Kept on this device only. To keep them, download a backup file now.',
    );
    expect(appEn['app.plant.keys.removePending']).toBe(
      'Not finished saving yet. Download a backup file now, or they may be lost.',
    );
    expect(appEn['app.plant.keys.removeNotWipe']).toBe('To clear VeilCore from this browser: {settings}');
    for (const k of [
      'app.plant.keys.removeLockedPasskey',
      'app.plant.keys.removeLocked',
      'app.plant.keys.removeBacked',
      'app.plant.keys.removeGone',
      'app.plant.keys.removePending',
    ])
      expect(dialog(k, { how }).split(/\s+/).length, k).toBeLessThan(35);
    expect(appEn['app.plant.keys.notHeldRemovedPasskey'].replace('{how}', how)).toBe(
      'You removed these keys from this browser. Only a backup file that holds them brings them back here. Another device brings them back with a passkey or a backup file.',
    );
    // The promise that wasn't true is gone in every language.
    for (const [lang, d] of Object.entries(DICTS)) {
      expect(d['app.plant.keys.removeBackedPasskey'], lang).toBeUndefined();
      expect(d['app.plant.keys.removeUnbacked'], lang).toBeUndefined();
      for (const k of [
        'app.plant.keys.removeLocked',
        'app.plant.keys.removeGone',
        'app.plant.keys.removePending',
        'app.plant.keys.notHeldRemoved',
        'app.plant.keys.notHeldRemovedGone',
      ]) {
        // Every one names the file that brings them back, and none takes {how} but its passkey version.
        expect(d[k], `${lang} ${k}`).toMatch(FILE[lang]);
        expect(d[k], `${lang} ${k}`).not.toMatch(/\{how\}/);
      }
      // "a backup file", not "your backup file", beside the passkey: they may never have saved one.
      for (const k of ['app.plant.keys.removeLockedPasskey', 'app.plant.keys.notHeldRemovedPasskey'])
        expect(d[k], `${lang} ${k}`).not.toMatch(/your backup file|Ihrer Sicherungsdatei|su archivo|votre fichier/);
      // The Settings button is named as Settings names it.
      // The Settings link sits in the line, named as the Settings page names itself.
      expect(d['app.plant.keys.removeNotWipe'], lang).toContain('{settings}');
      expect(d['app.settings.title'], lang).toBeTruthy();
    }
  });

  it('the key section asks in a dialog that offers the download first, and hides the passkey link for keys removed here', () => {
    const panel = readFileSync(new URL('../chain/RecordKeysPanel.tsx', import.meta.url), 'utf8');
    expect(panel).toContain('removeWordsFor({ lockedCopy, inFile: downloadedFile, deviceOnly })');
    expect(panel).toMatch(
      /app\.plant\.keys\.removeNotWipe[\s\S]{0,300}to="\/settings"[\s\S]{0,120}app\.settings\.title/,
    );
    expect(panel).toContain("t('app.plant.keys.removeAsk')");
    expect(panel).toContain('wayBack.sayHome(removeWords)');
    expect(panel).not.toContain('window.confirm');
    expect(panel).toContain('useWayBack(record.id)');
    // The /restore link only when this record's way back here is the passkey: never for keys removed here.
    expect(panel).toMatch(/wayBack\.way === 'passkey' && \(/);
    const hook = readFileSync(new URL('./useWayBack.ts', import.meta.url), 'utf8');
    expect(hook).toContain("const way: WayBack = removedHere ? 'file' : home;");
    expect(readFileSync(new URL('../chain/AnchorOnChainPanel.tsx', import.meta.url), 'utf8')).toContain(
      'useWayBack(recordId)',
    );
  });
});

// ---- the way back, said one way everywhere (veilcore/way-back.ts) ---------------------------------

describe('how someone gets their records back', () => {
  const VAULT = (o: Record<string, unknown>) => JSON.stringify({ key: 'k'.repeat(43), ...o });

  it('is the passkey way only when the vault key’s mark says the passkey copy, or this browser remembers one', () => {
    expect(wayBackFrom(VAULT({ backedUpAt: 1, backedUpVia: 'copy' }), null)).toBe('passkey');
    expect(wayBackFrom(null, JSON.stringify({ copyId: 'c1', slotId: 's', credentialId: 'x' }))).toBe('passkey');
    // A file's mark, no mark, a bare key, nothing, or something not ours: the file, as before.
    expect(wayBackFrom(VAULT({ backedUpAt: 1 }), null)).toBe('file');
    expect(wayBackFrom(VAULT({}), null)).toBe('file');
    expect(wayBackFrom(VAULT({ backedUpVia: 'copy' }), null)).toBe('file');
    expect(wayBackFrom('k'.repeat(43), null)).toBe('file');
    expect(wayBackFrom(null, null)).toBe('file');
    expect(wayBackFrom('{not json', '{not json')).toBe('file');
  });

  it('a non-passkey user is told exactly what they were told before', () => {
    for (const key of Object.keys(PASSKEY_WORDS) as AppKey[]) expect(restoreKey(key, 'file')).toBe(key);
    expect(restoreKey('app.plant.keys.restore', 'passkey')).toBe('app.plant.keys.restore');
  });

  it('a passkey user is given both routes, in every language, for every line', () => {
    const KINDED = ['app.animal.v.', 'app.strain.v.'];
    for (const [key, passkey] of Object.entries(PASSKEY_WORDS) as [AppKey, AppKey][]) {
      expect(restoreKey(key, 'passkey')).toBe(passkey);
      for (const [lang, d] of Object.entries(DICTS)) {
        expect(d[passkey], `${lang} ${passkey}`).toMatch(/\{how\}/);
        // The file route stays: "or the backup file you saved".
        expect(d[passkey], `${lang} ${passkey}`).toMatch(FILE[lang]);
        expect(d[key], `${lang} ${key}`).not.toMatch(/\{how\}/);
        // An animal's or a strain's version of the line has its passkey version too.
        for (const pre of KINDED)
          if (d[pre + key]) expect(d[pre + passkey], `${lang} ${pre}${passkey}`).toMatch(/\{how\}/);
      }
    }
    for (const d of Object.values(DICTS)) expect(d['app.plant.keys.restorePasskey']).toMatch(/\{how\}/);
    expect(appEn['app.plant.keys.notHeldPasskey'].replace('{how}', appEn['app.account.how.passkey'])).toBe(
      'This browser does not hold this record’s keys. If you made them elsewhere, get them back with a passkey, or restore them from the backup file you saved.',
    );
  });

  it('every line named in the review goes through it', () => {
    const src = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
    expect(src('LockedRecords.tsx')).toContain("wayBack.say('app.sealed.lockedAgreements.text')");
    expect(src('LockedRecords.tsx')).toContain('lockedWords(keyless, tr, wayBack.say)');
    expect(src('flow/ProvePage.tsx')).toContain("wayBack.say('app.prove.noRecordsHere')");
    expect(src('flow/LabResults.tsx')).toContain("wayBack.say('app.lab.custody.locked')");
    expect(src('ClaimTransfer.tsx').match(/wayBack\.say\('app\.lab\.custody\.locked'\)/g)).toHaveLength(2);
    expect(src('ClaimTransfer.tsx')).toContain('wayBack.say(ready.words)');
    expect(src('flow/BatchFlow.tsx')).toContain('wayBack.say(VAULT_WORDS[vault])');
    expect(src('chain/AnchorOnChainPanel.tsx')).toContain(
      "wayBack.say(forDocument ? 'app.doc.keysNotHere' : 'app.plant.anchor.keysNotHere', undefined, tr)",
    );
    expect(src('site/HomeScreenStart.tsx')).toContain("'m.homescreen.lostPasskey'");
    const v = readFileSync(new URL('../../veilcore/save-status.ts', import.meta.url), 'utf8');
    expect(v).toContain('restoreKey(r.words, wayBackHere())');
    expect(readFileSync(new URL('../../veilcore/custody.ts', import.meta.url), 'utf8')).toContain(
      "restoreKey('app.lab.custody.locked', wayBackHere())",
    );
    // The restore and backup pages keep their own lines about the file.
    expect(src('flow/RestorePage.tsx')).not.toContain('wayBack');
  });

  it('save problems name both routes for a passkey user, and the file for everyone else', () => {
    const tr = makeTranslator('en', appEn);
    const refused = [{ id: '*', reason: 'no key', words: 'app.sealed.refuse.noKey' as AppKey }];
    stored.set(VAULT_STORE, VAULT({ backedUpAt: 1 }));
    expect(describeRefusals(refused, tr)).toBe(appEn['app.sealed.refuse.noKey']);
    stored.set(VAULT_STORE, VAULT({ backedUpAt: 1, backedUpVia: 'copy' }));
    expect(describeRefusals(refused, tr)).toContain('with a passkey, or the backup file you saved');
  });
});
