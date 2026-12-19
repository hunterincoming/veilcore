// The page's first-paint script (boot/first-paint.js, index.html head): it must pick the language
// exactly as the app does (i18n/index.tsx initialLanguage), write no HTML, and never be in the way.
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { LANGUAGE_CODES, PUBLISHED_LANGUAGES, type Lang } from './config/languages';
import { initialLanguage, offeredLanguages } from './i18n';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = fs.readFileSync(path.join(HERE, '../boot/first-paint.js'), 'utf8');

type Page = {
  search?: string;
  kept?: string | null;
  browser?: string[];
  pathname?: string;
  data?: object | null;
  storageBlocked?: boolean;
};

/** Runs the script against a stand-in page; returns what it did to it. */
const run = ({ search = '', kept = null, browser = ['en-US'], pathname = '/', data = null, storageBlocked }: Page) => {
  const links: { rel: string; href: string }[] = [];
  const timers: { ms: number }[] = [];
  const attrs: Record<string, string> = {};
  const root = { className: '', lang: '', setAttribute: (k: string, v: string) => (attrs[k] = v) };
  const doc = {
    documentElement: root,
    head: { appendChild: (l: { rel: string; href: string }) => links.push(l) },
    createElement: () => ({ rel: '', href: '' }),
    getElementById: (id: string) => (id === 'vc-preload' && data ? { textContent: JSON.stringify(data) } : null),
  };
  const sandbox = {
    document: doc,
    location: { search, pathname },
    navigator: { languages: browser, language: browser[0] },
    localStorage: {
      getItem: (k: string) => {
        if (storageBlocked) throw new Error('blocked');
        return k === 'veilcore.lang' ? kept : null;
      },
    },
    URLSearchParams,
    setTimeout: (_f: () => void, ms: number) => timers.push({ ms }),
  };
  vm.runInNewContext(SCRIPT, sandbox);
  return { root, attrs, links, timers };
};

describe('first-paint.js picks the language as the app does', () => {
  const published = LANGUAGE_CODES.filter((l) => PUBLISHED_LANGUAGES[l]);
  const cases: Page[] = [
    {},
    { search: '?lang=ja' },
    { search: '?lang=JA', browser: ['de'] },
    { search: '?lang=xx', browser: ['fr-CA'] },
    { kept: 'es', browser: ['de-DE'] },
    { kept: 'xx', browser: ['de-DE'] },
    { search: '?lang=fr', kept: 'ja' },
    { browser: ['pt-BR', 'ja-JP', 'en'] },
    { browser: ['pt-BR'] },
    { browser: [] },
    { browser: ['ES'], storageBlocked: true },
  ];
  it.each(cases.map((c, i) => [i, c] as const))('case %i', (_i, c) => {
    const want = initialLanguage(
      c.search ?? '',
      c.kept ?? null,
      c.browser ?? ['en-US'],
      published,
      offeredLanguages({ isMainnet: true }, published),
    );
    expect(run(c).attrs['data-boot-lang']).toBe(want);
    expect(run(c).root.lang).toBe(want);
  });

  it('knows the same five languages the app does', () => {
    for (const l of LANGUAGE_CODES) {
      expect(SCRIPT).toContain(`'${l}'`);
      expect(run({ search: `?lang=${l}` }).attrs['data-boot-lang']).toBe(l satisfies Lang);
    }
    expect(Object.values(PUBLISHED_LANGUAGES).every(Boolean)).toBe(true);
  });
});

describe('first-paint.js does little, and safely', () => {
  it('marks the page with the language, for the "Loading" word that index.html shows', () => {
    const r = run({ search: '?lang=de' });
    expect(r.attrs['data-boot-lang']).toBe('de');
    expect(r.root.lang).toBe('de');
    expect(r.timers).toEqual([]);
  });

  it('writes no HTML and reads and sends nothing but the language', () => {
    for (const bad of [
      /innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function|import\(/,
      /\bfetch\s*\(|XMLHttpRequest|sendBeacon|document\.cookie|WebSocket/,
    ])
      expect(SCRIPT).not.toMatch(bad);
    expect(SCRIPT.length).toBeLessThan(4000);
  });

  it('asks for the files of /new, /records and /restore and of the language, once each', () => {
    const data = {
      routes: { '/new': ['assets/LogFlow-a.js', 'assets/x.js'], '/records': ['assets/AppHome-b.js'] },
      langs: { ja: { pack: ['assets/ja-p.js'], app: ['assets/ja-a.js', 'assets/x.js'] } },
    };
    const hrefs = (p: Page) => run({ data, ...p }).links.map((l) => l.href);
    expect(hrefs({ pathname: '/new', search: '?lang=ja' })).toEqual([
      '/assets/LogFlow-a.js',
      '/assets/x.js',
      '/assets/ja-p.js',
      '/assets/ja-a.js',
    ]);
    expect(hrefs({ pathname: '/new/' })).toEqual(['/assets/LogFlow-a.js', '/assets/x.js']);
    expect(hrefs({ pathname: '/records', search: '?lang=ja' })).toEqual([
      '/assets/AppHome-b.js',
      '/assets/ja-p.js',
      '/assets/ja-a.js',
      '/assets/x.js',
    ]);
    // The landing page and other pages: the language's public words only, never the app's.
    expect(hrefs({ pathname: '/', search: '?lang=ja' })).toEqual(['/assets/ja-p.js']);
    expect(hrefs({ pathname: '/how-it-works' })).toEqual([]);
    expect(run({ pathname: '/new' }).links).toEqual([]);
    expect(run({ pathname: '/new' }).links.every((l) => l.rel === 'modulepreload' || l.rel === '')).toBe(true);
  });

  it('is never in the way: a broken data block or blocked storage changes nothing else', () => {
    expect(() => run({ storageBlocked: true, pathname: '/new', data: {} })).not.toThrow();
    const sandbox = {
      document: {
        documentElement: { className: '', setAttribute() {} },
        getElementById: () => ({ textContent: '{nope' }),
        head: {},
      },
      location: { search: '', pathname: '/new' },
      navigator: {},
      localStorage: {},
      URLSearchParams,
      setTimeout() {},
    };
    expect(() => {
      vm.runInNewContext(SCRIPT, sandbox);
    }).not.toThrow();
  });
});
