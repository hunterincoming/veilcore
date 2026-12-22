// The public copy says only what is true, on each kind of site.
//
//   - which strings a build uses: en; en + en-testchain on the public test site
//     (VITE_REAL_CHAIN=1 on a test network); en + en-mainnet on veilcore.org;
//   - no stale launch wording ("Launching on Midnight's main network", "by hand for now"
//     on the test site, a lab receipt called "simulated");
//   - never "own"/"ownership" as a claim, never "track and trace", never "audit" for our
//     own (AI) reviews, "prior possession" only of a record;
//   - the hero doesn't say the plant is hidden: its name is on every public check page;
//   - what the FAQ tells people to keep matches buttons the app really has;
//   - every changed or added key is translated, and the test overlay too;
//   - (round 3) no "lab files never leave" (a lab's locked report is uploaded), no
//     "that you hold the record" for prove-by-link (it checks a key), no lab called
//     "confirmed" or "checked" by VeilCore, the Bitcoin stamp file named as a third file
//     that only our server has, lab reports on veilcore.org too (16 Oct), no ownership words in
//     de/fr/es/ja, and no landing key missing from de/fr/es/ja.
//   - (round 5) the hero is three short sentences with the one privacy line, and what the
//     server keeps is said in "How it works"; "checking without us" names spec 3.6.1 and
//     says the SDK gets it in its next release; the accreditation shown is the holder's
//     own declaration; the Bitcoin stamp file is described the way the plant page really
//     offers it (or doesn't); the test site is named and linked; the privacy note's
//     "everything we hold" download matches what the site really has.
//   - (round 6) the test site's own column reads "This test site (test.veilcore.org)";
//     US spelling only ("license"); Japanese: headings join without a stray space and
//     break between phrases, one term per idea, and a Japanese mainnet overlay so the
//     mainnet site in Japanese is not half English.
//   - (round 7) one file to keep: the evidence bundle the plant page really offers, never
//     "coming"; the check page reading Midnight itself is said per build: the test site
//     does, veilcore.org will once its read-only relay is live (and says so until then),
//     and nothing says checking a date "needs" an explorer any more.
// Run: npx vitest run src/i18n/copy-truth.test.ts
// SPDX-License-Identifier: Apache-2.0

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { en, type StringKey } from './en';
import { mainnetStrings, DATED_POSTS } from './en-mainnet';
import { testchainStrings } from './en-testchain';
import { appEn } from './app/en';
import { appJa } from './app/ja';
import { appEs } from './app/es';
import { appDe } from './app/de';
import { appFr } from './app/fr';

/** The record app's words in each translation, for copy that names its buttons. */
const APP = { ja: appJa, es: appEs, de: appDe, fr: appFr };

/** The English app keys a source file uses ('app.plant.open' and the like), and their text. */
const appKeysIn = (src: string): string[] => [...src.matchAll(/'(app\.[\w.-]+)'/g)].map((m) => m[1]);
/** A component's words: its own literals, and the English of the app keys it uses. */
const appText = (src: string): string =>
  [src, ...appKeysIn(src).map((k) => (appEn as Record<string, string>)[k] ?? '')].join('\n');
/** Whether a component shows these words, as a literal or through an app key. */
const says = (src: string, words: string): boolean => appText(src).includes(words);
import { type Lang } from './index';
import {
  TWO_RECORD_CLAIMS_RUN_ON_MAINNET,
  TWO_RECORD_LAB_RUN_ON_MAINNET,
  twoRecordClaimsSponsoredFor,
} from '../config/copy';
import { networkOverlay, LANGUAGES } from './catalogs';
import { ja, jaMainnet, jaTestchain } from './ja';
import { animalRecordsEnabledFor, labResultsEnabledFor, labSigningEnabledFor } from '../config/network';
import { readIndexersFor } from '../veilcore/chain/config';
import { brokenPromises } from './promise-rule';
import { CLAIMS_WHERE_WORDS, claimsWhere } from './app/claims-where';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, '..');

const BUILD = { claimsOnMainnet: true, policyApproved: true };
const TEST_SITE = { ...BUILD, isMainnet: false, realChain: true };
const MAINNET = { ...BUILD, isMainnet: true, realChain: false };
const DEMO = { ...BUILD, isMainnet: false, realChain: false };

/** English as each site shows it. */
const merged = (overlay: Partial<Record<StringKey, string>>): Record<string, string> => ({ ...en, ...overlay });
const testSite = merged(networkOverlay(TEST_SITE, 'en'));
const mainnetVariants = [true, false].flatMap((claimsOnMainnet) =>
  [true, false].flatMap((policyApproved) =>
    [true, false].map((chainReads) => merged(mainnetStrings({ claimsOnMainnet, policyApproved, chainReads }))),
  ),
);
/** veilcore.org before and after its read-only relay (VITE_INDEXER_RELAY_URL). */
const mainnetNoRelay = merged(mainnetStrings({ ...BUILD, chainReads: false }));
const mainnetRelay = merged(mainnetStrings({ ...BUILD, chainReads: true }));
const ALL_ENGLISH: Record<string, string>[] = [en, testSite, ...mainnetVariants];

const offenders = (strings: Record<string, string>, re: RegExp) =>
  Object.entries(strings)
    .filter(([, v]) => re.test(v))
    .map(([k, v]) => `${k}: ${v}`);

describe('which strings a build uses', () => {
  it('the test site gets en-testchain, veilcore.org en-mainnet, any other build nothing', () => {
    expect(networkOverlay(TEST_SITE, 'en')).toEqual(testchainStrings);
    expect(networkOverlay(MAINNET, 'en')).toEqual(mainnetStrings(BUILD));
    expect(networkOverlay(DEMO, 'en')).toEqual({});
    // A mainnet build never takes the test overlay, whatever the flag says.
    expect(networkOverlay({ ...MAINNET, realChain: true }, 'en')).toEqual(mainnetStrings(BUILD));
  });
  it("in another language the test site uses that language's test strings, else the English ones", () => {
    for (const lang of ['de', 'fr', 'es', 'ja'] as Lang[]) {
      const o = networkOverlay(TEST_SITE, lang);
      for (const k of Object.keys(testchainStrings) as StringKey[]) {
        expect(o[k], `${lang} ${k}`).toBe(LANGUAGES[lang].testchain[k] ?? testchainStrings[k]);
      }
    }
  });
  it('every overlay key exists in en.ts', () => {
    for (const o of [testchainStrings, mainnetStrings(BUILD), ...Object.values(LANGUAGES).map((l) => l.testchain)])
      for (const k of Object.keys(o)) expect(Object.prototype.hasOwnProperty.call(en, k), k).toBe(true);
  });
});

