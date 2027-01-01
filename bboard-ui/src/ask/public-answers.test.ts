// Ask on the public pages, and in the app when nothing about records fits: it answers only a clear
// question, with the site's own words, offers up to three for an unclear one, and otherwise says
// it has no answer. public-questions.tsv holds the questions, in all five languages, each with its
// right result. One confident wrong answer there fails.
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { LANGUAGES } from '../i18n/catalogs';
import { ASK_WORDS } from '../i18n/ask-words';
import type { Lang } from '../config/languages';
import { en } from '../i18n/en';
import { PUBLIC_ANSWERS, PUBLIC_CHIPS, PUBLIC_LEXICONS, fold, publicAnswer } from './public-answers';

const LANGS = Object.entries(LANGUAGES).map(([lang, l]) => ({
  lang,
  // The site's words, and Ask's own few, which come with its sheet (i18n/ask-words.ts).
  strings: { ...l.strings, ...ASK_WORDS[lang as Lang] },
}));
const EN: Record<string, string> = { ...en, ...ASK_WORDS.en };

const QUESTIONS = fs
  .readFileSync(new URL('./public-questions.tsv', import.meta.url), 'utf8')
  .split('\n')
  .filter((l) => l && !l.startsWith('#'))
  .map((l) => l.split('\t') as [lang: string, right: string, text: string]);

describe('the questions people type', () => {
  it('there are some in every language, and every right result exists', () => {
    for (const { lang } of LANGS) expect(QUESTIONS.filter((q) => q[0] === lang).length, lang).toBeGreaterThan(70);
    for (const [, right, text] of QUESTIONS)
      for (const id of right.replace(/^[=?]/, '').split('/'))
        expect(id === '-' || id in PUBLIC_ANSWERS, `${text}: ${id}`).toBe(true);
  });

  it('no confident wrong answer', () => {
    const wrong = QUESTIONS.flatMap(([lang, right, text]) => {
      const r = publicAnswer(text);
      return r.kind === 'answer' && !right.slice(1).split('/').includes(r.id) ? [`${lang} "${text}": ${r.id}`] : [];
    });
    expect(wrong).toEqual([]);
  });

  it('a clear question is answered, an unclear one of ours is offered', () => {
    const missed = QUESTIONS.flatMap(([lang, right, text]) => {
      const r = publicAnswer(text);
      const got = r.kind === 'answer' ? [r.id] : r.kind === 'ask' ? r.ids : [];
      const ok =
        right === '-' ||
        (right.startsWith('=')
          ? r.kind === 'answer'
          : right
              .slice(1)
              .split('/')
              .some((x) => got.includes(x)));
      return ok ? [] : [`${lang} ${right} "${text}": ${r.kind} ${got.join()}`];
    });
    expect(missed).toEqual(UNMET);
  });
});

/** Ours, but not found: kept here so the list only gets shorter. */
const UNMET = [
  'en ?start.1 "can somebody tell me what this site does": none ',
  'en ?privacy "can your staff read my notes": none ',
  'es ?show.1 "Quiero enseñarle un registro a un cliente": none ',
  'es ?start.3 "¿Es de pago?": none ',
];

describe('Ask on the public pages', () => {
  it('offers three at most, each once', () => {
    for (const [, , text] of QUESTIONS) {
      const r = publicAnswer(text);
      if (r.kind !== 'ask') continue;
      expect(r.ids.length, text).toBeGreaterThan(0);
      expect(r.ids.length, text).toBeLessThanOrEqual(3);
      expect(new Set(r.ids).size, text).toBe(r.ids.length);
    }
  });

  it('every word list and every button leads to an answer that exists', () => {
    for (const lex of PUBLIC_LEXICONS)
      for (const id of [...lex.patterns.map((p) => p.id), ...lex.hints.map((h) => h[0])])
        expect(PUBLIC_ANSWERS[id], `${lex.lang} ${id}`).toBeTruthy();
    for (const id of PUBLIC_CHIPS) expect(PUBLIC_ANSWERS[id], id).toBeTruthy();
  });

  it('every answer can be reached and offered in every language', () => {
    for (const lex of PUBLIC_LEXICONS)
      for (const id of Object.keys(PUBLIC_ANSWERS)) {
        expect(
          lex.patterns.some((p) => p.id === id),
          `${lex.lang} ${id}: no pattern`,
        ).toBe(true);
        expect(
          lex.hints.some((h) => h[0] === id),
          `${lex.lang} ${id}: no hint`,
        ).toBe(true);
      }
  });

  it('the site’s own questions, typed as they are, never get another one’s answer', () => {
    const wrong = LANGS.flatMap(({ lang, strings }) =>
      Object.entries(PUBLIC_ANSWERS).flatMap(([id, a]) => {
        const q = strings[a.q] ?? EN[a.q];
        const r = publicAnswer(q);
        return r.kind === 'answer' && r.id !== id ? [`${lang} ${id} "${q}": ${r.id}`] : [];
      }),
    );
    expect(wrong).toEqual([]);
  });

  it('every answer is the site’s own words in all five languages, and links stay on the site or its code', () => {
    for (const [id, a] of Object.entries(PUBLIC_ANSWERS)) {
      expect(a.a.length, id).toBeGreaterThan(0);
      for (const k of [a.q, ...a.a, ...a.links.map((l) => l.label)])
        for (const { lang, strings } of LANGS) expect(strings[k] ?? '', `${lang} ${k}`).not.toBe('');
      // One was written for Ask; every other is a page's.
      if (id !== 'cutting')
        for (const k of a.a) expect(k, id).toMatch(/^m\.(help|faq|trust|stat3|foot\.about|pp\.who)\b/);
      for (const l of a.links) expect(l.to ?? l.href, id).toMatch(/^(\/|https:\/\/github\.com\/hunterincoming\/)/);
    }
  });

  it('Ask’s own words: in every language, no ownership and no claim of an audit', () => {
    for (const [lang, words] of Object.entries(ASK_WORDS)) {
      expect(Object.keys(words)).toEqual(Object.keys(ASK_WORDS.en));
      for (const [k, v] of Object.entries(words)) {
        expect(v, `${lang} ${k}`).toMatch(/\S/);
        expect(v, `${lang} ${k}`).not.toMatch(
          /\bown(s|er|ership)\b|audit|Besitz|Eigentum|propiedad|dueño|propriét|posséd|所有|監査/i,
        );
      }
    }
  });

  it('nothing it says calls a record ownership', () => {
    for (const a of Object.values(PUBLIC_ANSWERS))
      for (const k of a.a) expect(EN[k], k).not.toMatch(/\b(proves? you own|ownership)\b/i);
  });

  it('every listed word is written the way typed text is read', () => {
    for (const lex of PUBLIC_LEXICONS)
      for (const word of [
        ...lex.plain,
        ...lex.other,
        ...lex.patterns.flatMap((p) => [...p.ideas.flat(), ...p.beside]),
        ...lex.hints.flatMap((h) => h[1]),
      ])
        expect(fold(word), `${lex.lang}: ${word}`).toBe(word.replace(/\*$/, ''));
  });

  it('a long text is cut, not chewed on', () => {
    const t0 = performance.now();
    publicAnswer('recrod backpu '.repeat(200_000));
    expect(performance.now() - t0).toBeLessThan(500);
  });
});
