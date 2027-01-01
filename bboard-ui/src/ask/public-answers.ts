// What Ask answers on the public pages, for someone who may have no record: the Help page's and
// the site's own questions and answers, word for word. It never writes an answer.
//
// A confident wrong answer is worse than none (review of #437: "is weed legal" got the court
// answer). So there are three results:
//   answer   the question is clearly one of ours: every idea in one of its patterns is there, and
//            no word typed is left unexplained (public-words.ts);
//   ask      only some words are about our subjects: up to three of our questions, to tap;
//   none     nothing close: the sheet says so and links to Help.
// Each language is read on its own: "die" in an English sentence is not the German word. A main
// word one letter wrong ("recrod") is read as that word.
//
// Runs in the page: no request, nothing kept (shortcuts.test.ts reads this folder for both).
// SPDX-License-Identifier: Apache-2.0

import type { StringKey } from '../i18n/en';
import type { AskWord } from '../i18n/ask-words';
import { HELP_SECTIONS } from '../components/site/Help';
import { REVIEWS_URL } from '../components/site/night-parts';
import { PUBLIC_WORDS, type PublicWords } from './public-words';

export const QUESTION_MAX_CHARS = 300;

export type PublicLink = { readonly label: StringKey; readonly to?: string; readonly href?: string };
export type PublicAnswer = {
  readonly q: StringKey | AskWord;
  /** One paragraph each. */
  readonly a: readonly (StringKey | AskWord)[];
  readonly links: readonly PublicLink[];
};

const helpAnswers = Object.fromEntries(
  HELP_SECTIONS.flatMap((s) =>
    s.items
      .filter((i) => i.answer !== false)
      .map((i): [string, PublicAnswer] => {
        const k = (end: string) => `m.help.${s.id}.${i.n}${end}` as StringKey;
        return [
          `${s.id}.${i.n}`,
          { q: k('q'), a: [k('a')], links: i.to || i.href ? [{ label: k('link'), to: i.to, href: i.href }] : [] },
        ];
      }),
  ),
);

/** Every answer there is, by the name the rules below use. */
export const PUBLIC_ANSWERS: Readonly<Record<string, PublicAnswer>> = {
  ...helpAnswers,
  // "What do I need?" is also where "how do I make one?" lands, so it leads to the first screen.
  'start.2': { ...helpAnswers['start.2'], links: [{ label: 'm.nav.demo', to: '/new' }] },
  // From How it works' questions, where Help has no answer of its own.
  copied: { q: 'm.faq.1q', a: ['m.faq.1a'], links: [] },
  wallet: { q: 'm.faq.2q', a: ['m.faq.2a'], links: [] },
  dispute: { q: 'm.faq.3q', a: ['m.faq.3a'], links: [{ label: 'm.faq.3link', to: '/docs/evidence' }] },
  // "We can't read it" never stands without what it rests on (trust-code.test.ts).
  privacy: {
    q: 'm.faq.4q',
    a: ['m.faq.4a', 'm.trust.code'],
    links: [
      { label: 'm.checksite.title', to: '/check-this-site' },
      { label: 'm.faq.4link1', to: '/privacy' },
    ],
  },
  // The one answer written for Ask: the site had none (shared with no page; docs/ask-veilcore.md, Batches).
  cutting: { q: 'm.ask.cutting', a: ['m.ask.cuttingA'], links: [] },
  // The site's own line on audits (LiveWhere.tsx): none yet, said plainly.
  audit: { q: 'm.ask.audit', a: ['m.stat3.s'], links: [{ label: 'm.stat3.link', href: REVIEWS_URL }] },
  who: {
    q: 'm.ask.who',
    a: ['m.foot.about', 'm.pp.who.p'],
    links: [
      { label: 'm.nav.about', to: '/founders' },
      { label: 'm.checksite.title', to: '/check-this-site' },
    ],
  },
  contact: { q: 'm.help.contact.t', a: ['m.help.contact.p'], links: [] },
};

/** The questions offered as buttons, before anything is typed. */
export const PUBLIC_CHIPS = ['start.1', 'check.1', 'privacy', 'start.3'] as const;

export type PublicResult =
  | { readonly kind: 'answer'; readonly id: string }
  | { readonly kind: 'ask'; readonly ids: readonly string[] }
  | { readonly kind: 'none' };

// ---- reading what was typed ----

const CJK = /[\u3040-\u30ff\u3400-\u9fff]/;
const HIRAGANA_ONLY = /^[\u3040-\u309f\u30fc]*$/;

