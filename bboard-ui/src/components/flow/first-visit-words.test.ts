// What a first-time grower reads right after sealing (site audit, 14 Dec 2026), in all five
// languages:
//   - the heading is the good news alone ("Sealed."), not mixed with a side process;
//   - the line under it never calls proving you hold the record "optional": it says, in plain
//     words, what the key's date stamp is for, and that the record's own date doesn't need it;
//   - the backup is called a backup, and the footer link back to Home doesn't say "saved".
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { appEn } from '../../i18n/app/en';
import { appDe } from '../../i18n/app/de';
import { appEs } from '../../i18n/app/es';
import { appFr } from '../../i18n/app/fr';
import { appJa } from '../../i18n/app/ja';
import { en } from '../../i18n/en';
import { de } from '../../i18n/de';
import { es } from '../../i18n/es';
import { fr } from '../../i18n/fr';
import { ja } from '../../i18n/ja';

const APP = { en: appEn, de: appDe, es: appEs, fr: appFr, ja: appJa } as Record<string, Record<string, string>>;
const SITE = { en, de, es, fr, ja } as unknown as Record<string, Record<string, string>>;
const OPTIONAL = /optional|freiwillig|opcional|facultati|任意/i;
const SEALED_LINES = [
  'app.log.onlyFingerprint',
  'app.animal.v.app.log.onlyFingerprint',
  'app.strain.v.app.log.onlyFingerprint',
];

