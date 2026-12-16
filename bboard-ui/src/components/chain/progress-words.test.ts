// Every progress line the code passes is in the visitor's language. "Starting…" was set in
// useKeyStamp.ts and useChainCall.ts without being listed, so it showed in English on every
// seal in every language, for up to 50 s on a slow phone (mobile-data review, 3 Dec 2026). This
// reads the source for each line passed as progress and fails on one progress-words.ts can't say.
// SPDX-License-Identifier: Apache-2.0
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DOWNLOADED, DOWNLOADED_SO_FAR, KNOWN, progressWords } from './progress-words';
import { makeTranslator } from '../../i18n/translate';
import { downloadedLine, downloadedSoFarLine } from '../../veilcore/chain/zk-material';
import { appEn } from '../../i18n/app/en';
import { appDe } from '../../i18n/app/de';
import { appEs } from '../../i18n/app/es';
import { appFr } from '../../i18n/app/fr';
import { appJa } from '../../i18n/app/ja';
import type { AppDict } from '../../i18n/translate';

const SRC = path.resolve(__dirname, '../..');
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) return n === 'node_modules' ? [] : files(p);
    return /\.(ts|tsx)$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
  });

/** Each string passed straight to a progress callback: progress('…'), setProgress('…'), hooks.progress('…'). */
const CALL = /\b(?:setProgress|progress|onProgress\??\.?)\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1\s*\)/g;
const passed = (): { file: string; text: string; template: boolean }[] =>
  files(SRC).flatMap((f) =>
    [...readFileSync(f, 'utf8').matchAll(CALL)].map((m) => ({
      file: path.relative(SRC, f),
      text: m[2].replace(/\\'/g, "'"),
      template: m[1] === '`',
    })),
  );

const LANGS: [string, AppDict][] = [
  ['en', appEn],
  ['de', appDe],
  ['es', appEs],
  ['fr', appFr],
  ['ja', appJa],
];

describe('progress lines', () => {
  it('finds the lines in the code (the scan itself works)', () => {
    const all = passed();
    expect(all.some((p) => p.text === 'Starting…' && p.file.endsWith('useKeyStamp.ts'))).toBe(true);
    expect(all.some((p) => p.text === 'Starting…' && p.file.endsWith('useChainCall.ts'))).toBe(true);
    expect(all.length).toBeGreaterThan(15);
  });

  it('every line passed as progress is listed, so it is said in the visitor’s language', () => {
    const known = new Set(KNOWN.map(([m]) => m));
    const missing = passed()
      .filter((p) => !p.template && !known.has(p.text))
      .map((p) => `${p.file}: ${p.text}`);
    expect(missing).toEqual([]);
    // A line built from parts can't be checked word for word: none is passed that way.
    expect(passed().filter((p) => p.template && p.text.includes('${'))).toEqual([]);
  });

  it('each listed line has its own words in all five languages, and Spanish never shows the English', () => {
    for (const [lang, dict] of LANGS) {
      const tr = makeTranslator(lang as never, dict);
      for (const [english, key] of KNOWN) {
        expect(dict[key], `${lang} ${key}`).toBeTruthy();
        if (lang !== 'en') expect(progressWords(english, tr), `${lang} ${key}`).not.toBe(english);
      }
    }
    const es = makeTranslator('es', appEs);
    expect(progressWords('Starting…', es)).toBe('Empezando…');
  });

  it('when the size isn’t known (a compressed answer), the line says how much so far, in each language', () => {
    const line = downloadedSoFarLine(3_140_000);
    expect(line).toMatch(DOWNLOADED_SO_FAR);
    expect(progressWords(line, makeTranslator('es', appEs))).toBe(
      'Descargando los archivos de prueba (una vez para cada tipo de prueba): 3,1 MB hasta ahora…',
    );
    for (const [lang, dict] of LANGS) {
      expect(dict['app.chain.progress.downloadedSoFar'], lang).toBeTruthy();
      if (lang !== 'en') expect(progressWords(line, makeTranslator(lang as never, dict))).not.toBe(line);
    }
  });

  it('the download line counts in the visitor’s own numbers', () => {
    const line = downloadedLine(3_140_000, 8_300_000);
    expect(line).toMatch(DOWNLOADED);
    expect(progressWords(line, makeTranslator('en', appEn as AppDict))).toBe(
      'Downloading the proving files (once for each kind of proof): 3.1 of 8.3 MB…',
    );
    expect(progressWords(line, makeTranslator('es', appEs as AppDict))).toBe(
      'Descargando los archivos de prueba (una vez para cada tipo de prueba): 3,1 de 8,3 MB…',
    );
    expect(progressWords(downloadedLine(3_000_000, 8_300_000), makeTranslator('de', appDe as AppDict))).toContain(
      '3,0 von 8,3 MB',
    );
  });
});