/** Lower case, full-width letters plain, accents off (Japanese marks kept), punctuation to spaces. */
export const fold = (s: string): string =>
  s
    .slice(0, QUESTION_MAX_CHARS)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}ー]+/gu, ' ')
    .trim()
    .replace(/\bveil core\b/g, 'veilcore');

// ---- the word lists, read once ----

type Pattern = {
  readonly id: string;
  readonly ideas: readonly (readonly string[])[];
  readonly beside: readonly string[];
};
type Lang = keyof typeof PUBLIC_WORDS;
type Lexicon = {
  readonly lang: Lang;
  readonly plain: readonly string[];
  readonly other: readonly string[];
  readonly patterns: readonly Pattern[];
  readonly hints: readonly (readonly [string, readonly string[]])[];
  readonly same: ReadonlyMap<string, string>;
  /** Every word it knows, one by one: a word here is never "corrected". */
  readonly known: ReadonlySet<string>;
  /** The words a misspelling may be read as. */
  readonly main: readonly string[];
};

const list = (s: string): string[] =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

const readWords = (lang: Lang, w: PublicWords): Lexicon => {
  const open = (s: string) => list(s).flatMap((x) => (x.startsWith('{') ? list(w.sets[x.slice(1, -1)] ?? '') : [x]));
  const patterns = w.clear.flatMap(([id, ...ps]) =>
    ps.map((p): Pattern => {
      const [ideas, beside = ''] = p.split('~');
      return { id, ideas: ideas.split('&').map(open), beside: open(beside) };
    }),
  );
  const plain = list(w.plain);
  const other = list(w.other);
  const hints = Object.entries(w.hint).map(([id, s]) => [id, list(s)] as const);
  const each = (words: readonly string[]) => words.flatMap((x) => x.split(' '));
  const ideaWords = each(patterns.flatMap((p) => p.ideas.flat()));
  const known = new Set(
    each([
      ...plain,
      ...other,
      ...patterns.flatMap((p) => [...p.ideas.flat(), ...p.beside]),
      ...hints.flatMap((h) => h[1]),
    ]),
  );
  return {
    lang,
    plain,
    other,
    patterns,
    hints,
    same: new Map(Object.entries(w.same ?? {})),
    known,
    main: [...new Set([...ideaWords, 'veilcore'])].filter((x) => x.length >= 4 && !x.endsWith('*') && !CJK.test(x)),
  };
};

const LEXICONS: readonly Lexicon[] = (Object.keys(PUBLIC_WORDS) as Lang[]).map((l) => readWords(l, PUBLIC_WORDS[l]));

// ---- one letter wrong ----

/** One letter added, left out, changed, or two next to each other swapped. */
const oneOff = (a: string, b: string): 'swap' | 'length' | 'letter' | undefined => {
  if (a === b || Math.abs(a.length - b.length) > 1) return undefined;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) {
    if (a.slice(i + 1) === b.slice(i + 1)) return 'letter';
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2) ? 'swap' : undefined;
  }
  const [long, short] = a.length > b.length ? [a, b] : [b, a];
  return long.slice(i + 1) === short.slice(i) ? 'length' : undefined;
};

/**
 * The main word `typed` is one letter away from, when there is just one. Real words one letter
 * from ours ("coat", "coast") are the risk: a short word is only mended when letters are swapped
 * or one is missing.
 */
const mend = (typed: string, lex: Lexicon): string | undefined => {
  if (typed.length < 4 || /\d/.test(typed)) return undefined;
  const near = lex.main.filter((m) => {
    if (m[0] !== typed[0]) return false;
    const off = oneOff(typed, m);
    return (
      off === 'swap' ||
      (off === 'length' && (m.length > typed.length || m.length > 4)) ||
      (off === 'letter' && m.length > 5)
    );
  });
  // "recrod" is near "record" only; near two forms of one word ("record", "records") the shorter.
  const [first] = near.sort((a, b) => a.length - b.length);
  return first && near.every((m) => m.startsWith(first.slice(0, -1))) ? first : undefined;
};

// ---- finding words, and what is left over ----

/** What was typed, in one language: finds words, and says what a set of words leaves unexplained. */
type Reading = {
  readonly has: (word: string) => boolean;
  readonly left: (words: readonly string[]) => readonly string[];
  /** How many words carry a subject. */
  readonly size: number;
};

