// Ask on the public pages: it answers only with the site's own words, finds the plain questions a
// newcomer asks in all five languages, and says nothing when nothing fits.
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '../i18n/catalogs';
import { en } from '../i18n/en';
import { PUBLIC_ANSWERS, PUBLIC_CHIPS, PUBLIC_RULES, fold, publicAnswer } from './public-answers';

const ASKED: Record<string, readonly string[]> = {
  'start.1': [
    'what is this?',
    'What is VeilCore?',
    'How does it work',
    'Was ist das?',
    'Wie funktioniert das?',
    '¿Qué es esto?',
    '¿Cómo funciona?',
    'C’est quoi VeilCore ?',
    'Comment ça marche ?',
    'これは何ですか？',
    'VeilCoreとは何ですか',
  ],
  'check.1': [
    'How do I check a record?',
    'someone sent me a link, how do I verify it',
    'Wie prüfe ich einen Datensatz?',
    '¿Cómo compruebo un registro?',
    'Comment vérifier un enregistrement ?',
    '記録を確認するには？',
  ],
  privacy: [
    'Is my data private?',
    'can you see my records',
    'is it safe?',
    'Sind meine Daten sicher?',
    '¿Mis datos son privados?',
    'Mes données sont-elles privées ?',
    '私のデータは非公開ですか？',
  ],
  'start.3': [
    'What does it cost?',
    'is it free',
    'how much is it',
    'Was kostet es?',
    '¿Cuánto cuesta?',
    'cuanto cuesta',
    'Combien ça coûte ?',
    '料金はいくらですか',
  ],
  // Owning: always the limits of what a record shows.
  'check.3': [
    'Does VeilCore prove I own my plant?',
    'who owns the strain',
    'is this a patent',
    'What does a record prove?',
    'Beweist das mein Eigentum?',
    'Gehört mir die Sorte dann?',
    '¿Demuestra que soy el dueño?',
    'Est-ce que ça prouve que je suis propriétaire ?',
    '所有権を証明できますか',
  ],
  copied: ['What stops someone logging my material?', 'can someone else register my strain'],
  dispute: ['Will it stand up in court?', 'Hält das vor Gericht?', '¿Sirve en un juicio?', '裁判で使えますか'],
  wallet: [
    'Do I need crypto?',
    'Brauche ich eine Krypto-Wallet?',
    '¿Necesito una billetera?',
    'ウォレットは必要ですか',
  ],
  'start.2': ['do I need an account', 'How do I make a record?', 'Comment créer un enregistrement ?', '記録の作り方'],
  'backup.2': ['where should I keep my backup', 'I forgot my password'],
  'backup.3': ['I lost my backup', 'Ich habe meine Sicherungskopie verloren', 'バックアップをなくしました'],
  'backup.4': ['I got a new phone', 'nuevo teléfono', '機種変更したい、新しいスマホ'],
  'backup.5': ['my records are gone', 'Meine Datensätze sind verschwunden'],
  'wrong.3': ['What if this website is gone?', 'what happens if VeilCore shuts down', 'VeilCoreの会社がなくなったら？'],
  'labs.1': ['Does it work with my lab?', 'DNA testing', 'ライセンス契約はできますか'],
  'show.1': ['How do I show someone my record?', '¿Cómo muestro mi registro a un comprador?'],
  'make.1': ['can I record a dog', 'does it work for mushrooms?'],
  contact: ['how do I contact you'],
};

const LANGS = Object.entries(LANGUAGES).map(([lang, l]) => ({ lang, strings: l.strings }));

const NOT_ANSWERED = [
  'What is the weather in Berlin?',
  'best soil for tomatoes',
  'who invested in VeilCore',
  'What is THC?',
  'qwerty',
  '???',
  'Wie wird das Wetter?',
  '¿Quién ganó el partido?',
  'Quelle heure est-il ?',
  '明日の天気は？',
];

describe('Ask on the public pages', () => {
  for (const [id, texts] of Object.entries(ASKED))
    for (const text of texts)
      it(`"${text}" gets ${id}`, () => {
        expect(publicAnswer(text)).toBe(id);
      });

  for (const text of NOT_ANSWERED)
    it(`"${text}" gets no answer`, () => {
      expect(publicAnswer(text)).toBeUndefined();
    });

  it('every rule and every button leads to an answer that exists', () => {
    for (const id of [...PUBLIC_RULES.map((r) => r[0]), ...PUBLIC_CHIPS]) expect(PUBLIC_ANSWERS[id], id).toBeTruthy();
  });

  it('the Help page’s own questions, typed as they are, get their own answer', () => {
    // "Where should I keep it?" (backup.2) means nothing without the page around it: no answer.
    const said = LANGS.map(({ lang, strings }) => {
      const s = strings as Record<string, string>;
      return Object.entries(PUBLIC_ANSWERS)
        .filter(([, a]) => a.q !== 'm.help.contact.t')
        .map(([id, a]) => ({ lang, id, q: s[a.q] ?? en[a.q], got: publicAnswer(s[a.q] ?? en[a.q]) }))
        .filter((x) => x.got !== x.id && !(x.id === 'backup.2' && x.got === undefined));
    }).flat();
    expect(said).toEqual([]);
  });

  it('every answer is the site’s own words in all five languages, and links stay on the site or the open tool', () => {
    for (const [id, a] of Object.entries(PUBLIC_ANSWERS)) {
      expect(a.a.length, id).toBeGreaterThan(0);
      for (const k of [a.q, ...a.a, ...a.links.map((l) => l.label)]) {
        expect(k, id).toMatch(/^m\.(help|faq|trust|checksite|nav)\./);
        for (const { lang, strings } of LANGS)
          expect((strings as Record<string, string>)[k] ?? '', `${lang} ${k}`).not.toBe('');
      }
      for (const l of a.links) expect(l.to ?? l.href, id).toMatch(/^(\/|https:\/\/github\.com\/hunterincoming\/)/);
    }
  });

  it('every listed word is written the way typed text is read', () => {
    for (const [id, ...needs] of PUBLIC_RULES)
      for (const word of needs.flat())
        expect(fold(word.replace(/\*$/, '')), `${id}: ${word}`).toBe(word.replace(/\*$/, ''));
  });

  it('a long text is cut, not chewed on', () => {
    const t0 = performance.now();
    publicAnswer('a '.repeat(200_000));
    expect(performance.now() - t0).toBeLessThan(200);
  });
});
