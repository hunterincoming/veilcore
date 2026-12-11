// What the before-sealing warning takes for a person's details, Argentine formats first, and what
// it must leave alone (dates, Argentine weights, lot and file numbers). personal-data.ts.
// SPDX-License-Identifier: Apache-2.0

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { codeBefore, emailSpans, personalDataIn } from './personal-data';

const one = (s: string) => personalDataIn([s]);

describe('personal details in what is about to be sealed', () => {
  it('finds a DNI with or without the dots, 7 or 8 digits, and after the word DNI', () => {
    expect(one('Lote para paciente Juan P., DNI 30.123.456')).toEqual(['id', 'patient']);
    expect(one('30123456')).toEqual(['id']);
    expect(one('titular 5.123.456')).toEqual(['id']);
    expect(one('5123456')).toEqual(['id']);
    expect(one('D.N.I. n.º 30 123 456')).toEqual(['id']);
    expect(one('dni: 12345678')).toEqual(['id']);
    expect(one('titular 30 123 456')).toEqual(['id']);
    expect(one('30 123 456')).toEqual(['id']);
    // A name that ends like a register's or lot's word is still a name.
    expect(one('Juan Moreno 30.123.456')).toEqual(['id']);
    expect(one('Bruno 30123456')).toEqual(['id']);
    expect(one('Pilot 30123456')).toEqual(['id']);
    // A dotted DNI that happens to read as a date is still a DNI: only 8 digits run together are a stamp.
    expect(one('19.950.312')).toEqual(['id']);
    expect(one('20 260 315')).toEqual(['id']);
  });

  it('finds a CUIT or CUIL, with dashes or run together', () => {
    expect(one('CUIT 30-71234567-8')).toEqual(['id']);
    expect(one('20-12345678-9')).toEqual(['id']);
    expect(one('27123456789')).toEqual(['id']);
    expect(one('CUIL: 23-30123456-4')).toEqual(['id']);
  });

  it('finds a phone, an e-mail, a patient and a courtesy title', () => {
    expect(one('Llamar al +54 9 11 2345-6789')).toEqual(['phone']);
    expect(one('Tel. 011 4567-8901')).toEqual(['phone']);
    expect(one('(0351) 456-7890')).toEqual(['phone']);
    expect(one('1154321234')).toEqual(['phone']);
    expect(one('cel 1154321234')).toEqual(['phone']);
    expect(one('whatsapp: 3514567890')).toEqual(['phone']);
    expect(one('351 456-7890')).toEqual(['phone']);
    expect(one('(351) 456-7890')).toEqual(['phone']);
    expect(one('221 456 7890')).toEqual(['phone']);
    expect(one('15-2345-6789')).toEqual(['phone']);
    // Right after other numbers, still a phone.
    expect(one('OG 18 3514567890')).toEqual(['phone']);
    expect(one('CP 1414 3514567890')).toEqual(['phone']);
    expect(one('escribir a maria.perez@example.com')).toEqual(['email']);
    expect(one('Para la Sra. Gómez')).toEqual(['title']);
    expect(one('Pacientes vinculados: 40')).toEqual(['patient']);
    expect(one('for patient use')).toEqual(['patient']);
    expect(one('患者用')).toEqual(['patient']);
    expect(one('Frau Schmidt')).toEqual(['title']);
    expect(one('Para el Sr. Pérez')).toEqual(['title']);
  });

  it('reads several fields together, and lists each kind once', () => {
    expect(personalDataIn(['Sr. Pérez', undefined, '', 'DNI 30123456', 'otro 20-12345678-9'])).toEqual(['id', 'title']);
  });

  it('leaves dates, Argentine numbers, lot IDs and file numbers alone', () => {
    for (const s of [
      'Cosecha 2026-03-15',
      '15/03/2026',
      '51.200 g',
      '1.379 plantas',
      'Lote LCH-000123-2026-0008',
      'LCH-000123-2026-0008-A',
      'En trámite, expediente EX-2026-01234567-APN-DRV#INASE',
      'INASE RNC n.º 1234',
      'THC 18,5 %',
      'Sala 3, 120 m²',
      'Batch 2026-11-30T10:15:00Z',
      'version 1.2.3',
      'Doctor Bud x Mango, F3',
      'Notes from the mother room',
      'Lote 20260315',
      '51.200 gramos',
      '30 123 456 plantines',
      '1.234.567 esquejes',
      '12.345.678 unidades',
      '1.234.567 kilos',
      '2.345.678 litros',
      '1.234.567 kg',
      '3.456.789 ml',
      '7.654.321 plantas',
      'EC 1 234 567',
      'código 1123456789',
      'Peso 1.234.567',
      'Clon 12.345.678',
      'peso: 30 123 456',
      'temperatura 1154321234',
      '20261130',
      '1.234.567 g',
      '30 123 456 plantas',
      'INASE RNC 1234567',
      'RNC n.º 30123456',
      'batch 2026 0315 0001',
      'Dr. Smith lab',
      'Analizado en el laboratorio del Dr. García',
      'patio',
    ])
      expect(one(s), s).toEqual([]);
  });

  it('never reads the digits of an e-mail address as a phone or a DNI', () => {
    expect(one('lab30123456@example.org')).toEqual(['email']);
  });
});

