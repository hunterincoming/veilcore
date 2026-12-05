// Mainnet mode for veilcore.org: what the site says about the network comes from the
// build mode, and a mainnet build cannot happen before the main contract exists.
//
//   - the pins are read from api/src/deploy-guard.ts and agree with what that module exports;
//   - deploy:mainnet's registry check accepts only a registry anchoring on mainnet at the pin;
//   - the mainnet strings leave no test-network wording anywhere in the English strings;
//   - `vite build --mode mainnet` fails, in plain words, without a pinned address;
//   - with a made-up 64-hex address it builds, and the public and app pages, driven in
//     headless Chromium, say "main network" and never "test network", "preprod" or "Preview";
//   - a preprod build still says "test network" exactly as before;
//   - the maintenance-key wording says "decided" only when docs/maintenance-policy.md's
//     status line says APPROVED, and the claims contract's lack of a key only once pinned;
//   - deploy:prod refuses once the registry anchors on mainnet;
//   - on the mainnet site a Preview-anchored record still shows as Preview, with its warning,
//     though the registry no longer sets priorPossession for it.
//
// The builds go to temporary folders; bboard-ui/dist is not touched. The browser part is
// skipped when Chromium is missing. Run: npx vitest run --maxWorkers=1 src/site-mainnet.test.ts
// SPDX-License-Identifier: Apache-2.0

import type { MainnetFlags } from './i18n/mainnet-overlay';
import { AGREEMENT_FEATURES, REQUIRED_FEATURES } from '../../scripts/registry-features.mjs';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { readMainnetPins, normaliseAddress } from '../../scripts/mainnet-pins.mjs';
import { checkDescriptor } from '../../scripts/site-mainnet-preflight.mjs';
import { checkTestSiteAllowed } from '../../scripts/site-prod-preflight.mjs';
import { readPolicyStatus } from '../../scripts/maintenance-policy.mjs';
import { en } from './i18n/en';
import { DATED_POSTS, mainnetStrings } from './i18n/en-mainnet';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const UI = path.resolve(HERE, '..');
const API = 'https://veilcore-api-production.up.railway.app';

/** Wording a mainnet page must not carry. */
const TEST_WORDING = /test[ -]network|preprod|\bpreview\b|test server|test registry|test version/i;

const DUMMY = 'ab'.repeat(32);
/** A copy's operator (config/operator.ts), made up. */
const SELF_OPERATOR = {
  VITE_OPERATOR_NAME: 'Example Breed Registry',
  VITE_OPERATOR_EMAIL: 'help@registry.example.org',
  VITE_OPERATOR_PRIVACY_URL: 'https://registry.example.org/privacy',
  VITE_OPERATOR_TERMS_URL: 'https://registry.example.org/terms',
};
const DUMMY_CLAIMS = 'cd'.repeat(32);
const guardText = (main: string, claims: string) =>
  `export const MAINNET_VEILCORE_ADDRESS = '${main}';\nexport const MAINNET_CLAIMS_ADDRESS = '${claims}';\n`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vc-site-mainnet-'));
const guardFile = (name: string, main: string, claims: string) => {
  const f = path.join(tmp, `${name}.ts`);
  fs.writeFileSync(f, guardText(main, claims));
  return f;
};

// The build runs as it does on deploy day: none of vitest's own environment (NODE_ENV=test
// makes Vite produce a development bundle that does not run in a browser), and none of
// the VITE_ values vitest.config.ts sets for unit tests: a build reads its .env file.
const cleanEnv = () =>
  Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(VITEST|VITE_|NODE_ENV$|TEST$|MODE$)/.test(k)));

const build = (mode: string, outDir: string, env: Record<string, string>) =>
  spawnSync('npx', ['vite', 'build', '--mode', mode, '--outDir', outDir, '--emptyOutDir', '--logLevel', 'error'], {
    cwd: UI,
    env: { ...cleanEnv(), NODE_ENV: 'production', ...env },
    encoding: 'utf8',
    timeout: 300_000,
  });

afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

describe('the pins', () => {
  it('are read from deploy-guard.ts and match what the module exports', async () => {
    const guard = await import('../../api/src/deploy-guard');
    const source = fs.readFileSync(path.resolve(UI, '../api/src/deploy-guard.ts'), 'utf8');
    const read = readMainnetPins(source);
    if (guard.MAINNET_VEILCORE_ADDRESS === '') {
      expect(read.ok).toBe(false);
      expect(!read.ok && read.problem).toMatch(/not pinned yet/);
    } else {
      expect(read).toEqual({
        ok: true,
        veilcore: normaliseAddress(guard.MAINNET_VEILCORE_ADDRESS),
        claims: guard.MAINNET_CLAIMS_ADDRESS ? normaliseAddress(guard.MAINNET_CLAIMS_ADDRESS) : '',
      });
    }
  });

  it('refuses an empty or malformed main address, accepts 0x and capitals', () => {
    expect(readMainnetPins(guardText('', ''))).toMatchObject({ ok: false });
    expect(readMainnetPins(guardText('1234', ''))).toMatchObject({ ok: false });
    expect(readMainnetPins(guardText(DUMMY, 'nope'))).toMatchObject({ ok: false });
    expect(readMainnetPins('nothing here')).toMatchObject({ ok: false });
    expect(readMainnetPins(guardText(`0x${DUMMY.toUpperCase()}`, ''))).toEqual({
      ok: true,
      veilcore: DUMMY,
      claims: '',
    });
    expect(readMainnetPins(guardText(DUMMY, DUMMY_CLAIMS))).toEqual({
      ok: true,
      veilcore: DUMMY,
      claims: DUMMY_CLAIMS,
    });
  });
});

describe("deploy:mainnet's registry check", () => {
  const at = (network: string, contractAddress: string) => ({
    anchors: [{ chain: 'midnight', network, contractAddress }],
  });
  it('accepts only mainnet at the pinned contract', () => {
    expect(checkDescriptor(at('mainnet', DUMMY), DUMMY)).toEqual({ ok: true });
    expect(checkDescriptor(at('mainnet', `0x${DUMMY.toUpperCase()}`), DUMMY)).toEqual({ ok: true });
    expect(checkDescriptor(at('preview', DUMMY), DUMMY)).toMatchObject({ ok: false });
    expect(checkDescriptor(at('mainnet', DUMMY_CLAIMS), DUMMY)).toMatchObject({ ok: false });
    expect(checkDescriptor({ anchors: [] }, DUMMY)).toMatchObject({ ok: false });
    expect(checkDescriptor(null, DUMMY)).toMatchObject({ ok: false });
    const preview = checkDescriptor(at('preview', 'f75d42dc'.padEnd(64, '0')), DUMMY);
    expect(!preview.ok && preview.problem).toMatch(/does not anchor on mainnet yet \(it says: preview\)/);
  });
});

