// "Your backup", never "your backup file", for someone whose backup is their passkey copy
// (keys-only-here.ts keyBackupWords; RecordKeysPanel.tsx). They have no file: the record's key
// section says "your backup" when the keys' or the vault key's backup came from the account copy,
// and keeps "your backup file" for everyone else. In all five languages.
// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keyBackupWords } from './keys-only-here';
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

describe('a passkey user is never told about a backup file', () => {
  it('picks the passkey words only when the backup came from the passkey copy', () => {
    expect(keyBackupWords('copy', 'copy')).toEqual({
      remove: 'app.plant.keys.removeBackedPasskey',
      covered: 'app.plant.keys.coveredPasskey',
    });
    expect(keyBackupWords(undefined, 'file')).toEqual({
      remove: 'app.plant.keys.removeBacked',
      covered: 'app.plant.keys.covered',
    });
    expect(keyBackupWords(undefined, undefined)).toEqual({
      remove: 'app.plant.keys.removeBacked',
      covered: 'app.plant.keys.covered',
    });
    // Each line follows its own mark: the keys' for removing them, the vault key's for "covered".
    expect(keyBackupWords('copy', 'file')).toEqual({
      remove: 'app.plant.keys.removeBackedPasskey',
      covered: 'app.plant.keys.covered',
    });
    expect(keyBackupWords(undefined, 'copy')).toEqual({
      remove: 'app.plant.keys.removeBacked',
      covered: 'app.plant.keys.coveredPasskey',
    });
  });

  it('in every language, the passkey lines say "your backup" and the file lines still say the file', () => {
    for (const [lang, d] of Object.entries(DICTS)) {
      for (const k of ['app.plant.keys.removeBackedPasskey', 'app.plant.keys.coveredPasskey']) {
        expect(d[k], `${lang} ${k}`).toBeTruthy();
        expect(d[k], `${lang} ${k}`).not.toMatch(FILE[lang]);
      }
      for (const k of ['app.plant.keys.removeBacked', 'app.plant.keys.covered'])
        expect(d[k], `${lang} ${k}`).toMatch(FILE[lang]);
    }
    expect(appEn['app.plant.keys.removeBackedPasskey']).toBe(
      'Remove this record’s keys from this browser? You can restore them from your backup.',
    );
    expect(appEn['app.plant.keys.coveredPasskey']).toMatch(/needs both your backup and the locked copy/);
  });

  it('the record’s key section uses them', () => {
    const panel = readFileSync(new URL('../chain/RecordKeysPanel.tsx', import.meta.url), 'utf8');
    expect(panel).toContain('keyBackupWords(keys?.backedUpVia, vaultBackedUpVia())');
    expect(panel).toContain('t(words.remove)');
    expect(panel).toContain('t(words.covered)');
    expect(panel).not.toContain("t('app.plant.keys.covered')");
    expect(panel).not.toContain("t('app.plant.keys.removeBacked')");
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
