// Which Argentine rules a sentence cites, and for whom (docs/argentina-rules.md). Res. ARICCAME
// 69/2026 is the licence regime for non-psychoactive hemp: its duties bind hemp licensees, not an
// association under REPROCANN, which works under Res. MS 800/2021 art. 4 ter (as incorporated by
// Res. MS 1780/2025). A legal review (13 Dec 2026) found on-screen text stating hemp licensees'
// duties as if they bound anyone in Argentina. This keeps every sentence that cites 69/2026 saying
// who it is for, in all five languages, and keeps the association's line where the feature is
// also useful to one.
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { appEn, type AppKey } from '../i18n/app/en';
import { appDe } from '../i18n/app/de';
import { appEs } from '../i18n/app/es';
import { appFr } from '../i18n/app/fr';
import { appJa } from '../i18n/app/ja';

const APP: Record<string, Record<string, string>> = {
  en: appEn,
  de: appDe,
  es: appEs,
  fr: appFr,
  ja: appJa,
};

/** The words that say "for hemp licensees" in each language. */
const HEMP: Record<string, RegExp> = {
  en: /hemp licensees/i,
  de: /Hanflizenz/,
  es: /licencia de cáñamo/,
  fr: /licence de chanvre/,
  ja: /ヘンプの免許保有者/,
};

/** Where the feature is also useful to an association, the sentence says what applies to one. */
const ASSOCIATION_TOO: readonly AppKey[] = [
  'app.lotsheet.intro',
  'app.lotsheet.doc.rule',
  'app.doc.chain.f.lotIdHint',
  'app.doc.transfer.text',
  'app.doc.chain.formed.help.combined',
  'app.doc.chain.formed.help.split',
  'app.discard.guide.not',
];

/**
 * Cites Res. ARICCAME 69/2026, or one of its annexes by name: Anexo V (lots), Anexo VI (discards),
 * or an article of Anexo I ("Anexo I, art. 53", "Anexo I art. 53", "Anexo I, arts. 82 y 83"). Not
 * Anexo IV, which is Res. MS 1780/2025's (the Carta de Porte), and not Anexo VII.
 */
const CITES_HEMP_RULES = /69\/2026|Anexo\s+(?:V|VI)\b|Anexo\s+I,?\s+arts?\./i;

/**
 * Keys that may cite an annex with no hemp qualifier in the same sentence, each with the reason.
 * Empty: every such sentence names hemp licensees itself.
 */
const ALLOWED_BARE: ReadonlySet<string> = new Set<string>([]);

/** Always abbreviations: a full stop after them never ends a sentence. */
const ALWAYS_ABBREVIATED = new Set(['e.g', 'i.e']);

/**
 * Citation abbreviations ("Res. ARICCAME", "art. 5", "inc. h"). A full stop after one ends no
 * sentence only when a citation goes on after it: a number, a single lower-case letter (an
 * "inc."), an acronym, or a citation word. Words that also end sentences ("no", "p", "MS") are not
 * here, so "… puede o no. La Res. …" splits.
 */
const CITATION_ABBREVIATIONS = new Set(['res', 'rés', 'art', 'arts', 'inc', 'nro', 'buchst']);
const CITATION_GOES_ON = /^\s+(?:\d|\p{Ll}\b|\p{Lu}{2,}\b|(?:Res|Rés|Anexo|arts?|Art|inc|Ley|Decreto)\b)/u;

/**
 * A string's sentences. A sentence ends at "。" or "．", at ". ! ?" before white space (a new line
 * too), or at "." between a lower-case letter and a capital ("ok.Lots"), unless a citation goes on
 * (above). A ";" does not end one: "(Anexo I, art. 83; Anexo V, art. 9)" is one citation.
 */
const sentences = (text: string): string[] => {
  const out: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const after = text.slice(i + 1);
    let end = -1;
    if (c === '。' || c === '．') end = i + 1;
    else if (c === '.' && /\p{Ll}/u.test(text[i - 1] ?? '') && /^\p{Lu}\p{Ll}/u.test(after)) end = i + 1;
    else if ((c === '.' || c === '!' || c === '?') && /^\s/.test(after)) {
      const word = /([\p{L}.]+)$/u.exec(text.slice(start, i))?.[1]?.toLowerCase() ?? '';
      const goesOn =
        c === '.' &&
        (ALWAYS_ABBREVIATED.has(word) || (CITATION_ABBREVIATIONS.has(word) && CITATION_GOES_ON.test(after)));
      if (!goesOn) end = i + 1;
    }
    if (end > 0) {
      const sentence = text.slice(start, end).trim();
      if (sentence) out.push(sentence);
      start = end;
    }
  }
  const rest = text.slice(start).trim();
  if (rest) out.push(rest);
  return out;
};

/** The sentences of a string that cite the hemp rules without naming hemp licensees. */
const bareCitations = (text: string, hemp: RegExp): string[] =>
  sentences(text).filter((x) => CITES_HEMP_RULES.test(x) && !hemp.test(x));

