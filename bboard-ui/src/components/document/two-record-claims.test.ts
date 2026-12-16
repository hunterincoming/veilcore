// "Compare two of your records" on a record's page, in all five languages (TwoRecordClaims.tsx,
// TwoClaimCheck.tsx): folded under "More ways to prove", only on the forms offered,
// what would be proved and what it doesn't show, the refusals, the button off while the sponsor
// doesn't pay, its own time line ("a few minutes", use a computer), and each claim's status line held to its circuit's flag: "built, not yet run on
// Midnight's main network" until config/copy.ts TWO_RECORD_CLAIMS_RUN_ON_MAINNET turns that circuit on in a reviewed commit.
// SPDX-License-Identifier: Apache-2.0
import { afterEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { makeTranslator, type Translator } from '../../i18n/translate';
import { appEn } from '../../i18n/app/en';
import { appDe } from '../../i18n/app/de';
import { appEs } from '../../i18n/app/es';
import { appFr } from '../../i18n/app/fr';
import { appJa } from '../../i18n/app/ja';
import { MATCH, POTENCY, potency, sealedNumbers } from '../../veilcore/two-record-test-records';
import { twoCircuit, twoClaimLink, twoRecordStatusKey } from '../../veilcore/two-record-claims';
import { receiptFacts, type ReceiptFact } from '../../veilcore/onchain-receipt';

const LANGS = { en: appEn, de: appDe, es: appEs, fr: appFr, ja: appJa } as const;
type Lang = keyof typeof LANGS;
let current: Translator = makeTranslator('en', appEn);
vi.mock('../../i18n/app', async (actual) => ({
  ...(await actual<Record<string, unknown>>()),
  useT: () => current,
}));

const HERE = path.dirname(fileURLToPath(import.meta.url));
const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');

const render = async (lang: Lang, el: React.ReactElement, url = '/') => {
  current = makeTranslator(lang, LANGS[lang]);
  const { LanguageProvider } = await import('../../i18n');
  vi.stubGlobal('window', {
    localStorage: { getItem: () => null, setItem: () => undefined },
    location: { search: '', origin: 'https://test.veilcore.org' },
  });
  try {
    return renderToStaticMarkup(
      React.createElement(LanguageProvider, null, React.createElement(MemoryRouter, { initialEntries: [url] }, el)),
    );
  } finally {
    vi.unstubAllGlobals();
  }
};

afterEach(() => vi.unstubAllGlobals());

const pair = async () => ({
  a: await sealedNumbers(POTENCY, potency(300n, 11400n)),
  b: await sealedNumbers(POTENCY, potency(210n, 11400n)),
});

describe('each claim’s status line, held to its circuit’s flag', () => {
  const NOT_YET: Record<Lang, RegExp> = {
    en: /not yet run on Midnight’s main network/,
    de: /im Hauptnetz von Midnight noch nicht ausgeführt/,
    es: /aún no usado en la red principal de Midnight/,
    fr: /pas encore utilisé sur le réseau principal de Midnight/,
    ja: /メインネットワークではまだ実行していません/,
  };

  it('in the source: switched on for veilcore.org and the test site; both have run on mainnet', () => {
    const copy = fs.readFileSync(path.join(HERE, '../../config/copy.ts'), 'utf8');
    // proveDistinct ran on veilcore.org on 1 December 2026 (transaction 575a2b49…, block
    // 3693294); proveUnchanged on 16 December 2026 (transaction a21a47a5…, block 3897619).
    expect(copy).toMatch(
      /export const TWO_RECORD_CLAIMS_RUN_ON_MAINNET: [^=]+= \{\n {2}proveDistinct: true,\n {2}\/\/ 16 Dec 2026, transaction a21a47a51863501a110e2a5d750782ccc799e6634a6a1742ce800541d717c234\.\n {2}proveUnchanged: true,\n\};/,
    );
    // Switched on for mainnet and preprod on 30 November 2026 (both sponsors listed both circuits
    // that day).
    expect(copy).toMatch(/const TWO_RECORD_CLAIMS_ON: readonly string\[\] = \['mainnet', 'preprod'\];/);
    expect(copy).toMatch(/export const TWO_RECORD_CLAIMS_SPONSORED: boolean = twoRecordClaimsSponsoredFor\(NETWORK\);/);
  });

  it('neither can say it has run on mainnet while the sponsor doesn’t pay for them there', async () => {
    const { TWO_RECORD_CLAIMS_RUN_ON_MAINNET, twoRecordClaimsSponsoredFor } = await import('../../config/copy');
    if (Object.values(TWO_RECORD_CLAIMS_RUN_ON_MAINNET).some(Boolean))
      expect(twoRecordClaimsSponsoredFor('mainnet')).toBe(true);
  });

  it('each claim maps to its own circuit', () => {
    expect(twoCircuit('distinct')).toBe('proveDistinct');
    expect(twoCircuit('unchanged')).toBe('proveUnchanged');
  });

  it('flipping a flag changes the words, in every language; off, they say it hasn’t run', async () => {
    const { TwoRecordStatus } = await import('./TwoRecordParts');
    const { TWO_RECORD_CLAIMS_RUN_ON_MAINNET } = await import('../../config/copy');
    expect(twoRecordStatusKey(false)).not.toBe(twoRecordStatusKey(true));
    for (const lang of Object.keys(LANGS) as Lang[]) {
      for (const kind of ['distinct', 'unchanged'] as const) {
        const off = await render(lang, React.createElement(TwoRecordStatus, { kind, ranOnMainnet: false }));
        const on = await render(lang, React.createElement(TwoRecordStatus, { kind, ranOnMainnet: true }));
        const asBuilt = await render(lang, React.createElement(TwoRecordStatus, { kind }));
        expect(off, lang).not.toBe(on);
        expect(off, lang).toMatch(NOT_YET[lang]);
        expect(on, lang).not.toMatch(NOT_YET[lang]);
        // The page uses its circuit's flag: as built, it says what that flag says.
        expect(asBuilt, `${lang} ${kind}`).toBe(TWO_RECORD_CLAIMS_RUN_ON_MAINNET[twoCircuit(kind)] ? on : off);
      }
    }
  });

  it('as built: "different" and "correction" both say they have run on mainnet', async () => {
    const { TwoRecordStatus } = await import('./TwoRecordParts');
    for (const lang of Object.keys(LANGS) as Lang[]) {
      const d = LANGS[lang] as Record<string, string>;
      const distinct = await render(lang, React.createElement(TwoRecordStatus, { kind: 'distinct' }));
      const unchanged = await render(lang, React.createElement(TwoRecordStatus, { kind: 'unchanged' }));
      expect(distinct, lang).toContain('data-two-status="ran"');
      expect(distinct, lang).toContain(escape(d['app.tworec.status.ran']));
      expect(unchanged, lang).toContain('data-two-status="ran"');
      expect(unchanged, lang).toContain(escape(d['app.tworec.status.ran']));
      expect(unchanged, lang).not.toContain(escape(d['app.tworec.status.notYet']));
    }
  });
});

describe('the way in, on a record’s page', () => {
  it('is folded under "More ways to prove": closed, nothing of the panel drawn until opened', async () => {
    const { TwoRecordWayIn } = await import('./TwoRecordClaims');
    const { a, b } = await pair();
    for (const lang of Object.keys(LANGS) as Lang[]) {
      const html = await render(lang, React.createElement(TwoRecordWayIn, { record: a, all: [a, b] }));
      const d = LANGS[lang] as Record<string, string>;
      expect(html, lang).toContain('data-two-way-in');
      expect(html, lang).toContain(escape(d['app.tworec.more.title']));
      // Folded: an accordion, closed until tapped, its panel not drawn.
      expect(html, lang).toContain('aria-expanded="false"');
      expect(html, lang).not.toContain('data-two-panel');
      expect(html, lang).not.toContain('data-two-go');
    }
  });

  it('opened: both claims as plain sentences; a claim picked shows its own status line', async () => {
    const { TwoRecordWayIn } = await import('./TwoRecordClaims');
    const { a, b } = await pair();
    const { TWO_RECORD_CLAIMS_RUN_ON_MAINNET } = await import('../../config/copy');
    for (const lang of Object.keys(LANGS) as Lang[]) {
      const d = LANGS[lang] as Record<string, string>;
      const open = await render(
        lang,
        React.createElement(TwoRecordWayIn, { record: a, all: [a, b], initialOpen: true }),
      );
      expect(open, lang).toContain('aria-expanded="true"');
      expect(open, lang).toContain('data-two-link="distinct"');
      expect(open, lang).toContain(escape(d['app.tworec.more.distinct']));
      expect(open, lang).toContain(escape(d['app.tworec.more.unchanged']));
      // Nothing picked yet: no status line, since the two claims' can differ.
      expect(open, lang).not.toContain('data-two-status');
      // A sentence picked: its panel, with that claim's status line.
      for (const kind of ['distinct', 'unchanged'] as const) {
        const picked = await render(
          lang,
          React.createElement(TwoRecordWayIn, { record: a, all: [a, b], initialKind: kind, ready: false }),
        );
        expect(picked, lang).toContain(`data-two-panel="${kind}"`);
        const key = TWO_RECORD_CLAIMS_RUN_ON_MAINNET[twoCircuit(kind)]
          ? 'app.tworec.status.ran'
          : 'app.tworec.status.notYet';
        expect(picked, `${lang} ${kind}`).toContain(escape(d[key]));
        expect(picked.match(/data-two-status=/g), `${lang} ${kind}`).toHaveLength(1);
      }
    }
  });

  it('isn’t there on a lab’s result form, or for a record kept on this device only', async () => {
    const { TwoRecordWayIn } = await import('./TwoRecordClaims');
    const lab = await sealedNumbers(MATCH, [0n, 90n, 31n]);
    const local = await sealedNumbers(POTENCY, potency(1n, 1n), { deviceOnly: true });
    expect(await render('en', React.createElement(TwoRecordWayIn, { record: lab, all: [lab] }))).toBe('');
    expect(await render('en', React.createElement(TwoRecordWayIn, { record: local, all: [local] }))).toBe('');
  });

  it('isn’t there on a lab’s copy of its own result, open or not, nor its panel', async () => {
    const { TwoRecordWayIn, TwoRecordPanel } = await import('./TwoRecordClaims');
    const { a } = await pair();
    const copy = await sealedNumbers(POTENCY, potency(300n, 11400n), {
      copy: true,
      labSignature: { record: 'ab'.repeat(32), key: '6f'.repeat(64) },
    } as never);
    for (const props of [{}, { initialOpen: true }, { initialKind: 'distinct' as const, ready: true }])
      expect(await render('en', React.createElement(TwoRecordWayIn, { record: copy, all: [copy, a], ...props }))).toBe(
        '',
      );
    const panel = await render(
      'en',
      React.createElement(TwoRecordPanel, { record: copy, all: [copy, a], ready: true }),
    );
    expect(panel).toContain('data-two-not-offered');
    expect(panel).not.toContain('data-two-go');
  });
});

describe('the panel, in all five languages', () => {
  it('"different": what it proves, what it doesn’t show, and the button off while unpaid', async () => {
    const { TwoRecordPanel } = await import('./TwoRecordClaims');
    const { a, b } = await pair();
    for (const lang of Object.keys(LANGS) as Lang[]) {
      const d = LANGS[lang] as Record<string, string>;
      const html = await render(
        lang,
        React.createElement(TwoRecordPanel, { record: a, all: [a, b], initialKind: 'distinct', ready: false }),
      );
      expect(html, lang).toContain('data-two-preview');
      expect(html, lang).toContain(escape(d['app.tworec.preview.distinct'].replace('{k}', '1')));
      expect(html, lang).toContain('data-two-limits="distinct"');
      for (const k of [
        'app.tworec.not.examine',
        'app.tworec.not.which',
        'app.tworec.not.typed',
        'app.tworec.not.reference',
      ])
        expect(html, `${lang} ${k}`).toContain(escape(d[k]));
      expect(html, lang).toContain(escape(d['app.tworec.tie']));
      // Its own time line, not the one-number claim's "a minute or two": a k=17 proof took about
      // 5 minutes on a 2-CPU test machine (30 Nov 2026), so "a few minutes", on a computer.
      expect(html, lang).toContain('data-two-computer');
      expect(html, lang).toContain(escape(d['app.tworec.computer']));
      expect(html, lang).not.toContain(escape(d['app.claim.computer']));
      expect(html, lang).toContain('data-two-unpaid');
      expect(html, lang).toMatch(/data-two-go=""[^>]*disabled|disabled[^>]*data-two-go=""/);
      // The receipt names what goes public.
      expect(html, lang).toContain(escape(d['app.receipt.fact.otherCertificate']));
      // Above the button: what goes public in one line. The rest is under one visible fold,
      // closed at first but still in the page, its wording unchanged.
      expect(html, lang).toContain(escape(d['app.tworec.public.distinct']));
      // (components/DetailsFold.tsx; a sheet here, since the panel is itself under a "More".)
      expect(html, lang).toContain(escape(d['app.common.details']));
      const toggle = html.match(/<button[^>]*data-details-toggle="two"[^>]*>/)?.[0] ?? '';
      expect(toggle, lang).toContain('aria-haspopup="dialog"');
      expect(toggle, lang).not.toContain('aria-expanded');
      const fold = html.indexOf('data-details="two"');
      const go = html.indexOf('data-two-go');
      expect(fold, lang).toBeGreaterThan(html.indexOf('data-two-public'));
      expect(go, lang).toBeGreaterThan(fold);
      for (const inside of ['data-two-limits="distinct"', 'data-two-tie', 'data-receipt='])
        expect(html.indexOf(inside), `${lang} ${inside}`).toBeGreaterThan(fold);
      // The claim's status line is not folded: it says what is live, above the fold.
      expect(html.indexOf('data-two-status'), lang).toBeGreaterThan(-1);
      expect(html.indexOf('data-two-status'), lang).toBeLessThan(fold);
      expect(html.indexOf(escape(d['app.tworec.distinct.text'].split('{k}')[0])), lang).toBeGreaterThan(fold);
    }
  });

  it('"different": refused in the language for two records with the same compared numbers', async () => {
    const { TwoRecordPanel } = await import('./TwoRecordClaims');
    const a = await sealedNumbers(POTENCY, potency(210n, 11400n));
    const same = await sealedNumbers(POTENCY, potency(210n, 11400n));
    for (const lang of Object.keys(LANGS) as Lang[]) {
      const html = await render(
        lang,
        React.createElement(TwoRecordPanel, { record: a, all: [a, same], initialKind: 'distinct', ready: true }),
      );
      expect(html, lang).toContain('data-two-refusal="tooFew"');
      expect(html, lang).not.toContain('data-two-preview');
      expect(html, lang).toMatch(/data-two-go=""[^>]*disabled|disabled[^>]*data-two-go=""/);
    }
  });

  it('"correction": the changed number ticked and marked, the preview names it, limits said', async () => {
    const { TwoRecordPanel } = await import('./TwoRecordClaims');
    const { a, b } = await pair();
    for (const lang of Object.keys(LANGS) as Lang[]) {
      const d = LANGS[lang] as Record<string, string>;
      const html = await render(
        lang,
        React.createElement(TwoRecordPanel, { record: a, all: [a, b], initialKind: 'unchanged', ready: true }),
      );
      const thc = d['app.doc.slot.totalThc'];
      expect(html, lang).toContain('data-two-mask="0"');
      expect(html, lang).toContain(escape(d['app.tworec.unchanged.changed'].replace('{label}', thc)));
      expect(html, lang).toContain(escape(d['app.tworec.preview.unchanged'].replace('{list}', thc)));
      expect(html, lang).toContain('data-two-limits="unchanged"');
      expect(html, lang).toContain(escape(d['app.tworec.not.correction']));
      expect(html, lang).toContain(escape(d['app.tworec.public.unchanged']));
      expect(html, lang).toContain(escape(d['app.tworec.unchanged.text']));
      expect(html, lang).not.toContain('data-two-unpaid');
      expect(html, lang).not.toMatch(/data-two-go=""[^>]*disabled|disabled[^>]*data-two-go=""/);
    }
  });

  it('"correction": what earlier claims on the earlier record made public, and that it carries over', async () => {
    const { TwoRecordPanel } = await import('./TwoRecordClaims');
    const claim = (slot: number, bound: string) => ({
      kind: 'range' as const,
      contract: 'c1'.repeat(32),
      txId: String(slot).padStart(2, '0').repeat(32),
      record: 'ab'.repeat(32),
      schema: POTENCY,
      slot,
      op: 'at-most' as const,
      bound,
    });
    // On the earlier record: a claim on total THC (which changed, and is ticked) and on total CBD (left unticked).
    const original = await sealedNumbers(POTENCY, potency(210n, 11400n), {
      claims: [claim(0, '300'), claim(3, '12000')],
    });
    const corrected = await sealedNumbers(POTENCY, potency(300n, 11400n));
    for (const lang of Object.keys(LANGS) as Lang[]) {
      const d = LANGS[lang] as Record<string, string>;
      const html = await render(
        lang,
        React.createElement(TwoRecordPanel, {
          record: corrected,
          all: [corrected, original],
          initialKind: 'unchanged',
          ready: false,
        }),
      );
      // Only the one on an unticked number carries over.
      expect(html, lang).toContain('data-two-carries="1"');
      const lead = d['app.tworec.unchanged.carries'].split('{list}')[0];
      expect(html, lang).toContain(escape(lead));
      expect(html, lang).toContain(escape(d['app.doc.slot.totalCbd']));
      expect(html, lang).toContain('12');
    }
    // With nothing published about it before, nothing is said.
    const plain = await sealedNumbers(POTENCY, potency(210n, 11400n));
    const none = await render(
      'en',
      React.createElement(TwoRecordPanel, { record: corrected, all: [corrected, plain], initialKind: 'unchanged' }),
    );
    expect(none).not.toContain('data-two-carries');
  });

  it('with no other record under the form, or on a form not offered: says so', async () => {
    const { TwoRecordPanel } = await import('./TwoRecordClaims');
    const { a } = await pair();
    const lab = await sealedNumbers(MATCH, [0n, 90n, 31n]);
    for (const lang of Object.keys(LANGS) as Lang[]) {
      expect(await render(lang, React.createElement(TwoRecordPanel, { record: a, all: [a] })), lang).toContain(
        'data-two-none',
      );
      const off = await render(lang, React.createElement(TwoRecordPanel, { record: lab, all: [lab] }));
      expect(off, lang).toContain('data-two-not-offered');
      // The forms it does work for, by their names in the language.
      expect(off, lang).toContain(escape((LANGS[lang] as Record<string, string>)['app.doc.schema.potency']));
    }
  });
});

describe('the check page for a link about two records, in all five languages', () => {
  it('leads with what was proved, the limits a reader would read into it, then both records, then the rest under a fold', async () => {
    const link = twoClaimLink(
      {
        kind: 'unchanged',
        contract: 'c1'.repeat(32),
        txId: 'ab'.repeat(32),
        record: '01'.repeat(32),
        other: '02'.repeat(32),
        schema: POTENCY,
        mayChange: [0],
      },
      '',
    );
    const { ClaimCheck } = await import('./ClaimCheck');
    const { LEAD_LIMITS, leadLimits } = await import('./TwoClaimCheck');
    // A correction that allowed nothing to change has no list to speak of in its lead.
    expect(leadLimits('unchanged', [])).toEqual(['app.tworec.not.correction', 'app.tworec.not.typed']);
    expect(leadLimits('unchanged', [0])).toEqual(LEAD_LIMITS.unchanged);
    expect(leadLimits('distinct', [])).toEqual(LEAD_LIMITS.distinct);
    expect(LEAD_LIMITS.unchanged).toEqual([
      'app.tworec.not.correction',
      'app.tworec.not.ticked',
      'app.tworec.not.typed',
    ]);
    expect(LEAD_LIMITS.distinct).toEqual(['app.tworec.not.typed']);
    for (const lang of Object.keys(LANGS) as Lang[]) {
      const d = LANGS[lang] as Record<string, string>;
      const html = await render(lang, React.createElement(ClaimCheck), link);
      expect(html, lang).toContain('data-two-check="unchanged"');
      // The date line is said of both records.
      expect(html, lang).toContain(escape(d['app.origin.datedNotOriginTwo']));
      expect(html, lang).not.toContain(escape(d['app.origin.datedNotOrigin']));
      // First what was proved, with its values, and that no number is shown. Neither record's date
      // has checked yet: no dates in it, and the holder's order and words.
      const lead = escape(d['app.tworec.lead.unchangedUndated'].replace('{list}', d['app.doc.slot.totalThc']));
      expect(html, lang).toContain(`data-claim-statement="">${lead}</`);
      expect(html, lang).toContain(`data-two-lead-more="">${escape(d['app.tworec.lead.hidden'])}</`);
      // Not a fact until Midnight says so: no "why it matters" and no check line while it is read.
      expect(html, lang).not.toContain('data-two-why');
      expect(html, lang).not.toContain(escape(d['app.tworec.why.unchanged']));
      expect(html, lang).not.toContain('data-claim-verdict="ok"');
      // Then the limits a reader would otherwise read into it, outside the fold; then the
      // records; then the fold, with every other limit; each limit said once.
      const leadLimits = html.indexOf('data-two-lead-limits="unchanged"');
      const records = html.indexOf(escape(d['app.tworec.check.earlier']));
      const fold = html.indexOf('data-details-toggle="two-limits"');
      expect(html.indexOf(lead), lang).toBeLessThan(leadLimits);
      expect(leadLimits, lang).toBeLessThan(records);
      expect(html, lang).toContain(escape(d['app.tworec.check.correction']));
      expect(records, lang).toBeLessThan(fold);
      expect(html, lang).toContain(`data-details-kind="fold">${escape(d['app.tworec.not.title'])}`);
      for (const k of LEAD_LIMITS.unchanged) {
        const at = html.indexOf(escape(d[k]));
        expect(at, `${lang} ${k}`).toBeGreaterThan(leadLimits);
        expect(at, `${lang} ${k}`).toBeLessThan(records);
        expect(html.indexOf(escape(d[k]), at + 1), `${lang} ${k} said once`).toBe(-1);
      }
      for (const k of ['app.tworec.not.onlyNumbers', 'app.tworec.not.oneParty', 'app.tworec.not.sealed'])
        expect(html.indexOf(escape(d[k])), `${lang} ${k}`).toBeGreaterThan(fold);
    }
  });

  it('names a correction’s records only by their dates on Midnight, and never calls either one the correction', async () => {
    const { datedOrder } = await import('./TwoClaimCheck');
    const dec15 = Date.UTC(2026, 11, 15, 22);
    const dec16 = Date.UTC(2026, 11, 16, 3);
    // Not yet checked, either one, or both at the same time: no order from dates (the holder's
    // order and words stay, said to be theirs).
    expect(datedOrder(undefined, dec16)).toBeUndefined();
    expect(datedOrder(dec15, undefined)).toBeUndefined();
    expect(datedOrder(dec16, dec16)).toBeUndefined();
    expect(datedOrder(dec15, dec16)).toEqual({ swapped: false, earlier: dec15, later: dec16 });
    // The link names the later-dated record first: it is shown second.
    expect(datedOrder(dec16, dec15)).toEqual({ swapped: true, earlier: dec15, later: dec16 });
    const d = appEn as Record<string, string>;
    expect(
      d['app.tworec.lead.unchanged']
        .replace('{d2}', '2026-12-16 UTC')
        .replace('{d1}', '2026-12-15 UTC')
        .replace('{list}', d['app.doc.slot.totalThc']),
    ).toBe(
      'Every number in the record dated 2026-12-16 UTC is the same as in the record dated 2026-12-15 UTC, apart from Total THC, which may differ.',
    );
    // The date-ordered names say only the date, in every language.
    const CORRECTION: Record<Lang, RegExp> = {
      en: /correct/i,
      de: /berichtig|korrektur/i,
      es: /correcci/i,
      fr: /correction/i,
      ja: /訂正/,
    };
    for (const lang of Object.keys(LANGS) as Lang[]) {
      const w = LANGS[lang] as Record<string, string>;
      for (const k of ['app.tworec.check.datedEarlier', 'app.tworec.check.datedLater'])
        expect(w[k], `${lang} ${k}`).not.toMatch(CORRECTION[lang]);
    }
  });

  it('a link about one number still opens the one-number page', async () => {
    const { ClaimCheck } = await import('./ClaimCheck');
    const html = await render('en', React.createElement(ClaimCheck), '/check-claim#c=bad');
    expect(html).not.toContain('data-two-check');
    expect(html).toContain('data-claim-link="bad"');
  });
});

describe('the words, in every language', () => {
  it('every key exists in all five, and distinctness is named only as the examiner’s decision', () => {
    const VERDICT: Record<Lang, RegExp> = {
      en: /distinct|identity|unique|ownership/i,
      es: /distint|identidad|únic|propiedad/i,
      fr: /distinct|identité|unique|propriét/i,
      de: /unterscheidbar|identität|einzigartig|eigentum/i,
      ja: /区別|同一性|唯一|所有/,
    };
    const EXAMINER: Record<Lang, RegExp> = {
      en: /examining office/,
      es: /oficina examinadora/,
      fr: /office d’examen/,
      de: /Prüfstelle/,
      ja: /審査機関/,
    };
    const keys = Object.keys(appEn).filter((k) => k.startsWith('app.tworec.'));
    expect(keys.length).toBeGreaterThan(50);
    for (const lang of Object.keys(LANGS) as Lang[]) {
      const d = LANGS[lang] as Record<string, string>;
      for (const k of keys) {
        expect(d[k], `${lang} ${k}`).toBeTruthy();
        if (VERDICT[lang].test(d[k])) {
          expect(k, `${lang} ${k}: ${d[k]}`).toBe('app.tworec.not.examine');
          expect(d[k], `${lang} ${k}`).toMatch(EXAMINER[lang]);
        }
      }
    }
  });
});

describe('a claim about these records that may still land (chain/pending-calls.ts)', () => {
  it('the button stays off and says not to send it again before its time; on again once Midnight says it can’t land', async () => {
    const { TwoRecordPanel } = await import('./TwoRecordClaims');
    const { notePending, resetPendingForTests, resumePendingCalls } =
      await import('../../veilcore/chain/pending-calls');
    const { clockTime } = await import('../../veilcore/chain/unconfirmed');
    const { storeUnconfirmedCalls } = await import('../../veilcore/outbox');
    const { a, b } = await pair();
    const tx = 'ef'.repeat(32);
    const ttl = Date.now() + 40 * 60_000;
    const OFF = /data-two-go=""[^>]*disabled|disabled[^>]*data-two-go=""/;
    try {
      notePending({ identifier: tx, sentAt: Date.now(), ttl, contract: 'claims', about: [a.id] });
      for (const lang of Object.keys(LANGS) as Lang[]) {
        const d = LANGS[lang] as Record<string, string>;
        const html = await render(
          lang,
          React.createElement(TwoRecordPanel, { record: a, all: [a, b], initialKind: 'unchanged', ready: true }),
        );
        expect(html, lang).toMatch(OFF);
        expect(html, lang).toContain(`data-pending-call="${tx}"`);
        expect(html, lang).toContain(
          escape(d['app.err.chain.stillPending'].replace('{tx}', tx).replace('{time}', clockTime(ttl, lang))),
        );
      }
      // Midnight's latest block is past its lifetime and it isn't there: the button is on again.
      await resumePendingCalls(() => Promise.resolve({ landed: false, tipTime: ttl + 1 }), {
        sleep: () => Promise.resolve(),
      }).done;
      const html = await render(
        'en',
        React.createElement(TwoRecordPanel, { record: a, all: [a, b], initialKind: 'unchanged', ready: true }),
      );
      expect(html).not.toMatch(OFF);
      expect(html).not.toContain('data-pending-call');
    } finally {
      storeUnconfirmedCalls({});
      resetPendingForTests();
    }
  });
});

describe('the one line on what goes public, held to the receipt', () => {
  // The words the line uses for each fact on the claim's receipt (onchain-receipt.ts). A fact the
  // receipt gains and this table lacks fails below, so the line can't fall behind the receipt.
  // The two proof codes share one phrase ("a code for each record").
  const SAYS: Partial<Record<ReceiptFact, Record<Lang, string>>> = {
    certificate: {
      en: 'a code for each record',
      de: 'ein Code je Datensatz',
      es: 'un código de cada registro',
      fr: 'un code par enregistrement',
      ja: 'それぞれの記録のコード',
    },
    otherCertificate: {
      en: 'a code for each record',
      de: 'ein Code je Datensatz',
      es: 'un código de cada registro',
      fr: 'un code par enregistrement',
      ja: 'それぞれの記録のコード',
    },
    certKind: {
      en: 'which form they use',
      de: 'welches Formular sie nutzen',
      es: 'qué formulario usan',
      fr: 'le formulaire utilisé',
      ja: '使っているフォームの種類',
    },
    mask: {
      en: 'the list you ticked',
      de: 'die angehakte Liste',
      es: 'la lista que marca',
      fr: 'la liste cochée',
      ja: 'チェックしたリスト',
    },
    // "Which step this was, and that it ties the codes above together": the public link between the two records.
    step: {
      en: 'that this proof links the two',
      de: 'dass dieser Beleg die beiden verbindet',
      es: 'el hecho de que esta prueba vincula los dos',
      fr: 'le fait que cette preuve relie les deux',
      ja: 'この証明が二つの記録を結び付けること',
    },
  };
  // Not receipt rows, and always on the line: the block's date, and that no number goes public.
  const DATE: Record<Lang, string> = { en: 'the date', de: 'das Datum', es: 'la fecha', fr: 'la date', ja: '日付' };
  const NEVER: Record<Lang, string> = {
    en: 'Never the numbers.',
    de: 'Nie die Zahlen.',
    es: 'Nunca los números.',
    fr: 'Jamais les chiffres.',
    ja: '数値は公開されません。',
  };

  it.each([
    ['distinct', 'proveDistinct'],
    ['unchanged', 'proveUnchanged'],
  ] as const)('"%s": every fact on its receipt is on the line, in every language', (kind, circuit) => {
    const facts = receiptFacts([circuit]);
    // The receipt itself: both codes, the form, the link between them (and the ticked list for a correction).
    expect(facts).toEqual(
      kind === 'distinct'
        ? ['certificate', 'otherCertificate', 'certKind', 'step']
        : ['certificate', 'otherCertificate', 'certKind', 'mask', 'step'],
    );
    for (const lang of Object.keys(LANGS) as Lang[]) {
      const line = (LANGS[lang] as Record<string, string>)[`app.tworec.public.${kind}`];
      for (const fact of facts) {
        const words = SAYS[fact];
        expect(words, `no words for the receipt's "${fact}"`).toBeDefined();
        expect(line, `${lang} ${fact}`).toContain(words![lang]);
      }
      expect(line, lang).toContain(DATE[lang]);
      expect(line, lang).toContain(NEVER[lang]);
      // And nothing the receipt doesn't have: "different" has no ticked list.
      if (kind === 'distinct') expect(line, lang).not.toContain(SAYS.mask![lang]);
    }
  });

  it('two panels on one page: each fold has its own id, named by its own button', async () => {
    const { TwoRecordPanel } = await import('./TwoRecordClaims');
    const { a, b } = await pair();
    const panel = (key: string) =>
      React.createElement(TwoRecordPanel, { key, record: a, all: [a, b], initialKind: 'distinct', ready: true });
    const html = await render('en', React.createElement(React.Fragment, null, panel('one'), panel('two')));
    // The shared DetailsFold (a sheet here): read each tag whatever its attribute order.
    const attr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]+)"`))?.[1];
    const controls = [...html.matchAll(/<button[^>]*data-details-toggle="two"[^>]*>/g)].map((m) =>
      attr(m[0], 'aria-controls'),
    );
    const folds = [...html.matchAll(/<[a-z]+[^>]*data-details="two"[^>]*>/g)].map((m) => attr(m[0], 'id'));
    expect(controls).toHaveLength(2);
    expect(folds).toEqual(controls);
    expect(new Set(folds).size).toBe(2);
    for (const id of folds) expect(html.split(`id="${id}"`)).toHaveLength(2);
  });
});