describe('the test site', () => {
  it('says plainly it is the test site, and that its records are practice', () => {
    expect(testSite['m.hero.status']).toMatch(/^This is the test site: .* on Midnight's test network\./);
    expect(testSite['m.hero.status']).toMatch(/Records here are practice, not evidence\./);
  });
  it('carries none of the stale launch wording', () => {
    expect(offenders(testSite, /Launching on Midnight's main network|main network launch is close/i)).toEqual([]);
    // m.addr.* is shown only on a mainnet build (the contract addresses).
    expect(
      offenders(testSite, /not on the main network yet|isn't (in this web demo or )?on the main network/i).filter(
        (o) => !o.startsWith('m.addr.'),
      ),
    ).toEqual([]);
    // Batches on the test site are anchored by the sponsor's job, not by hand.
    expect(offenders(testchainStrings as Record<string, string>, /by hand/i)).toEqual([]);
    expect(offenders(testSite, /by hand for now/i).filter((o) => !o.startsWith('m.live.'))).toEqual([]);
    // DNA report pairings can be dated there.
    expect(offenders(testSite, /pairings? (aren't|isn't|is not|are not) (yet )?dated|not yet dated/i)).toEqual([]);
  });
  it('never calls the lab receipt simulated', () => {
    expect(offenders(testchainStrings as Record<string, string>, /simulat/i)).toEqual([]);
    expect(offenders(testSite, /(receipt|confirms? receipt)[^.]*simulated|simulated[^.]*receipt/i)).toEqual([]);
    expect(testSite['m.for.3p']).toMatch(/real signature/);
    expect(testSite['m.demo.lede']).toMatch(/real signature/);
  });
});

describe('veilcore.org (mainnet)', () => {
  it('carries no launch-pending wording and calls the lab receipt real', () => {
    for (const s of mainnetVariants) {
      expect(offenders(s, /Launching on Midnight's main network|main network launch is close/i)).toEqual([]);
      expect(offenders(s, /(receipt|confirms? receipt)[^.]*simulated|simulated[^.]*receipt/i)).toEqual([]);
      expect(s['m.for.3p']).toMatch(/real signature/);
    }
  });
});

describe('words we never use', () => {
  /** "own" as a claim. "its own key", "their own record", "the lab's own key" are fine. */
  const ownClaims = (v: string): string[] => {
    const found: string[] = [];
    for (const m of v.matchAll(/\b(own(s|ed|er|ers|ership)?)\b/gi)) {
      const word = m[1].toLowerCase();
      const before = v.slice(0, m.index).trimEnd().split(/\s+/).pop() ?? '';
      const possessive = /^(its|their|your|our|his|her|my|own)$/i.test(before) || /['’]s$/i.test(before);
      if (word !== 'own' || !possessive) found.push(`${before} ${m[1]}`);
    }
    return found;
  };
  it('no "own" or "ownership" as a claim, in any English the site shows', () => {
    for (const s of ALL_ENGLISH) for (const [k, v] of Object.entries(s)) expect(ownClaims(v), `${k}: ${v}`).toEqual([]);
    // The checker itself catches what it should.
    expect(ownClaims('Prove you own it.')).toEqual(['you own']);
    expect(ownClaims('Proof of prior possession, not ownership.')).toEqual(['not ownership']);
    expect(ownClaims("signs with the lab's own key and its own record")).toEqual([]);
  });
  it('no "track and trace"', () => {
    for (const s of ALL_ENGLISH) expect(offenders(s, /track[- ]and[- ]trace|track & trace/i)).toEqual([]);
  });
  it('"audit" only to say there has been no audit, never for our own reviews', () => {
    for (const s of ALL_ENGLISH) {
      expect(offenders(s, /self-audit|AI audit|audited|our audit|own audit/i)).toEqual([]);
      for (const [k, v] of Object.entries(s)) {
        const stripped = v.replace(/\bno (independent )?(security )?audit\b/gi, '');
        expect(/audit/i.test(stripped), `${k}: ${v}`).toBe(false);
      }
    }
  });
  it('"prior possession" only of a record', () => {
    for (const s of ALL_ENGLISH)
      for (const [k, v] of Object.entries(s)) if (/prior possession/i.test(v)) expect(v, k).toMatch(/record/i);
  });
});

describe('privacy, said plainly', () => {
  const HIDDEN_WHAT = /without showing (anyone )?what it is/i;
  it('the hero does not claim what the plant is stays hidden', () => {
    for (const s of ALL_ENGLISH) expect(offenders(s, HIDDEN_WHAT)).toEqual([]);
    expect(`${en['m.hero.title1']} ${en['m.hero.title2']}`).toMatch(/genetics/);
  });
  it('the hero title is the chosen one (what you can show, not ownership: panel review; 19 Dec 2026 set A), and never "had it first"', () => {
    for (const s of ALL_ENGLISH) {
      expect(s['m.hero.title1']).toBe('Show you held a record of your genetics by a date,');
      expect(s['m.hero.title2']).toBe('without handing them over.');
      expect(s['m.home2.lede']).toBe(
        'VeilCore dates a private record of your plant, animal or microbe line. Anyone with your link can check the date, free.',
      );
      expect(s['m.home2.example']).toBe(
        'Date your record today. Next year a buyer or examiner can check the date from your link, no account needed.',
      );
      expect(offenders(s, /had it first/i)).toEqual([]);
    }
    const OLD_TITLE1: Record<string, string> = {
      de: 'Beweisen Sie, dass Sie es zuerst hatten.',
      fr: 'Prouvez que vous l’aviez en premier.',
      es: 'Demuestre que lo tuvo primero.',
      ja: '先に持っていたことを証明する。',
    };
    for (const lang of ['de', 'fr', 'es', 'ja'] as Lang[]) {
      const t1 = LANGUAGES[lang].strings['m.hero.title1'];
      expect(t1, lang).toBeTruthy();
      expect(t1, lang).not.toBe(OLD_TITLE1[lang]);
      expect(t1, lang).not.toMatch(/zuerst|en premier|primero|先に/);
    }
  });
  it('the explainer video closes on the hero headline, in every language (media-src/explainer)', () => {
    const video = fs.readFileSync(path.join(SRC, '..', 'media-src/explainer/explainer.html'), 'utf8');
    const i18n = fs.readFileSync(path.join(SRC, '..', 'media-src/explainer/i18n.js'), 'utf8');
    const hero = (s: Record<string, string>, lang: string): string =>
      `${s['m.hero.title1']}${lang === 'ja' ? '' : ' '}${s['m.hero.title2']}`;
    const closing = hero(en as Record<string, string>, 'en');
    expect(video).toContain(` '${closing}'\n];`);
    expect(video).not.toContain('Keep your genetics');
    for (const lang of ['de', 'fr', 'es', 'ja'] as Lang[]) {
      expect(i18n, lang).toContain(`'${closing}':'${hero(LANGUAGES[lang].strings, lang)}'`);
    }
  });
  it('the hero is short and makes the one privacy claim precisely (round 5)', () => {
    const lede = en['m.hero.lede'];
    // Who it's for and what it does, then the privacy line: genetic data, not "everything".
    // "Stays locked", not "stays on your computer": the description does reach the server,
    // locked (panel review). What goes on Midnight is codes, plural (review of the home
    // redesign, 18 Nov): on veilcore.org a key's date stamp, a DNA pairing, a license and a
    // claim's proof go there too, never a file; and what someone proves (full review, 22 Nov:
    // "only proof codes" overclaimed, as the privacy page says).
    expect(lede).toMatch(
      /Your genetic data stays locked: DNA files never leave your computer, and what you type reaches our server locked\. Only codes, and the facts you choose to prove, go on Midnight, which dates them\.$/,
    );
    expect(lede.split(/(?<=\.)\s+/).length).toBeLessThanOrEqual(4);
    // No lab-report sentence next to "stays on your computer" (it read as a contradiction):
    // that is said in the FAQ and the privacy note, below.
    expect(lede).not.toMatch(/lab report/i);
    expect(lede).not.toMatch(/nothing (is )?(sent|leaves)|never leaves your computer\. ?$/i);
  });
  it('what the server keeps is said on the page, right under the hero (How it works)', () => {
    // Sealed records (round 2): the details are stored locked. Round 5: the name too; it
    // travels in the holder's check links, after the #, which no server receives.
    expect(en['m.step1.text']).toMatch(
      /VeilCore's server stores the details locked, the name included, and we don't have the key/,
    );
    // Persona review (17 Oct): a link carries the name only when the holder switches it on.
    expect(en['m.step1.text']).toMatch(
      /A check link carries the name only if you switch that on, for the people you send it to\./,
    );
    expect(en['m.step1.text']).not.toMatch(/isn't locked|anyone with the record's link/);
    expect(en['m.step1.text']).not.toMatch(/breeder/);
    expect(en['m.faq.4a']).toMatch(/A lab report reaches our server only when a lab sends it back to you/);
  });
  it('a parent link is public on Midnight, both steps of it, as the privacy page says', () => {
    // The record page sends both steps to Midnight (components/chain/FamilyOnChain.tsx:
    // proposeParentOnChain, confirmParentOnChain), and both ran on mainnet from veilcore.org
    // (docs/contract-v2.md: proposeParent block 3627594, confirmParent block 3627904). The line
    // said "VeilCore's registry records it, not the chain", which the privacy page contradicted.
    // Both steps are public, not only the confirmed link: proposeParent already writes the child
    // and the parent it names to the public ledger (contract/src/veilcore.compact, pendingParentOf).
    expect(fs.readFileSync(path.join(SRC, 'components/chain/FamilyOnChain.tsx'), 'utf8')).toMatch(
      /confirmParentOnChain\(/,
    );
    expect(en['m.pp.chain.t']).toBe('What is public, for good');
    expect(en['m.pp.chain.4']).toMatch(/linked as parent and child, once both holders confirm/);
    expect(en['m.get.3b']).toBe(
      'A parent link needs both holders: one proposes, one confirms. Both steps are public on Midnight, for good.',
    );
    const OLD = /not the chain|nicht die Chain|no la cadena|pas la chaîne|チェーンではなく/;
    const NOW: Record<Lang, RegExp> = {
      en: /Both steps are public on Midnight, for good\.$/,
      de: /Beide Schritte sind dauerhaft öffentlich auf Midnight\.$/,
      es: /Ambos pasos son públicos en Midnight, para siempre\.$/,
      fr: /Les deux étapes sont publiques sur Midnight, pour toujours\.$/,
      ja: /提案も確認も、Midnightで永久に公開されます。$/,
    };
    for (const lang of Object.keys(NOW) as Lang[]) {
      const line = LANGUAGES[lang].strings['m.get.3b'];
      expect(line, lang).toMatch(NOW[lang]);
      expect(line, lang).not.toMatch(OLD);
    }
  });
});

describe('what to keep if VeilCore is gone', () => {
  const source = (f: string) => fs.readFileSync(path.join(SRC, f), 'utf8');
  /** Builder P's plant page offers the batch's .ots file once this label is there. */
  const plantPage = () => source('components/RecordDetail.tsx') + source('components/SettlementStatus.tsx');
  const stampButton = says(plantPage(), 'Download Bitcoin stamp file');
  it('names the files, says the backup holds keys only, and makes no promise for a copy you lack', () => {
    const k = 'm.open.2p';
    expect(en[k], k).toMatch(/inclusion proof/);
    expect(en[k], k).toMatch(/backup file holds your keys, not (these|them)/);
    expect(en[k], k).not.toMatch(/Records you've kept a copy of still check/);
    expect(en['m.open.2t']).not.toMatch(/Your record doesn't need us/);
    expect(en[k]).toMatch(/Bitcoin stamp file/);
  });
  it('one file: the evidence bundle the plant page really offers, never "coming" (round 7)', () => {
    const label = /DOWNLOAD_EVIDENCE_LABEL = '([^']+)'/.exec(source('components/EvidenceBundle.tsx'))?.[1];
    expect(label).toBe('Download evidence bundle');
    // The plant page shows it in its own panel under Technical details (since 22 Nov; it was
    // also a line right under the record's date).
    expect(source('components/RecordDetail.tsx').match(/<EvidenceBundle\b/g)?.length).toBe(1);
    expect(en['m.open.2t']).toBe('Keep one file.');
    expect(en['m.open.2p']).toMatch(
      new RegExp(`^From your record's page, under Technical details: ${label}\\. One \\.zip with `),
    );
    // What the bundle really holds (veilcore/evidence/bundle.ts) and its offline page.
    const bundle = source('veilcore/evidence/bundle.ts');
    for (const f of ['record/sealed-fields.json', 'proof/inclusion-proof.json', 'proof/anchors.json', 'verify.html'])
      expect(bundle, f).toContain(f);
    expect(bundle).toMatch(/root\.bin\.ots/);
    expect(en['m.open.2p']).toMatch(
      /the record as sealed, its inclusion proof, the batch root, where the batch was recorded, the Bitcoin stamp file when there is one, and a page that checks it offline/,
    );
    expect(en['m.open.2p']).toMatch(
      /The single files are still under Technical details: Export record, Download inclusion proof, Download Bitcoin stamp file\.$/,
    );
    expect(en['m.open.6p']).toMatch(
      /^With that bundle, anyone can check a record offline: open its verify\.html, then look up the one transaction it names on a Midnight explorer\./,
    );
    // No English says the bundle is still to come, and no translation either.
    for (const s of ALL_ENGLISH) expect(offenders(s, /bundle[^.]*(is coming|coming soon)|one-click/i)).toEqual([]);
    const COMING: Record<string, RegExp> = {
      de: /in Vorbereitung|drei Dateien/,
      fr: /en préparation|trois fichiers/,
      es: /Pronto habrá|tres archivos/,
      ja: /準備中|3つのファイル/,
    };
    for (const lang of ['de', 'fr', 'es', 'ja'] as Lang[])
      for (const k of ['m.open.2t', 'm.open.2p'] as const) {
        expect(LANGUAGES[lang].strings[k], `${lang} ${k}`).not.toMatch(COMING[lang]);
        // The page names the plant page's buttons as they read in that language (i18n/app).
        expect(LANGUAGES[lang].strings[k], `${lang} ${k}`).toContain(
          k === 'm.open.2p' ? APP[lang as Exclude<Lang, 'en'>]['app.plant.bundle.download'] : '',
        );
      }
  });
  it('describes the Bitcoin stamp file the way the plant page really offers it', () => {
    if (stampButton) {
      // The button exists: no page may still say the file is only on our server.
      expect(en['m.open.2p']).toContain('Download Bitcoin stamp file');
      expect(en['m.tech.btc.p']).toContain('Download Bitcoin stamp file');
      // Each translation names it, and the other plant-page buttons, as the app does in that language.
      for (const lang of ['de', 'fr', 'es', 'ja'] as const) {
        const app = APP[lang];
        expect(LANGUAGES[lang].strings['m.tech.btc.p'], lang).toContain(app['app.plant.date.downloadStamp']);
        for (const k of [
          'app.plant.date.downloadStamp',
          'app.plant.technicalDetails',
          'app.plant.exportRecord',
          'app.plant.date.downloadProof',
        ] as const)
          expect(LANGUAGES[lang].strings['m.open.2p'], `${lang} ${k}`).toContain(app[k]);
      }
      for (const s of ALL_ENGLISH) expect(offenders(s, /only on our server/i)).toEqual([]);
    } else {
      // Not yet: say so, and don't name a button that isn't there.
      for (const k of ['m.open.2p', 'm.tech.btc.p', 'm.live.btc.not'] as const) {
        expect((en as Record<string, string>)[k], k).toMatch(/only on our server/);
        expect((en as Record<string, string>)[k], k).not.toContain('Download Bitcoin stamp file');
      }
    }
  });
  it('the buttons the page names are the ones on the plant page', () => {
    // If these move or are renamed, the copy must follow.
    const detail = source('components/RecordDetail.tsx');
    expect(says(detail, 'Technical details')).toBe(true);
    expect(says(detail, 'Export record')).toBe(true);
    expect(detail).toMatch(/<SettlementStatus /);
    expect(says(source('components/SettlementStatus.tsx'), 'Download inclusion proof')).toBe(true);
    for (const label of ['Export record', 'Download inclusion proof', 'Technical details'])
      expect(en['m.open.2p']).toContain(label);
  });
  it('"checking without us" says what is published where (spec 3.6.1, round 5)', () => {
    for (const s of ALL_ENGLISH) expect(offenders(s, /doesn't need us|does not need us/i)).toEqual([]);
    for (const k of ['m.open.6p', 'm.tech.check.p'] as const) {
      expect(en[k], k).toMatch(/Records sealed since 14 October/);
      expect(en[k], k).toMatch(/section 3\.6\.1, in the spec on this site and in SDK 0\.16\.0/);
      expect(en[k], k).not.toMatch(/next release/);
    }
    // The section really is in the spec this site serves.
    expect(source('docs/SPEC.md')).toMatch(/#### 3\.6\.1 A record that names its own key/);
    // The record-format vectors are the 129 of veilcore-records 0.19.0 that include records naming
    // their own key (3.6.1: 28 of them, 20 before 0.19.0); the older count of 100, without them, is
    // never offered as the whole check. No release number in the sentence: it went stale at 0.18.1.
    expect(en['m.tech.impl.p']).toMatch(/129 record-format test vectors/);
    for (const lang of Object.keys(LANGUAGES) as Lang[]) {
      expect(LANGUAGES[lang].strings['m.tech.impl.p'], lang).toMatch(/129/);
      expect(LANGUAGES[lang].strings['m.tech.impl.p'], lang).toMatch(/veilcore-records/);
      expect(LANGUAGES[lang].strings['m.tech.impl.p'], lang).not.toMatch(/\b0\.\d+\.\d+\b|\b121\b/);
    }
    for (const s of ALL_ENGLISH)
      for (const v of Object.values(s)) expect(v).not.toMatch(/\b10[01](st)? (record-format )?(test )?vectors/);
  });
  it('the correction claim says it has not run on mainnet until it has (outside audit, 10 Dec 2026)', () => {
    // How it works lists "A correction left the rest alone" (proveUnchanged) among the claims. Its
    // caption said it had not run on mainnet until it did: on veilcore.org on 16 December 2026
    // (transaction a21a47a5…, block 3897619; config/copy.ts). The note stays tied to the switch.
    expect(source('components/site/Claims.tsx')).toMatch(
      /mode === '4' && !TWO_RECORD_CLAIMS_RUN_ON_MAINNET\.proveUnchanged/,
    );
    expect(source('config/copy.ts')).toMatch(/proveUnchanged: true,/);
    const NOT_YET: Record<Lang, RegExp> = {
      en: /^Not yet run on Midnight’s main network\.$/,
      de: /^Im Hauptnetz von Midnight noch nicht ausgeführt\.$/,
      es: /^Aún no se ha usado en la red principal de Midnight\.$/,
      fr: /^Pas encore utilisé sur le réseau principal de Midnight\.$/,
      ja: /^Midnightのメインネットワークではまだ実行していません。$/,
    };
    for (const lang of Object.keys(NOT_YET) as Lang[])
      expect(LANGUAGES[lang].strings['m.claims.4n'], lang).toMatch(NOT_YET[lang]);
  });
});

describe('the privacy note on downloading everything', () => {
  /** A call to the registry's full export from the site's own code (not a comment). */
  const files = (dir: string): string[] =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
      const f = path.join(dir, d.name);
      if (d.isDirectory()) return d.name === 'i18n' ? [] : files(f);
      return /\.tsx?$/.test(d.name) && !/\.test\.tsx?$/.test(d.name) ? [f] : [];
    });
  const callsExport = files(SRC).some((f) =>
    fs
      .readFileSync(f, 'utf8')
      .split('\n')
      .some((l) => !/^\s*(\/\/|\*)/.test(l) && /['"`][^'"`]*\/api\/export/.test(l)),
  );
  it('says there is a button only when the site has one', () => {
    const text = en['m.privacy.export.text'];
    if (callsExport) {
      expect(text).not.toMatch(/no button yet|not available yet|is coming/);
      // It names the button by its real label, and where it is.
      const label = /REGISTRY_EXPORT_LABEL = '([^']+)'/.exec(
        fs.readFileSync(path.join(SRC, 'components/RegistryExportButton.tsx'), 'utf8'),
      )?.[1];
      expect(label).toBeTruthy();
      expect(text).toContain(label as string);
      expect(fs.readFileSync(path.join(SRC, 'components/flow/AppHome.tsx'), 'utf8')).toMatch(/<RegistryExportButton/);
      expect(text).toMatch(/^On your records page/);
    } else {
      expect(text).toMatch(
        /Our server can produce one download of everything it holds for you; the site has no button yet/,
      );
      expect(text).toMatch(/hunter@veilcore\.org/);
    }
  });
});

describe("what's live where", () => {
  // The table moved to its own file (LiveWhere.tsx) when How it works got it too (21 Nov 2026).
  const home = ['components/site/Home.tsx', 'components/site/LiveWhere.tsx']
    .map((f) => fs.readFileSync(path.join(SRC, f), 'utf8'))
    .join('\n');
  const rows = [
    ...(home.match(/const LIVE_ROWS = \[([\s\S]*?)\] as const;/)?.[1] ?? '').matchAll(
      /\['(\w+)', (true|false), (true|false), (true|false)\]/g,
    ),
  ].map((m) => ({ row: m[1], has: [m[2], m[3], m[4]].map((x) => x === 'true') }));
  const COLS = ['main', 'test', 'not'] as const;

  it('every cell the page shows has text, and no text sits in a hidden cell', () => {
    expect(rows.map((r) => r.row)).toEqual([
      'stamp',
      'btc',
      'chain',
      'share',
      'lab',
      'results',
      'signed',
      'local',
      'docchain',
      'localclaims',
      'dna',
      'prove',
      'claims',
      'parentage',
      'lic',
    ]);
    for (const { row, has } of rows) {
      expect(Object.prototype.hasOwnProperty.call(en, `m.live.${row}.t`), row).toBe(true);
      COLS.forEach((c, i) =>
        expect(Object.prototype.hasOwnProperty.call(en, `m.live.${row}.${c}`), `${row}.${c}`).toBe(has[i]),
      );
    }
  });
  it('says what the code does', () => {
    const e = en as Record<string, string>;
    expect(e['m.live.stamp.main']).toMatch(/in batches dated on Midnight\. Your browser sends nothing to the chain/);
    // The record is dated by its batch; the browser's date stamp dates only the plant's key
    // (docs/identity-in-record.md, "Dates").
    expect(e['m.live.stamp.test']).toMatch(/Batches are dated automatically, and that dates your record/);
    expect(e['m.live.stamp.test']).toMatch(/date stamps your record's own key, which dates only the key/);
    expect(e['m.live.claims.main']).toMatch(/no maintenance key.*can’t use it yet/);
    expect(e['m.live.lic.main']).toBe('Switched off until a final test run.');
    // The check page reads Midnight itself on the test site; on veilcore.org only with the
    // read-only relay (round 7, docs/check-on-chain.md).
    expect(rows.find((r) => r.row === 'chain')?.has).toEqual([true, true, false]);
    expect(e['m.live.chain.t']).toBe('The check page reads Midnight itself');
    expect(e['m.live.chain.main']).toBe('Not yet: needs our read-only relay.');
    expect(e['m.live.chain.test']).toBe('Yes.');
    expect(testSite['m.live.chain.main']).toBe('Not yet: needs our read-only relay.');
    expect(mainnetNoRelay['m.live.chain.main']).toBe('Not yet: needs our read-only relay.');
    expect(mainnetRelay['m.live.chain.main']).toBe('Yes.');
    expect(e['m.live.lic.test']).toMatch(/^Yes, with real transactions/);
    // Nothing is called live on veilcore.org until it has worked there: only veilcore.org's
    // own build (licenses on, mainnet sponsor live) says "Yes"; the test site never does.
    expect(home).toMatch(/const LICENSES_ON_SITE = \(\) => THIS_BUILD\.agreementsLive === true && MAINNET_SENDS;/);
    // Once royalties have worked on veilcore.org, the test site and the demo say so too (a fact
    // about veilcore.org); a mainnet build says "Yes" only with licenses on.
    expect(home).toMatch(
      /LICENSES_ON_SITE\(\) \|\| !IS_MAINNET\s*\?\s*'m\.live\.lic\.live'\s*:\s*'m\.live\.lic\.next'/,
    );
    expect(e['m.live.lic.next']).not.toMatch(/^Yes/);
    expect(e['m.live.lic.next']).toMatch(/next veilcore\.org deploy/);
    // The test-site cell doesn't say "Yes" for royalties until v2 has run there.
    expect(home).toMatch(/row === 'lic' && col === 'test' && !ROYALTIES_RUN_ON_TEST\s*\?\s*'m\.live\.lic\.testNext'/);
    expect(e['m.live.lic.testNext']).toMatch(/^Yes for licenses/);
    // Built and offered there, and not called working until it has run end to end there.
    expect(e['m.live.lic.testNext']).toMatch(
      /Royalty reports \(they have worked on veilcore\.org\), and paying royalties on Midnight itself: built and offered here; they have not yet worked end to end on this network\.$/,
    );
    // The veilcore.org cell: no "Yes" for royalties until v2 has worked on mainnet, on any build.
    // It has (8 Nov 2026: license accepted, report sent, answered, paid, received).
    expect(home).toMatch(/!ROYALTIES_RUN_ON_MAINNET\s*\?\s*'m\.live\.lic\.mainNext'/);
    expect(fs.readFileSync(path.join(SRC, 'config/copy.ts'), 'utf8')).toMatch(
      /export const ROYALTIES_RUN_ON_MAINNET = true;/,
    );
    // The "Yes" claims only what ran on mainnet: reports, answers, "I paid", "received", and (28 Nov
    // 2026, HAND_ON_RUN_ON_MAINNET: proposeTransfer block 3653162, approveTransfer block 3653190;
    // revokeLicense block 3653238) handing a license on and revoking one. Paying on Midnight itself
    // is test-only.
    expect(e['m.live.lic.live']).toMatch(/^Yes: licenses, with real transactions, and royalty reports/);
    expect(fs.readFileSync(path.join(SRC, 'config/copy.ts'), 'utf8')).toMatch(
      /export const HAND_ON_RUN_ON_MAINNET = true;/,
    );
    expect(e['m.live.lic.live']).toMatch(/Handing a license on and revoking one, too\./);
    for (const lang of ['en', 'de', 'es', 'fr', 'ja'] as const)
      expect((LANGUAGES[lang].strings as Record<string, string>)['m.live.lic.live'], lang).not.toMatch(
        /not yet tried|noch nicht ausprobiert|aún no se ha probado|pas encore essayée|まだ試していません/,
      );
    // The same fact as the test-site cell (live walk, 18 Nov): offered there only, and not yet
    // worked end to end there (ROYALTIES_RUN_ON_TEST is off), never "works there".
    expect(e['m.live.lic.live']).toMatch(
      /Paying royalties on Midnight itself is offered on the test site only, and has not yet worked end to end there\.$/,
    );
    // The cell names the royalty screen's own words, in each language: the licensee's button
    // (app.roy.pay.iPaid) and the licensor's status (app.roy.st.received).
    for (const [lang, app] of [
      ['en', appEn],
      ['de', appDe],
      ['es', appEs],
      ['fr', appFr],
      ['ja', appJa],
    ] as const) {
      const cell = (LANGUAGES[lang].strings as Record<string, string>)['m.live.lic.live'];
      const words = app as Record<string, string>;
      expect(cell, lang).toContain(words['app.roy.pay.iPaid']);
      expect(cell, lang).toContain(words['app.roy.st.received']);
    }
    expect(e['m.live.lic.mainNext']).toMatch(/^Licenses go live with the deploy/);
    expect(e['m.live.lic.mainNext']).toMatch(/Royalty statements and payments: built, not live yet\.$/);
    expect(e['m.live.dna.main']).toMatch(/not dated/);
    // Lab reports are on on veilcore.org and the test site alike (LAB_RESULTS_ENABLED, 16 Oct).
    expect(rows.find((r) => r.row === 'results')?.has).toEqual([labResultsEnabledFor('mainnet'), true, false]);
    // No run of a locked lab report end to end on mainnet is recorded (docs/ops, README "Where it
    // stands"), so the veilcore.org cell says so, with the date it was switched on rather than "New",
    // which went stale (outside audit, 10 Dec 2026). Never "Yes" there until one has run: it says
    // "Built, not yet tried", in the same words as the other rows in that state.
    expect(e['m.live.results.main']).toBe(
      'Built, not yet tried on the main network. On veilcore.org since 16 October.',
    );
    for (const l of Object.values(LANGUAGES)) {
      const s = l.strings as Record<string, string>;
      expect(s['m.live.results.main'].startsWith(s['m.live.signed.main'])).toBe(true);
      expect(s['m.for.4p'].endsWith(s['m.live.signed.main'])).toBe(true);
      expect(s['m.live.results.main']).toContain('veilcore.org');
    }
    expect(e['m.live.results.test']).toBe('Yes.');
    for (const s of [testSite, ...mainnetVariants]) expect(s['m.live.results.main']).toBe(e['m.live.results.main']);
    expect(Object.values(LANGUAGES).map((l) => (l.strings as Record<string, string>)['m.live.results.not'])).toEqual(
      Object.keys(LANGUAGES).map(() => undefined),
    );
    // Numbers and results a lab signs: switched on for veilcore.org (LAB_SIGNING_ENABLED), but not called live there until one has been signed and checked on mainnet
    // (config/copy.ts LAB_SIGNING_RUN_ON_MAINNET). Until then the veilcore.org cell says "built,
    // not yet tried", in every language and on every build.
    expect(rows.find((r) => r.row === 'signed')?.has).toEqual([labSigningEnabledFor('mainnet'), true, false]);
    expect(home).toMatch(
      /LAB_SIGNING_RUN_ON_MAINNET && row === 'signed' && col === 'main'\s*\?\s*'m\.live\.signed\.live'/,
    );
    const signedRun = /export const LAB_SIGNING_RUN_ON_MAINNET = (true|false);/.exec(
      fs.readFileSync(path.join(SRC, 'config/copy.ts'), 'utf8'),
    )?.[1];
    expect(signedRun).toBe('true');
    expect(e['m.live.signed.main']).toBe('Built, not yet tried on the main network.');
    expect(e['m.live.signed.main']).not.toMatch(/^Yes/);
    expect(e['m.live.signed.test']).toMatch(/^Yes\. The lab signs with its own key\./);
    // Who sees it (final review, 12 Nov 2026): the holder, the lab and the delivery's sender;
    // only the holder can show it.
    expect(e['m.live.signed.live']).toMatch(
      /the record’s holder, the lab and whoever sent it the sample see it, and only the holder can show it to others\./,
    );
    // Live covers only what ran on mainnet: on 18 Nov 2026 the lab signed, the holder checked,
    // shared and proved a number, the lab withdrew; on 21 Nov 2026 a second breeder added a lab's
    // result file to its records, proved a number on it and reloaded (docs/lab-mainnet-test.md,
    // third run). The cell gives that date, and no longer says "not yet tried".
    expect(e['m.live.signed.live']).toMatch(
      / Adding a lab’s result file to another breeder’s records: yes, since 21 November 2026\.$/,
    );
    expect(e['m.live.signed.live']).not.toMatch(/not yet/);
    for (const k of ['test', 'live']) expect(e[`m.live.signed.${k}`]).not.toMatch(/unless one of them shares it/);
    for (const l of Object.values(LANGUAGES)) {
      const s = l.strings as Record<string, string>;
      for (const k of ['t', 'main', 'test', 'live']) expect(s[`m.live.signed.${k}`], k).toBeTruthy();
      expect(s['m.live.signed.not']).toBeUndefined();
      // The cell says "not yet" in its own words, never the "Yes" the other cells start with.
      expect(s['m.live.signed.main']).not.toBe(s['m.live.signed.live']);
    }
    for (const s of [testSite, ...mainnetVariants]) expect(s['m.live.signed.main']).toBe(e['m.live.signed.main']);
    // A document kept on this device only (config/network.ts DEVICE_ONLY_RECORDS_ENABLED): on in
    // every build, but not called live on veilcore.org until one has been sealed and checked there
    // (config/copy.ts DEVICE_ONLY_RUN_ON_MAINNET). Until then its cell says "built, not yet tried".
    expect(rows.find((r) => r.row === 'local')?.has).toEqual([true, true, false]);
    expect(home).toMatch(
      /DEVICE_ONLY_RUN_ON_MAINNET && row === 'local' && col === 'main'\s*\?\s*'m\.live\.local\.live'/,
    );
    const localRun = /export const DEVICE_ONLY_RUN_ON_MAINNET = (true|false);/.exec(
      fs.readFileSync(path.join(SRC, 'config/copy.ts'), 'utf8'),
    )?.[1];
    expect(localRun).toBe('true');
    expect(e['m.live.local.main']).toBe('Built, not yet tried on the main network.');
    // What leaves is said exactly (the id, the proof code, the key binding), never "only the proof code".
    // The one exception is said in the cell itself: a fact the holder chooses to prove (the next row).
    expect(e['m.live.local.test']).toBe(
      'Yes, for document records. Nothing you type is sent to VeilCore: only the record’s ID, its proof code and its key binding. The one exception is a fact you choose to prove (next row).',
    );
    expect(e['m.live.local.live']).toBe(e['m.live.local.test']);
    for (const dict of [appEn, appDe, appEs, appFr, appJa]) {
      const a = dict as Record<string, string>;
      for (const k of ['p1', 'p3', 'text', 'notBacked', 'sent', 'stamp', 'conflict', 'staysHere', 'deleteConfirm'])
        expect(a[`app.doc.local.${k}`], k).toBeTruthy();
    }
    const app = appEn as Record<string, string>;
    expect(app['app.doc.local.p1']).toMatch(/its ID, its proof code and its key binding/);
    expect(app['app.doc.local.p1']).not.toMatch(/Only the proof code/);
    // The backup: never "your backup file holds it" without saying which backup.
    expect(app['app.doc.local.p3']).toMatch(
      /A backup saved earlier doesn’t hold this record, and a passkey copy never does/,
    );
    expect(app['app.doc.local.text']).toMatch(/the backup file you checked/);
    expect(app['app.doc.local.notBacked']).toMatch(/^Not in a backup yet\. This browser holds the only copy/);
    // Everything that leaves, on the record's own page.
    expect(app['app.doc.local.sent']).toMatch(/the record’s ID, its proof code and its key binding/);
    expect(app['app.doc.local.sent']).toMatch(/your network address and the time/);
    expect(app['app.doc.local.sent']).toMatch(
      /passkey copy, it holds this record’s ID and its keys, locked, on VeilCore’s server/,
    );
    expect(app['app.doc.local.stamp']).toMatch(/goes to Midnight through VeilCore’s fee service/);
    // Deleting: what stays behind is said exactly, never "and nothing else" (a passkey copy
    // still holds the id and keys until it is updated; a key stamp stays on Midnight).
    for (const dict of [appEn, appDe, appEs, appFr, appJa]) {
      const a = dict as Record<string, string>;
      expect(a['app.doc.local.deleteConfirm']).toMatch(/Midnight/);
      expect(a['app.doc.local.deleteConfirm']).toMatch(/passkey|Passkey|llave de acceso|clé d’accès|パスキー/);
      for (const k of ['title', 'text', 'export', 'delete', 'deleteConfirm', 'backupNote'])
        expect(a[`app.doc.local.unreadable.${k}`], k).toBeTruthy();
      expect(a['app.doc.local.unreadable.text']).toContain('{id}');
      // Only a backup saved after the damage carries the entry: said as "saved now".
      expect(a['app.doc.local.unreadable.text']).toMatch(
        /saved now|jetzt gespeicherte|guardada ahora|enregistrée maintenant|いまバックアップを保存/,
      );
    }
    expect(app['app.doc.local.deleteConfirm']).not.toMatch(/nothing else/);
    expect(app['app.doc.local.deleteConfirm']).toMatch(
      /VeilCore keeps what it was already sent: the record’s ID, proof code and key binding\. A passkey copy, if you keep one, still holds its ID and keys until you update that copy\. If you date-stamped its key, that stays on Midnight\./,
    );
    // The same words for the same things as the rest of the app, in Spanish and French.
    expect((appEs as Record<string, string>)['app.doc.local.p3']).toMatch(/copia con llave de acceso/);
    expect((appFr as Record<string, string>)['app.doc.local.p3']).toMatch(/copie avec clé d’accès/);
    expect((appEs as Record<string, string>)['app.doc.local.stamp']).toMatch(/sello de fecha.*servicio de tarifas/);
    expect((appFr as Record<string, string>)['app.doc.local.stamp']).toMatch(/Horodater.*service de frais/);
    for (const l of Object.values(LANGUAGES)) {
      const s = l.strings as Record<string, string>;
      for (const k of ['t', 'main', 'test', 'live']) expect(s[`m.live.local.${k}`], k).toBeTruthy();
      expect(s['m.live.local.not']).toBeUndefined();
      expect(s['m.live.local.main']).not.toBe(s['m.live.local.live']);
      // The privacy note says the same thing, in every language.
      expect(s['m.privacy.deviceonly.title']).toBeTruthy();
      expect(s['m.privacy.deviceonly.text']).toBeTruthy();
    }
    for (const s of [testSite, ...mainnetVariants]) expect(s['m.live.local.main']).toBe(e['m.live.local.main']);
    // A production chain as document records, and a number proved from a document kept on the
    // device only (config/network.ts DOCUMENT_CHAIN_ENABLED, DEVICE_ONLY_CLAIMS_ENABLED): on in
    // every build, and neither has been tried on a network. So the veilcore.org cell says "built,
    // not yet tried on the main network" until each has worked there (config/copy.ts), and the
    // test-site cell says "built, not yet tried", never "Yes".
    const copyTs = fs.readFileSync(path.join(SRC, 'config/copy.ts'), 'utf8');
    // The chain first ran on veilcore.org on 16 November 2026; a number proved from a device-only
    // document has not yet.
    for (const [row, flag, run] of [
      ['docchain', 'DOCUMENT_CHAIN_RUN_ON_MAINNET', 'true'],
      ['localclaims', 'DEVICE_ONLY_CLAIMS_RUN_ON_MAINNET', 'true'],
    ] as const) {
      expect(rows.find((r) => r.row === row)?.has).toEqual([true, true, false]);
      expect(home).toMatch(
        new RegExp(`${flag} && row === '${row}' && col === 'main'\\s*\\?\\s*'m\\.live\\.${row}\\.live'`),
      );
      expect(new RegExp(`export const ${flag} = (true|false);`).exec(copyTs)?.[1]).toBe(run);
      expect(e[`m.live.${row}.main`]).toBe('Built, not yet tried on the main network.');
      expect(e[`m.live.${row}.test`]).toMatch(/^Built, not yet tried\. /);
      expect(e[`m.live.${row}.live`]).toMatch(/^Yes\./);
      for (const l of Object.values(LANGUAGES)) {
        const s = l.strings as Record<string, string>;
        for (const k of ['t', 'main', 'test', 'live']) expect(s[`m.live.${row}.${k}`], k).toBeTruthy();
        expect(s[`m.live.${row}.not`]).toBeUndefined();
        expect(s[`m.live.${row}.main`]).toBe(s['m.live.local.main']);
        expect(s[`m.live.${row}.test`]).not.toBe(s[`m.live.${row}.live`]);
        // Neither cell says "Yes" before it has run: not in any language.
        expect(s[`m.live.${row}.test`]).not.toMatch(/^(Yes|Ja|Sí|Oui|あり)/);
      }
      for (const s of [testSite, ...mainnetVariants]) {
        expect(s[`m.live.${row}.main`]).toBe(e[`m.live.${row}.main`]);
        expect(s[`m.live.${row}.test`]).toBe(e[`m.live.${row}.test`]);
      }
    }
    // The chain's links are the holder's statement, said in the cell; the proof is the holder's
    // choice, public on Midnight, and nothing of it goes to the registry.
    expect(e['m.live.docchain.test']).toMatch(/The links are the holder’s statement\.$/);
    expect(e['m.live.docchain.live']).toMatch(/not checked by VeilCore or Midnight\.$/);
    expect(e['m.live.localclaims.test']).toMatch(
      /Your choice, off until you turn it on\. What you prove is public on Midnight; nothing goes to VeilCore’s registry, but VeilCore can tie what you prove to the record\.$/,
    );
    // The same on the record's page and the sealing screen, in every language: what would be
    // published is said before anything is proved, and the wording that said proving is not
    // offered for such a record is gone.
    for (const dict of [appEn, appDe, appEs, appFr, appJa]) {
      const a = dict as Record<string, string>;
      expect(a['app.doc.local.noProve']).toBeUndefined();
      for (const k of [
        'p6',
        'textProved',
        'proved',
        'prove.off',
        'prove.title',
        'prove.text',
        'prove.choice',
        'prove.publish.title',
        'prove.publish.range',
        'prove.publish.exact',
        'prove.publish.noBound',
        'prove.publish.route',
        'prove.confirmExact',
      ])
        expect(a[`app.doc.local.${k}`], k).toBeTruthy();
      for (const k of ['schema', 'label', 'bound', 'direction'])
        expect(a['app.doc.local.prove.publish.range']).toContain(`{${k}}`);
      for (const k of ['schema', 'label', 'value']) expect(a['app.doc.local.prove.publish.exact']).toContain(`{${k}}`);
      expect(a['app.doc.local.prove.confirmExact']).toContain('{value}');
      for (const k of ['prove.text', 'prove.publish.range', 'prove.publish.exact', 'prove.publish.route', 'proved'])
        expect(a[`app.doc.local.${k}`], k).toMatch(/Midnight/);
      // "About" is the holder's statement, and a chain is no stronger than each record's own date.
      for (const k of ['aboutNote', 'aboutHelp', 'carried', 'idOnly', 'namedAs', 'text', 'share.warn', 'sheet.made'])
        expect(a[`app.doc.chain.${k}`], k).toBeTruthy();
      expect(a['app.doc.chain.aboutNote']).toMatch(/VeilCore/);
      expect(a['app.doc.chain.aboutNote']).toMatch(/Midnight/);
    }
    // Review of 16 Nov. A claim names the record's commitment, and the proof code is made from
    // that and the key binding, both of which the registry holds beside the holder key: so
    // VeilCore can tie a claim to the record and to that key, and so can anyone with the check
    // link. Said for every record, in every language, before the button (ProveNumber.tsx).
    for (const dict of [appEn, appDe, appEs, appFr, appJa]) {
      const a = dict as Record<string, string>;
      expect(a['app.claim.tie']).toMatch(/VeilCore/);
      expect(a['app.claim.tie']).toMatch(/Midnight/);
      expect(a['app.claim.tie']).toMatch(/holder key|Inhaberschlüssel|clave de titular|clé de détenteur|保有者キー/);
      for (const k of [
        'local.aboutStaysHere',
        'chain.aboutLocalOnly',
        'chain.share.warnLocal',
        'chain.aboutHolderNote',
        'check.tooLarge',
      ])
        expect(a[`app.doc.${k}`], k).toBeTruthy();
      expect(a['app.sealed.refuse.namesKept']).toBeTruthy();
      expect(a['app.doc.chain.aboutHolderNote']).toMatch(/VeilCore/);
    }
    const prove = fs.readFileSync(path.join(SRC, 'components/document/ProveNumber.tsx'), 'utf8');
    expect(prove.match(/t\('app\.claim\.tie'\)/g)).toHaveLength(3);
    expect(prove.indexOf('data-claim-tie')).toBeLessThan(prove.indexOf('data-prove-go'));
    expect((appEn as Record<string, string>)['app.claim.tie']).toBe(
      'What you prove is public on Midnight in a way that VeilCore, and anyone who has this record’s check link, can tie to this record. VeilCore can also tie it to the holder key that dated the record.',
    );
    for (const l of Object.values(LANGUAGES)) {
      const s = l.strings as Record<string, string>;
      expect(s['m.privacy.deviceonly.text']).toMatch(
        /holder key|Inhaberschlüssel|clave de titular|clé de détenteur|保有者キー/,
      );
      expect(s['m.live.localclaims.test']).toMatch(/can tie|zuordnen|vincular|rattacher|結び付ける/);
    }
    // The chain link's warning marks records kept on this device only, and says what copying it hands over.
    const detail = fs.readFileSync(path.join(SRC, 'components/document/DocumentDetail.tsx'), 'utf8');
    expect(detail).toMatch(/isKeptOnDeviceOnly\(r\) \? ` \(\$\{t\('app\.doc\.local\.homeLine'\)\}\)`/);
    expect(detail).toContain("t('app.doc.chain.share.warnLocal')");
    // "VeilCore's registry", not "VeilCore": a number proved "exactly" went through VeilCore's fee service.
    expect((appEn as Record<string, string>)['app.doc.chain.share.warnLocal']).toBe(
      'Nothing typed into a record kept on this device only was ever sent to VeilCore’s registry. Copying this link hands what was typed into each one it carries (marked above, and this record if it is one) to whoever receives it.',
    );
    for (const dict of [appDe, appEs, appFr, appJa])
      expect((dict as Record<string, string>)['app.doc.chain.share.warnLocal']).toMatch(
        /Register von VeilCore|registros? de VeilCore|registre de VeilCore|VeilCoreのレジストリ/,
      );
    // The holder's own "About" links: opening one asks the registry about that ID.
    expect(fs.readFileSync(path.join(SRC, 'components/document/DocumentParts.tsx'), 'utf8')).toMatch(
      /!checker \? ` \$\{t\('app\.doc\.chain\.aboutHolderNote'\)\}` : ''/,
    );
    const appE0 = appEn as Record<string, string>;
    // The slots' labels, short, in a grower's words; the unit is picked beside the box and the
    // sealed value is said under it (units.ts), so a label no longer names one. "Grow area", not
    // "Canopy": the sealed field is the floor area under cultivation.
    expect(
      ['plants', 'plantsInFlower', 'areaSquareMetres', 'plantsHarvested', 'wetWeightGrams', 'dryWeightGrams'].map(
        (k) => (appEn as Record<string, string>)[`app.doc.slot.${k}`],
      ),
    ).toEqual([
      'Plants in the batch',
      'Of those, plants in flower',
      'Grow area',
      'Plants harvested',
      'Wet weight at harvest',
      'Dry weight, as packaged or stored',
    ]);
    // Said once, above the numbers: only the holder sees them, nobody checks them, and the rest of the form is shown.
    expect(appE0['app.doc.chain.f.numbersHelp']).toMatch(/^Only you can see these\./);
    expect(appE0['app.doc.chain.f.numbersHelp']).toMatch(
      /Everything else on this form is shown to anyone you share the record with\.$/,
    );
    const appE = appEn as Record<string, string>;
    expect(appE['app.doc.local.prove.text']).toMatch(/^Off unless you turn it on here\./);
    expect(appE['app.doc.local.prove.text']).toMatch(/Nothing is sent to VeilCore’s registry\./);
    expect(appE['app.doc.local.prove.publish.range']).toMatch(
      /^On Midnight, public and permanent: the form “\{schema\}”, the field “\{label\}”, the limit \{bound\} and the direction \(\{direction\}\)/,
    );
    expect(appE['app.doc.local.prove.publish.range']).toMatch(
      /The number itself is not published\. Every limit you prove narrows it\.$/,
    );
    expect(appE['app.doc.local.prove.publish.exact']).toMatch(/and the number itself, \{value\}/);
    expect(appE['app.doc.local.prove.publish.route']).toMatch(
      /through VeilCore’s fee service, which sees what is published, and your network address\. Nothing is sent to VeilCore’s registry\. The number is what you typed, not what a lab measured\.$/,
    );
    // Once something was proved, the page no longer says nothing typed was sent to VeilCore:
    // only that none of it went to the registry (DocumentDetail.tsx, hasClaims).
    expect(appE['app.doc.local.textProved']).toMatch(
      /^Nothing typed into this record was sent to VeilCore’s registry, locked or not\./,
    );
    expect(fs.readFileSync(path.join(SRC, 'components/document/DocumentDetail.tsx'), 'utf8')).toMatch(
      /hasClaims \? 'app\.doc\.local\.textProved' : 'app\.doc\.local\.text'/,
    );
    expect(appE['app.doc.chain.aboutNote']).toBe(
      '“About” is the holder’s own statement, sealed with this record. Neither VeilCore nor Midnight checks it against the record it names. A chain of records is only as strong as each record’s own date and proof code.',
    );
    expect(appE['app.doc.chain.f.numbersHelp']).toMatch(/nobody weighs or checks them/);
    // No ownership words in what was added, and nothing called compliance with any rule.
    for (const [k, v] of Object.entries(appE))
      if (/^app\.doc\.(chain|local\.prove)/.test(k))
        expect(v, k).not.toMatch(/\b(owns|owned|owner|ownership|you own|prove you)\b|complian|regulat/i);
    // What the privacy note promises is what the code sends (veilcore/device-only.test.ts): the
    // record ID, the proof code and the key binding, and that such a record can't be given back.
    expect(e['m.privacy.deviceonly.text']).toMatch(/nothing you type into it is sent to our server, locked or not\./);
    expect(e['m.privacy.deviceonly.text']).toMatch(
      /What we do get: the record ID, its proof code and its key binding, so it can be dated; your network address and the time/,
    );
    expect(e['m.privacy.deviceonly.text']).toMatch(
      /passkey copy, the record’s ID and its keys inside that locked copy/,
    );
    expect(e['m.privacy.deviceonly.text']).toMatch(/goes to Midnight through our fee service/);
    // The one exception to "nothing you type is sent", said in the same note, in every language:
    // a number the holder chooses to prove (docs/device-only-records.md, "Proving a number").
    expect(e['m.privacy.deviceonly.text']).toMatch(
      /One exception, and only if you choose it: if you prove one of its numbers, a fact about that number goes to Midnight through our fee service and is public for good\. That is the limit you set and its direction or, if you prove the number exactly, the number itself\. None of it goes to our registry\. But what you prove is public, and we, and anyone who has the record’s check link, can tie it to the record; we can also tie it to the holder key that dated it\./,
    );
    for (const l of Object.values(LANGUAGES))
      expect((l.strings as Record<string, string>)['m.privacy.deviceonly.text']).toMatch(
        /One exception, and only if you choose it|Eine Ausnahme, und nur, wenn Sie sie wählen|Una excepción, y solo si usted la elige|Une exception, et seulement si vous la choisissez|例外が1つあり/,
      );
    expect(e['m.privacy.deviceonly.text']).toMatch(/We can’t give such a record back/);
    expect(e['m.privacy.deviceonly.text']).toMatch(/a backup file saved after it was sealed/);
    // Prove-by-link checks a key, not the record.
    // The record names its own key (SPEC 3.6.1, docs/identity-in-record.md).
    expect(e['m.live.prove.test']).toBe(
      "Yes. Their page checks on the network that you control the record's own key. The record named that key when it was sealed, so it can't be swapped.",
    );
    // Bitcoin: the live registry stamps every sealed batch; the test site's registry runs
    // with OpenTimestamps off (docs/no-wallet-run-12oct.md), so there is no test cell.
    // The "Not yet" cell (getting the stamp file from the website) goes once the plant page
    // offers it.
    const stampButton = says(
      fs.readFileSync(path.join(SRC, 'components/RecordDetail.tsx'), 'utf8') +
        fs.readFileSync(path.join(SRC, 'components/SettlementStatus.tsx'), 'utf8'),
      'Download Bitcoin stamp file',
    );
    expect(rows.find((r) => r.row === 'btc')?.has).toEqual([true, false, !stampButton]);
    expect(e['m.live.btc.main']).toMatch(/block 971004 on 11 October/);
    // Checked on 15 October with VeilCore's own script against two block explorers
    // (docs/bitcoin-stamp-check-11oct.md); the official client with a full node is not done,
    // and the copy keeps saying so until it is: as what we haven't done, not as a to-do that
    // reads stale weeks later (outside audit, 10 Dec 2026).
    expect(e['m.live.btc.main']).toMatch(/checked against two block explorers on 15 October/);
    expect(e['m.live.btc.main']).toMatch(/We haven't checked it with the official tool and a full node\.$/);
    // The tool is named for technical readers.
    expect(e['m.tech.btc.p']).toMatch(
      /block 971004 on 11 October\. Checked on 15 October against two block explorers: the stamp leads to Bitcoin blocks 971004 and 971005\. We haven't checked it with the official OpenTimestamps tool and a full Bitcoin node\./,
    );
    // The official-tool caveat stays wherever the explorer check is mentioned, in every
    // language, until docs/bitcoin-stamp-check-11oct.md records an official-client pass.
    const stampDoc = fs.readFileSync(path.resolve(SRC, '../../docs/bitcoin-stamp-check-11oct.md'), 'utf8');
    expect(stampDoc).toMatch(/^## Result \(15 Oct 2026\)/m);
    expect(stampDoc).toMatch(/Not yet checked with the\s+official OpenTimestamps client and a full Bitcoin node\./);
    const CAVEAT: Record<Lang, RegExp> = {
      en: /We haven't checked it with the official (OpenTimestamps )?tool and a full (Bitcoin )?node\./,
      de: /Mit dem offiziellen (OpenTimestamps-)?Werkzeug und einem vollständigen (Bitcoin-)?Knoten haben wir ihn nicht geprüft\./,
      fr: /Nous ne l’avons pas vérifié avec l’outil officiel (OpenTimestamps )?et un nœud (Bitcoin )?complet\./,
      es: /No lo hemos comprobado con la herramienta oficial (de OpenTimestamps )?y un nodo completo( de Bitcoin)?\./,
      ja: /公式ツールと(Bitcoinの)?フルノード(による|での)確認はしていません/,
    };
    const STALE = /still to do|steht noch aus|reste à faire|Aún falta|確認はまだです/;
    const BTC_KEYS = ['m.postB.text', 'm.tech.btc.p', 'm.live.btc.main'] as const;
    for (const l of Object.keys(CAVEAT) as Lang[]) {
      for (const k of BTC_KEYS) {
        const v = LANGUAGES[l].strings[k];
        expect(v, `${l} ${k}`).toMatch(/971004/);
        expect(v, `${l} ${k}`).toMatch(CAVEAT[l]);
        expect(v, `${l} ${k}`).not.toMatch(STALE);
      }
    }
    const docs = path.resolve(SRC, '../../docs');
    expect(fs.readFileSync(path.join(docs, 'no-wallet-run-12oct.md'), 'utf8')).toMatch(
      /veilcore-api-preprod.*OpenTimestamps off/s,
    );
  });
  it('names and links the test site (round 5)', () => {
    expect(home).toContain("const TEST_SITE_URL = 'https://test.veilcore.org';");
    expect(home).toMatch(/<a href=\{TEST_SITE_URL\}/);
    expect(en['m.live.colTest']).toBe('test.veilcore.org');
    // No "(going live this week)": a date like that goes stale (persona review, 17 Oct).
    expect(Object.keys(en)).not.toContain('m.live.colTestNote');
    expect(home).not.toMatch(/colTestNote|going live/);
  });
  it('the "Not yet" column shows only while some row has a cell in it', () => {
    expect(home).toMatch(/const showNot = rows\.some\(\(r\) => r\[3\]\);/);
    expect(home).toMatch(/\{showNot && <th scope="col">\{t\('m\.live\.colNot'\)\}<\/th>\}/);
    expect(home).toMatch(/\.filter\(\(\[col\]\) => col !== 'not' \|\| showNot\)/);
  });
  it('on the test site itself, the column is "This test site", with no link to itself (round 6)', () => {
    expect(en['m.live.colTestHere']).toBe('This test site (test.veilcore.org)');
    // The test site shows colTestHere; every other build the link.
    const th = home.match(/\{IS_TEST_SITE \? \(([\s\S]*?)\) : \(([\s\S]*?)\)\}\s*<\/th>/);
    expect(th, 'the test column heading branches on IS_TEST_SITE').toBeTruthy();
    expect(th?.[1]).toContain("t('m.live.colTestHere')");
    expect(th?.[1]).not.toMatch(/TEST_SITE_URL|colTestNote/);
    expect(th?.[2]).toMatch(/<a href=\{TEST_SITE_URL\}[\s\S]*m\.live\.colTest'/);
    // IS_TEST_SITE is the same test as the one that picks en-testchain.ts.
    expect(fs.readFileSync(path.join(HERE, 'index.tsx'), 'utf8')).toMatch(
      /export const IS_TEST_SITE = THIS_BUILD\.realChain;/,
    );
    expect(ja['m.live.colTestHere']).toBe('このテストサイト（test.veilcore.org）');
  });
  it('shows on the mainnet site too, so it carries no test-network or demo wording', () => {
    const shown = Object.entries(en).filter(([k]) => /^m\.(live|postA|postB)\./.test(k));
    for (const [k, v] of shown) {
      expect(v, k).not.toMatch(/test[ -]network|preprod|\bpreview\b|test server|test registry|test version/i);
      expect(v, k).not.toMatch(/\bdemos?\b/i);
    }
  });
});

describe('the check page reading Midnight itself, per build (round 7)', () => {
  // The app footer is plain since the persona review (17 Oct); the technical paragraph lives in
  // the home page's technical section only.
  const CHECK_KEYS = ['m.tech.check.p'] as const;
  /** The text around the check page's sentence (and the date sentence it hangs off). */
  const around = (v: string): string => {
    const i = v.search(/ Its date comes from one transaction on Midnight| The check page /);
    const j = v.search(/ (Looking a record up by its identifier|Records sealed since 14 October)/);
    expect(i, v).toBeGreaterThan(0);
    expect(j, v).toBeGreaterThan(i);
    return v.slice(0, i) + v.slice(j);
  };
  it('nothing says checking a date needs an explorer look-up any more', () => {
    for (const s of ALL_ENGLISH) {
      expect(
        offenders(s, /also needs a look-up on a Midnight explorer|a look-up on a Midnight explorer gives/i),
      ).toEqual([]);
    }
  });
  it('en.ts (every build without an overlay) says it reads Midnight only when it can', () => {
    expect(en['m.tech.check.p']).toMatch(
      /The check page looks that transaction up on Midnight itself when it can reach Midnight; otherwise it says the date is our registry's report, and you can look it up on a Midnight explorer\./,
    );
    expect(en['m.tech.check.p']).toMatch(
      /The evidence bundle's verify\.html does the recomputing offline and names the transaction and root to look up\./,
    );
  });
  it('the test site says it reads Midnight itself through the sponsor relay, when it can reach Midnight', () => {
    for (const k of CHECK_KEYS) {
      expect(testSite[k], k).toMatch(/looks that transaction up on Midnight itself when it can reach Midnight\./);
      expect(testSite[k], k).not.toMatch(/once our read-only relay/);
    }
    // Every language's test-site overlay says the same.
    const WHEN: Record<string, RegExp> = {
      de: /selbst auf Midnight nach, wenn sie Midnight erreicht\./,
      fr: /consulte elle-même cette transaction sur Midnight quand elle peut joindre Midnight\./,
      es: /consulta esa transacción en Midnight por sí misma cuando puede llegar a Midnight\./,
      ja: /Midnightに接続できればそのトランザクションをMidnight上で自ら照会します。/,
    };
    for (const [lang, re] of Object.entries(WHEN)) {
      const o = networkOverlay(TEST_SITE, lang as Lang) as Record<string, string>;
      for (const k of CHECK_KEYS) expect(o[k], `${lang} ${k}`).toMatch(re);
    }
    // A test build reads through the indexer its chain features use (the sponsor's relay).
    expect(readIndexersFor('preprod', { indexer: 'https://sponsor.example/indexer' })).toEqual([
      'https://sponsor.example/indexer',
    ]);
  });
  it('veilcore.org says it will, until a build has the read-only relay; then that it does', () => {
    for (const k of CHECK_KEYS) {
      expect(mainnetNoRelay[k], k).toMatch(
        /The check page will read Midnight itself once our read-only relay is live; until then it says the date is our registry's report, and you can look the transaction up yourself( on a Midnight explorer)?\./,
      );
      expect(mainnetNoRelay[k], k).not.toMatch(/looks that transaction up on Midnight itself/);
      expect(mainnetRelay[k], k).toMatch(/looks that transaction up on Midnight itself\./);
      expect(mainnetRelay[k], k).not.toMatch(/once our read-only relay/);
    }
    // On mainnet only the relay counts: a leftover test indexer never makes it "read".
    expect(readIndexersFor('mainnet', { indexer: 'https://sponsor.example/indexer' })).toEqual([]);
    expect(readIndexersFor('mainnet', { relay: 'https://relay.example/indexer' })).toEqual([
      'https://relay.example/indexer',
    ]);
    // The flag the build uses is that same list being non-empty.
    const config = fs.readFileSync(path.join(SRC, 'veilcore/chain/config.ts'), 'utf8');
    expect(config).toMatch(/export const CHAIN_READS: boolean = READ_INDEXERS\.length > 0;/);
    expect(fs.readFileSync(path.join(HERE, 'index.tsx'), 'utf8')).toMatch(/chainReads: CHAIN_READS,/);
  });
  it('the app footer is plain in every build and language; the look-up sentence is in the technical section', () => {
    for (const lang of ['en', 'de', 'es', 'fr', 'ja'] as Lang[]) {
      for (const build of [TEST_SITE, MAINNET, { ...MAINNET, chainReads: true }]) {
        const o = networkOverlay(build, lang) as Record<string, string>;
        expect(o['footer.about'], `${lang} overlay`).toBeUndefined();
      }
    }
    expect(en['footer.about']).toBe('An open record format for plant, animal and microbial genetics.');
    expect(en['footer.howCheck']).toBe('How checking works →');
    for (const s of [en, testSite, mainnetNoRelay, mainnetRelay])
      expect(s['m.tech.check.p']).toMatch(/Looking a record up by its identifier on this site uses our server\.$/);
    const footer = fs.readFileSync(path.join(SRC, 'components/AppFooter.tsx'), 'utf8');
    expect(footer).toMatch(/to="\/how-it-works#technical"[\s\S]*footer\.howCheck/);
  });
  it('the overlays change only the check page sentence', () => {
    for (const s of [testSite, mainnetNoRelay, mainnetRelay])
      for (const k of CHECK_KEYS) expect(around(s[k]), k).toBe(around(en[k]));
  });
  it('the Japanese mainnet overlay follows the relay flag too', () => {
    for (const chainReads of [true, false]) {
      const o = jaMainnet({ ...BUILD, chainReads });
      expect(o['m.tech.check.p']).toMatch(chainReads ? /Midnight上で自ら照会します/ : /読み取り専用リレーが稼働すれば/);
      expect(o['footer.about']).toBeUndefined();
      expect(o['m.live.chain.main']).toBe(chainReads ? 'あり。' : undefined);
    }
  });
});

describe('round 3: what a page may claim', () => {
  const SITES = { en, testSite, ...Object.fromEntries(mainnetVariants.map((m, i) => [`mainnet${i}`, m])) };
  it('never says lab files never leave your computer (a lab report is uploaded, locked)', () => {
    for (const [site, s] of Object.entries(SITES)) {
      expect(offenders(s, /lab files never leave|lab files (and genetic data )?(stay|remain) on/i), site).toEqual([]);
      expect(offenders(s, /Lab files and genetic data files never leave/i), site).toEqual([]);
    }
  });
  it('prove-by-link says it checks a key, never that you hold the record', () => {
    for (const [site, s] of Object.entries(SITES)) {
      expect(offenders(s, /that you hold the record|shows you hold it/i), site).toEqual([]);
      expect(s['m.for.6p'], site).toMatch(
        /you control your record's own key\. Your record named that key when it was sealed, so it can't be swapped\./,
      );
      expect(s['m.for.6p'], site).toMatch(/It says nothing about who you are or who bred the plant\./);
      // The old "your statement" wording predates the record naming its key.
      expect(offenders(s, /key you registered for this record|your statement for now/i), site).toEqual([]);
    }
  });
  it('no lab is called confirmed or checked by VeilCore', () => {
    for (const [site, s] of Object.entries(SITES)) {
      expect(offenders(s, /confirmed by a lab|lab[- ]confirmed|receiver confirms it/i), site).toEqual([]);
      expect(offenders(s, /we've checked that the key|VeilCore (has )?checked/i), site).toEqual([]);
      expect(s['m.open.3p'], site).toMatch(/VeilCore doesn't vouch for any lab/);
      // A mark says exactly what was checked (docs/lab-name-checks.md).
      expect(s['m.open.3p'], site).toMatch(
        /matched that name to a public license or accreditation listing, and on what day/,
      );
      // The accreditation shown is whatever the key's holder declared; nobody checks it.
      expect(s['m.open.3p'], site).toMatch(/any accreditation its holder declared \(we don't check that\)/);
      expect(offenders(s, /name and accreditor registered/i), site).toEqual([]);
      expect(
        offenders(s, /operator has marked that name|verified lab|approved lab|certified by VeilCore/i),
        site,
      ).toEqual([]);
    }
  });
  it("a key's own date stamp is never said to date the record", () => {
    for (const [site, s] of Object.entries(SITES)) {
      expect(
        offenders(
          s,
          /browser (date[- ])?stamps each record|browser date-stamps each record|stamps? (each|your) record from the browser/i,
        ),
        site,
      ).toEqual([]);
    }
  });
  it('every site, veilcore.org included, says a locked lab report is kept 180 days (16 Oct)', () => {
    for (const s of [en, testSite, ...mainnetVariants]) {
      expect(s['m.privacy.stored.text']).toMatch(
        /Locked lab reports a lab sends you: stored locked, without the key, and deleted after 180 days/,
      );
      expect(s['m.privacy.local.text']).toMatch(/A lab report reaches our server only when a lab sends it back to you/);
      expect(s['m.faq.4a']).toMatch(/deleted after 180 days/);
      expect(s['m.privacy.who.text']).toMatch(/deleted 180 days after they arrive/);
      // With the site and the year, like the table cell (outside audit, 10 Dec 2026).
      expect(s['m.for.4p']).toMatch(
        / On veilcore\.org since 16 October 2026\. Built, not yet tried on the main network\.$/,
      );
      expect(
        offenders(s, /test site first|turned off for now|Not on this website yet: it's on the test site/i),
      ).toEqual([]);
    }
    // Japanese on veilcore.org says the same (its mainnet overlay no longer replaces these).
    const jaMain = { ...ja, ...networkOverlay(MAINNET, 'ja') } as Record<string, string>;
    expect(jaMain['m.privacy.stored.text']).toMatch(/180日後に削除します/);
    expect(jaMain['m.faq.4a']).toMatch(/180日後に削除されます/);
    expect(jaMain['m.for.4p']).not.toMatch(/まずテストサイト/);
  });
  it('a locked lab report waits on our server unread; nothing says VeilCore "holds" it', () => {
    // Read as "VeilCore keeps people's files". Only a lab report coming back is ever on our
    // server, locked in the lab's browser, and VeilCore can't open it.
    const holds = /holds only the locked file|only ever holds the locked file|holds the locked file/i;
    for (const [site, s] of Object.entries(SITES)) {
      expect(offenders(s, holds), site).toEqual([]);
      // Never more than "stored locked, and we don't have the key": VeilCore also serves the
      // app's code, so "can't read it" would claim more than the design shows (round 2).
      expect(s['m.for.4p'], site).toMatch(
        /The locked file waits on VeilCore's server for you to open, and we don't have its key\. VeilCore records who signed; it doesn't vouch for the result\./,
      );
      expect(offenders(s, /VeilCore can't read|VeilCore can’t read|unreadable to us/i), site).toEqual([]);
    }
    const old: Record<Exclude<Lang, 'en'>, RegExp> = {
      de: /VeilCore hält nur die verschlossene Datei/,
      fr: /VeilCore ne garde que le fichier verrouillé/,
      es: /VeilCore solo guarda el archivo cerrado/,
      ja: /VeilCoreが保持するのは鍵のかかったファイル/,
    };
    const cantRead: Record<Exclude<Lang, 'en'>, RegExp> = {
      de: /wir haben ihren Schlüssel nicht/,
      fr: /nous n’avons pas sa clé/,
      es: /nosotros no tenemos su clave/,
      ja: /私たちはその鍵を持っていません/,
    };
    for (const lang of ['de', 'fr', 'es', 'ja'] as const) {
      const { strings, testchain } = LANGUAGES[lang];
      const shown = { ...strings, ...testchain } as Record<string, string>;
      expect(offenders(shown, old[lang]), lang).toEqual([]);
      expect(strings['m.for.4p'], lang).toMatch(cantRead[lang]);
    }
    // On veilcore.org in Japanese, m.for.4p is ja.ts's own (the mainnet overlay no longer replaces it).
    const jaMain = { ...ja, ...networkOverlay(MAINNET, 'ja') } as Record<string, string>;
    expect(jaMain['m.for.4p']).toMatch(cantRead.ja);
    expect(offenders(jaMain, old.ja)).toEqual([]);
    const lab = fs.readFileSync(path.join(SRC, 'components/flow/LabResults.tsx'), 'utf8');
    expect(lab).not.toMatch(holds);
    expect(appText(lab)).not.toMatch(holds);
    expect(appText(lab)).toContain(
      'The locked file waits on VeilCore’s server for the breeder to open, and VeilCore doesn’t have its key.',
    );
    const video = fs.readFileSync(path.join(SRC, '..', 'media-src/explainer/explainer.html'), 'utf8');
    expect(video).not.toMatch(holds);
    expect(video).toContain('>VeilCore doesn’t have its key</div>');
    expect(video).not.toMatch(/VeilCore can’t read/);
  });
  it('the wording above holds only while lab reports are on everywhere, mainnet included', () => {
    // If one network is switched off again (labResultsEnabledFor in config/network.ts),
    // m.for.4p, m.faq.4a, m.privacy.* and m.live.results.* must say so for that site.
    for (const n of ['mainnet', 'preprod', 'preview', 'undeployed']) expect(labResultsEnabledFor(n), n).toBe(true);
  });
});

describe('animal records (16 Oct 2026): where they can be logged', () => {
  const OLD = {
    en: /aren't published yet|set up for plants|only on the test site|on the test site:|a draft/,
    de: /noch nicht veröffentlicht|für Pflanzen eingerichtet|Testseite|Entwurf/,
    es: /aún no están publicados|pensada para plantas|sitio de prueba|borrador/,
    fr: /pas encore publiés|prévue pour les plantes|site de test|brouillon/,
    ja: /まだ公開されていません|植物向け|テストサイト|草案/,
  };
  const NOW = /You can log an animal on this site: its individual ID, sire and dam, and a DNA report\.$/;
  it('every site, veilcore.org included, says animals can be logged there; the fields are no draft', () => {
    for (const site of [en as Record<string, string>, testSite, ...mainnetVariants]) {
      expect(site['m.for.5p']).toMatch(NOW);
      expect(site['m.for.5p']).not.toMatch(OLD.en);
    }
    // The mainnet overlays don't replace it any more: veilcore.org says what the test site says.
    for (const f of [true, false]) {
      const flags = { claimsOnMainnet: f, policyApproved: f };
      expect(mainnetStrings(flags)['m.for.5p']).toBeUndefined();
      expect(jaMainnet(flags)['m.for.5p']).toBeUndefined();
    }
  });
  it('only the last sentence changed: the paragraph still opens as before', () => {
    for (const site of [en as Record<string, string>, ...mainnetVariants])
      expect(site['m.for.5p']).toMatch(
        /^Herd books keep the pedigree\. A record can give each entry a date nobody can move earlier, without publishing the genotype\. /,
      );
  });
  it('every translation drops the old sentences', () => {
    for (const l of ['de', 'es', 'fr', 'ja'] as const) {
      expect(LANGUAGES[l].strings['m.for.5p'], l).not.toMatch(OLD[l]);
      expect(LANGUAGES[l].strings['m.for.5p'], l).not.toBe(en['m.for.5p']);
    }
    expect(ja['m.for.5p']).toContain('このサイトでは、動物の個体識別番号');
  });
  it('the words follow the switch: animal logging is on for every network, mainnet included', () => {
    // If one network is switched off again, m.for.5p must say so for that site.
    for (const n of ['mainnet', 'preprod', 'preview', 'undeployed']) expect(animalRecordsEnabledFor(n), n).toBe(true);
  });
});

describe('US spelling (round 6)', () => {
  it('"license", never "licence", in every English the site shows', () => {
    const files = ['en.ts', 'en-mainnet.ts', 'en-testchain.ts'].map((f) => fs.readFileSync(path.join(HERE, f), 'utf8'));
    for (const f of files) expect(f).not.toMatch(/licenc/i);
    for (const s of ALL_ENGLISH) expect(offenders(s, /licenc/i)).toEqual([]);
  });
});

describe('Japanese (round 6)', () => {
  const FLAGS = [true, false].flatMap((claimsOnMainnet) =>
    [true, false].flatMap((policyApproved) =>
      [true, false].map((chainReads) => ({ claimsOnMainnet, policyApproved, chainReads })),
    ),
  );
  /** The Japanese page as each build shows it. */
  const jaOn = (build: typeof MAINNET) => ({ ...ja, ...networkOverlay(build, 'ja') }) as Record<string, string>;
  const jaMainnetSites = FLAGS.map((f) => jaOn({ ...MAINNET, ...f }));
  const jaSites = [ja as Record<string, string>, jaOn(TEST_SITE), ...jaMainnetSites];

  it('headings in two halves join with a space only in languages that use spaces', () => {
    expect(LANGUAGES.ja.spaces).toBe(false);
    for (const l of ['en', 'de', 'fr', 'es'] as Lang[]) expect(LANGUAGES[l].spaces, l).toBe(true);
    // No language without spaces other than Japanese (Chinese would need the same).
    expect(Object.keys(LANGUAGES).sort()).toEqual(['de', 'en', 'es', 'fr', 'ja']);
    for (const f of [
      'Home.tsx',
      'Founders.tsx',
      'Fold.tsx',
      'HowItWorks.tsx',
      'night-parts.tsx',
      'LiveWhere.tsx',
      'Gallery.tsx',
      'Claims.tsx',
    ]) {
      const src = fs.readFileSync(path.join(SRC, 'components/site', f), 'utf8');
      // `{t('…')} <em>` or `</strong> {children}` would put an ASCII space into Japanese.
      expect(src, f).not.toMatch(/\)\} <em>|<\/em> \{t\(|<\/strong> \{children\}/);
    }
    // No Japanese string carries a space between two Japanese characters.
    for (const s of jaSites)
      expect(offenders(s, /[\u3040-\u30ff\u3400-\u9fff] [\u3040-\u30ff\u3400-\u9fff]/)).toEqual([]);
  });
  it('headings and short lines break between phrases in Japanese, with a fallback', () => {
    const css = fs.readFileSync(path.join(SRC, 'components/site/site.css'), 'utf8');
    const block = css.slice(css.indexOf('.vcm:lang(ja)'));
    expect(block).toMatch(
      /:is\(\s*h1,\s*h2,\s*h3,\s*h4,\s*summary,\s*dt,\s*th,[\s\S]*?\)\s*\{\s*line-break: strict;\s*word-break: auto-phrase;/,
    );
    expect(block).toMatch(
      /@supports not \(word-break: auto-phrase\) \{[\s\S]*?word-break: keep-all;\s*overflow-wrap: anywhere;/,
    );
    // The lang the CSS keys on is on the page's own root, not only on <html>.
    expect(fs.readFileSync(path.join(SRC, 'components/site/SiteShell.tsx'), 'utf8')).toMatch(
      /<div className="vcm" lang=\{lang\}>/,
    );
  });
  it('uses one term per idea', () => {
    const all = [ja, jaTestchain, ...FLAGS.map((f) => jaMainnet(f))] as Record<string, string>[];
    const OTHER_TERMS =
      /育種家|育種者|ブラウザー|受領確認|ラボ報告書|DNA検査報告書|テストネット(?!ワーク)|ラボ契約|固定|所有|植物を登録/;
    // A button's own label, quoted, is the app's word, not the page's: 「受領確認済み」 is the
    // royalty screen's status (app.roy.st.received), named in the licenses cell.
    const unquoted = (s: Record<string, string>) =>
      Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v.split('「受領確認済み」').join('')]));
    for (const s of all) expect(offenders(unquoted(s), OTHER_TERMS)).toEqual([]);
    expect(ja['m.live.lic.live']).toContain('「受領確認済み」');
    expect(ja['m.hero.bredBy']).toBe('育成者');
    expect(ja['m.contact.1t']).toBe('育成者とラボの方');
    expect(ja['m.hero.lede']).toMatch(/育成者、種苗会社、ラボのために/);
  });
  it('the mainnet site in Japanese is in Japanese, and says what the English says', () => {
    for (const f of FLAGS) {
      const o = jaMainnet(f);
      // Every sentence the English mainnet overlay changes has its Japanese.
      expect(Object.keys(o).sort()).toEqual(
        [...new Set([...Object.keys(mainnetStrings(f)), 'm.status.keyTitle'])].sort(),
      );
      expect(networkOverlay({ ...MAINNET, ...f }, 'ja')).toEqual({ ...mainnetStrings(f), ...o });
      // The scheduled job has run on mainnet (SCHEDULED_ANCHORING_RUN_ON_MAINNET): never "by hand",
      // and no interval.
      for (const k of ['m.hero.status', 'm.demo.lede', 'm.stat2.s', 'm.privacy.lede', 'm.privacy.test.text'] as const)
        expect(o[k], k).not.toMatch(/手作業|毎時/);
      expect(o['m.status.keyText']).toMatch(
        f.policyApproved ? /書面のメンテナンスポリシーに基づき公表します/ : /提案段階/,
      );
      expect(`${o['m.status.keyText']}${o['m.status.keyLink']}`).not.toMatch(f.policyApproved ? /提案/ : /基づき公表/);
      expect(o['m.status.keyText']?.includes('クレーム用コントラクトにはメンテナンス鍵がなく')).toBe(f.claimsOnMainnet);
      expect(o['m.claims.status']).toMatch(
        f.claimsOnMainnet ? /メインネットワーク上にあります/ : /メインネットワークにはまだなく/,
      );
      // Lab reports are on veilcore.org too (16 Oct): ja.ts's own sentences apply there.
      for (const k of ['m.for.4p', 'm.faq.4a', 'm.privacy.local.text', 'm.privacy.who.text'] as const)
        expect(o[k], k).toBeUndefined();
      expect(o['m.privacy.stored.text']).toMatch(
        /180日後に削除します。サーバーはRailway上でホストされているVeilCoreのレジストリです。$/,
      );
    }
    // Outside the dated posts, nothing on the Japanese mainnet page says test network or demo.
    for (const s of jaMainnetSites) {
      const shown = Object.entries(s).filter(([k]) => !(DATED_POSTS as readonly string[]).includes(k));
      expect(
        shown.filter(([, v]) => /テストネットワーク|preprod|テストサーバー|テスト用レジストリ|テスト版|デモ/.test(v)),
      ).toEqual([]);
    }
    // German, French and Spanish have their own mainnet overlays now (de/es/fr-mainnet.ts): every
    // key the English sets, in their own words.
    for (const l of ['de', 'fr', 'es'] as Lang[]) {
      const own = networkOverlay(MAINNET, l);
      expect(Object.keys(own).sort(), l).toEqual(Object.keys(mainnetStrings(BUILD)).sort());
      expect(own['m.hero.status'], l).not.toBe(mainnetStrings(BUILD)['m.hero.status']);
    }
  });
});

describe('the updates', () => {
  it('have the mainnet launch and the first Bitcoin stamp, with the facts from the docs', () => {
    expect(en['m.postA.date']).toBe('8 Oct 2026');
    expect(en['m.postA.text']).toMatch(/Both contracts are deployed on Midnight's main network/);
    expect(en['m.postA.text']).toMatch(/The claims contract has no maintenance key/);
    expect(en['m.postB.date']).toBe('11 Oct 2026');
    expect(en['m.postB.text']).toMatch(/block 971004/);
    expect(en['m.postB.text']).toMatch(
      /Checked on 15 October against two block explorers: the stamp leads to Bitcoin blocks 971004 and 971005\. We haven't checked it with the official OpenTimestamps tool and a full Bitcoin node\.$/,
    );
    const docs = path.resolve(SRC, '../../docs');
    expect(fs.readFileSync(path.join(docs, 'mainnet-completeness.md'), 'utf8')).toMatch(/Bitcoin block 971004/);
    expect(fs.readFileSync(path.join(docs, 'deployment-record-revision-4.md'), 'utf8')).toMatch(
      /\*\*Deployed:\*\* 8 October 2026/,
    );
  });
  it('the posts since 16 Nov say what ran on the main network, and only what the docs record', () => {
    // UPDATES in night-parts.tsx: newest first, each linked to a document that exists, its
    // date the same as the English post's.
    const parts = fs.readFileSync(path.join(SRC, 'components/site/night-parts.tsx'), 'utf8');
    const list = [...parts.matchAll(/\{ key: '(post\w+)', doc: '([^']+)', iso: '(\d{4}-\d{2}-\d{2})' \}/g)];
    expect(list.slice(0, 5).map((m) => m[1])).toEqual(['postK', 'postJ', 'postI', 'postH', 'postG']);
    const isos = list.map((m) => m[3]);
    expect(isos).toEqual([...isos].sort().reverse());
    const docs = path.resolve(SRC, '../../docs');
    const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    for (const [, key, doc, iso] of list) {
      expect(fs.existsSync(path.join(docs, doc)), doc).toBe(true);
      const [y, m, d] = iso.split('-').map(Number);
      expect(en[`m.${key}.date` as StringKey], key).toBe(`${d} ${month[m - 1]} ${y}`);
    }
    // Runs on mainnet, each recorded in docs/where-it-stands.md and switched on in config/copy.ts.
    const stands = fs.readFileSync(path.join(docs, 'where-it-stands.md'), 'utf8');
    const copy = fs.readFileSync(path.join(SRC, 'config/copy.ts'), 'utf8');
    expect(en['m.postH.text']).toMatch(/On 18 November 2026 it ran end to end on Midnight's main network/);
    expect(stands).toMatch(/On 18 November 2026 a lab key was\s+made there/);
    expect(copy).toMatch(/export const LAB_SIGNING_RUN_ON_MAINNET = true;/);
    expect(en['m.postI.text']).toMatch(
      /has now run on Midnight's main network, with invented test records\. On 28 November 2026/,
    );
    expect(stands).toMatch(/On 28 November 2026 the rest of a license's life ran there too/);
    expect(copy).toMatch(/export const HAND_ON_RUN_ON_MAINNET = true;/);
    expect(copy).toMatch(/export const LICENSE_PROOF_RUN_ON_MAINNET = true;/);
    expect(en['m.postJ.text']).toMatch(/It first ran on Midnight's main network on 1 December 2026/);
    expect(stands).toMatch(/On 1 December 2026 two of\s+our own test records were proved different/);
    expect(TWO_RECORD_CLAIMS_RUN_ON_MAINNET.proveDistinct).toBe(true);
    // proveUnchanged ran on veilcore.org on 16 December 2026 (block 3897619): the 1 Dec post says when.
    expect(stands).toMatch(/On 16 December\s+2026 two made-up test records/);
    expect(TWO_RECORD_CLAIMS_RUN_ON_MAINNET.proveUnchanged).toBe(true);
    expect(en['m.postJ.text']).toMatch(
      /correction changed only some values is on veilcore\.org too\. It first ran on the main network on 16 December 2026\.$/,
    );
    expect(en['m.postJ.text']).not.toMatch(/hasn't run/);
    expect(en['m.postK.text']).toMatch(
      /On veilcore\.org since 10 December 2026\. The new fields haven't run on the main network yet\.$/,
    );
    const changelog = fs.readFileSync(path.resolve(SRC, '../../CHANGELOG.md'), 'utf8');
    expect(changelog).toMatch(/^## 10 Dec 2026: veilcore\.org release `6417fec`$/m);
    expect(changelog).toMatch(/Argentina's hemp rules[\s\S]*Not yet run on\s+mainnet \(docs\/document-chain\.md\)/);
    // Every language ends the 1 Dec post with the correction's first mainnet run (16 Dec), and
    // keeps the "not yet on the main network" clause of the 10 Dec post.
    const notYet: Record<Exclude<Lang, 'en'>, [RegExp, RegExp]> = {
      de: [
        /Im Hauptnetz lief das zum ersten Mal am 16\. Dezember 2026\.$/,
        /Die neuen Felder sind im Hauptnetz noch nicht gelaufen\.$/,
      ],
      es: [
        /Se ejecutó por primera vez en la red principal el 16 de diciembre de 2026\.$/,
        /Los campos nuevos aún no se han ejecutado en la red principal\.$/,
      ],
      fr: [
        /Cela a fonctionné pour la première fois sur le réseau principal le 16 décembre 2026\.$/,
        /Les nouveaux champs n’ont pas encore fonctionné sur le réseau principal\.$/,
      ],
      ja: [
        /2026年12月16日に、メインネットワーク上で初めて実行しました。$/,
        /新しい項目は、メインネットワークではまだ実行していません。$/,
      ],
    };
    for (const lang of ['de', 'fr', 'es', 'ja'] as const) {
      const strings = LANGUAGES[lang].strings as Record<string, string>;
      expect(strings['m.postJ.text'], lang).toMatch(notYet[lang][0]);
      expect(strings['m.postK.text'], lang).toMatch(notYet[lang][1]);
    }
    // Every language has each new post, in its own words.
    for (const lang of ['de', 'fr', 'es', 'ja'] as Lang[]) {
      const strings = LANGUAGES[lang].strings as Record<string, string>;
      for (const key of ['postH', 'postI', 'postJ', 'postK'])
        for (const part of ['date', 'title', 'text']) {
          const k = `m.${key}.${part}`;
          expect(strings[k], `${lang} ${k}`).toBeTruthy();
          expect(strings[k], `${lang} ${k}`).not.toBe(en[k as StringKey]);
        }
    }
  });
  it('the dated test-network posts stay history', () => {
    for (const k of DATED_POSTS) expect(en[k], k).not.toMatch(/not on the main network yet/);
  });
});

describe('translations', () => {
  /** Keys this pass changed or added: each language must have its own text for them. */
  const CHANGED: StringKey[] = [
    'm.hero.title1',
    'm.hero.title2',
    'm.home2.lede',
    'm.home2.example',
    'm.hero.lede',
    'm.for.3p',
    'm.get.1b',
    'm.get.3b',
    'm.open.2t',
    'm.open.2p',
    'm.faq.1a',
    'm.post0.text',
    'm.foot.fine',
    'm.founders.lede',
    ...(Object.keys(en).filter((k) => /^m\.(live|postA|postB)\./.test(k)) as StringKey[]),
  ];
  // Round 7: the check page reading Midnight itself.
  CHANGED.push('footer.about');
  CHANGED.push(
    'm.step2.text',
    'm.for.6p',
    'm.open.3p',
    'm.faq.4a',
    'm.privacy.stored.text',
    'm.privacy.local.text',
    'm.privacy.who.text',
  );
  // Sealed records round 2 (16 Oct): what the server can read.
  CHANGED.push('m.verify.what', 'm.privacy.browser.text');
  // Round 5: the landing page rework.
  CHANGED.push(
    ...(Object.keys(en).filter((k) => /^m\.(tech|open)\./.test(k)) as StringKey[]),
    'm.hero.lede',
    'm.for.lede',
    'm.for.1p',
    'm.for.2p',
    'm.for.4p',
    'm.for.5p',
    'm.step1.text',
    'm.claims.title1',
    'm.claims.title2',
    'm.claims.statusTitle',
    'm.get.2a',
    'm.get.2b',
    'm.demo.title1',
    'm.demo.title2',
    'm.status.title1',
    'm.status.title2',
    'm.stat2.s',
    'm.updates.older',
    'm.privacy.export.text',
  );
  /** Allowed to read the same as the English (names, a tag that is the same word). */
  const SAME_OK = new Set([
    'de:m.postA.tag',
    'de:m.post0.tag',
    // A domain name.
    ...['de', 'fr', 'es', 'ja'].map((l) => `${l}:m.live.colTest`),
  ]);

  for (const lang of ['de', 'fr', 'es', 'ja'] as Lang[]) {
    it(`${lang} translates every changed key and the test-site overlay`, () => {
      const { strings, testchain } = LANGUAGES[lang];
      for (const k of CHANGED) {
        expect(strings[k], `${lang} ${k}`).toBeTruthy();
        if (!SAME_OK.has(`${lang}:${k}`)) expect(strings[k], `${lang} ${k}`).not.toBe(en[k]);
        expect(strings[k], `${lang} ${k}`).not.toMatch(/^m\.[\w.]+$/);
      }
      for (const k of Object.keys(testchainStrings) as StringKey[]) {
        expect(testchain[k], `${lang} testchain ${k}`).toBeTruthy();
        expect(testchain[k], `${lang} testchain ${k}`).not.toBe(testchainStrings[k]);
      }
      // Every key the landing pages use, so no English shows through a draft.
      expect(Object.keys(en).filter((k) => !strings[k as StringKey])).toEqual([]);
      // No ownership words: a record shows what you held, not what you own.
      const OWN: Record<string, RegExp> = {
        de: /besitz|eigentum|eigentümer/i,
        fr: /posséd|possed|propriét/i,
        es: /\bposee|\bposeer|\bposeí|propiedad|propietari|dueñ/i,
        ja: /所有/,
      };
      for (const [k, v] of [...Object.entries(strings), ...Object.entries(testchain)])
        expect(OWN[lang].test(v ?? ''), `${lang} ${k}: ${v}`).toBe(false);
      // The old "what it is" title is gone in this language too.
      expect(strings['m.hero.title2']).not.toBe(
        {
          de: 'Ohne jemandem zu zeigen, was es ist.',
          fr: 'Sans montrer à personne ce que c’est.',
          es: 'Sin mostrarle a nadie qué es.',
          ja: 'それが何かは誰にも見せずに。',
        }[lang as 'de'],
      );
    });
  }
});

// Round 8 (Trust Alchemist; blueprint section 4): the promise rule, in every language and every
// build. A sentence saying genetic data, a record or typed details never/nothing leaves, or that
// we can't see or read it, must say it is locked: those details do reach the registry, locked.
// True sentences about files and keys that never leave the device pass.
describe('the promise rule (round 8)', () => {
  it('catches the old false sentences and passes the true ones', () => {
    for (const bad of [
      'Genetics and DNA files never leave this device.',
      'Done on your computer. Genetic data never leaves it.',
      'Your genetic data: nothing.',
      "We can't see your records.",
      'Genetische Daten verlassen ihn nie.',
      'Los datos genéticos nunca salen de ella.',
      'Les données génétiques ne le quittent jamais.',
      '遺伝データがコンピューターから出ることはありません。',
    ])
      expect(brokenPromises(bad), bad).not.toEqual([]);
    for (const ok of [
      'Genetics and DNA files never leave this device unlocked.',
      'Done on your computer. Genetic data never leaves it unlocked.',
      'Your genetic data, unlocked: nothing.',
      'Your DNA files never leave your device.',
      'Your key never leaves this device.',
      'Your payment details are encrypted on VeilCore’s servers, which can’t read them.',
      '{count} records came back in a form this version can’t read, so they aren’t shown.',
      'What you typed and your files are never sent to the network.',
      'Genetische Daten verlassen ihn nie unverschlossen.',
      '遺伝情報とDNAファイルが鍵のかからない形でこの端末から出ることはありません。',
    ])
      expect(brokenPromises(ok), ok).toEqual([]);
  });

  it('no string in any language or build breaks it', () => {
    const sets: [string, Record<string, string | undefined>][] = [
      ['en', en],
      ['en-test', testchainStrings],
      ['app-en', appEn],
      ['app-ja', appJa],
      ['app-es', appEs],
      ['app-de', appDe],
      ['app-fr', appFr],
    ];
    for (const claimsOnMainnet of [true, false])
      for (const chainReads of [true, false])
        for (const chainSends of [true, false])
          for (const agreementsLive of [true, false]) {
            const flags = { claimsOnMainnet, policyApproved: true, chainReads, chainSends, agreementsLive };
            sets.push(['en-main', mainnetStrings(flags)]);
            for (const [l, p] of Object.entries(LANGUAGES)) if (p.mainnet) sets.push([`${l}-main`, p.mainnet(flags)]);
          }
    for (const [l, p] of Object.entries(LANGUAGES)) sets.push([l, p.strings], [`${l}-test`, p.testchain]);
    const hits = new Set<string>();
    for (const [n, s] of sets)
      for (const [k, v] of Object.entries(s)) if (v) for (const b of brokenPromises(v)) hits.add(`${n} ${k}: ${b}`);
    expect([...hits]).toEqual([]);
  });
});

// Blueprint section 4: the price is "Free.", with no "today" or "for now" beside it.
describe('the price', () => {
  it('is free, with no time qualifier, in every language', () => {
    expect(en['m.faq.6a']).toMatch(/^Free\. /);
    for (const [l, p] of Object.entries(LANGUAGES)) {
      const v = (p.strings as Record<string, string>)['m.faq.6a'];
      expect(v, l).toBeTruthy();
      expect(v, l).not.toMatch(/today|for now|heute|vorerst|hoy|por ahora|aujourd|pour l.instant|現在|当面/i);
    }
    const terms = fs.readFileSync(path.join(SRC, 'i18n/terms/en.ts'), 'utf8');
    expect(terms).toMatch(/Using VeilCore is free\. /);
    expect(terms).not.toMatch(/free today/);
  });
});

// Who can change the main contract (14 Nov 2026). The 2-of-3 committee was not installed
// before Midnight's Ledger 9 upgrade, and the single key is still accepted by the network:
// the page says so in every language. It gives no counter value (Mako's site draft, 21 Nov
// 2026): a dated number goes stale with the next change, so the page sends readers to a Midnight
// explorer to read the counter themselves. deployments/mainnet.json (which
// `npm run verify:deployment` checks against the chain) must still show the single key live.
describe('the maintenance key', () => {
  const SAID: Record<Lang, RegExp[]> = {
    en: [
      /either copy alone can use it\./,
      /Moving it to three keys, where two must agree, was planned before Midnight's Ledger 9 upgrade on 6 November 2026 and has not been done\./,
      /The network still accepts the key, so treat it as live\./,
      /Anyone can check the contract's change counter on a Midnight explorer, and any change raises it\./,
    ],
    de: [
      /jede Kopie allein genügt/,
      /auf drei Schlüssel zu verlagern, von denen zwei zustimmen müssen, war vor dem Ledger-9-Upgrade von Midnight am 6\. November 2026 geplant und ist nicht umgesetzt\./,
      /Das Netzwerk akzeptiert den Schlüssel weiterhin; betrachten Sie ihn also als aktiv\./,
      /Jeder kann den Änderungszähler des Smart Contracts in einem Midnight-Explorer prüfen, und jede Änderung erhöht ihn\./,
    ],
    es: [
      /cualquiera de las dos copias basta por sí sola/,
      /Pasarla a tres claves, de las que dos deban estar de acuerdo, estaba previsto antes de la actualización de Midnight a Ledger 9 del 6 de noviembre de 2026 y no se ha hecho\./,
      /La red sigue aceptando la clave, así que debe considerarse activa\./,
      /Cualquiera puede comprobar el contador de cambios del contrato en un explorador de Midnight, y cualquier cambio lo aumenta\./,
    ],
    fr: [
      /une seule copie suffit pour l’utiliser/,
      /Le passage à trois clés, dont deux doivent s’accorder, était prévu avant la mise à niveau Ledger 9 de Midnight du 6 novembre 2026 et n’a pas été fait\./,
      /Le réseau accepte toujours la clé : considérez-la donc comme active\./,
      /Tout le monde peut vérifier le compteur de modifications du contrat sur un explorateur Midnight, et toute modification l’augmente\./,
    ],
    ja: [
      /どちらか1部だけで使用できます。/,
      /3本の鍵（うち2本の合意が必要）への移行は、2026年11月6日のMidnightのLedger 9アップグレードより前に計画していましたが、まだ実施していません。/,
      /ネットワークは引き続きこの鍵を受け付けるため、鍵は有効なものとして扱ってください。/,
      /コントラクトの変更カウンターは、誰でもMidnightのエクスプローラーで確認でき、変更があるたびに増えます。/,
    ],
  };
  it('is said to be live, with the counter left to an explorer, in every language and on veilcore.org', () => {
    const file = path.resolve(SRC, '..', '..', 'deployments', 'mainnet.json');
    const deployed = JSON.parse(fs.readFileSync(file, 'utf8')) as {
      contracts: { name: string; maintenanceAuthority: Record<string, unknown> }[];
    };
    const authority = deployed.contracts.find((c) => c.name === 'veilcore')?.maintenanceAuthority;
    // If the committee is installed, this sentence is out of date.
    expect(authority).toMatchObject({ retired: false, committee: 1, threshold: 1 });
    for (const lang of Object.keys(SAID) as Lang[]) {
      const texts = [
        (LANGUAGES[lang].strings as Record<string, string>)['m.status.keyText'],
        (networkOverlay(MAINNET, lang) as Record<string, string>)['m.status.keyText'],
      ];
      for (const [i, text] of texts.entries()) {
        for (const re of SAID[lang]) expect(text, `${lang} ${i === 0 ? 'base' : 'veilcore.org'}`).toMatch(re);
        // No counter value written into the page: it would go stale with the next change.
        expect(text, lang).not.toMatch(/\b16\b|11月13日|13 November|13\. November|13 de noviembre|13 novembre/);
        // The sentence it replaces, and anything saying the key cannot be used.
        expect(text, lang).not.toMatch(
          /planned, not done|a group of keys|aber noch nicht umgesetzt|pero aún no está hecho|mais pas encore fait|計画中|frozen|eingefroren|congelad|gelée|凍結/,
        );
      }
    }
  });
});

describe('the mainnet run of 18 November 2026: what veilcore.org says about itself', () => {
  const APPS = { en: appEn, de: appDe, es: appEs, fr: appFr, ja: appJa } as Record<Lang, Record<string, string>>;
  const TEST_NET = /test network|Testnetz|red de pruebas|réseau de test|テストネットワーク/;

  it('a mainnet anchor never says it is on a test network; a test-network anchor still does', () => {
    for (const [lang, app] of Object.entries(APPS)) {
      expect(app['app.plant.anchor.anchored'], lang).not.toMatch(TEST_NET);
      expect(app['app.plant.anchor.testNet'], lang).toMatch(TEST_NET);
    }
    const panel = fs.readFileSync(path.join(SRC, 'components/chain/AnchorOnChainPanel.tsx'), 'utf8');
    // The warning is added only for an anchor whose network isn't the main one.
    expect(panel).toMatch(
      /anchored\.network !== 'mainnet' && t\('app\.common\.sentenceSep'\) \+ t\('app\.plant\.anchor\.testNet'\)/,
    );
    expect(panel.match(/app\.plant\.anchor\.testNet/g)).toHaveLength(1);
  });

  it('"Show someone" says proving a fact works where this build can prove it', () => {
    // veilcore.org: VeilCore's claims contract pinned, the sponsor live (CLAIMS_ON_THIS_SITE).
    expect(claimsWhere('en', { onSite: true, live: true })).toBe(
      'It has been on Midnight’s main network since 8 October 2026. On this website you can prove a fact from a certificate or lab result sealed with its numbers: that a number is at most or at least a limit or exactly a value, or that a result is “not detected”.',
    );
    // It said "Proving a marker, or that two varieties differ, isn’t on this website yet." Two of
    // a holder's records proved different is on veilcore.org (1 Dec 2026), and counts from a lab's
    // marker comparison are proved from its result (parentage, 21 Nov 2026): the line no longer
    // says what is missing.
    const MISSING =
      /isn’t on this website yet|noch nicht möglich|todavía no está en este sitio|pas encore possible sur ce site|まだできません|two varieties|zwei Sorten|dos variedades|deux variétés|2つの品種|marker|Marker|marcador|marqueur|マーカー/;
    for (const [lang, w] of Object.entries(CLAIMS_WHERE_WORDS)) {
      const onSite = claimsWhere(lang as Lang, { onSite: true, live: true });
      expect(onSite, lang).toBe(w.onSite);
      expect(onSite, lang).not.toBe(w.live);
      expect(onSite, lang).not.toMatch(MISSING);
      expect(onSite, lang).not.toMatch(
        /can’t be used|nicht genutzt|no se puede usar|ne peut pas encore être utilisé|まだ使えません/,
      );
      expect(claimsWhere(lang as Lang, { onSite: false, live: true }), lang).toBe(w.live);
      expect(claimsWhere(lang as Lang, { onSite: false, live: false }), lang).toBe(w.pending);
    }
    // Every language's line reads the same switch as the home page (i18n/index.tsx claimsOnSite).
    expect(fs.readFileSync(path.join(SRC, 'config/copy.ts'), 'utf8')).toMatch(
      /CLAIMS_WHERE = claimsWhere\('en', \{ onSite: CLAIMS_ON_THIS_SITE, live: CLAIMS_ON_MAINNET \|\| !IS_MAINNET \}\)/,
    );
    for (const lang of ['de', 'es', 'fr', 'ja'])
      expect(fs.readFileSync(path.join(SRC, `i18n/app/${lang}/copy.ts`), 'utf8'), lang).toContain(
        `'app.copy.claimsWhere': claimsWhere('${lang}', { onSite: CLAIMS_ON_THIS_SITE, live: CLAIMS_ON_MAINNET || !IS_MAINNET }),`,
      );
  });

  it('the home page and "Show someone" read one switch for "prove a fact" on this website', () => {
    expect(fs.readFileSync(path.join(SRC, 'config/copy.ts'), 'utf8')).toContain(
      'export const CLAIMS_ON_THIS_SITE = IS_MAINNET && CHAIN_READY && CLAIMS_READY;',
    );
    expect(fs.readFileSync(path.join(SRC, 'i18n/index.tsx'), 'utf8')).toContain('  claimsOnSite: CLAIMS_ON_THIS_SITE,');
  });

  it('both say what can be proved here the same way: a fact from a certificate or lab result', () => {
    const LAB_RESULT: Record<Lang, RegExp> = {
      en: /certificate or lab result sealed with its numbers/,
      de: /Zertifikat oder Laborergebnis/,
      es: /certificado o un resultado de laboratorio sellado con sus números/,
      fr: /certificat ou d.un résultat de laboratoire scellé avec ses/,
      ja: /数値ごと封印した証明書やラボ結果/,
    };
    const VEILCORE_ORG = {
      ...MAINNET,
      chainReads: true,
      chainSends: true,
      agreementsLive: true,
      claimsOnSite: true,
    };
    for (const lang of Object.keys(LAB_RESULT) as Lang[]) {
      const home = networkOverlay(VEILCORE_ORG, lang)['m.claims.status'] ?? '';
      expect(home, `${lang} home`).toMatch(LAB_RESULT[lang]);
      expect(CLAIMS_WHERE_WORDS[lang].onSite, `${lang} Show someone`).toMatch(LAB_RESULT[lang]);
      expect(home, `${lang} home`).not.toMatch(/certificate you sealed|Sie mit seinen Zahlen versiegelt|que selló/);
    }
  });

  it('the home page says which two-record proofs are on veilcore.org, and which is built but not run', () => {
    // It said "The other kinds of proof above aren't on this website yet" after two of them were:
    // "two of your records differ" (ran on veilcore.org on 1 Dec 2026) and "a correction changed
    // only some numbers" (16 Dec 2026). The sentence holds only while the switches in
    // config/copy.ts stand as below: when one changes, change the five sentences with it.
    expect(twoRecordClaimsSponsoredFor('mainnet')).toBe(true);
    expect(TWO_RECORD_CLAIMS_RUN_ON_MAINNET).toEqual({ proveDistinct: true, proveUnchanged: true });
    // A link naming a lab's signature on both records has not been made on veilcore.org.
    expect(TWO_RECORD_LAB_RUN_ON_MAINNET).toBe(false);
    const VEILCORE_ORG = { ...MAINNET, chainReads: true, chainSends: true, agreementsLive: true, claimsOnSite: true };
    const STALE =
      /aren't on this website yet|gibt es auf dieser Website noch nicht|todavía no están en este sitio|ne sont pas encore sur ce site|このウェブサイトにはまだありません/;
    const RAN: Record<Lang, RegExp> = {
      en: /Two more kinds are on this website and have run on Midnight's main network, both on numbers you typed in: that two of your records differ, and that a correction changed only some numbers\./,
      de: /Zwei weitere Belege gibt es auf dieser Website, und beide sind im Hauptnetz von Midnight gelaufen/,
      es: /Otras dos pruebas están en este sitio web y ya se usaron en la red principal de Midnight/,
      fr: /Deux autres preuves sont sur ce site et ont été utilisées sur le réseau principal de Midnight/,
      ja: /ほかに2種類がこのウェブサイトで使え、Midnightのメインネットワークで実行済みです。/,
    };
    // The lab-signed pair, in the words its own panel uses for that state (app.tworec.status.notYet).
    const NOT_RUN: Record<Lang, RegExp> = {
      en: /A link that also names a lab's signature on both records is built, not yet run on Midnight's main network\.$/,
      de: /Signatur eines Labors für beide Datensätze nennt, ist gebaut, im Hauptnetz von Midnight noch nicht ausgeführt\.$/,
      es: /firma de un laboratorio en los dos registros está construido, aún no usado en la red principal de Midnight\.$/,
      fr: /signature d’un laboratoire sur les deux enregistrements est construit, pas encore utilisé sur le réseau principal de Midnight\.$/,
      ja: /ラボの署名も示すリンクは、作成済みですが、Midnightのメインネットワークではまだ実行していません。$/,
    };
    for (const lang of Object.keys(RAN) as Lang[]) {
      const home = networkOverlay(VEILCORE_ORG, lang)['m.claims.status'] ?? '';
      expect(home, lang).toMatch(RAN[lang]);
      expect(home, lang).toMatch(NOT_RUN[lang]);
      expect(home, lang).not.toMatch(STALE);
    }
  });
});

describe('what a walk of the live veilcore.org found (18 Nov 2026)', () => {
  const copy = fs.readFileSync(path.join(SRC, 'config/copy.ts'), 'utf8');
  const allApp = { en: appEn, ...APP } as Record<Lang, Record<string, string>>;
  const site = (lang: Lang) => LANGUAGES[lang].strings as Record<string, string>;

  it('the lede does not say more works on the test site: veilcore.org is ahead on several rows', () => {
    expect(en['m.live.lede']).not.toMatch(/more of it works there/);
    // Nor that features are tried there first (site audit, 30 Nov 2026): two rows have run on
    // veilcore.org and say "Built, not yet tried" for the test site, so the lede says only that
    // not everything has been run there.
    expect(en['m.live.lede']).toMatch(/Not everything has been run there\.$/);
    expect(site('es')['m.live.lede']).toMatch(/No todo se ha ejecutado allí\.$/);
    for (const lang of ['en', 'de', 'es', 'fr', 'ja'] as Lang[])
      expect(site(lang)['m.live.lede'], lang).not.toMatch(
        /tried there first|dort zuerst ausprobiert|se prueban allí primero|essayées d’abord|先に試され/,
      );
    for (const row of ['docchain', 'localclaims'] as const)
      expect(en[`m.live.${row}.test`], row).toMatch(/^Built, not yet tried\./);
    for (const lang of ['de', 'es', 'fr', 'ja'] as Lang[])
      expect(site(lang)['m.live.lede'], lang).not.toMatch(
        /funktioniert mehr|funciona más|davantage y fonctionne|より多い/,
      );
  });

  it('both license cells say the same about paying on Midnight, and the flags back them', () => {
    expect(copy).toMatch(/export const ROYALTIES_RUN_ON_TEST = false;/);
    expect(copy).toMatch(/export const ONCHAIN_PAYMENTS = !IS_MAINNET;/);
    for (const lang of ['en', 'de', 'es', 'fr', 'ja'] as Lang[]) {
      const live = site(lang)['m.live.lic.live'];
      const test = site(lang)['m.live.lic.testNext'];
      const NOT_YET =
        /has not yet worked end to end|have not yet worked end to end|noch nicht vollständig funktioniert|aún no ha(n)? funcionado de principio a fin|pas encore fonctionné de bout en bout|まだ最初から最後まで動いたことはありません/;
      expect(live, lang).toMatch(NOT_YET);
      expect(test, lang).toMatch(NOT_YET);
    }
  });

  it('proving a live license: says how, and no longer says it is untried on mainnet, now that it has run there', () => {
    // The site offers it (/prove-license/:id, LicenseProof.tsx, proveLicense paid by the sponsor),
    // so no string may say it needs a wallet or that the site doesn't offer it. It ran once on
    // mainnet on 28 Nov 2026: tx 7f5ce785…e2cf, block 3652875, proveLicense on contract version 1,
    // and the lab's page said "Checked on Midnight: a live license from this record". The flag is
    // on, so the note and the mainnet sentence (m.get.2b) say how, and not that it is untried.
    expect(copy).toMatch(/export const LICENSE_PROOF_RUN_ON_MAINNET = true;/);
    expect(copy).toMatch(/7f5ce785f2d61572799b232adb0c91b3b4cb72cd91d0ee4f0c5f474c39d9e2cf, block 3652875/);
    const live = mainnetStrings({ ...BUILD, chainSends: true, agreementsLive: true });
    expect(live['m.get.2b']).not.toMatch(/wallet/);
    expect(live['m.get.2b']).toMatch(/by answering a link made on the record's check page\.$/);
    expect(copy).not.toMatch(/That needs a wallet, which this website doesn[’']t use/);
    const NOT_TRIED: Record<string, RegExp> = {
      en: /not been tried on (Midnight[’']s|the) main network yet/,
      de: /noch nicht ausprobiert/,
      es: /Aún no se ha probado|aún no se ha probado/,
      fr: /pas encore été essayé/,
      ja: /まだ試していません/,
    };
    for (const [lang, a] of Object.entries(allApp)) {
      const note = a['app.copy.licenseProofNote'];
      expect(note, lang).toBeTruthy();
      expect(note, lang).not.toMatch(NOT_TRIED[lang]);
      expect(note, lang).not.toMatch(/wallet|Wallet|billetera|portefeuille|ウォレット/);
    }
    // veilcore.org's own build, in every language: m.get.2b says how, and not that it is untried.
    for (const l of Object.keys(NOT_TRIED) as Lang[]) {
      const site = {
        ...(LANGUAGES[l].strings as Record<string, string>),
        ...(networkOverlay({ ...MAINNET, chainSends: true, agreementsLive: true }, l) as Record<string, string>),
      };
      expect(site['m.get.2b'], l).toBeTruthy();
      expect(site['m.get.2b'], l).not.toMatch(NOT_TRIED[l]);
    }
  });

  it('proving a record by link: veilcore.org says it works there, now that it has run there', () => {
    // It ran once on mainnet on 27 Nov 2026: tx 531b3126…8d05, block 3638190, proveOwnership on
    // contract version 1, and the checker's page said "Confirmed". The flag is on, the "What's
    // live where" cell says "Yes" (m.live.prove.test), and the mainnet sentence says it works on
    // veilcore.org, in every language. Nothing mainnet still says it hasn't been tried there.
    expect(copy).toMatch(/export const PROVE_BY_LINK_RUN_ON_MAINNET = true;/);
    expect(copy).toMatch(/531b3126668d736b7c5ac30ad04be7d26e5d29712c30f9cd32a675bbfe248d05, block 3638190/);
    const live = fs.readFileSync(path.join(SRC, 'components/site/LiveWhere.tsx'), 'utf8');
    expect(live).toMatch(/PROVE_BY_LINK_RUN_ON_MAINNET\s*\?\s*'m\.live\.prove\.test'\s*:\s*'m\.live\.prove\.mainNext'/);
    const NOT_TRIED: Record<Lang, RegExp> = {
      en: /not yet tried on the main network/i,
      de: /noch nicht ausprobiert/,
      es: /aún no se ha probado en la red principal/i,
      fr: /pas encore essayé sur le réseau principal/i,
      ja: /メインネットワークではまだ試していません/,
    };
    const WORKS: Record<Lang, RegExp> = {
      en: /This works on veilcore\.org, on Midnight's main network\.$/,
      de: /Das funktioniert auf veilcore\.org, im Hauptnetz von Midnight\.$/,
      es: /Esto funciona en veilcore\.org, en la red principal de Midnight\.$/,
      fr: /Cela fonctionne sur veilcore\.org, sur le réseau principal de Midnight\.$/,
      ja: /veilcore\.orgで、Midnightのメインネットワーク上で動いています。$/,
    };
    for (const l of Object.keys(NOT_TRIED) as Lang[]) {
      const site = {
        ...(LANGUAGES[l].strings as Record<string, string>),
        ...(networkOverlay({ ...MAINNET, chainSends: true, agreementsLive: true }, l) as Record<string, string>),
      };
      expect(site['m.for.6p'], l).toMatch(WORKS[l]);
      expect(site['m.for.6p'], l).not.toMatch(NOT_TRIED[l]);
      // The cell veilcore.org shows now says "Yes", in every language.
      expect(site['m.live.prove.test'], l).toMatch(/^(Yes|Ja|Sí|Oui|あり)/);
    }
    // Without the mainnet sponsor nothing is sent from the browser, so it still can't run there.
    expect(mainnetStrings(BUILD)['m.for.6p']).toMatch(/This website can't do it yet\.$/);
  });

  it('a record kept on this device only is never told a copy of its keys goes to VeilCore', () => {
    for (const [lang, a] of Object.entries(allApp)) {
      expect(a['app.plant.keys.holdsDeviceOnly'], lang).toBeTruthy();
      expect(a['app.plant.keys.holdsDeviceOnly'], lang).not.toBe(a['app.plant.keys.holds']);
    }
    expect(appEn['app.plant.keys.holdsDeviceOnly']).toMatch(/no copy of them goes to VeilCore in a locked box/);
    expect(appEn['app.plant.keys.holdsDeviceOnly']).toMatch(/Only this browser and your checked backup hold them/);
    expect(appEs['app.plant.keys.holdsDeviceOnly']).toMatch(/Solo este navegador y su copia comprobada los tienen/);
    // Where the passkey copy is, said as the record's page says it (app.doc.local.sent).
    expect(appEn['app.plant.keys.holdsDeviceOnly']).toMatch(
      /passkey copy if you keep one, kept locked on VeilCore[’']s server/,
    );
    expect(appEn['app.doc.local.sent']).toMatch(/locked, on VeilCore[’']s server/);
    const SERVER =
      /VeilCore[’']s server|Server von VeilCore|servidor de VeilCore|serveur de VeilCore|VeilCoreのサーバー/;
    for (const [lang, a] of Object.entries(allApp)) expect(a['app.plant.keys.holdsDeviceOnly'], lang).toMatch(SERVER);
    const panel = fs.readFileSync(path.join(SRC, 'components/chain/RecordKeysPanel.tsx'), 'utf8');
    expect(panel).toMatch(/deviceOnly \? 'app\.plant\.keys\.holdsDeviceOnly' : 'app\.plant\.keys\.holds'/);
  });

  it('every promise of records saved with VeilCore leaves out records kept only on the device', () => {
    // Records, not documents, since plants can be kept there too (3 Dec 2026).
    const EXCEPT: Record<Lang, RegExp> = {
      en: /Records you keep on this device only aren’t included\./,
      de: /Datensätze, die Sie nur auf diesem Gerät aufbewahren, sind nicht dabei\./,
      es: /Los registros que guarda solo en este dispositivo no se incluyen\./,
      fr: /Les enregistrements que vous gardez sur cet appareil seulement n’en font pas partie\./,
      ja: /この端末だけに保管している記録は含まれません。/,
    };
    for (const [lang, a] of Object.entries(allApp) as [Lang, Record<string, string>][]) {
      // The sheet that sets it up says so, and Settings says the downloaded copy is their only other place.
      expect(a['app.account.sheet.how'], lang).toMatch(EXCEPT[lang]);
      expect(a['app.settings.file.text'], lang).toMatch(
        /device only|nur auf diesem Gerät|solo en este dispositivo|cet appareil seulement|この端末だけ/,
      );
    }
    // No other English string promises a passkey brings "everything" back.
    for (const [k, v] of Object.entries(appEn))
      if (/passkey/i.test(v) && /everything/i.test(v)) expect(v, k).toMatch(/except records kept only on this device/);
  });

  it('the backup screen says where to keep the file once, and "the file you just saved" only after saving', () => {
    for (const a of Object.values(allApp)) expect(a['app.backup.byHand']).not.toMatch(/USB/);
    const step = fs.readFileSync(path.join(SRC, 'components/flow/BackupStep.tsx'), 'utf8');
    expect(step).toMatch(/\{saved && \(\s*<Typography variant="body1" data-backup-saved-where="">/);
    expect(step).toMatch(/\{thisBrowserClearsAfterSevenDays\(\) && \(/);
    // Shown on every iPhone and iPad browser too, so it doesn't name Safari.
    for (const [lang, a] of Object.entries(allApp)) expect(a['app.backup.safari'], lang).not.toMatch(/Safari/);
    expect(appEn['app.backup.safari']).toMatch(
      /^This browser can clear a site[’']s data after 7 days without a visit\./,
    );
  });

  it('a document’s key stamp is a plain choice named for what it does, with no step number', () => {
    for (const a of Object.values(allApp)) {
      expect(a['app.plant.anchor.anchorTest']).not.toMatch(/^\d\./);
      expect(a['app.plant.anchor.makeKeys']).not.toMatch(/^\d\./);
      expect(a['app.doc.stamp.button']).toBeTruthy();
    }
    // The same name as the record page's own button (one name for the key date stamp, #389 review).
    expect(appEn['app.doc.stamp.button']).toBe('Add the key date stamp');
    expect(appEn['app.doc.stamp.button']).toBe(appEn['app.plant.next.stamp.action']);
    expect(appEs['app.doc.stamp.button']).toBe('Agregar el sello de fecha de la clave');
    expect(appEn['app.doc.stamp.title']).not.toMatch(/anchor/i);
    const panel = fs.readFileSync(path.join(SRC, 'components/chain/AnchorOnChainPanel.tsx'), 'utf8');
    expect(panel).toMatch(/variant=\{forDocument \? 'outlined' : 'contained'\}/);
    expect(panel).toMatch(/t\(forDocument \? 'app\.doc\.stamp\.button' : 'app\.plant\.anchor\.anchorTest'\)/);
    expect(panel).toMatch(/t\(forDocument \? 'app\.doc\.stamp\.title' : 'app\.plant\.anchor\.title'/);
    expect(fs.readFileSync(path.join(SRC, 'components/document/DocumentDetail.tsx'), 'utf8')).toMatch(
      /<AnchorOnChainPanel recordId=\{record\.id\} forDocument \/>/,
    );
  });

  it('the inspector names a file once, says "once dated" before a date, and "nothing yet", not "nobody"', () => {
    expect(appEn['app.doc.compare.matchSame']).toBe('<b>{name}</b> is byte for byte the file sealed here.');
    expect(appEs['app.doc.compare.matchSame']).not.toMatch(/\{sealed\}/);
    for (const a of Object.values(allApp)) expect(a['app.doc.compare.matchSame']).not.toMatch(/\{sealed\}/);
    expect(appEn['app.doc.check.whatUndated']).toMatch(/^What this will show, once it is dated: .* by its date\./);
    expect(appEs['app.verify.who.date.none']).toMatch(/^Nada todavía\./);
    expect(appEs['app.verify.who.date.pending']).toMatch(/^Nada todavía\./);
    for (const a of [appEn, appDe, appEs, appFr])
      for (const k of ['app.verify.who.date.none', 'app.verify.who.date.pending', 'app.verify.who.date.failed'])
        expect(a[k as keyof typeof a], k).not.toMatch(/^(Nobody|Niemand|Noch niemand|Nadie|Personne)/);
    // Japanese: "not yet" where there is no date yet; "none" only where the check failed.
    expect(appJa['app.verify.who.date.none']).toMatch(/^まだありません。/);
    expect(appJa['app.verify.who.date.pending']).toMatch(/^まだありません。/);
  });

  it('a lab is told it signed a result from its key, and "in your records" only when a record holds it', () => {
    for (const [lang, a] of Object.entries(allApp)) {
      expect(a['app.lr.check.signedHere'], lang).toBeTruthy();
      expect(a['app.lr.check.autoFinding'], lang).toBeTruthy();
      expect(a['app.lr.check.signedHere'], lang).not.toBe(a['app.lr.check.yours']);
    }
    expect(appEn['app.lr.check.signedHere']).toBe('You signed this result.');
    expect(appEn['app.lr.check.yours']).toBe('You signed this result: it is in your records.');
    const page = fs.readFileSync(path.join(SRC, 'components/lab/LabResultCheck.tsx'), 'utf8');
    // "In your records" sits inside the branch for a record this browser holds, nowhere else.
    expect(page.match(/app\.lr\.check\.yours/g)).toHaveLength(1);
    expect(page).toMatch(
      /\{have \? \(\s*<Box sx=\{\{ mt: 2 \}\}>\s*\{\(signedHere \|\| have\.labResult\?\.bindingId\) && \(/,
    );
    expect(page).toMatch(/\{signedHere && !have && \(/);
    // The header says the page may read the records by itself.
    expect(page).toMatch(/or by themselves\s*\/\/ when the lab key in this browser made the signature/);
  });
});

describe('"Prove a fact", and "this device" on the seal line (21 Nov 2026)', () => {
  // Every string a person can see: the site in each language with every network overlay, and
  // the app's catalogs. "Prove one number" read as numbers only; the panel also proves a yes/no
  // result such as "not detected". The seal line guessed phone or computer from the screen and
  // told a phone "this computer".
  const flagSets = [false, true].flatMap((claimsOnSite) =>
    [false, true].map((chainSends) => ({
      ...MAINNET,
      chainReads: true,
      chainSends,
      agreementsLive: true,
      claimsOnSite,
    })),
  );
  const siteTexts = (lang: Lang): string[] => [
    ...Object.values(LANGUAGES[lang].strings as Record<string, string>),
    ...[TEST_SITE, MAINNET, ...flagSets].flatMap((f) =>
      Object.values(networkOverlay(f, lang)).filter((v): v is string => typeof v === 'string'),
    ),
  ];
  const allApp = { en: appEn, ...APP } as Record<Lang, Record<string, string>>;
  const OLD_NAME: Record<Lang, RegExp> = {
    en: /prov(e|es|ing) one number|proving a number|links that prove a number/i,
    de: /Eine Zahl belegen|eine einzelne Zahl|eine Zahl aus einem \w+ belegen|Zahl beweisen|Belegen einer Zahl|jeweils eine Zahl|Links, die eine Zahl/,
    es: /(probar|demostrar) un (solo )?número/i,
    fr: /prouver un (seul )?(chiffre|nombre)/i,
    ja: /数値を1つ証明|一つの数値だけを証明|数値の証明は|一つの数値を証明/,
  };
  const NEW_NAME: Record<Lang, string> = {
    en: 'Prove a fact',
    de: 'Eine Tatsache belegen',
    es: 'Probar un hecho',
    fr: 'Prouver un fait',
    ja: '事実を証明する',
  };
  const DEVICE: Record<Lang, RegExp> = {
    en: /this device/,
    de: /diesem Gerät/,
    es: /este dispositivo/,
    fr: /cet appareil/,
    ja: /この端末/,
  };
  const PHONE_OR_COMPUTER =
    /phone|computer|Handy|Computer|teléfono|computadora|téléphone|ordinateur|スマートフォン|パソコン/;

  for (const lang of Object.keys(OLD_NAME) as Lang[]) {
    it(`${lang}: the old name "Prove one number" is gone from the site and the app`, () => {
      const texts = [...siteTexts(lang), ...Object.values(allApp[lang])];
      expect(texts.filter((v) => OLD_NAME[lang].test(v))).toEqual([]);
    });

    it(`${lang}: the panel, its switch and its "off" line say "Prove a fact", and the panel names a yes/no result`, () => {
      const a = allApp[lang];
      expect(a['app.claim.title']).toBe(NEW_NAME[lang]);
      expect(a['app.doc.local.prove.title'].startsWith(NEW_NAME[lang])).toBe(true);
      expect(a['app.doc.local.prove.choice']).toContain(NEW_NAME[lang]);
      expect(a['app.claim.text']).toContain(allApp[lang]['app.lr.call.notDetected'].toLowerCase());
    });

    it(`${lang}: the home page heading and the live list name the action the same way`, () => {
      const site = LANGUAGES[lang].strings as Record<string, string>;
      expect(site['m.claims.label']).toBe(NEW_NAME[lang]);
      expect(site['m.live.claims.t'].startsWith(lang === 'en' ? 'Proving a fact' : NEW_NAME[lang])).toBe(true);
      // The old heading and live-list names, as names (a dated post keeps its own title).
      const OLD = [
        'Prove one fact',
        'Proving one fact (claims)',
        'Eine Tatsache beweisen',
        'Eine Tatsache beweisen (Belege)',
        'Probar un solo hecho',
        'Prouver un seul fait',
        '1つの事実を証明する',
        '1つの事実を証明する（クレーム）',
      ];
      expect(siteTexts(lang).filter((v) => OLD.includes(v))).toEqual([]);
    });

    it(`${lang}: a record sealed with no signal says "this device", never phone or computer`, () => {
      const a = allApp[lang];
      expect(a['app.offline.sealedHere']).toMatch(DEVICE[lang]);
      expect(a['app.offline.sealedHere']).not.toMatch(PHONE_OR_COMPUTER);
      expect(Object.keys(a).filter((k) => k.startsWith('app.offline.sealedHere.'))).toEqual([]);
    });
  }

  it('the seal line is chosen without guessing the device from the screen or the browser', () => {
    const src = fs.readFileSync(path.join(SRC, 'components/offline/offline-words.ts'), 'utf8');
    expect(src).not.toMatch(/matchMedia|userAgent|pointer: coarse/);
    expect(src).toContain("tr.t('app.offline.sealedHere',");
  });
});
