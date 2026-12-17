// "Your backup", never "your backup file", for someone whose backup is their passkey copy
// (keys-only-here.ts keyBackupWords; RecordKeysPanel.tsx). They have no file: the record's key
// section says "your backup" when the keys' or the vault key's backup came from the account copy,
// and keeps "your backup file" for everyone else. In all five languages.
// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { keyBackupWords } from './keys-only-here';
import { appEn } from '../../i18n/app/en';
import { appDe } from '../../i18n/app/de';
import { appEs } from '../../i18n/app/es';
import { appFr } from '../../i18n/app/fr';
import { appJa } from '../../i18n/app/ja';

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
