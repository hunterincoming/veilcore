// What a phone downloads first. The landing page and the check page must not bring the
// record app or Midnight's WebAssembly with them (App.tsx, commitment.ts): read from the
// source here, and from the built site in dist/ when there is one (`npx vite build`).
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { en } from './i18n/en';
import { ja } from './i18n/ja';
import { es } from './i18n/es';
import { de } from './i18n/de';
import { fr } from './i18n/fr';
import { appEn } from './i18n/app/en';
import { appJa } from './i18n/app/ja';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => fs.readFileSync(path.join(HERE, rel), 'utf8');
const staticImports = (src: string) =>
  [...src.matchAll(/^import\s+(?:type\s+)?[^'"]*?from\s+'([^']+)';/gms)]
    .filter((m) => !/^import\s+type\b/.test(m[0]))
    .map((m) => m[1]);

describe('the first download, in the source', () => {
  it('App.tsx imports only the public pages directly; every other page is fetched when opened', () => {
    const own = staticImports(read('App.tsx')).filter((s) => s.startsWith('.'));
    expect(own.sort()).toEqual(
      [
        './components/flow/FlowFrame',
        // A page that fails to draw says so (round 3, L5): small, and needed before any page.
        './components/PageErrorBoundary',
        // The one header and footer, which the public pages load anyway (SiteShell.tsx).
        './components/AppFooter',
        './components/SiteHeader',
        // The page curtain between the public pages: a few lines, on every page (site/Curtain.tsx).
        './components/site/Curtain',
        './components/site/Founders',
        './components/site/Home',
        // An empty iPhone Home Screen launch: a few lines, on any page (site/home-screen.ts).
        './components/site/HomeScreenStart',
        // The bar across the top while a page's files come: a few lines, no dependencies (site/NavProgress.tsx).
        './components/site/NavProgress',
        // Whether this browser has records: Home loads it anyway (site/returning.ts).
        './components/site/returning',
        './components/site/NotFound',
        './components/site/Privacy',
        './config/network',
        './config/theme',
        // The language picker's choice, and the site's own words (the app's load with its pages).
        './i18n',
      ].sort(),
    );
    // The record sync starts from the app's frame, by a dynamic import.
    expect(read('App.tsx')).toMatch(/import\('\.\/veilcore\/records'\)\.then\(\(m\) => m\.startRecordSync\(\)\)/);
  });

  it('commitment.ts loads the compiled contract (and its WebAssembly) only when asked', () => {
    const src = read('veilcore/commitment.ts');
    expect(staticImports(src).some((s) => s.includes('managed/veilcore/contract'))).toBe(false);
    expect(src).toMatch(/export const loadFingerprintCircuit/);
  });

  it('the public pages take the language picker through its lazy wrapper', () => {
    // Through the one header, which every page has (fresh-eyes review, 12 Nov).
    expect(read('components/site/SiteShell.tsx')).toMatch(/from '\.\.\/SiteHeader'/);
    expect(read('components/SiteHeader.tsx')).toMatch(/from '\.\.\/i18n\/lazy-picker'/);
    expect(staticImports(read('components/SiteHeader.tsx'))).not.toContain('../i18n/LanguagePicker');
    expect(staticImports(read('components/AppFooter.tsx')).some((s) => /i18n\/app|veilcore\//.test(s))).toBe(false);
    expect(staticImports(read('i18n/lazy-picker.tsx'))).not.toContain('./LanguagePicker');
  });

  it('lab-results.ts loads the age library when a report is locked or opened, not on import', () => {
    expect(staticImports(read('veilcore/lab-results.ts'))).not.toContain('age-encryption');
  });
});

/** Every source file `rel` loads before it runs: its static imports (not types), followed through. */
const sourceClosure = (rel: string): Set<string> => {
  const seen = new Set<string>();
  const todo = [rel];
  while (todo.length) {
    const f = todo.pop() as string;
    if (seen.has(f)) continue;
    seen.add(f);
    const src = read(f);
    const specs = [...src.matchAll(/^(?:import|export)\s+(?!type\b)[^;]*?from\s+'(\.[^']+)';/gms)].map((m) => m[1]);
    for (const m of src.matchAll(/^import\s+'(\.[^']+)';/gm)) specs.push(m[1]);
    for (const spec of specs) {
      const base = path.posix.normalize(path.posix.join(path.posix.dirname(f), spec));
      const hit = [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`].find(
        (c) => fs.existsSync(path.join(HERE, c)) && fs.statSync(path.join(HERE, c)).isFile(),
      );
      if (hit) todo.push(hit);
    }
  }
  return seen;
};

describe('which pages wait for the fingerprint circuit (App.tsx `circuit`)', () => {
  // Files that call the `commit` circuit synchronously (commitment.ts
  // pairingFingerprintOfSha, chain/identity.ts): a page that loads one of them may compute
  // a fingerprint as it draws, so it must wait for the circuit.
  const SYNC = ['veilcore/saved-report.ts', 'veilcore/evidence/bundle.ts', 'veilcore/chain/identity.ts'];
  // Checked by hand: the check page waits for the circuit itself when a record has a saved
  // lab report (VerifyPage.tsx); the example record uses only savedReportSentence.
  const HANDLED = ['VerifyPage', 'VerifyExample'];
  const app = read('App.tsx');
  const pages = [
    ...app.matchAll(
      /const (\w+) = page\(\(\) => import\('\.\/([^']+)'\), '\w+'(?:, '(wait|after)'|, (ifRecords))?\);/g,
    ),
  ].map(([, name, file, circuit, conditional]) => ({ name, file, circuit: circuit ?? conditional }));

  it('finds every lazy page, and sees the users where they are', () => {
    expect(pages.length).toBeGreaterThanOrEqual(14);
    expect(sourceClosure('components/flow/AppHome.tsx').has('veilcore/saved-report.ts')).toBe(true);
    expect(sourceClosure('components/RecordDetail.tsx').has('veilcore/chain/identity.ts')).toBe(true);
  });

  it('the collection import is one of them, with its own title ahead of "Your records"', () => {
    expect(pages.map((p) => p.name)).toContain('BulkImportPage');
    const at = (t: string) => app.indexOf(t);
    expect(at("[/^\\/records\\/import/, 'Date your collection']")).toBeGreaterThan(-1);
    expect(at("[/^\\/records\\/import/, 'Date your collection']")).toBeLessThan(at("[/^\\/records/, 'Your records']"));
  });

  it('only the records page waits for the circuit conditionally, and only on records held here', () => {
    // A first visit with nothing saved draws "Your records" without Midnight's 1.4 MB WebAssembly
    // (it comes straight after); a device with records still waits, as before. Any other page that
    // loads a synchronous user keeps the plain 'wait'.
    expect(pages.filter((p) => p.circuit === 'ifRecords').map((p) => p.name)).toEqual(['AppHome']);
    expect(app).toMatch(/const ifRecords = \(\): Circuit => \(holdsRecordsHere\(\) \? 'wait' : 'after'\);/);
  });

  it('a page that does not wait loads none of the synchronous users', () => {
    for (const p of pages) {
      if (p.circuit === 'wait' || p.circuit === 'ifRecords' || HANDLED.includes(p.name)) continue;
      const files = sourceClosure(fs.existsSync(path.join(HERE, `${p.file}.tsx`)) ? `${p.file}.tsx` : `${p.file}.ts`);
      for (const f of SYNC) expect(files.has(f), `${p.name} loads ${f}: give it circuit 'wait'`).toBe(false);
    }
  });
});

describe('fingerprints, with the circuit loaded on demand', () => {
  it('fingerprintText and the pairing fingerprint agree, as before', async () => {
    const c = await import('./veilcore/commitment');
    await c.loadFingerprintCircuit();
    const sha = Array.from(
      new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('a lab report'))),
      (b) => b.toString(16).padStart(2, '0'),
    ).join('');
    const viaText = await c.fingerprintText('a lab report');
    expect(viaText).toMatch(/^[0-9a-f]{64}$/);
    expect(c.pairingFingerprintOfSha(sha)).toBe(viaText);
  });

  it('a bad record secret still throws at once from resultRecipientFor (not later)', async () => {
    const lab = await import('./veilcore/lab-results');
    expect(() => lab.resultRecipientFor('not hex')).toThrow('not a record secret');
    await expect(lab.resultRecipientFor('3f'.repeat(32))).resolves.toMatch(/^age1/);
  });
});

// ── The built site ─────────────────────────────────────────────────────────────────────
const DIST = path.resolve(HERE, '../dist');
const built = fs.existsSync(path.join(DIST, 'index.html'));

/** Every file a chunk loads before it runs (static imports), followed through. */
const closure = (start: string[]): string[] => {
  const seen = new Set<string>();
  const todo = [...start];
  while (todo.length) {
    const f = todo.pop() as string;
    if (seen.has(f) || !fs.existsSync(path.join(DIST, f))) continue;
    seen.add(f);
    const src = fs.readFileSync(path.join(DIST, f), 'utf8');
    for (const m of src.matchAll(/\bimport\s*(?:[^"'()`;]*?\bfrom\s*)?["'](\.\/[^"']+\.js)["']/g)) {
      todo.push(path.posix.join(path.posix.dirname(f), m[1]));
    }
  }
  return [...seen];
};

describe.skipIf(!built)('the first download, in the built site (dist/)', () => {
  const html = built ? fs.readFileSync(path.join(DIST, 'index.html'), 'utf8') : '';
  const entry = [...html.matchAll(/<script type="module"[^>]*src="\/([^"]+)"/g)].map((m) => m[1]);
  const preloaded = [...html.matchAll(/rel="modulepreload"[^>]*href="\/([^"]+)"/g)].map((m) => m[1]);
  const first = closure([...entry, ...preloaded]);
  const text = (files: string[]) => files.map((f) => fs.readFileSync(path.join(DIST, f), 'utf8'));

  it('the landing page loads no WebAssembly and no Midnight code', () => {
    expect(entry).toHaveLength(1);
    for (const [i, src] of text(first).entries()) {
      expect(src, first[i]).not.toMatch(/\.wasm\b/);
      expect(src, first[i]).not.toMatch(/midnight_onchain_runtime|midnight_ledger|midnight_zkir/);
    }
  });

  it('the landing page’s scripts stay small (gzip, as served)', () => {
    const gz = text(first).reduce((n, s) => n + gzipSync(s).length, 0);
    // 213 KB on 15 October 2026 (was 586 KB plus 403 KB of WebAssembly).
    expect(gz).toBeLessThan(260 * 1024);
  });

  it('the landing page downloads English only: other languages come when chosen', () => {
    // A line each language's public pages have, and one from the record app's.
    const drafts = [ja['draft.banner'], es['draft.banner'], de['draft.banner'], fr['draft.banner']];
    const app = [appJa['app.common.pageInEnglish'], appEn['app.common.pageInEnglish']];
    for (const [i, src] of text(first).entries()) {
      for (const d of [...drafts, ...app]) expect(src.includes(String(d)), `${first[i]}: ${d}`).toBe(false);
    }
    expect(text(first).some((src) => src.includes(en['draft.banner']))).toBe(true);
  });

  it('a build without VITE_ASK_MODEL has none of Ask’s on-device model: no workers, no WebLLM, no model library', () => {
    // dist/ is the site's own build (npm run build), never with the flag. The e2e build has the
    // model (VITE_ASK_MODEL=test), and e2e/ask-model.spec.ts checks WebLLM loads only there,
    // only in its worker.
    const assets = fs.readdirSync(path.join(DIST, 'assets')).filter((f) => f.endsWith('.js'));
    expect(assets.filter((f) => /^ask-model-/.test(f))).toEqual([]);
    for (const f of assets) {
      const src = fs.readFileSync(path.join(DIST, 'assets', f), 'utf8');
      // A line from WebLLM's own code (its tensor-cache loader), the stub model, the eval hook.
      expect(src.includes('Fetching param cache'), f).toBe(false);
      expect(src.includes('veilcore-test/stub-model') || src.includes('__askEval'), f).toBe(false);
      expect(src.includes('ask-model-engine.worker'), f).toBe(false);
    }
    expect(fs.existsSync(path.join(DIST, 'ask-model'))).toBe(false);
  });

  it('React, React Router and MUI’s shared parts never wait for another chunk while loading', () => {
    // vite-plugin-top-level-await turns a chunk with a dynamic import that imports a waiting
    // chunk (i18n awaits its language) into `__tla = Promise.all([...]).then(async () => {...})`:
    // its exports exist only after a microtask. MUI's Container reads Stack's at load without
    // waiting, so when React Router (which has a dynamic import) landed in Stack's chunk the
    // built site crashed with "n is not a function" (ux-polish review, 13 Nov). The library
    // chunks, and everything they load, must set their exports at once (vite.config.ts).
    const dir = path.join(DIST, 'assets');
    const assets = fs.readdirSync(dir).filter((f) => f.endsWith('.js'));
    const late = (f: string) => /let __tla\s*=\s*Promise\.all\(/.test(fs.readFileSync(path.join(DIST, f), 'utf8'));
    // React DOM's small shared part (createPortal, flushSync) may get a file of its own, depending
    // on which pages use MUI's portals (the Scan button's window, 20 Nov): it is checked with the
    // rest, and not counted as one of the five.
    const libs = assets
      .filter((f) => /^(react|router|Stack|Container|Box)-[\w-]+\.js$/.test(f))
      .map((f) => `assets/${f}`);
    expect(
      libs
        .map((f) => path.basename(f))
        .filter((f) => !/^react-dom-/.test(f))
        .map((f) => f.split('-')[0])
        .sort(),
    ).toEqual(['Box', 'Container', 'Stack', 'react', 'router']);
    expect(closure(libs).filter(late)).toEqual([]);
  });

  it('the check page’s own file brings no WebAssembly with it', () => {
    const verify = fs.readdirSync(path.join(DIST, 'assets')).filter((f) => /^VerifyPage-.*\.js$/.test(f));
    expect(verify).toHaveLength(1);
    for (const src of text(closure([`assets/${verify[0]}`]))) expect(src).not.toMatch(/\.wasm\b/);
  });

  it("two faces are preloaded: the body face (Latin, one variable file) and the headings' Archivo", () => {
    // Headings and buttons are in Archivo (plan v2, 23 Nov 2026), preloaded in index.html so
    // the first screen's headline doesn't swap faces. Libre Caslon, the headings' face before,
    // is gone. The code face (JetBrains Mono) is not preloaded: few first screens show a code.
    const fonts = [...html.matchAll(/rel="preload" href="\/([^"]+)" as="font"/g)].map((m) => m[1]).sort();
    expect(fonts).toHaveLength(2);
    expect(fonts[0]).toMatch(/^assets\/atkinson-hyperlegible-next-latin-wght-normal-.*\.woff2$/);
    expect(fonts[1]).toBe('fonts/archivo-var.woff2');
    expect(fs.existsSync(path.join(DIST, 'fonts/libre-caslon-text-700.woff2'))).toBe(false);
    // No other family is bundled: Inter and Space Grotesk were replaced on 15 October 2026.
    const files = fs.readdirSync(path.join(DIST, 'assets'));
    expect(files.filter((f) => /^(inter|space-grotesk)-/.test(f))).toEqual([]);
  });
});

describe.skipIf(!built)('the first screens of /new, /records and /restore, in the built site (dist/)', () => {
  const html = built ? fs.readFileSync(path.join(DIST, 'index.html'), 'utf8') : '';
  const entry = [...html.matchAll(/<script type="module"[^>]*src="\/([^"]+)"/g)].map((m) => m[1]);
  const preloaded = [...html.matchAll(/rel="modulepreload"[^>]*href="\/([^"]+)"/g)].map((m) => m[1]);
  const text = (files: string[]) => files.map((f) => fs.readFileSync(path.join(DIST, f), 'utf8'));
  const data = built
    ? (JSON.parse(/<script type="application\/json" id="vc-preload">(.*?)<\/script>/s.exec(html)?.[1] ?? '{}') as {
        routes: Record<string, string[]>;
        langs: Record<string, { pack: string[]; app: string[] }>;
      })
    : { routes: {}, langs: {} };
  const gz = (files: string[]) => text(files).reduce((n, s) => n + gzipSync(s).length, 0);
  const chunk = (re: RegExp) => fs.readdirSync(path.join(DIST, 'assets')).filter((f) => re.test(f));

  it('shows "Loading" in the visitor’s language, and keeps the plain summary for readers without JavaScript', () => {
    const tag = /<script async fetchpriority="high" src="\/(assets\/first-paint-[0-9a-f]{8}\.js)"><\/script>/.exec(
      html,
    );
    expect(tag).not.toBeNull();
    expect(fs.existsSync(path.join(DIST, tag![1]))).toBe(true);
    // Early in the head and `async`, so it is fetched first and never holds up the first paint; the
    // charset stays within the first 1024 bytes, and the data block it reads comes before it.
    expect(html.indexOf('<meta charset')).toBeLessThan(1024);
    expect(html.indexOf('id="vc-preload"')).toBeGreaterThan(html.indexOf('<meta charset'));
    expect(html.indexOf('id="vc-preload"')).toBeLessThan(html.indexOf(tag![0]));
    expect(html.indexOf(tag![0])).toBeLessThan(html.indexOf('</head>'));
    const root = /<div id="root">([\s\S]*)<\/div>\s*<\/body>/.exec(html)?.[1] ?? '';
    expect(root).toMatch(/^<main class="static-summary">/);
    expect(root).toMatch(/data-loading-shell/);
    for (const l of ['en', 'ja', 'es', 'de', 'fr']) expect(root, l).toMatch(new RegExp(`<p lang="${l}">[^<]+…</p>`));
    // The shell shows from the first paint with no script; a reader without JavaScript gets the
    // summary (noscript rule), and so does anyone whose app has not drawn after 30 s (CSS timers).
    expect(html).toMatch(
      /<noscript>\s*<style>[^<]*\.static-summary\s*\{[^}]*opacity:\s*1[^}]*\}[^<]*\.boot-shell\s*\{\s*display:\s*none/,
    );
    expect(html).toMatch(/\.static-summary\s*\{[^}]*animation:\s*boot-summary 0\.01s 30s forwards/);
    // Hidden from screen readers too while the loading screen shows; visible again without JavaScript and after 30 s.
    expect(html).toMatch(/\.static-summary\s*\{[^}]*visibility:\s*hidden[^}]*animation:\s*boot-summary/);
    expect(html).toMatch(/@keyframes boot-summary\s*\{[^]*?to\s*\{[^}]*visibility:\s*visible/);
    expect(html).toMatch(/<noscript>\s*<style>[^<]*\.static-summary\s*\{[^}]*visibility:\s*visible/);
    expect(html).toMatch(/\.boot-shell\s*\{[^}]*animation:\s*boot-shell 0\.01s 30s forwards/);
    // No inline script (the Content-Security-Policy allows none): only data blocks.
    const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>/g)].map((m) => m[0]);
    expect(inline.filter((t) => !/type="application\/(ld\+)?json"/.test(t))).toEqual([]);
  });

  it('lists the files of each of the three screens, and of each language’s words, for the page to ask for', () => {
    expect(Object.keys(data.routes).sort()).toEqual(['/new', '/records', '/restore']);
    const already = new Set([...entry, ...preloaded]);
    for (const [route, files] of Object.entries(data.routes)) {
      expect(files.length, route).toBeGreaterThan(20);
      for (const f of files) {
        expect(fs.existsSync(path.join(DIST, f)), `${route}: ${f}`).toBe(true);
        expect(already.has(f), `${route}: ${f} is already preloaded by the page`).toBe(false);
      }
    }
    expect(data.routes['/new'].some((f) => /^assets\/LogFlow-/.test(f))).toBe(true);
    expect(data.routes['/records'].some((f) => /^assets\/AppHome-/.test(f))).toBe(true);
    expect(data.routes['/restore'].some((f) => /^assets\/RestorePage-/.test(f))).toBe(true);
    expect(Object.keys(data.langs).sort()).toEqual(['de', 'es', 'fr', 'ja']);
    for (const [l, w] of Object.entries(data.langs)) {
      expect(w.pack.length, l).toBeGreaterThan(0);
      expect(w.app.length, l).toBeGreaterThan(0);
      for (const f of [...w.pack, ...w.app]) expect(fs.existsSync(path.join(DIST, f)), `${l}: ${f}`).toBe(true);
    }
  });

  it('none of the three screens loads Midnight’s WebAssembly or compiled contract before it draws', () => {
    // The lab-result signing code calls the attest circuit; it is fetched where a result is signed
    // or read (lab-result.ts, lab-numbers.ts), so the 1.4 MB module no longer sits in front of
    // "Your records" (a chunk that awaits WebAssembly delays everything that imports it).
    for (const [route, files] of Object.entries(data.routes)) {
      // By name too: a file can name a WebAssembly chunk it loads later (vite's dependency list)
      // without waiting for it; what matters is that none of the files themselves is one.
      expect(
        files.filter((f) => /midnight_|\.wasm|^assets\/(wasm|contract|witness)-/.test(f)),
        route,
      ).toEqual([]);
      for (const [i, src] of text(files).entries()) expect(src, `${route}: ${files[i]}`).not.toMatch(/\.wasm\b/);
    }
  });

  it('the lab report step and the batch form are not part of the first screen of /new', () => {
    const logFlow = data.routes['/new'].filter((f) => /^assets\/LogFlow-/.test(f));
    expect(logFlow).toHaveLength(1);
    const first = closure([...entry, ...preloaded, ...data.routes['/new']]);
    for (const late of [/^assets\/Step2PairDna-/, /^assets\/BatchFlow-/, /^assets\/proxy-/])
      expect(
        first.filter((f) => late.test(f)),
        String(late),
      ).toEqual([]);
    // They exist as chunks of their own, fetched after the first screen (LogFlow.tsx).
    expect(chunk(/^Step2PairDna-.*\.js$/).length).toBeGreaterThan(0);
    expect(chunk(/^BatchFlow-.*\.js$/)).toHaveLength(1);
  });

  it('the first screens’ scripts stay small (gzip, as served, with the page’s own files)', () => {
    // 19 Dec 2026, gzip: the page's own files and the route's, with the app's frame: /new 710 KB (it
    // was about 780 before the lab report step and the batch form left it), /records 795, /restore
    // 678. These are the limits, a few percent above. A limit only goes down.
    const NEW_MAX = 730;
    const RECORDS_MAX = 820;
    const RESTORE_MAX = 700;
    const size = (route: string) => gz(closure([...entry, ...preloaded, ...data.routes[route]]));
    expect(size('/new')).toBeLessThan(NEW_MAX * 1024);
    expect(size('/records')).toBeLessThan(RECORDS_MAX * 1024);
    expect(size('/restore')).toBeLessThan(RESTORE_MAX * 1024);
  });
});