describe("deploy:prod's registry check", () => {
  it('refuses once the registry anchors on mainnet, and says to use deploy:mainnet', () => {
    const at = (network: string) => ({ anchors: [{ chain: 'midnight', network, contractAddress: DUMMY }] });
    expect(checkTestSiteAllowed(at('preview'))).toEqual({ ok: true });
    expect(checkTestSiteAllowed(at('preprod'))).toEqual({ ok: true });
    expect(checkTestSiteAllowed({ anchors: [] })).toEqual({ ok: true });
    // B5 review: a descriptor that cannot say, or a capitalised network name, must not pass.
    expect(checkTestSiteAllowed({}).ok).toBe(false);
    expect(checkTestSiteAllowed({ anchors: 'mainnet' }).ok).toBe(false);
    expect(checkTestSiteAllowed({ anchors: [{ network: 'Mainnet' }] }).ok).toBe(false);
    expect(checkTestSiteAllowed({ anchors: [{ network: ' MAINNET ' }] }).ok).toBe(false);
    const refused = checkTestSiteAllowed(at('mainnet'));
    expect(refused).toMatchObject({ ok: false });
    expect(!refused.ok && refused.problem).toMatch(/Use npm run deploy:mainnet instead/);
  });

  // The script itself, as npm run deploy:prod runs it, against a stand-in registry.
  const runAgainst = async (descriptor: unknown, status = 200) => {
    const server = http.createServer((req, res) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      // Since round 6 (CONTRACT.md #35) deploy:prod also reads /health for the features it needs.
      res.end(
        req.url === '/.well-known/veilcore-registry'
          ? JSON.stringify(descriptor)
          : req.url === '/health'
            ? JSON.stringify({ ok: true, features: Object.keys(REQUIRED_FEATURES) })
            : '{}',
      );
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    const api = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const { spawn } = await import('node:child_process');
    const out = await new Promise<{ code: number | null; text: string }>((resolve) => {
      const p = spawn(process.execPath, [path.resolve(UI, '../scripts/site-prod-preflight.mjs')], {
        env: { ...cleanEnv(), VITE_API_BASE: api },
      });
      let text = '';
      p.stdout.on('data', (d) => (text += d));
      p.stderr.on('data', (d) => (text += d));
      p.on('close', (code) => resolve({ code, text }));
    });
    server.close();
    return out;
  };

  it('the script stops deploy:prod against a mainnet registry and lets it run against Preview', async () => {
    const mainnet = await runAgainst({ anchors: [{ chain: 'midnight', network: 'mainnet', contractAddress: DUMMY }] });
    expect(mainnet.code).toBe(1);
    expect(mainnet.text).toMatch(/NOT DEPLOYED\. The registry anchors on mainnet now/);
    expect(mainnet.text).toMatch(/Use npm run deploy:mainnet instead/);
    const preview = await runAgainst({ anchors: [{ chain: 'midnight', network: 'preview', contractAddress: DUMMY }] });
    expect(preview.code, preview.text).toBe(0);
    const down = await runAgainst({}, 500);
    expect(down.code).toBe(1);
    expect(down.text).toMatch(/Could not read the registry/);
  }, 30_000);

  it('deploy:prod itself is retired: it deploys nothing and points to deploy:mainnet', async () => {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(UI, '../package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts['deploy:prod']).toBe('node scripts/deploy-prod-retired.mjs');
    const { spawnSync } = await import('node:child_process');
    const r = spawnSync(process.execPath, [path.resolve(UI, '../scripts/deploy-prod-retired.mjs')], {
      env: cleanEnv(),
      encoding: 'utf8',
    });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/NOT DEPLOYED\. npm run deploy:prod is retired/);
    expect(r.stderr).toMatch(/Use npm run deploy:mainnet instead/);
  });
});

describe('the maintenance policy status', () => {
  it('is read from the policy itself, which says PROPOSED today or APPROVED', () => {
    const now = readPolicyStatus();
    expect(now.ok, !now.ok ? now.problem : '').toBe(true);
    const policy = fs.readFileSync(path.resolve(UI, '../docs/maintenance-policy.md'), 'utf8');
    expect(now.ok && now.approved).toBe(/^\*\*Status: APPROVED/m.test(policy));
  });
  it('accepts only PROPOSED or APPROVED, on exactly one status line', () => {
    expect(readPolicyStatus('# P\n\n**Status: PROPOSED, 3 October 2026.**\n')).toMatchObject({
      ok: true,
      approved: false,
    });
    expect(readPolicyStatus('# P\n\n**Status: APPROVED, 9 October 2026.**\n')).toMatchObject({
      ok: true,
      approved: true,
    });
    expect(readPolicyStatus('# P\n\n**Status: DRAFT**\n')).toMatchObject({ ok: false });
    expect(readPolicyStatus('# P\n\nNo status here.\n')).toMatchObject({ ok: false });
    expect(readPolicyStatus('**Status: APPROVED**\n**Status: PROPOSED**\n')).toMatchObject({ ok: false });
    expect(readPolicyStatus('**Status: approved**\n')).toMatchObject({ ok: false });
  });
});

/** The English strings with the mainnet overlay, minus the dated posts (history: they name preprod). */
const mergedNow = (claimsOnMainnet: boolean, policyApproved: boolean) => {
  const merged: Record<string, string> = { ...en, ...mainnetStrings({ claimsOnMainnet, policyApproved }) };
  for (const k of DATED_POSTS) delete merged[k];
  return merged;
};

describe('the mainnet strings', () => {
  for (const claims of [true, false]) {
    for (const approved of [true, false]) {
      it(`leave no test-network wording in English outside the dated posts (claims ${claims ? 'pinned' : 'not pinned'}, policy ${approved ? 'approved' : 'proposed'})`, () => {
        const overlay = mainnetStrings({ claimsOnMainnet: claims, policyApproved: approved });
        for (const k of Object.keys(overlay)) expect(Object.prototype.hasOwnProperty.call(en, k), k).toBe(true);
        const left = Object.entries(mergedNow(claims, approved)).filter(([, v]) => TEST_WORDING.test(v));
        expect(left).toEqual([]);
      });
    }
  }
  it('keep the dated posts on the network they ran on', () => {
    const overlay = mainnetStrings({ claimsOnMainnet: true, policyApproved: true });
    for (const k of DATED_POSTS) expect(`${en[k]} ${overlay[k] ?? ''}`, k).toMatch(/test network/);
    expect(overlay['m.post0.text']).toMatch(/on Midnight's preprod test network/);
    expect(overlay['m.post2.text']).toMatch(/to Midnight's preprod test network/);
  });
  it('say the claims contract is not on the main network until it is pinned', () => {
    const s = (claimsOnMainnet: boolean) => mainnetStrings({ claimsOnMainnet, policyApproved: false });
    expect(s(false)['m.claims.status']).toMatch(/isn't on Midnight's main network yet/);
    expect(s(true)['m.claims.status']).toMatch(/on Midnight's main network/);
    expect(s(true)['m.claims.status']).not.toMatch(/isn't on Midnight's main network/);
  });
  it('call the maintenance policy decided only when it is approved; the claims contract has no key only once pinned', () => {
    const key = (claimsOnMainnet: boolean, policyApproved: boolean) => {
      const o = mainnetStrings({ claimsOnMainnet, policyApproved });
      return `${o['m.status.keyText']} | ${o['m.status.keyLink']}`;
    };
    for (const claims of [true, false]) {
      expect(key(claims, false)).toMatch(/A policy for using it is proposed, not decided\..*Read the proposed policy/);
      expect(key(claims, false)).not.toMatch(/approved/i);
      expect(key(claims, true)).toMatch(
        /Every use is announced publicly, under a written maintenance policy\..*Read the maintenance policy/,
      );
      expect(key(claims, true)).not.toMatch(/proposed/i);
    }
    expect(key(true, false)).toMatch(/The claims contract has no maintenance key/);
    expect(key(false, true)).not.toMatch(/claims contract/i);
  });
  it('never call the site a demo: records sealed on the mainnet site are real', () => {
    for (const claims of [true, false])
      for (const policy of [true, false]) {
        const o = mainnetStrings({ claimsOnMainnet: claims, policyApproved: policy });
        for (const [k, v] of Object.entries(o)) expect(v.match(/\bdemos?\b/i)?.[0], k).toBeUndefined();
      }
  });
  // Blueprint section 4: no cadence on a mainnet page until the scheduled anchoring job has run on
  // mainnet (config/copy.ts SCHEDULED_ANCHORING_RUN_ON_MAINNET). It has (8 Nov 2026, batch
  // B-20261108-0AF6), so pages say "automatically"; none says "by hand" or names an interval.
  it('since the scheduled job has run on mainnet: anchored automatically, never by hand, no interval, in any language or build', async () => {
    const { LANGUAGES } = await import('./i18n/catalogs');
    const { SCHEDULED_ANCHORING_RUN_ON_MAINNET } = await import('./config/copy');
    const { withoutCadence } = await import('./i18n/mainnet-overlay');
    expect(SCHEDULED_ANCHORING_RUN_ON_MAINNET).toBe(true);
    const NOT_SO =
      /by hand|hourly|every hour|von Hand|stündlich|a mano|cada hora|à la main|toutes les heures|手作業|毎時/i;
    const ABOUT_BATCHES = /batch|anchor|Stapel|verank|lote|ancl|\blots?\b|ancr|バッチ|アンカー/i;
    // True as written: the first batches were anchored by hand (11 Oct); "checking by hand" is
    // about checking; and the test-site column is about the test network.
    const HISTORY = ['m.postB.text', 'm.tech.check.t', 'm.tech.lede', 'm.live.stamp.test'];
    const hits: string[] = [];
    for (const claimsOnMainnet of [true, false])
      for (const chainSends of [true, false])
        for (const agreementsLive of [true, false]) {
          const flags = { claimsOnMainnet, policyApproved: true, chainReads: true, chainSends, agreementsLive };
          const pages: [string, Record<string, string | undefined>][] = [
            ['en', { ...en, ...mainnetStrings(flags) }],
            ...Object.entries(LANGUAGES)
              .filter(([, p]) => p.mainnet)
              .map(([l, p]): [string, Record<string, string | undefined>] => [
                l,
                { ...p.strings, ...p.mainnet!(flags) },
              ]),
          ];
          for (const [l, page] of pages)
            for (const [k, v] of Object.entries(page))
              if (v && !HISTORY.includes(k))
                for (const sen of v.split(/(?<=[.;。])\s*/))
                  if (NOT_SO.test(sen) && ABOUT_BATCHES.test(sen)) hits.push(`${l} ${k}: ${sen}`);
        }
    expect(hits).toEqual([]);
    // The texts that are not i18n strings follow the same rule: the summary shown before the
    // script runs (vite.config.ts) and llms.txt (findable.ts). Read as source, so every build's
    // summary and both license states are covered.
    const { llmsTxt } = await import('../findable');
    const flagsAll = (v: boolean) => ({
      agreementsLive: v,
      royaltiesRunOnMainnet: v,
      labSigningRunOnMainnet: v,
      deviceOnlyRunOnMainnet: v,
      deviceOnlyClaimsRunOnMainnet: v,
      documentChainRunOnMainnet: v,
      handOnRunOnMainnet: v,
      twoDistinctRunOnMainnet: v,
      twoUnchangedRunOnMainnet: v,
    });
    const off = flagsAll(false);
    const on = flagsAll(true);
    const statics: [string, string][] = [
      ['vite.config.ts', fs.readFileSync(path.join(UI, 'vite.config.ts'), 'utf8')],
      ['findable.ts', fs.readFileSync(path.join(UI, 'findable.ts'), 'utf8')],
      ['llms.txt', llmsTxt(off)],
      ['llms.txt (licenses on)', llmsTxt(on)],
    ];
    const staticHits = statics.flatMap(([name, text]) =>
      text
        .split(/\n|(?<=[.;])\s+/)
        .filter((sen) => NOT_SO.test(sen) && ABOUT_BATCHES.test(sen))
        .map((sen) => `${name}: ${sen.trim()}`),
    );
    expect(staticHits).toEqual([]);
    expect(llmsTxt(on)).toMatch(/batches of proof codes are anchored automatically\./);
    expect(statics[0][1]).toMatch(/batches dated on Midnight automatically;/);
    // With the sponsor live (veilcore.org), the cadence the job has shown is said, as written.
    const o = mainnetStrings({ claimsOnMainnet: true, policyApproved: true, chainSends: true });
    expect(o['m.hero.status']).toMatch(/batches that are anchored there automatically/);
    expect(o['m.live.stamp.main']).toMatch(/^Yes\. Batches are dated automatically/);
    // Before the switch, no cadence; after it, "automatically" stays.
    const auto = { 'm.hero.status': 'they go into batches that are anchored there automatically.' };
    expect(withoutCadence(auto, true)).toEqual(auto);
    expect(withoutCadence(auto, false)['m.hero.status']).toBe('they go into batches that are dated there.');
  });

  // Batches have been anchored by the sponsor's scheduled job since 8 Nov 2026 (hourly). "By hand"
  // anchoring wording must not come back anywhere: not in the mainnet overlays as written (before
  // any swap), and not in the record app's own strings, in any of the five languages. The app's
  // home screen said "(by hand for now)" until 27 Nov. Only the dated history post (the first
  // batches were anchored by hand, 11 Oct) and "checking by hand" may say it.
  it('no "by hand" anchoring wording comes back, in the overlays as written or the app, in any language', async () => {
    const NOT_SO = /by hand|von Hand|a mano|à la main|手作業|手動/i;
    const ABOUT_BATCHES = /batch|anchor|Stapel|verank|lote|ancl|\blots?\b|ancr|バッチ|アンカー/i;
    const sentences = (v: string) => v.split(/(?<=[.;。])\s*|\n/);
    // The overlays and their swaps, read as source: a sentence a build never shows still counts.
    const overlays = ['en-mainnet.ts', 'de-mainnet.ts', 'es-mainnet.ts', 'fr-mainnet.ts', 'mainnet-overlay.ts'];
    const hits: string[] = [];
    for (const f of overlays) {
      const text = fs.readFileSync(path.join(HERE, 'i18n', f), 'utf8').replace(/^\s*(\/\/|\*|\/\*\*).*$/gm, '');
      for (const sen of sentences(text))
        if (NOT_SO.test(sen) && ABOUT_BATCHES.test(sen)) hits.push(`${f}: ${sen.trim()}`);
    }
    // Japanese keeps its overlay in ja.ts; the history post and "checking by hand" are allowed.
    const ja = fs.readFileSync(path.join(HERE, 'i18n', 'ja.ts'), 'utf8');
    const jaOverlay = ja.slice(ja.indexOf('jaMainnet'));
    for (const sen of sentences(jaOverlay))
      if (NOT_SO.test(sen) && ABOUT_BATCHES.test(sen)) hits.push(`ja.ts: ${sen.trim()}`);
    // The record app, every string, every language.
    const apps: [string, Record<string, string>][] = [
      ['en', (await import('./i18n/app/en')).appEn],
      ['de', (await import('./i18n/app/de')).appDe],
      ['es', (await import('./i18n/app/es')).appEs],
      ['fr', (await import('./i18n/app/fr')).appFr],
      ['ja', (await import('./i18n/app/ja')).appJa],
    ];
    for (const [l, strings] of apps)
      for (const [k, v] of Object.entries(strings))
        for (const sen of sentences(v))
          if (NOT_SO.test(sen) && ABOUT_BATCHES.test(sen)) hits.push(`app ${l} ${k}: ${sen}`);
    expect(hits).toEqual([]);
    // And the app's home line says when the public date comes, in each language.
    const home = Object.fromEntries(apps.map(([l, a]) => [l, a['app.home.aboutThreeMinutesBatch']]));
    expect(home.en).toMatch(/its batch is dated on Midnight, automatically/);
    for (const [l, v] of Object.entries(home)) expect(v, l).toMatch(/Midnight/);
  });
  it('every language veilcore.org offers sets every mainnet sentence the English does, for every build', async () => {
    const { LANGUAGES } = await import('./i18n/catalogs');
    const { MAINNET_DRAFTS } = await import('./config/languages');
    for (const lang of MAINNET_DRAFTS) {
      const own = LANGUAGES[lang].mainnet;
      expect(typeof own, lang).toBe('function');
      for (const claimsOnMainnet of [true, false])
        for (const policyApproved of [true, false])
          for (const chainReads of [true, false])
            for (const chainSends of [true, false]) {
              const flags = { claimsOnMainnet, policyApproved, chainReads, chainSends };
              const theirs = own!(flags);
              const missing = Object.keys(mainnetStrings(flags)).filter(
                (k) => !(DATED_POSTS as readonly string[]).includes(k) && !theirs[k as keyof typeof theirs],
              );
              expect(missing, `${lang} ${JSON.stringify(flags)}`).toEqual([]);
              if (chainSends)
                expect(
                  Object.entries(theirs).filter(([, v]) => /von Hand|a mano|à la main|手作業/.test(v ?? '')),
                  `${lang} still says by hand`,
                ).toEqual([]);
            }
    }
  });

  it('with the mainnet sponsor live: anchored automatically, the fee paid by VeilCore, no "by hand" or "can\'t do it yet" left, in English and Japanese', async () => {
    const { jaMainnet } = await import('./i18n/ja');
    for (const claims of [true, false])
      for (const reads of [true, false]) {
        const flags = { claimsOnMainnet: claims, policyApproved: true, chainReads: reads, chainSends: true };
        const o = mainnetStrings(flags);
        for (const k of Object.keys(o)) expect(Object.prototype.hasOwnProperty.call(en, k), k).toBe(true);
        const all = Object.entries(o).filter(([k]) => !(DATED_POSTS as readonly string[]).includes(k));
        expect(all.filter(([, v]) => /by hand|can't do it yet|aren't dated|not yet dated/.test(v))).toEqual([]);
        for (const k of ['m.hero.status', 'm.stat2.s', 'm.privacy.test.text'] as const)
          expect(o[k], k).toMatch(/anchored (on Midnight's main network|there) automatically/);
        const ja = jaMainnet(flags);
        expect(
          Object.values(ja).filter((v) => /手作業|まだ使えません|日付が付きません|まだ日付は付きません/.test(v)),
        ).toEqual([]);
        for (const k of ['m.hero.status', 'm.stat2.s', 'm.live.stamp.main', 'm.live.dna.main'] as const)
          expect(ja[k], k).toMatch(/[ぁ-んァ-ン一-龯]/);
      }
  });

  it('with licenses switched on (AGREEMENTS_LIVE), no language still calls licenses or lab agreements simulated or practice', async () => {
    const { LANGUAGES } = await import('./i18n/catalogs');
    const { MAINNET_DRAFTS } = await import('./config/languages');
    const PRACTICE =
      /simulat|practice only|simuliert|nur zum Üben|simulad|solo de práctica|simulé|qu[’']un exercice|シミュレーション|練習用/i;
    const LICENSE_KEYS = ['m.hero.status', 'm.get.2b', 'm.demo.lede', 'm.for.3p'] as const;
    for (const claimsOnMainnet of [true, false])
      for (const chainReads of [true, false]) {
        const base = { claimsOnMainnet, policyApproved: true, chainReads, chainSends: true };
        const builds: [
          string,
          (f: typeof base & { agreementsLive?: boolean }) => Record<string, string | undefined>,
        ][] = [['en', mainnetStrings], ...MAINNET_DRAFTS.map((l) => [l, LANGUAGES[l].mainnet!] as [string, never])];
        for (const [lang, build] of builds) {
          const before = build(base);
          const live = build({ ...base, agreementsLive: true });
          for (const k of LICENSE_KEYS) {
            expect(before[k], `${lang} ${k} says practice before the switch`).toMatch(PRACTICE);
            expect(live[k], `${lang} ${k} after the switch`).not.toMatch(PRACTICE);
          }
          // Only those sentences change; every other one is the same.
          const changed = Object.keys(live).filter((k) => live[k] !== before[k]);
          expect(changed.sort(), lang).toEqual([...LICENSE_KEYS].sort());
          // Without the sponsor, licenses can't be live: nothing changes.
          const noSends = { ...base, chainSends: false };
          expect(build({ ...noSends, agreementsLive: true }), lang).toEqual(build(noSends));
        }
      }
  });

  it('with "prove a fact" on the site, every language says so, and says use a computer; only that sentence changes', async () => {
    const { LANGUAGES } = await import('./i18n/catalogs');
    const { MAINNET_DRAFTS } = await import('./config/languages');
    const NOT_HERE =
      /isn't on this website|aren't on this website yet\.$|noch nicht\.$|todavía no está en este sitio|pas encore sur ce site\.$|組み込まれていません/i;
    const COMPUTER = /computer|Computer|computadora|ordinateur|パソコン/;
    const builds: [string, (f: MainnetFlags) => Record<string, string | undefined>][] = [
      ['en', mainnetStrings],
      ...MAINNET_DRAFTS.map((l) => [l, LANGUAGES[l].mainnet!] as [string, never]),
    ];
    for (const chainReads of [true, false])
      for (const agreementsLive of [true, false]) {
        const base = { claimsOnMainnet: true, policyApproved: true, chainReads, chainSends: true, agreementsLive };
        for (const [lang, build] of builds) {
          const before = build(base);
          const on = build({ ...base, claimsOnSite: true });
          expect(before['m.claims.status'], lang).toMatch(NOT_HERE);
          expect(on['m.claims.status'], lang).toMatch(COMPUTER);
          expect(
            Object.keys(on).filter((k) => on[k] !== before[k]),
            lang,
          ).toEqual(['m.claims.status']);
          // Without the sponsor, or with no pinned claims contract, nothing changes.
          expect(build({ ...base, chainSends: false, claimsOnSite: true }), lang).toEqual(
            build({ ...base, chainSends: false }),
          );
          expect(build({ ...base, claimsOnMainnet: false, claimsOnSite: true }), lang).toEqual(
            build({ ...base, claimsOnMainnet: false }),
          );
        }
      }
  });

  it("with the mainnet sponsor live, the app's send screens (prove, DNA date, key stamp) never say test network, in every language", async () => {
    const { APP_SENDS, SEND_SCREEN_KEYS, withSends } = await import('./i18n/app/sends');
    const { appEn } = await import('./i18n/app/en');
    const TEST_WORDS =
      /test network|test site|practice|Testnetz|Testseite|Üben|red de pruebas|sitio de pruebas|práctica|réseau de test|site de test|entraîner|テストネットワーク|テストサイト|練習/i;
    for (const lang of ['en', 'ja', 'de', 'es', 'fr'] as const) {
      const words = APP_SENDS[lang];
      expect(Object.keys(words).sort(), lang).toEqual([...SEND_SCREEN_KEYS].sort());
      for (const k of SEND_SCREEN_KEYS) {
        expect(Object.prototype.hasOwnProperty.call(appEn, k), `${k} is an app key`).toBe(true);
        expect(words[k], `${lang} ${k}`).not.toMatch(TEST_WORDS);
        // The same placeholders and markup as the sentence it replaces.
        const marks = (x: string) => (x.match(/\{\w+\}|<\/?b>/g) ?? []).sort();
        expect(marks(words[k]), `${lang} ${k}`).toEqual(marks((appEn as Record<string, string>)[k]));
      }
      // Without the sponsor (the test site, or veilcore.org before it), nothing changes.
      expect(withSends(appEn, lang, false)).toBe(appEn);
    }
    expect(withSends(appEn, 'en', true)['app.prove.fewMinutes']).toBe('It can take a few minutes.');
  });
});

// ------------------------------------------------------------------ builds and browser

describe('builds', () => {
  const mainDist = path.join(tmp, 'dist-mainnet');
  const preDist = path.join(tmp, 'dist-preprod');

  it('a mainnet build without a pinned address fails, saying why', () => {
    const r = build('mainnet', path.join(tmp, 'dist-refused'), {
      VEILCORE_TEST_DEPLOY_GUARD: guardFile('empty', '', ''),
      VITE_API_BASE: API,
    });
    expect(r.status).not.toBe(0);
    expect(`${r.stdout}${r.stderr}`).toMatch(
      /The mainnet website was not built\. The main contract address is not pinned yet/,
    );
    expect(fs.existsSync(path.join(tmp, 'dist-refused', 'index.html'))).toBe(false);
  }, 300_000);

  it('a mainnet build without the registry address fails, saying why', () => {
    const r = build('mainnet', path.join(tmp, 'dist-refused2'), {
      VEILCORE_TEST_DEPLOY_GUARD: guardFile('dummy0', DUMMY, ''),
      VITE_API_BASE: '',
    });
    expect(r.status).not.toBe(0);
    expect(`${r.stdout}${r.stderr}`).toMatch(/VITE_API_BASE \(the registry address\) is not set/);
  }, 300_000);

  it('a mainnet build with the test-network transaction flag still set fails, saying why', () => {
    const r = build('mainnet', path.join(tmp, 'dist-refused3'), {
      VEILCORE_TEST_DEPLOY_GUARD: guardFile('dummy3', DUMMY, DUMMY_CLAIMS),
      VITE_API_BASE: API,
      VITE_REAL_CHAIN: '1',
      VITE_SPONSOR_URL: 'https://sponsor.example.org',
    });
    expect(r.status).not.toBe(0);
    expect(`${r.stdout}${r.stderr}`).toMatch(/VITE_REAL_CHAIN=1 is set without the mainnet sponsor's settings/);
    expect(fs.existsSync(path.join(tmp, 'dist-refused3', 'index.html'))).toBe(false);
  }, 300_000);

  it("a copy run with its own registry points its links at itself, and veilcore.org's build can't be pointed elsewhere (docs/SELF-HOSTING.md)", () => {
    const own = 'https://registry.example.org';
    const site = 'https://records.example.org';
    // Its own registry and no address of its own: refused, or every label would point at veilcore.org.
    const none = build('mainnet', path.join(tmp, 'dist-self-none'), {
      VEILCORE_TEST_DEPLOY_GUARD: guardFile('self1', DUMMY, DUMMY_CLAIMS),
      VITE_API_BASE: own,
    });
    expect(none.status).not.toBe(0);
    expect(`${none.stdout}${none.stderr}`).toMatch(/set VITE_CANONICAL_ORIGIN to this site's own https address/);
    expect(fs.existsSync(path.join(tmp, 'dist-self-none', 'index.html'))).toBe(false);
    // VeilCore's registry with a test-site address left in the shell: refused.
    const left = build('mainnet', path.join(tmp, 'dist-self-left'), {
      VEILCORE_TEST_DEPLOY_GUARD: guardFile('self2', DUMMY, DUMMY_CLAIMS),
      VITE_API_BASE: API,
      VITE_CANONICAL_ORIGIN: 'https://test.veilcore.org',
    });
    expect(left.status).not.toBe(0);
    expect(`${left.stdout}${left.stderr}`).toMatch(/unset VITE_CANONICAL_ORIGIN/);
    // Its own registry and address but no operator: refused (its pages would name VeilCore).
    const noOp = build('mainnet', path.join(tmp, 'dist-self-noop'), {
      VEILCORE_TEST_DEPLOY_GUARD: guardFile('self3', DUMMY, DUMMY_CLAIMS),
      VITE_API_BASE: own,
      VITE_CANONICAL_ORIGIN: site,
    });
    expect(noOp.status).not.toBe(0);
    expect(`${noOp.stdout}${noOp.stderr}`).toMatch(/Set VITE_OPERATOR_NAME/);
    // A www.veilcore.org address for someone else's registry: refused (review of PR #171, L2).
    const www = build('mainnet', path.join(tmp, 'dist-self-www'), {
      VEILCORE_TEST_DEPLOY_GUARD: guardFile('self4', DUMMY, DUMMY_CLAIMS),
      VITE_API_BASE: own,
      VITE_CANONICAL_ORIGIN: 'https://www.veilcore.org',
      ...SELF_OPERATOR,
    });
    expect(www.status).not.toBe(0);
    expect(`${www.stdout}${www.stderr}`).toMatch(/not https:\/\/www\.veilcore\.org/);
  }, 600_000);

  // The copy's own registry, sponsor and relay, stood in for on this machine (the build asks them
  // through VEILCORE_TEST_SELFHOST_STANDIN, which only a test build with the test pins honours).
  const standIn = async (o: { anchorsAt?: string; synced?: boolean } = {}) => {
    const server = http.createServer((req, res) => {
      const json = (b: unknown) => {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify(b));
      };
      if (req.url === '/.well-known/veilcore-registry')
        return json({ anchors: [{ chain: 'midnight', network: 'mainnet', contractAddress: o.anchorsAt ?? DUMMY }] });
      if (req.url === '/health')
        return json({ ok: true, features: [...Object.keys(REQUIRED_FEATURES), ...Object.keys(AGREEMENT_FEATURES)] });
      if (req.url === '/sponsor/status')
        return json({
          network: 'mainnet',
          contractAddress: DUMMY,
          synced: o.synced ?? true,
          anchorer: { enabled: true },
          agreements: true,
        });
      if (req.url === '/indexer') return json({ data: { block: { height: 1 } } });
      res.writeHead(404);
      res.end();
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    return { server, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
  };
  // A build that doesn't block this process, so the stand-in can answer it.
  const buildAsync = (outDir: string, env: Record<string, string>) =>
    new Promise<{ status: number | null; out: string }>((resolve) => {
      const p = spawn(
        'npx',
        ['vite', 'build', '--mode', 'mainnet', '--outDir', outDir, '--emptyOutDir', '--logLevel', 'error'],
        {
          cwd: UI,
          env: { ...cleanEnv(), NODE_ENV: 'production', ...env },
        },
      );
      let out = '';
      p.stdout.on('data', (d) => (out += d));
      p.stderr.on('data', (d) => (out += d));
      p.on('close', (status) => resolve({ status, out }));
    });
  const SELF_CHAIN = {
    VITE_API_BASE: 'https://registry.example.org',
    VITE_CANONICAL_ORIGIN: 'https://records.example.org',
    VITE_REAL_CHAIN: '1',
    VITE_REAL_CHAIN_CONTRACT_ADDRESS: DUMMY,
    VITE_SPONSOR_URL: 'https://sponsor.example.org',
    VITE_INDEXER_URL: 'https://relay.example.org/indexer',
    VITE_INDEXER_WS_URL: 'wss://relay.example.org/indexer/ws',
    VITE_PROOF_FILES_URL: 'https://keys.veilcore.org',
    ...SELF_OPERATOR,
  };

  it('a copy with its own registry, sponsor, relay and operator builds after checking them, links to itself and names its operator', async () => {
    const site = 'https://records.example.org';
    // Its services not ready (the registry anchors elsewhere, the sponsor still syncing): refused, saying why.
    const bad = await standIn({ anchorsAt: 'cd'.repeat(32), synced: false });
    const refused = await buildAsync(path.join(tmp, 'dist-self-bad'), {
      VEILCORE_TEST_DEPLOY_GUARD: guardFile('self5', DUMMY, DUMMY_CLAIMS),
      VEILCORE_TEST_SELFHOST_STANDIN: bad.url,
      ...SELF_CHAIN,
    });
    bad.server.close();
    expect(refused.status).not.toBe(0);
    expect(refused.out).toMatch(/does not anchor on mainnet at VeilCore's main contract/);
    expect(refused.out).toMatch(/still syncing/);
    expect(fs.existsSync(path.join(tmp, 'dist-self-bad', 'index.html'))).toBe(false);

    const good = await standIn();
    const dir = path.join(tmp, 'dist-self');
    const ok = await buildAsync(dir, {
      VEILCORE_TEST_DEPLOY_GUARD: guardFile('self6', DUMMY, DUMMY_CLAIMS),
      VEILCORE_TEST_SELFHOST_STANDIN: good.url,
      ...SELF_CHAIN,
    });
    good.server.close();
    expect(ok.status, ok.out).toBe(0);
    const files = fs.readdirSync(path.join(dir, 'assets')).filter((f) => f.endsWith('.js'));
    const js = files.map((f) => fs.readFileSync(path.join(dir, 'assets', f), 'utf8')).join('\n');
    expect(js).toContain(`configured:\`${site}\``);
    expect(fs.readFileSync(path.join(dir, 'index.html'), 'utf8')).toMatch(/<meta name="robots" content="noindex"/);
    expect(fs.existsSync(path.join(dir, 'sitemap.xml'))).toBe(false);
    expect(fs.existsSync(path.join(dir, 'llms.txt'))).toBe(false);
    // Its own privacy and terms pages, and its own contact address everywhere but the Founders page.
    expect(js).toContain('data-operator-notice');
    expect(js).toContain(SELF_OPERATOR.VITE_OPERATOR_PRIVACY_URL);
    expect(js).toContain(SELF_OPERATOR.VITE_OPERATOR_EMAIL);
    const withVeilcoreMail = files.filter((f) =>
      /\b(?:hunter|mako)@veilcore\.org/.test(fs.readFileSync(path.join(dir, 'assets', f), 'utf8')),
    );
    // Only the Founders page (VeilCore's own people, bundled where its links are) keeps VeilCore's.
    for (const f of withVeilcoreMail) {
      const src = fs.readFileSync(path.join(dir, 'assets', f), 'utf8');
      expect(src, f).toContain('makoto-steiner');
      expect(src, f).not.toMatch(/(?:hunter|mako)@veilcore\.org\?subject|Email hunter@veilcore\.org/);
    }
  }, 900_000);

  it('a mainnet build with the sponsor set up as deploy:mainnet does it builds (the pinned contract, through the relay)', () => {
    const chain = {
      VITE_API_BASE: API,
      VITE_REAL_CHAIN: '1',
      VITE_REAL_CHAIN_CONTRACT_ADDRESS: DUMMY,
      VITE_SPONSOR_URL: 'https://sponsor.example.org',
      VITE_INDEXER_URL: 'https://relay.example.org/indexer',
      VITE_INDEXER_WS_URL: 'wss://relay.example.org/indexer/ws',
    };
    // The proving keys are not in the build: without the host they are read from, refused.
    const noKeys = build('mainnet', path.join(tmp, 'dist-sponsor-nokeys'), {
      VEILCORE_TEST_DEPLOY_GUARD: guardFile('dummy6', DUMMY, DUMMY_CLAIMS),
      ...chain,
    });
    expect(noKeys.status).not.toBe(0);
    expect(`${noKeys.stdout}${noKeys.stderr}`).toMatch(/VITE_REAL_CHAIN=1 needs VITE_PROOF_FILES_URL/);
    const r = build('mainnet', path.join(tmp, 'dist-sponsor'), {
      VEILCORE_TEST_DEPLOY_GUARD: guardFile('dummy4', DUMMY, DUMMY_CLAIMS),
      ...chain,
      VITE_PROOF_FILES_URL: 'https://keys.veilcore.org',
    });
    expect(r.status, r.stderr).toBe(0);
    // Readers that don't run JavaScript (search engines, AI assistants) get the facts.
    const sponsorHtml = fs.readFileSync(path.join(tmp, 'dist-sponsor', 'index.html'), 'utf8');
    expect(sponsorHtml).toMatch(/<div id="root"><main class="static-summary">/);
    expect(sponsorHtml).toMatch(/batches dated on Midnight automatically;/);
    expect(sponsorHtml).not.toMatch(/hourly|every hour/i);
    expect(sponsorHtml).toMatch(/never sold a token or coin, and has never held a presale/);
    expect(sponsorHtml).not.toMatch(TEST_WORDING);
    // Another contract than the pinned one is refused.
    const bad = build('mainnet', path.join(tmp, 'dist-sponsor-bad'), {
      VEILCORE_TEST_DEPLOY_GUARD: guardFile('dummy5', DUMMY, DUMMY_CLAIMS),
      VITE_API_BASE: API,
      VITE_REAL_CHAIN: '1',
      VITE_REAL_CHAIN_CONTRACT_ADDRESS: 'cd'.repeat(32),
      VITE_SPONSOR_URL: 'https://sponsor.example.org',
      VITE_INDEXER_URL: 'https://relay.example.org/indexer',
      VITE_INDEXER_WS_URL: 'wss://relay.example.org/indexer/ws',
    });
    expect(bad.status).not.toBe(0);
  }, 600_000);

  it('builds in mainnet mode with a pinned address, and in preprod mode', () => {
    const m = build('mainnet', mainDist, {
      VEILCORE_TEST_DEPLOY_GUARD: guardFile('dummy', DUMMY, DUMMY_CLAIMS),
      VITE_API_BASE: API,
    });
    expect(m.status, m.stderr).toBe(0);
    const p = build('preprod', preDist, { VITE_API_BASE: API });
    expect(p.status, p.stderr).toBe(0);

    const mainHtml = fs.readFileSync(path.join(mainDist, 'index.html'), 'utf8');
    expect(mainHtml).toMatch(/only its proof code is dated, on Midnight's main network/);
    expect(mainHtml).not.toMatch(TEST_WORDING);
    expect(mainHtml).not.toMatch(/%VEILCORE_DESCRIPTION%/);
    // Without the sponsor, the summary doesn't say batches are dated automatically.
    expect(mainHtml).toMatch(/Makoto \(Mako\) Steiner, co-founder and CEO/);
    expect(mainHtml).toMatch(/never sold a token or coin, and has never held a presale/);
    expect(mainHtml).not.toMatch(/dated on Midnight automatically|every hour|proving a record by link/);
    const preHtml = fs.readFileSync(path.join(preDist, 'index.html'), 'utf8');
    expect(preHtml).toMatch(/Test site: practice records on a Midnight test network\. No security audit yet\./);
    expect(preHtml).toMatch(/This is the test site: records made here are practice records/);

    // The addresses are compiled into the mainnet bundle only.
    const js = (dir: string) =>
      fs
        .readdirSync(path.join(dir, 'assets'))
        .filter((f) => f.endsWith('.js'))
        .map((f) => fs.readFileSync(path.join(dir, 'assets', f), 'utf8'))
        .join('\n');
    expect(js(mainDist)).toContain(DUMMY);
    expect(js(preDist)).not.toContain(DUMMY);
    // veilcore.org's build names no other site: its links go to veilcore.org, and it is indexed.
    expect(js(mainDist)).toContain('configured:void 0');
    expect(js(mainDist)).not.toMatch(/configured:`/);
    expect(fs.existsSync(path.join(mainDist, 'sitemap.xml'))).toBe(true);
    // ... and names no operator but VeilCore: the copy's notice isn't even in the bundle.
    expect(js(mainDist)).not.toContain('data-operator-notice');
    expect(js(mainDist)).toContain('hunter@veilcore.org');
  }, 600_000);

  // ---------------------------------------------------------------- browser

  const require = createRequire(import.meta.url);
  // The repository's own Playwright (@playwright/test brings it), with the Chromium that
  // `npm run e2e:setup` installs, so this part runs in CI too (site-unit installs it before the
  // unit tests), as hardening-roundD.test.ts does. It used to look only for machine-wide
  // installs CI doesn't have, so it never ran there and went stale. VEILCORE_TEST_CHROME names
  // another Chrome to use on a machine that can't download Playwright's.
  const PW = [
    path.resolve(HERE, '../../node_modules/playwright'),
    '/opt/node-tools/node_modules/playwright',
    path.join(os.homedir(), '.npm-global/lib/node_modules/playwright'),
  ].find((p) => fs.existsSync(path.join(p, 'package.json')));
  type Chromium = { launch(o: object): Promise<Browser>; executablePath(): string };
  const chromium = (): Chromium => (require(PW as string) as { chromium: Chromium }).chromium;
  const PINNED_CHROME = '/opt/pw-browsers/chromium-1255/chrome-linux64/chrome';
  const CHROME = process.env.VEILCORE_TEST_CHROME || (fs.existsSync(PINNED_CHROME) ? PINNED_CHROME : undefined);
  const haveBrowser = (() => {
    if (!PW) return false;
    try {
      return fs.existsSync(CHROME ?? chromium().executablePath());
    } catch {
      return false;
    }
  })();

  type Page = {
    on(event: 'pageerror', f: (e: Error) => void): void;
    goto(u: string, o?: object): Promise<unknown>;
    waitForTimeout(ms: number): Promise<void>;
    evaluate<R>(f: () => R): Promise<R>;
    close(): Promise<void>;
  };
  type Ctx = {
    newPage(): Promise<Page>;
    route(
      re: RegExp,
      f: (r: {
        request(): { url(): string; postData(): string | null };
        fulfill(o: object): Promise<void>;
      }) => Promise<void>,
    ): Promise<void>;
    addInitScript(f: (arg: string) => void, arg: string): Promise<void>;
    close(): Promise<void>;
  };
  type Browser = { newContext(o?: object): Promise<Ctx>; close(): Promise<void> };

  const serve = (dir: string) =>
    new Promise<http.Server>((resolve) => {
      const types: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };
      const s = http.createServer((req, res) => {
        let p = path.join(dir, decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname));
        if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(dir, 'index.html');
        res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' });
        fs.createReadStream(p).pipe(res);
      });
      s.listen(0, '127.0.0.1', () => resolve(s));
    });

  const PAGES = [
    '/',
    '/how-it-works',
    '/founders',
    '/privacy',
    // The privacy policy and terms in Spanish: the sections for Argentina (Ley 25.326, Ley 24.240).
    '/privacy?lang=es',
    '/terms?lang=es',
    '/verify',
    '/verify/example',
    '/verify/VEIL-NONE',
    '/no-such-page',
    '/implementations',
    '/new',
    '/records',
    '/licenses',
  ];
  /** Not in PAGES: this page rightly says "test network" (the record's own anchor). */
  const PREVIEW_RECORD = '/verify/VEIL-PREVIEW';
  const PREVIEW_ANSWER = {
    found: true,
    id: 'VEIL-PREVIEW',
    cultivar: 'Old Preview Cross',
    recordFingerprint: 'ef'.repeat(32),
    disclosed: ['own'],
    anchored: true,
    anchor: { chain: 'midnight', network: 'preview', testNetwork: true, txHash: '12'.repeat(32) },
    priorPossession: false,
    unalteredSinceRegistryFirstSeen: true,
  };

  /** Per build folder: how many language pickers each page shows, and a ?lang=ja visit. */
  const languageSeen: Record<string, { pickers: Record<string, number>; jaLink: { lang: string; banner: boolean } }> =
    {};

  const textOf = async (dir: string, role: string) => {
    const browser = await chromium().launch(CHROME ? { executablePath: CHROME } : {});
    const server = await serve(dir);
    const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    // Nothing leaves the page: the registry answers "nothing here", everything else is refused.
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, async (r) => {
      const u = r.request().url();
      if (u.startsWith(API)) {
        // A lookup sent through POST /call (registry-via-body.ts) is answered for the path it
        // carries, marked as the registry marks it.
        const call = u === `${API}/call`;
        const asked = call
          ? `${API}${(JSON.parse(r.request().postData() ?? '{}') as { path?: string }).path ?? ''}`
          : u;
        const body = /\/verify\/VEIL-PREVIEW/.test(asked)
          ? PREVIEW_ANSWER
          : /\/verify\//.test(asked)
            ? { found: false }
            : /\/api\/(records|licenses)/.test(asked)
              ? []
              : {};
        return r.fulfill({
          status: 200,
          contentType: 'application/json',
          headers: call ? { 'X-VeilCore-Via-Body': '1', 'Access-Control-Expose-Headers': 'X-VeilCore-Via-Body' } : {},
          body: JSON.stringify(body),
        });
      }
      return r.fulfill({ status: 404, body: '' });
    });
    await ctx.addInitScript((r: string) => localStorage.setItem('veilcore.role.v1', r), role);
    const out: Record<string, string> = {};
    const pickers: Record<string, number> = {};
    for (const p of [...PAGES, PREVIEW_RECORD]) {
      const pg = await ctx.newPage();
      const errors: string[] = [];
      pg.on('pageerror', (e) => errors.push(e.message));
      await pg.goto(origin + p, { waitUntil: 'networkidle' });
      await pg.waitForTimeout(400);
      // Folded text on phones is still in the page; innerText of <details> bodies is not,
      // so read textContent of the whole body as well.
      out[p] = await pg.evaluate(() => `${document.body.innerText}\n${document.body.textContent ?? ''}`);
      if (out[p].trim() === '') throw new Error(`${p} rendered nothing: ${errors.join(' | ')}`);
      pickers[p] = await pg.evaluate(() => document.querySelectorAll('[data-language-picker]').length);
      await pg.close();
    }
    // Japanese opened by link: published, so no draft banner.
    const ja = await ctx.newPage();
    await ja.goto(`${origin}/?lang=ja`, { waitUntil: 'networkidle' });
    await ja.waitForTimeout(400);
    const jaLink = await ja.evaluate(() => ({
      lang: document.documentElement.lang,
      banner: [...document.querySelectorAll('[role="note"]')].some((n) =>
        /Machine-drafted translation/.test(n.textContent ?? ''),
      ),
    }));
    languageSeen[dir] = { pickers, jaLink };
    await ja.close();
    await ctx.close();
    await browser.close();
    server.close();
    return out;
  };

  describe.skipIf(!haveBrowser)('pages in a browser', () => {
    let mainnet: Record<string, string> = {};
    let preprod: Record<string, string> = {};
    beforeAll(async () => {
      if (!fs.existsSync(path.join(mainDist, 'index.html'))) return;
      mainnet = await textOf(mainDist, 'breeder');
      preprod = await textOf(preDist, 'breeder');
    }, 300_000);

    it('the mainnet site never says test network, preprod or Preview, except in the dated posts', () => {
      expect(Object.keys(mainnet)).toEqual([...PAGES, PREVIEW_RECORD]);
      const dated = mainnetStrings({ claimsOnMainnet: true, policyApproved: false });
      for (const p of PAGES) {
        let text = mainnet[p];
        for (const k of DATED_POSTS) text = text.split(dated[k] ?? '\u0000').join('');
        expect(text.match(TEST_WORDING)?.[0], p).toBeUndefined();
      }
      // The dated posts are on About (/founders, "Latest from the build"), as history.
      expect(mainnet['/founders']).toContain(dated['m.post0.text']);
    });

    it('the mainnet site calls records real, never a demo; only licenses and lab agreements are simulated', () => {
      // Records sealed on the mainnet site are anchored there, so nothing calls the site a
      // demo or asks for made-up details. "demonstrated" is not "demo".
      for (const p of PAGES) {
        expect(mainnet[p].match(/\bdemos?\b/i)?.[0], p).toBeUndefined();
        expect(mainnet[p].match(/made-up details|use made-up data/i)?.[0], p).toBeUndefined();
      }
      // Where things stand: the line under How it works's heading (the home page's until 22 Nov).
      expect(mainnet['/how-it-works']).toMatch(
        /Records sealed on this site are real records: they go into batches that are dated there\. Licenses and lab agreements here are still simulated\./,
      );
      expect(mainnet['/']).toMatch(/Make a record/);
      // The privacy policy (components/site/PrivacyPolicy.tsx), not the test site's note.
      expect(mainnet['/privacy']).toMatch(/Privacy policy/);
      expect(mainnet['/privacy']).toMatch(/Once there, nobody can delete it, us included\./);
      expect(mainnet['/privacy']).toMatch(/email hunter@veilcore\.org with the IDs/);
      expect(mainnet['/privacy']).not.toMatch(/What the demo keeps|Use made-up data/);
      // People in Argentina: who is responsible, where the data goes, the answer times and the
      // AAIP's notice in its official Spanish; the terms say the Spanish governs there.
      expect(mainnet['/privacy']).toMatch(/If you are in Argentina/);
      expect(mainnet['/privacy?lang=es']).toMatch(/Si usted está en la Argentina/);
      expect(mainnet['/privacy?lang=es']).toMatch(/10 días corridos/);
      expect(mainnet['/privacy?lang=es']).toMatch(/LA AGENCIA DE ACCESO A LA INFORMACIÓN PÚBLICA/);
      expect(mainnet['/terms?lang=es']).toMatch(/rige la versión en español de estos términos/);
      expect(mainnet['/terms?lang=es']).toMatch(/Ley 24\.240 de Defensa del Consumidor/);
      expect(mainnet['/licenses']).toMatch(/Simulated in this web app/);
      // (The app pages no longer carry a "Web app" / network badge: the first test checks they
      // never say test network.)
      // The test-network site is still a demo, and says so.
      expect(preprod['/']).toMatch(/Try the demo/);
      expect(preprod['/privacy']).toMatch(/Use made-up data/);
    });

    it('a record anchored on Preview still shows as Preview, with its warning, on the mainnet site', () => {
      // The registry now answers priorPossession: false for it (only a mainnet anchor
      // counts), with anchored: true and the anchor's network; the page reads those.
      expect(mainnet[PREVIEW_RECORD]).toMatch(/anchored on Midnight Preview \(test network\)/);
      expect(mainnet[PREVIEW_RECORD]).toMatch(/A test network can be reset and its dates carry no evidential weight/);
      expect(mainnet[PREVIEW_RECORD]).not.toMatch(/Prior possession: not anchored yet/);
    });

    it('the mainnet site says main network, with the contract addresses', () => {
      // How it works carries where things stand, the maintenance key and the contract addresses.
      const how = mainnet['/how-it-works'];
      expect(how).toMatch(/VeilCore's contract is on Midnight's main network\./);
      // Built from the real policy, approved by both founders on 7 October 2026.
      expect(how).toMatch(/Every use is announced publicly, under a written maintenance policy\./);
      expect(how).toMatch(/The claims contract has no maintenance key/);
      expect(how).toContain(DUMMY);
      expect(how).toContain(DUMMY_CLAIMS);
      expect(how).toMatch(/Main network/);
      expect(how).toMatch(/licenses and lab agreements (here )?are (still )?simulated/i);
      // /privacy is the privacy policy itself now (PrivacyPolicy.tsx), checked above; it names
      // Midnight, never a test network.
      expect(mainnet['/privacy']).toMatch(/Midnight and Bitcoin are public networks\./);
      expect(mainnet['/licenses']).toMatch(/Simulated in this web app/);
      expect(mainnet['/verify/example']).toMatch(/Example: a made-up record\./);
      expect(mainnet['/verify/example']).toMatch(/Midnight’s main network/);
    });

    it('veilcore.org offers English and the published languages in a picker on every page; a published language has no draft banner', () => {
      const main = languageSeen[mainDist];
      for (const p of PAGES) expect(main.pickers[p], p).toBeGreaterThan(0);
      expect(main.jaLink).toEqual({ lang: 'ja', banner: false });
      // The test-network builds offer every language, on every page.
      const pre = languageSeen[preDist];
      for (const p of PAGES) expect(pre.pickers[p], p).toBeGreaterThan(0);
    });

    it('the preprod site still says test network', () => {
      expect(preprod['/how-it-works']).toMatch(
        /Launching on Midnight's main network\. Today records are dated on a Midnight test network/,
      );
      expect(preprod['/how-it-works']).not.toContain(DUMMY);
      expect(preprod['/']).not.toContain(DUMMY);
      for (const p of ['/records', '/licenses', '/new']) expect(preprod[p], p).toMatch(/Test network/);
      expect(preprod['/privacy']).toMatch(/Stored on our test server/);
    });
  });
});
