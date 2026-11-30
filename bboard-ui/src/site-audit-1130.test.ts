// The site audit of 30 November 2026, the parts a unit test can hold: the home page's title is
// the same in index.html and in the English strings; every page title has its translation key;
// the documents App.tsx routes are the ones the site carries; the picture a shared link shows is
// described by the words on it; and the plain summary for readers without JavaScript carries
// the same lines as the page's own "Where things stand" list.
// SPDX-License-Identifier: Apache-2.0
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { en } from './i18n/en';
import { LANGUAGES } from './i18n/catalogs';

const ROOT = path.resolve(__dirname, '..');
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const LANGS = ['de', 'es', 'fr', 'ja'] as const;

describe('site audit, 30 Nov 2026', () => {
  it('index.html and the English strings give the home page the same title, and no language leaves it out', () => {
    const html = read('index.html');
    expect(html).toContain(`<title>${en['title.home']}</title>`);
    for (const lang of LANGS) {
      const title = (LANGUAGES[lang].strings as Record<string, string>)['title.home'];
      expect(title, lang).toMatch(/^VeilCore — /);
      expect(title, lang).not.toBe(en['title.home']);
    }
  });

  it('every page title in App.tsx has a key, and every key a string', () => {
    const app = read('src/App.tsx');
    const titles = app.slice(app.indexOf('const PAGE_TITLES'), app.indexOf('const HOME_DESCRIPTION'));
    const keys = app.slice(app.indexOf('const TITLE_KEYS'), app.indexOf('const setCanonical'));
    const names = [...titles.matchAll(/\/, (?:IS_MAINNET \? )?'([^']+)'(?: : '([^']+)')?\]/g)].flatMap((m) =>
      m[2] ? [m[1], m[2]] : [m[1]],
    );
    expect(names.length).toBeGreaterThan(30);
    for (const name of names) {
      const key = new RegExp(`(?:'${name}'|\\b${name}): '(title\\.[A-Za-z]+)'`).exec(keys)?.[1];
      expect(key, `no title key for "${name}"`).toBeDefined();
      expect((en as Record<string, string>)[key as string], key).toBeTruthy();
    }
  });

  it('the documents App.tsx routes are the documents the site carries', () => {
    const routed = /export const DOC_PAGES = \[([^\]]+)\]/.exec(read('src/App.tsx'))?.[1] ?? '';
    const docs = read('src/veilcore/docs.ts');
    const carried = [...docs.slice(docs.indexOf('export const DOCS')).matchAll(/^ {2}(\w+): \{$/gm)].map((m) => m[1]);
    expect(routed.replace(/['\s]/g, '').split(',')).toEqual(carried);
  });

  it('the shared-link picture is described by the words on it, in index.html and its source', () => {
    const html = read('index.html');
    const picture = read('media-src/og-image/og-image.html');
    expect(html).toMatch(
      /og:image:alt"\s+content="VeilCore\. Dated, private records for plant, animal and microbial genetics\. veilcore\.org"/,
    );
    expect(picture).toContain('Dated, private records');
    expect(picture).toContain('for plant, animal and microbial genetics');
    expect(picture).toContain('veilcore.org');
    expect(html).not.toMatch(/Prove when you had it/);
  });

  it('the summary for readers without JavaScript says what the page’s own status list says', () => {
    const summary = read('vite.config.ts');
    expect(summary).toContain(en['m.stat5.s']);
    expect(summary).toContain(`${en['m.stat6.b']}. ${en['m.stat6.s']}`);
    expect(summary).toContain(en['m.stat3.s'].replace(/\.$/, ''));
    expect(summary).not.toMatch(/Open to first users|the team's own test data|No formal audit/);
  });

  it('Help sends people to How it works for what is live, not to the home page', () => {
    expect(en['m.help.labs.1a']).toMatch(/^The How it works page lists/);
    for (const lang of LANGS)
      expect((LANGUAGES[lang].strings as Record<string, string>)['m.help.labs.1a'], lang).not.toMatch(
        /Startseite|página de inicio|page d’accueil|ホームページ/,
      );
    // Never "show they are yours": a record shows possession, not that anything is yours.
    expect(en['m.help.backup.3a']).not.toMatch(/yours/);
  });
});
