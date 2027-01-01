// The app's Ask: a question is answered or offered our own questions, and never starts making a
// record; a request still opens its screen. in-app-questions.tsv holds both, in five languages.
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { ANIMAL_PROFILE } from '../veilcore/animal-profile';
import { STRAIN_PROFILE } from '../veilcore/strain-profile';
import type { StrainRecord } from '../veilcore/records';
import type { AskContext } from './engine';
import type { DraftKind } from './handoff';
import { asksForRecord, inApp, isQuestion, type InApp } from './in-app';
import { PUBLIC_ANSWERS, publicAnswer } from './public-answers';
import { interpret } from './shortcuts';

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

  it('the 200 requests of the evaluation set: what Shortcuts got right stays as it was', () => {
    const changed = set.cases.flatMap(({ lang, text, expect: want }) => {
      const before = interpret(text, withRecords);
      const now = inApp(text, before);
      const same = now.site?.kind !== 'answer' && JSON.stringify(now.result) === JSON.stringify(before);
      return same ? [] : [`${lang} (wanted ${want.type}, was ${before.type}) "${text}": ${shown(now)}`];
    });
    // Two, and Shortcuts had both wrong: an open question it missed, and one it took for a new record.
    expect(changed).toEqual([
      'en (wanted explain, was miss) "how does VeilCore show I had it first": =check.3',
      'es (wanted go, was draft) "quién puede cultivar mi genética por contrato": -',
    ]);
  });

  it('a question shows only the site’s side; the list names answers that exist', () => {
    const o = inApp('do i have to pay a royalty', interpret('do i have to pay a royalty', noRecords));
    expect(o.siteOnly).toBe(true);
    for (const [, right] of rows('./in-app-questions.tsv'))
      if (right.startsWith('=')) expect(PUBLIC_ANSWERS[right.slice(1)], right).toBeTruthy();
  });
});