// The scan runs on every keystroke, so its time must grow in step with the text. It once grew
// with the square: 10,000 characters with no space took seconds, and the page froze. Three
// patterns were replaced for that (the e-mail, the name before 様 or さん, the word before a
// number) and two had a run of spaces they could split two ways.
describe('the scan stays fast on long text, with the same answers', () => {
  const N = 200_000;
  const fill = (unit: string, n: number) => unit.repeat(Math.ceil(n / unit.length)).slice(0, n);
  // What freezes a pattern that tries again from every character, or splits a run two ways.
  const shapes: Record<string, (n: number) => string> = {
    letters: (n) => fill('a', n),
    'letters outside Latin': (n) => fill('あ', n),
    // One character outside Latin-1 (a dash) and the whole text is read the slow way: this froze.
    'a DNA sequence after a dash': (n) => `Marker — ${fill('ACGTTGCA', n)}`,
    digits: (n) => fill('7', n),
    'a base64 dump': (n) => fill('aGVsbG8gd29ybGQhIQ+/', n),
    'a hash dump': (n) => fill('deadbeef0123', n),
    dots: (n) => fill('.', n),
    dashes: (n) => fill('-', n),
    'letters and dots': (n) => fill('a.', n),
    'digits and dashes': (n) => fill('12-', n),
    'a long name before an @': (n) => `${fill('a', n)}@`,
    'a long domain after an @': (n) => `a@${fill('a-', n)}`,
    'spaces after "tel"': (n) => `tel${fill(' ', n)}x`,
    'spaces after "DNI n"': (n) => `DNI n${fill(' ', n)}x`,
    'spaces after "lote"': (n) => `lote${fill(' ', n)}30123456`,
    'a long "nooo" before a number': (n) => `n${fill('o', n)} 1234567`,
    'a list of lot numbers': (n) => fill('lote 1234567 ', n),
    'a list of lot numbers shaped like phones': (n) => fill('lote 351 456-7890 ', n),
    'a list of date stamps': (n) => fill('20260315 ', n),
    'many @': (n) => fill('a@b ', n),
    prose: (n) => fill('The plant was moved to room four and watered. ', n),
  };
  const ms = (text: string): number => {
    const t0 = performance.now();
    personalDataIn([text]);
    return performance.now() - t0;
  };
  const median = (text: string, runs = 5): number =>
    Array.from({ length: runs }, () => ms(text)).sort((a, b) => a - b)[Math.floor(runs / 2)];

  it('reads 200,000 characters of any one shape in well under half a second', () => {
    for (const [name, make] of Object.entries(shapes)) {
      const text = make(N);
      ms(text); // once to warm up
      expect(ms(text), name).toBeLessThan(500);
    }
  });

  it('takes about twice as long for twice the text, never four times', () => {
    for (const [name, make] of Object.entries(shapes)) {
      const [one_, two] = [make(N), make(2 * N)];
      ms(two); // once to warm up
      // The 5 ms is for the clock: these take a few milliseconds, where a pause is as long as the run.
      expect(median(two), name).toBeLessThan(3 * median(one_) + 5);
    }
  });

  it('still finds a person’s details in and around a long run', () => {
    const run = fill('aGVsbG8gd29ybGQhIQ+/', 20_000);
    expect(one(`${run} DNI 30.123.456`)).toEqual(['id']);
    expect(one(`paciente ${run}`)).toEqual(['patient']);
    expect(one(`${run}\nlab@example.org`)).toEqual(['email']);
    expect(one(`${run}lab@example.org`)).toEqual(['email']);
    expect(one(`${run}\ncel 1154321234`)).toEqual(['phone']);
    expect(one(`${fill('あ', 20_000)}様`)).toEqual(['title']);
    expect(one(`${fill('あ', 20_000)} さん`)).toEqual(['title']);
    expect(one('田中様')).toEqual(['title']);
    expect(one('様')).toEqual([]);
    expect(one(`tel${fill(' ', 20_000)}: 011 4567-8901`)).toEqual(['phone']);
    expect(one(`DNI${fill(' ', 20_000)}: 30123456`)).toEqual(['id']);
    expect(one(`lote${fill(' ', 20_000)}30123456`)).toEqual([]);
    expect(one(`n${fill('o', 20_000)} 30123456`)).toEqual([]);
    expect(one(`un${fill('o', 20_000)} 30123456`)).toEqual(['id']);
  });

  // The patterns as they were, kept here to compare with: the new ones must answer the same.
  const OLD_EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu;
  const OLD_CODE_BEFORE =
    /(?<![\p{L}\p{N}])(?:RNC|RNPC|INASE|SENASA|ARICCAME|REPROCANN|SNICS|EC|lote|lot|batch|charge|c[oó]digo|code|temperatura|temperature|serie|serial|peso|pesos|weight|gewicht|poids|clon|clones|clone|klon|bouture|esqueje|esquejes|cantidad|total|expte\.?|expediente|n[.º°o]+)\s*:?\s*$/iu;
  const OLD_TITLE_AFTER = /\p{L}+\s?(?:様|さん)/u;
  const OLD_ID_WORD = /(?<![\p{L}])(?:D\.?\s?N\.?\s?I|C\.?U\.?I\.?[TL])\.?\s*(?:n[.º°o]*\s*)?:?\s*\d[\d.\s-]{5,}/iu;
  const OLD_PHONE_WORD =
    /(?<![\p{L}])(?:tel[eé]fono|telefono|tel|cel(?:ular)?|m[oó]vil|phone|mobile|whats?app|wsp|handy|t[eé]l[eé]phone|portable|電話)\.?\s*:?\s*\(?\d[\d\s\-().]{7,}\d/iu;
  // Pieces that sit on the patterns' edges: marks, spaces, both scripts, a letter outside the
  // first 65,536 characters, an accent typed as a second character.
  const PIECES = [
    ...'abnoON.º° \n\t:-/#@_%+(),1230',
    ...'15 54 1234567 30123456 20260315 3514567890 27123456789 lote LOTE EC code código CÓDIGO'.split(' '),
    ...'expte. expediente temperatura n.º nº No DNI D.N.I. CUIL tel Tel. cel 電話 g kg Sra. Juan'.split(' '),
    ...'様 さん 田中 paciente 患者 𝒜 𝟙 é e\u0301 ſerie Klon x a@b.c a@b @b.c .c peso total Moreno'.split(' '),
    ...['Bruno', 'pesos', '  ', '\u00a0', '\u2003'],
  ];
  /** The same strings on every run: a small generator with a fixed start. */
  const strings = (count: number): string[] => {
    let seed = 20261211;
    const next = (below: number) => {
      seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
      return Math.floor((seed / 0x80000000) * below);
    };
    return Array.from({ length: count }, () =>
      Array.from({ length: 1 + next(9) }, () => PIECES[next(PIECES.length)]).join(''),
    );
  };

  it('answers as the patterns it replaced did, on 20,000 made-up strings', () => {
    for (const s of strings(20_000)) {
      expect(emailSpans(s), JSON.stringify(s)).toEqual(
        [...s.matchAll(OLD_EMAIL)].map((m) => [m.index, m.index + m[0].length]),
      );
      for (let i = 0; i <= s.length; i += 1)
        if (codeBefore(s, i) !== OLD_CODE_BEFORE.test(s.slice(0, i))) throw new Error(`${JSON.stringify(s)} at ${i}`);
    }
  });

  it('the patterns left in place still say what the old ones said', () => {
    const src = fs.readFileSync(path.join(__dirname, 'personal-data.ts'), 'utf8');
    const pattern = (name: string): RegExp => {
      const m = new RegExp(`const ${name} =\\s*/(.+)/(\\w+);`).exec(src);
      if (!m) throw new Error(`${name} not found`);
      return new RegExp(m[1], m[2]);
    };
    const [idWord, phoneWord, title] = [pattern('ID_WORD'), pattern('PHONE_WORD'), pattern('TITLE')];
    for (const s of strings(20_000)) {
      expect(idWord.test(s), JSON.stringify(s)).toBe(OLD_ID_WORD.test(s));
      expect(phoneWord.test(s), JSON.stringify(s)).toBe(OLD_PHONE_WORD.test(s));
      // Only the second half of TITLE changed (the name before 様 or さん).
      const before = /^(.*)\|\\p\{L\}\\s\?\(\?:様\|さん\)$/.exec(title.source);
      if (!before) throw new Error('TITLE is not the shape this test knows');
      const old = new RegExp(`${before[1]}|${OLD_TITLE_AFTER.source}`, 'u');
      expect(title.test(s), JSON.stringify(s)).toBe(old.test(s));
    }
  });

  it('the warning reads the texts again only when one changed', () => {
    const src = fs.readFileSync(path.join(__dirname, '../components/PersonalDataWarning.tsx'), 'utf8');
    expect(src).toMatch(/useMemo\(\(\) => personalDataIn\([^)]*\)\), \[all\]\)/);
  });
});