describe('Argentine rules name who they apply to', () => {
  it('splits sentences without breaking a citation', () => {
    expect(
      sentences('Hemp licensees (Res. ARICCAME 69/2026, Anexo I, art. 53) must. An association, inc. h. Next'),
    ).toEqual(['Hemp licensees (Res. ARICCAME 69/2026, Anexo I, art. 53) must.', 'An association, inc. h.', 'Next']);
    expect(sentences('ヘンプの免許保有者（Anexo V）。Anexo V にも。')).toEqual([
      'ヘンプの免許保有者（Anexo V）。',
      'Anexo V にも。',
    ]);
  });

  it('catches a bare citation however the sentence before it ends (review probe, 13 Dec 2026)', () => {
    const anyHemp = /hemp licensees|licencia de cáñamo|ヘンプの免許保有者/i;
    const caught: readonly string[] = [
      'Si tiene licencia de cáñamo, puede o no. La Res. ARICCAME 69/2026 (Anexo V, art. 5) lo exige.',
      'Hemp licensees say yes or no. Lots must be traceable (Res. ARICCAME 69/2026, Anexo I, art. 83).',
      'For hemp licensees see p. In Argentina lots combine only if traceable (Anexo V, art. 9).',
      'Hemp licensees file with ARICCAME, not MS. Lots must be traceable (Anexo V, art. 9).',
      'For hemp licensees ok. Lots may be combined (Anexo I, arts. 82 and 83).',
      'For hemp licensees ok. Lots may be combined (Anexo I, arts. 82 y 83).',
      'For hemp licensees ok. Lots must be named (Anexo I art. 53).',
      'For hemp licensees ok.\nLots must be traceable (Res. ARICCAME 69/2026).',
      'ヘンプの免許保有者は対象です。ロットは追跡できる必要があります（Anexo V, art. 9）。',
      'ヘンプの免許保有者は対象です．ロットは追跡できる必要があります（Anexo V, art. 9）．',
      'For hemp licensees ok.Lots must be traceable (Anexo V, art. 9).',
      'For hemp licensees ok. Lots must be traceable (anexo v, art. 9).',
    ];
    for (const t of caught) expect(bareCitations(t, anyHemp), t).not.toEqual([]);
    const passes: readonly string[] = [
      // A citation broken over lines stays one sentence.
      'Hemp licensees: see Res.\nARICCAME 69/2026, art.\n5. Next sentence.',
      // A ";" joins one sentence, as in "(Anexo I, art. 83; Anexo V, art. 9)".
      'For hemp licensees: ok; in Argentina lots must be traceable (Anexo V, art. 9).',
      // Not the hemp rules: Anexo IV is Res. 1780/2025's, and Anexo VII is not cited.
      'Lots follow Anexo VII and Anexo IV.',
      'For hemp licensees: Res. MS 800/2021, art. 4 ter, inc. h (Res. ARICCAME 69/2026, Anexo I, art. 53).',
    ];
    for (const t of passes) expect(bareCitations(t, anyHemp), t).toEqual([]);
    expect(sentences('Res. MS 800/2021, art. 4 ter, inc. h. Next')).toEqual([
      'Res. MS 800/2021, art. 4 ter, inc. h.',
      'Next',
    ]);
  });

  it('every sentence citing Res. ARICCAME 69/2026 or one of its annexes says it is for hemp licensees', () => {
    for (const [lang, strings] of Object.entries(APP)) {
      let cites = 0;
      for (const [key, v] of Object.entries(strings)) {
        if (!CITES_HEMP_RULES.test(v)) continue;
        cites++;
        if (ALLOWED_BARE.has(key)) continue;
        expect(bareCitations(v, HEMP[lang]), `${lang} ${key}`).toEqual([]);
      }
      expect(cites, lang).toBeGreaterThanOrEqual(8);
    }
  });

  it('nothing is excused from that', () => {
    expect([...ALLOWED_BARE]).toEqual([]);
  });

  it('where an association can use the feature too, it says what applies to one', () => {
    for (const [lang, strings] of Object.entries(APP))
      for (const key of ASSOCIATION_TOO) expect(strings[key], `${lang} ${key}`).toMatch(/REPROCANN/);
  });

  it('cites the association’s own rules, and never a lot format or procedure they don’t have', () => {
    for (const [lang, strings] of Object.entries(APP)) {
      // Production record: Res. MS 800/2021 art. 4 ter, item (inc.) h.
      for (const key of ['app.lotsheet.intro', 'app.lotsheet.doc.rule', 'app.discard.guide.not'] as const)
        expect(strings[key], `${lang} ${key}`).toMatch(/800\/2021/);
      // Moving material: the Carta de Porte through TAD (Res. MS 1780/2025, Anexo IV).
      expect(strings['app.doc.transfer.text'], lang).toMatch(/Carta de Porte/);
      expect(strings['app.doc.transfer.text'], lang).toMatch(/1780\/2025, Anexo IV|1780\/2025 Anexo IV/);
      // Res. 1780/2025 sets no lot ID format and no combine/split procedure: nothing cites it for one.
      for (const key of [
        'app.doc.chain.f.lotIdHint',
        'app.doc.chain.formed.help.combined',
        'app.doc.chain.formed.help.split',
      ] as const)
        expect(strings[key], `${lang} ${key}`).not.toMatch(/1780|800\/2021/);
    }
  });

  it('the Spanish keeps the hemp qualifier next to the citation', () => {
    expect(APP.es['app.lotsheet.doc.rule']).toMatch(/^Para quien tiene licencia de cáñamo \(Res\. ARICCAME 69\/2026\)/);
    expect(APP.es['app.lotsheet.intro']).toContain('Si tiene licencia de cáñamo (Res. ARICCAME 69/2026)');
    expect(APP.es['app.discard.guide.not']).toContain('Si tiene licencia de cáñamo (Res. ARICCAME 69/2026, Anexo VI)');
  });
});
