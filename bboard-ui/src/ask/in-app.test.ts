// The app's Ask: a question is answered or offered our own questions, and never starts making a
// record; a request still opens its screen. in-app-questions.tsv holds both, in five languages.
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { ANIMAL_PROFILE } from '../veilcore/animal-profile';
import { STRAIN_PROFILE } from '../veilcore/strain-profile';
import type { StrainRecord } from '../veilcore/records';
import { LANGUAGE_CODES } from '../config/languages';
import { loadAppStrings } from '../i18n/app';
import { ASK_ACTIONS, type AskAction, type AskContext, type AskResult } from './engine';
import type { DraftKind } from './handoff';
import { asksForRecord, inApp, isQuestion, typedButton, type InApp } from './in-app';
import { PUBLIC_ANSWERS, publicAnswer } from './public-answers';
import { chipResult, interpret } from './shortcuts';

const rows = (file: string) =>
  fs
    .readFileSync(new URL(file, import.meta.url), 'utf8')
    .split('\n')
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => l.split('\t') as [lang: string, right: string, text: string]);

const set = JSON.parse(
  fs.readFileSync(new URL('../../../scripts/fixtures/ask-eval.json', import.meta.url), 'utf8'),
) as {
  records: { id: string; name: string; kind: DraftKind }[];
  kinds: DraftKind[];
  cases: { lang: string; text: string; expect: { type: string } }[];
};
const PROFILE: Partial<Record<DraftKind, string>> = { animal: ANIMAL_PROFILE, strain: STRAIN_PROFILE };
const withRecords: AskContext = {
  kinds: set.kinds,
  records: set.records.map(
    (r) => ({ id: r.id, strainName: r.name, profile: PROFILE[r.kind] }) as unknown as StrainRecord,
  ),
};
const noRecords: AskContext = { kinds: set.kinds, records: [] };

/** What is shown, in the words of the list. */
const shown = (o: InApp): string =>
  o.site?.kind === 'answer'
    ? `=${o.site.id}`
    : o.result.type === 'draft'
      ? `!${o.result.draft.preset}`
      : o.result.type === 'go'
        ? `>${o.result.action}`
        : '-';
const MAKES = /^(!|>backup$)/;

/** The part of a result that says what it does. */
const doing = (r: AskResult) =>
  r.type === 'draft' ? { preset: r.draft.preset } : r.type === 'go' ? { action: r.action } : {};

/** What Shortcuts alone opened a screen for and Ask no longer does, by reason. */
const NOT_REQUESTS: Record<string, readonly string[]> = {
  'says something went wrong, or how things are: a new record or the backup screen is no help': [
    'Ich habe meine Sicherungskopie verloren',
    "J'ai perdu ma sauvegarde",
    "J'ai perdu mon chien",
    'Ma vache a la grippe',
    'Me robaron la copia de seguridad',
    'Me robaron los clones',
    'Mein Hund ist krank',
    'Meine Klone wurden gestohlen',
    'Meine Kuh hat Fieber',
    'Meine Sicherung wurde gestohlen',
    'Meine Sicherungskopie wurde gestohlen',
    'Mi perro está enfermo',
    'Mi planta se está muriendo',
    'Mon chien est malade',
    "On m'a volé ma sauvegarde",
    "On m'a volé mes clones",
    'Perdí a mi gato',
    'Perdí mi copia de seguridad',
    'i deleted my backup by accident',
    'i lost my backup',
    'me robaron la planta',
    'mi perro está enfermo',
    'mon chien est malade',
    'my backup was stolen',
    'my clones got stolen',
    'my cow lost her calf',
    'my dog is sick',
    'my record has said next batch for a long time',
    'my record says next batch',
    'perdí mi copia de seguridad',
    'someone has my backup',
    'someone stole my backup file',
    'someone stole my strain',
    'クローンを盗まれました',
    'バックアップをなくしました',
    'バックアップを盗まれました',
    '昨日まであった記録がなくなりました',
    '犬が死にました',
    '犬が病気です',
    '犬をなくしました',
    '記録がずっと次のバッチ待ちです',
    '記録が見つかりません',
  ],
  'about a record they have: Shortcuts opened a new, empty one': [
    'can you delete my record',
    'can you see my plants',
    'i made a mistake in my record',
    'my buyer wants to check my record',
    'stop sharing my record',
    '記録を復元したい',
    '記録を消したい',
    '買い手に記録を見せたい',
  ],
};