describe('the sealed screen, first time', () => {
  it('heads with the good news alone', () => {
    for (const [lang, d] of Object.entries(APP)) {
      expect(d['app.log.sealedTitle'], lang).toBeTruthy();
      expect(d['app.log.sealedTitle'].length, lang).toBeLessThanOrEqual(24);
      expect(d['app.log.sealedTitle'], lang).not.toMatch(OPTIONAL);
    }
  });

  it('says what the key date is for, never that it is optional', () => {
    for (const [lang, d] of Object.entries(APP))
      for (const key of SEALED_LINES) {
        expect(d[key], `${lang} ${key}`).toBeTruthy();
        expect(d[key], `${lang} ${key}`).not.toMatch(OPTIONAL);
      }
    // The true caveat stays: the record's own date doesn't wait for the key.
    for (const key of SEALED_LINES)
      expect(appEn[key as keyof typeof appEn]).toContain('The record’s date doesn’t need it.');
  });

  it('calls the way home "Your records", not "progress saved"', () => {
    for (const [lang, d] of Object.entries(SITE)) expect(d['app.frame.home'], lang).not.toMatch(/\(|（/);
  });
});

describe('one name for the key date stamp (review of #388)', () => {
  // The name the record page's button uses, in each language (lower case). German may say
  // "your key" where a sentence is about the person's own: "Der Datumsstempel Ihres Schlüssels".
  const NAME: Record<string, RegExp> = {
    en: /key date stamp/,
    de: /datumsstempel (des|ihres) schlüssels/,
    es: /sello de fecha de la clave/,
    fr: /horodatage de la clé/,
    ja: /鍵の日付スタンプ/,
  };
  it('the sealed screen, Home and the record page all use it, and none calls it optional', () => {
    for (const [lang, d] of Object.entries(APP)) {
      const name = NAME[lang];
      for (const key of [
        ...SEALED_LINES,
        'app.log.stampNotYet',
        'app.pickup.stamp.retrying',
        'app.plant.next.stamp.action',
        'app.log.stampCannot',
        'app.chain.stampMayHaveGoneOut',
        'app.chain.stampDidntGoThrough',
        'app.animal.v.app.chain.stampDidntGoThrough',
        'app.strain.v.app.chain.stampDidntGoThrough',
      ])
        expect(d[key].toLowerCase(), `${lang} ${key}`).toMatch(name);
      expect(d['app.plant.anchor.why'], lang).not.toMatch(OPTIONAL);
      // The box doesn't say it keeps trying: the countdown under it does, only while a try is scheduled.
      expect(d['app.log.stampNotYet'], lang).not.toMatch(/keeps trying|weiter versucht|intentando|réessai|試し続け/);
    }
  });

  // The stamp is a row under "More you can do" now, so its panel carries what the next step used to
  // say (review of #431): the record's own date doesn't need it, licensing and proving you hold it
  // do, how long, what it costs, that it can wait, and that it dates the day it is done.
  it('its panel says what it is for, that it can wait and which day it dates', () => {
    const SAYS: Record<string, RegExp[]> = {
      en: [/dated by itself/, /license the record/, /hold it/, /a minute/, /free/, /any time/, /the day you do it/],
      de: [/von selbst datiert/, /lizenzieren/, /halten/, /eine Minute/, /kostenlos/, /jederzeit/, /der Tag, an dem/],
      es: [/se fecha solo/, /licenciar/, /lo tiene/, /un minuto/, /gratis/, /cuando quiera/, /el día en que lo hace/],
      fr: [/daté tout seul/, /sous licence/, /détenez/, /une minute/, /gratuit/, /à tout moment/, /le jour où/],
      ja: [/自動的/, /ライセンス/, /保有/, /約1分/, /無料/, /いつでも/, /行った日/],
    };
    const LICENSE: Record<string, RegExp> = {
      en: /license/,
      de: /lizenz/,
      es: /licenci/,
      fr: /licence/,
      ja: /ライセンス/,
    };
    for (const [lang, d] of Object.entries(APP)) {
      for (const re of SAYS[lang]) expect(d['app.plant.anchor.why'], `${lang} ${String(re)}`).toMatch(re);
      expect(d['app.plant.action.stampHint'], lang).toMatch(LICENSE[lang]);
    }
  });

  // The other places that meant the key's stamp and said only "date stamp" (review of #388 and
  // #389): the private-window and offline notes on the sealed screen, the lab report's "first"
  // line, a document's button, the licence job and Home's paste box. Lines about the record's own
  // public date ("Its public date stamp comes when its batch is dated") are left as they are.
  it('the other key stamp lines use it too', () => {
    for (const [lang, d] of Object.entries(APP))
      for (const key of [
        'app.log.privateWindow',
        'app.log.nowStamp',
        'app.offline.stampWaits',
        'app.pair.chain.stampFirst',
        'app.animal.v.app.pair.chain.stampFirst',
        'app.strain.v.app.pair.chain.stampFirst',
        'app.doc.stamp.button',
        'app.job.made.stamp',
        'app.job.made.stamped',
        'app.job.approve.stampToday',
        'app.job.approve.stampTomorrow',
        'app.job.step.stamp',
        'app.home.paste.noneStamped',
        // Review of #390.
        'app.doc.stamp.title',
        'app.home.keyNotStamped',
        'app.job.btn.stamp',
        'app.job.no.noChain',
        'app.log.stampReload',
      ]) {
        // Home's French status stays "clé pas encore horodatée": the name adds a word, and Home's
        // French budget (complexity-budget.json home.records) has none to spare.
        if (lang === 'fr' && key === 'app.home.keyNotStamped') continue;
        expect(d[key].toLowerCase(), `${lang} ${key}`).toMatch(NAME[lang]);
      }
  });

  it('a stamp stopped on a mismatch offers "Reload and try again", in plain words (review of #390)', () => {
    for (const [lang, d] of Object.entries(APP)) {
      expect(d['app.log.stampReloadButton'], lang).toBeTruthy();
      // No "if it stops again" without a way it can: the button lifts the stop and tries once more.
      expect(d['app.log.stampReload'], lang).not.toMatch(
        /^Reload this page|^Laden Sie diese Seite neu|^Recargue|^Rechargez|^このページを再読み込み/,
      );
      // The reason above it says "contract" in plain words, never "Smart Contract".
      for (const key of ['app.err.chain.filesMismatch', 'app.err.chain.otherContract'])
        expect(d[key], `${lang} ${key}`).not.toMatch(/smart contract/i);
    }
    expect(appDe['app.log.stampReload']).toContain('Wird der Datumsstempel danach wieder angehalten');
    expect(appEs['app.log.stampReload']).toContain('comuníquese con VeilCore');
    expect(appFr['app.log.stampReload']).toContain('s’arrête de nouveau');
  });

  it('German says "Der Datumsstempel Ihres Schlüssels", never "Ihr Datumsstempel des Schlüssels"', () => {
    for (const [k, v] of Object.entries(appDe as Record<string, string>)) expect(v, k).not.toMatch(/Ihr Datumsstempel/);
    for (const key of [
      'app.chain.stampMayHaveGoneOut',
      'app.animal.v.app.chain.stampMayHaveGoneOut',
      'app.strain.v.app.chain.stampMayHaveGoneOut',
    ])
      expect((appDe as Record<string, string>)[key], key).toMatch(/^Der Datumsstempel Ihres Schlüssels wurde/);
  });
});

describe('the example check page never says it checked anything (review of #388)', () => {
  // "Checked …" said as done, per language ("(not verified)" / "(non vérifiée)" about a key's
  // name is allowed: it says the opposite).
  const CHECKED: Record<string, RegExp> = {
    en: /\bchecked\b/i,
    de: /geprüft/i,
    es: /comprobad[oa]|comprobó|verificada en/i,
    fr: /vérifiée? (dans|sur)|a été vérifié|a vérifié/i,
    ja: /確認しました/,
  };
  const LINES = [
    'app.verify.ex.plain1',
    'app.verify.ex.plain2',
    'app.verify.ex.plain3',
    'app.verify.ex.plain4',
    'app.verify.ex.fact1',
    'app.verify.ex.fact2',
    'app.verify.ex.fact3',
    'app.verify.ex.fact4',
    'app.verify.ex.fact5',
  ];
  it('its lines, plain and under "See the checks", describe what a real page checks', () => {
    for (const [lang, d] of Object.entries(APP))
      for (const key of LINES) expect(d[key], `${lang} ${key}`).not.toMatch(CHECKED[lang]);
    // The patterns do catch the old lines.
    expect('Checked in this browser: this proof code is in batch 41').toMatch(CHECKED.en);
    expect('このブラウザで確認しました：この証明コード').toMatch(CHECKED.ja);
    expect('Vérifié dans ce navigateur : ce code').toMatch(CHECKED.fr);
  });
  it("its legend is about example ticks, not the real page's marks", () => {
    const grey: Record<string, RegExp> = {
      en: /^Grey ticks are examples\./,
      de: /^Graue Haken/,
      es: /^Las marcas grises/,
      fr: /^Les coches grises/,
      ja: /^灰色のチェックは例です/,
    };
    for (const [lang, d] of Object.entries(APP)) {
      expect(d['app.verify.ex.marks'], lang).toMatch(grey[lang]);
      expect(d['app.verify.ex.marks'], lang).not.toMatch(/[✓○⊗]/);
    }
  });
  it('its answer starts by saying it is an example', () => {
    const start: Record<string, string> = { en: 'Example', de: 'Beispiel', es: 'Ejemplo', fr: 'Exemple', ja: '例' };
    for (const [lang, d] of Object.entries(APP)) {
      expect(d['app.verify.ex.verdict'].startsWith(start[lang]), lang).toBe(true);
      expect(d['app.verify.ex.verdict'], lang).toContain('{verdict}');
    }
  });
});