const readSpaced = (folded: string, lex: Lexicon): Reading => {
  const tokens = folded
    .split(' ')
    .filter(Boolean)
    .flatMap((x) => (lex.same.get(x) ?? (lex.known.has(x) ? x : (mend(x, lex) ?? x))).split(' '));
  const at = (word: string): number[] => {
    const parts = word.split(' ');
    const out: number[] = [];
    for (let i = 0; i + parts.length <= tokens.length; i++)
      if (parts.every((p, j) => (p.endsWith('*') ? tokens[i + j].startsWith(p.slice(0, -1)) : tokens[i + j] === p)))
        out.push(i);
    return out;
  };
  const left = (words: readonly string[]) => {
    const seen = new Set<number>();
    for (const x of words) for (const i of at(x)) for (let j = 0; j < x.split(' ').length; j++) seen.add(i + j);
    return tokens.filter((_, i) => !seen.has(i));
  };
  return { has: (x) => at(x).length > 0, left, size: left(lex.plain).length };
};

const readJapanese = (folded: string, lex: Lexicon): Reading => {
  const text = folded.replaceAll(' ', '');
  const left = (words: readonly string[]) => {
    let rest = text;
    for (const x of [...words].sort((a, b) => b.length - a.length)) rest = rest.replaceAll(x.replaceAll(' ', ''), ' ');
    // Hiragana left over is grammar; a kanji, katakana or Latin run is a word nobody explained.
    return rest.split(/[\s\u3040-\u309f]+/).filter((x) => x && !HIRAGANA_ONLY.test(x));
  };
  return { has: (x) => text.includes(x), left, size: left(lex.plain).length };
};

// ---- the three results ----

/**
 * "Why can't I save my backup" is not "Why does it ask me to save a backup": something that won't
 * work is answered only by a pattern that says so itself ("can't find", "no coincide").
 */
const CANT =
  / (?:can t|cant|cannot|couldn t|won t|wont|unable|not working|doesn t work|kann (?:ich |man )?(?:\S+ ){0,3}nicht|geht nicht|funktioniert nicht|no puedo|no se puede|no funciona|no me deja|peux pas|peut pas|n arrive pas|marche pas|fonctionne pas) |できない|できません|使えない|使えません/;

/** A listed word with a "not" of its own. */
const SAYS_NOT = / (?:t|cant|not|nicht|no|ne|pas|plus) |ない|ません|ませ|しま/;

const clearly = (lex: Lexicon, r: Reading, folded: string): string | undefined =>
  lex.patterns.find(
    (p) =>
      (!CANT.test(` ${folded} `) || p.ideas.flat().some((x) => r.has(x) && SAYS_NOT.test(` ${x} `))) &&
      p.ideas.every((idea) => idea.some(r.has)) &&
      r.left([...p.ideas.flat(), ...p.beside, ...lex.plain]).length === 0,
  )?.id;

/** Up to three of our questions about the same subject, best first. */
const near = (lex: Lexicon, r: Reading): string[] => {
  // A pattern whose ideas are all there, only with a word too many, counts for more than hints.
  const almost = new Set(
    lex.patterns.filter((p) => p.ideas.length > 1 && p.ideas.every((idea) => idea.some(r.has))).map((p) => p.id),
  );
  const scored = lex.hints
    .map(([id, words]) => ({ id, n: words.filter(r.has).length + (almost.has(id) ? 2 : 0) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n);
  const best = scored[0]?.n ?? 0;
  // One of our words beside another subject's ("is it safe to eat") is not about us.
  if (best < 3 && lex.other.some(r.has)) return [];
  // Nor is one of our words among several that nobody explains ("does it help my back pain").
  if (best < 2 && r.left([...lex.known]).length > 1) return [];
  // Only our name: what is it?
  if (!scored.length && r.size === 0 && r.has('veilcore')) return ['start.1'];
  return scored.slice(0, 3).map((x) => x.id);
};

/** What to show for `typed`. */
export const publicAnswer = (typed: string): PublicResult => {
  const folded = fold(typed);
  if (!folded) return { kind: 'none' };
  const readings = LEXICONS.filter((l) => (l.lang === 'ja') === CJK.test(folded)).map((lex) => ({
    lex,
    r: lex.lang === 'ja' ? readJapanese(folded, lex) : readSpaced(folded, lex),
  }));
  for (const { lex, r } of readings) {
    const id = clearly(lex, r, folded);
    if (id) return { kind: 'answer', id };
  }
  // The language that explains most of the text.
  const [best] = readings
    .map((x) => ({ ...x, unknown: x.r.left([...x.lex.known]).length, ids: near(x.lex, x.r) }))
    .sort((a, b) => a.unknown - b.unknown || b.ids.length - a.ids.length);
  return best && best.ids.length ? { kind: 'ask', ids: best.ids } : { kind: 'none' };
};

/** For the tests: the answers the words lead to, and every listed word. */
export const PUBLIC_LEXICONS = LEXICONS;