describe('the app’s Ask', () => {
  for (const [name, ctx] of [
    ['with no records', noRecords],
    ['with records', withRecords],
  ] as const)
    it(`gives every listed text its right result (${name})`, () => {
      const wrong = rows('./in-app-questions.tsv').flatMap(([lang, right, text]) => {
        const got = shown(inApp(text, interpret(text, ctx)));
        const ok = right === '-' ? !MAKES.test(got) && !got.startsWith('=') : got === right;
        return ok ? [] : [`${lang} "${text}": ${got}, not ${right}`];
      });
      expect(wrong).toEqual([]);
    });

  it('none of the public pages’ questions opens a new record or the backup', () => {
    const opened = rows('./public-questions.tsv')
      .filter(([, , text]) => isQuestion(text) || publicAnswer(text).kind === 'answer')
      .filter(([, , text]) => !asksForRecord(text))
      .map(([lang, , text]) => `${lang} "${text}": ${shown(inApp(text, interpret(text, withRecords)))}`)
      .filter((l) => MAKES.test(l.slice(l.lastIndexOf(': ') + 2)));
    expect(opened).toEqual([]);
  });

  it('side by side with Shortcuts alone: no request stops working, and no question starts anything', () => {
    const typed = [
      ...fs.readFileSync(new URL('./in-app-requests.txt', import.meta.url), 'utf8').split('\n'),
      ...rows('./in-app-questions.tsv').map((r) => r[2]),
      ...rows('./public-questions.tsv').map((r) => r[2]),
      ...set.cases.map((c) => c.text),
    ].filter((t) => t && !t.startsWith('#'));
    const stopped = new Set<string>();
    const started: string[] = [];
    for (const ctx of [noRecords, withRecords])
      for (const text of new Set(typed)) {
        const alone = interpret(text, ctx);
        const now = inApp(text, alone);
        const opens = alone.type === 'draft' || alone.type === 'go' || alone.type === 'due' || alone.type === 'search';
        const kept = !now.siteOnly && JSON.stringify(now.result) === JSON.stringify(alone);
        if (opens && !kept && !isQuestion(text)) stopped.add(text);
        if (isQuestion(text) && MAKES.test(shown(now))) started.push(text);
      }
    expect(started).toEqual([]);
    expect([...stopped].sort()).toEqual(Object.values(NOT_REQUESTS).flat().sort());
  });

  it('the 200 requests of the evaluation set: whatever Shortcuts got right is the same', () => {
    const changed = set.cases.flatMap(({ lang, text, expect: want }) => {
      const before = interpret(text, withRecords);
      const now = inApp(text, before);
      const same =
        !now.siteOnly &&
        (before.type === 'miss' ? now.result.type === 'miss' : JSON.stringify(now.result) === JSON.stringify(before));
      return same || now.site?.kind === 'ask'
        ? []
        : [`${lang} (wanted ${want.type}, was ${before.type}) "${text}": ${shown(now)}`];
    });
    // Two, and Shortcuts had both wrong: an open question it missed, and one it took for a new record.
    expect(changed).toEqual([
      'en (wanted explain, was miss) "how does VeilCore show I had it first": =check.3',
      'es (wanted go, was draft) "quién puede cultivar mi genética por contrato": -',
    ]);
  });

  it('every button in Ask, typed as written, does what the button does, in every language', async () => {
    for (const lang of LANGUAGE_CODES) {
      const words = (await loadAppStrings(lang)) as Record<string, string>;
      const label = (a: AskAction) => words[`app.ask.chip.${a}`];
      for (const action of ASK_ACTIONS) {
        expect(typedButton(label(action), label), `${lang} "${label(action)}"`).toBe(action);
        expect(typedButton(` ${label(action).toUpperCase()}. `, label), `${lang} "${label(action)}"`).toBe(action);
        // And read as a sentence, it never does something else.
        for (const ctx of [noRecords, withRecords]) {
          const now = inApp(label(action), interpret(label(action), ctx));
          const button = chipResult(action, ctx);
          expect(now.siteOnly ?? false, `${lang} "${label(action)}"`).toBe(false);
          if (now.result.type !== 'miss')
            expect({ type: now.result.type, ...doing(now.result) }, `${lang} "${label(action)}"`).toEqual({
              type: button.type,
              ...doing(button),
            });
        }
      }
    }
    expect(typedButton('new plant', () => 'New record')).toBeUndefined();
    expect(typedButton(' ', () => '')).toBeUndefined();
  });

  it('a question shows only the site’s side; the list names answers that exist', () => {
    const o = inApp('do i have to pay a royalty', interpret('do i have to pay a royalty', noRecords));
    expect(o.siteOnly).toBe(true);
    for (const [, right] of rows('./in-app-questions.tsv'))
      if (right.startsWith('=')) expect(PUBLIC_ANSWERS[right.slice(1)], right).toBeTruthy();
  });
});
