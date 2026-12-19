// What Argentine users need from a record (Argentina review, 3 Dec 2026):
//   - a variety registration applied for and not granted is sealed under its own line, so nothing
//     reads an INASE file number (EX-…) as a registration number, and older records read as before;
//   - numbers typed the Argentine way (51.200, 12,5) are read as meant or refused with the
//     reason, never misread, and shown back the Argentine way;
//   - the Spanish wording the legal review asked for: no "firma digital" for any VeilCore
//     signature, a home-page line that doesn't set VeilCore against official registration, and
//     the drafted Argentina warnings word for word (the cannabis caution reworded by legal audit H5).
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildPack, gapWords, registrationOf, registrationStateOf, selectPack } from './authority-pack';
import { DOCUMENT_PROFILE } from './document-profile';
import { KIND_SCHEMA_ID } from './document-kind';
import type { StrainRecord } from './records';
import { PackDocument } from '../components/authority-pack/PackDocument';
import { typedBound } from '../components/document/ProveNumber';
import { makeTranslator } from '../i18n/translate';
import {
  ORIGIN_LABELS,
  emptyOrigin,
  looksPending,
  grantedNumber,
  mentionsFile,
  shownOriginLines,
  originNotes,
  parseOriginBlock,
  registrationState,
  sealedRegistration,
} from './origin-notes';
import { readNumber, shownNumberIn, numbersOf, storedNumber } from './field-set';
import { sealInputOf, parseDraft, emptyDraft } from '../components/flow/log-flow-state';
import { appEs } from '../i18n/app/es';
import { appEn } from '../i18n/app/en';
import { appDe } from '../i18n/app/de';
import { appFr } from '../i18n/app/fr';
import { appJa } from '../i18n/app/ja';
import { es } from '../i18n/es';
import { en } from '../i18n/en';
import { de } from '../i18n/de';
import { fr } from '../i18n/fr';
import { ja } from '../i18n/ja';
import { esMainnet } from '../i18n/es-mainnet';

const FILE = 'EX-2026-01234567-APN-DRV#INASE';

// Every value the three reviews of #316 named. Only GRANTED may ever print as a registration number.
const GRANTED: readonly (readonly [string, string])[] = [
  ['INASE RNC 4321', 'INASE RNC 4321'],
  ['RNC 1234', 'RNC 1234'],
  ['RNC n.º 1234', 'RNC n.º 1234'],
  ['RNC Nº 1.234', 'RNC Nº 1.234'],
  ['RNPC 1234/2019', 'RNPC 1234/2019'],
  ['RNC N° 77.', 'RNC N° 77.'],
  ['Registro 5678', 'Registro 5678'],
  ['Nro. 5678', 'Nro. 5678'],
  ['No. 12', 'No. 12'],
  ['  9876  ', '9876'],
  // The German and Japanese hints' own examples (review of #316, round 4).
  ['INASE RNC Nr. 1234', 'INASE RNC Nr. 1234'],
  ['RNC Nr 1.234', 'RNC Nr 1.234'],
  ['Nr. 5678', 'Nr. 5678'],
  ['INASE RNC 第1234号', 'INASE RNC 第1234号'],
  ['RNC 第 1234/2019 号', 'RNC 第 1234/2019 号'],
  ['第5678号', '第5678号'],
];
// Pending, sealed with the tick or read from words or a file number: never a number.
const PENDING: readonly string[] = [
  FILE,
  'EX-2025-123456- -APN-INASE',
  'EX-2022-53140190--APN-DA#INASE',
  'ex-2026-00000001',
  'EX 2026 01234567',
  'EX2026-01234567',
  'EX–2026–01234567',
  'EX—2026—01234567-APN',
  `En trámite, expediente ${FILE}`,
  'en tramite',
  'Pendiente',
  'pending',
  'In Bearbeitung',
  'en cours',
  '申請中',
  'Expediente EX-2026-1234',
  `expte. ${FILE}`,
  'Expte 1234/2019',
  `Solicitud en trámite ${FILE}`,
  `Inscripción en trámite ${FILE}`,
  `N.º de expediente ${FILE}`,
  `Nro. expte ${FILE}`,
  `Presentado ${FILE}`,
  `INASE ${FILE}`,
  `${FILE} (en trámite)`,
  `${FILE}.`,
  `${FILE}, presentado en marzo`,
  `Solicitud presentada el 15/03/2026 ${FILE}`,
  `OG 18 ${FILE}`,
  `Gorilla #4 en trámite ${FILE}`,
  'Inscripción en trámite, expte. 1234/2019',
  '1234/2019 (en trámite)',
  'Presentada ante INASE',
  'Solicitada',
  `RNC 1234 (expte ${FILE})`,
  `INASE RNC 1234, antes ${FILE}`,
  `Expediente ${FILE} — inscripta RNC 1234`,
  // Short forms from a receipt (review of #316, round 4).
  'Exp. 1234',
  'Exp 1234',
  'exp.1234/2019',
  'Expdte.',
  'Expdte. 1234/2019',
  'provisorio',
  'Inscripción provisoria',
  'en proceso',
  'Sol.',
  'Sol. 1234',
  'Trám.',
  'Tram. 1234',
  // The new granted prefixes never outweigh a pending word.
  'RNC Nr. 1234 (en trámite)',
  'Nr. Exp. 1234',
  'INASE RNC 第1234号 申請中',
];
// The holder's own words, not a number in the granted shape: shown as written, labelled.
const STATED: readonly string[] = [
  'SNICS 999',
  'Gorilla #4',
  'OG 18',
  'TEX-2026-0001',
  'Trámites varios 1',
  '1.234',
  '1234/2019',
  'RNC 1234 y 5678',
  'Inscripta',
  'Res. INASE 315/2024',
  'RESOL-2024-315-APN-INASE#MEC',
  // Close to the short pending forms, but not them.
  'Sol',
  'Sol de Mayo 3',
  'Experimental 3',
  'Exportación 2026',
  'Nr. 1234 y 5678',
  '第1234',
];

describe('a variety registration: only a granted number in the strict shape is a number', () => {
  it('reads each value from the reviews as granted, pending or stated', () => {
    for (const [v, number] of GRANTED)
      expect(registrationState({ registration: v }), v).toEqual({ kind: 'registered', number });
    for (const v of PENDING)
      expect(registrationState({ registration: v }), v).toEqual({ kind: 'pending', file: v.trim() });
    for (const v of STATED) expect(registrationState({ registration: v }), v).toEqual({ kind: 'stated', text: v });
    expect(registrationState({})).toEqual({ kind: 'none' });
    // A pending line wins, whatever the other line says; the tick always means pending.
    expect(registrationState({ registrationPending: 'RNC 1234' })).toEqual({ kind: 'pending', file: 'RNC 1234' });
    expect(registrationState({ registration: 'RNC 5', registrationPending: FILE }).kind).toBe('pending');
  });

  it('accepts the example in each language’s hint, with a number in place of the dots', () => {
    for (const [lang, app] of [
      ['en', appEn],
      ['es', appEs],
      ['de', appDe],
      ['fr', appFr],
      ['ja', appJa],
    ] as const) {
      for (const key of ['app.log.registrationHelp', 'app.log.registrationNotNumber'] as const) {
        const example = /[„«“「]\s*(INASE[^„“”»」]*?)\s*[“”»」]/u.exec(app[key])?.[1];
        expect(example, `${lang} ${key}`).toBeDefined();
        const filled = (example ?? '').replace('…', '1234');
        expect(grantedNumber(filled), `${lang} ${key}: ${filled}`).toBe(filled);
      }
    }
  });

  it('finds a file number however it was typed', () => {
    for (const v of ['EX 2026 01234567', 'EX2026-01234567', 'EX–2026–01234567', 'ex-2026-01234567', FILE])
      expect(mentionsFile(v), v).toBe(true);
    for (const v of ['TEX-2026-0001', 'INASE RNC 1234', 'EXTRA 2026 1234']) expect(mentionsFile(v), v).toBe(false);
  });

  it('seals pending values under their own line, as typed values or with the tick', () => {
    for (const v of PENDING)
      expect(sealedRegistration(v, false), v).toEqual({ registration: '', registrationPending: v });
    for (const [v] of [...GRANTED, ...STATED.map((x) => [x, x] as const)])
      expect(sealedRegistration(v, false), v).toEqual({ registration: v, registrationPending: '' });
    expect(sealedRegistration('RNC 1234', true)).toEqual({ registration: '', registrationPending: 'RNC 1234' });
    expect(originNotes(sealedRegistration(FILE, true), 'Madre.')).toBe(
      `Variety registration pending: ${FILE}\n\nMadre.`,
    );
  });

  it('an old record sealed with any of them on the number line reads the same way', () => {
    for (const v of PENDING) {
      const o = parseOriginBlock(`Variety registration: ${v}`).origin;
      expect(registrationState(o), v).toEqual({ kind: 'pending', file: v.trim() });
      expect(shownOriginLines(o), v).toEqual([['registrationPending', v.trim()]]);
    }
    for (const v of STATED) {
      const o = parseOriginBlock(`Variety registration: ${v}`).origin;
      expect(shownOriginLines(o), v).toEqual([['registrationStated', v]]);
    }
    const old = parseOriginBlock('Permit: P-1\nVariety registration: INASE RNC 12345\n\nNotes.');
    expect(old).toEqual({ origin: { permit: 'P-1', registration: 'INASE RNC 12345' }, rest: 'Notes.' });
    expect(shownOriginLines(old.origin)).toEqual([
      ['permit', 'P-1'],
      ['registration', 'INASE RNC 12345'],
    ]);
    expect(looksPending('INASE RNC 1234')).toBe(false);
  });

  it('is the last label, so every older line keeps its place and a pre-3-Dec app never reads it as a number', () => {
    expect(ORIGIN_LABELS.at(-1)).toEqual(['registrationPending', 'Variety registration pending: ']);
    expect(ORIGIN_LABELS.at(-2)).toEqual(['registration', 'Variety registration: ']);
    // An app from before knows only the older labels: it stops at the new line and shows the
    // whole block as notes (parseOriginBlock's rule), so the file number is never a number there.
    const before = ORIGIN_LABELS.slice(0, -1);
    const notes = originNotes({ permit: 'P-1', registrationPending: FILE }, 'Madre.');
    const lines = notes.split('\n');
    const read = lines.findIndex((l) => !before.some(([, label]) => l.startsWith(label)));
    expect(lines[read]).toBe(`Variety registration pending: ${FILE}`);
    expect(before.some(([, label]) => lines[read].startsWith(label))).toBe(false);
  });

  it('goes from the plant form to the sealed notes, and a draft keeps the tick', () => {
    const d = {
      ...emptyDraft(),
      strainName: 'Madre 1',
      registration: ` ${FILE} `,
      registrationPending: true,
      notes: 'N.',
    };
    expect(sealInputOf(d).notes).toBe(`Variety registration pending: ${FILE}\n\nN.`);
    expect(sealInputOf({ ...d, registrationPending: false, registration: 'INASE RNC 7' }).notes).toBe(
      'Variety registration: INASE RNC 7\n\nN.',
    );
    expect(parseDraft(JSON.stringify(d))?.registrationPending).toBe(true);
    expect(parseDraft(JSON.stringify({ ...d, registrationPending: 'yes' }))?.registrationPending).toBeUndefined();
    expect(emptyOrigin().registrationPending).toBe('');
  });
});

describe('the pack for the authority', () => {
  const at = Date.parse('2026-11-25T12:00:00Z');
  const plant = (id: string, notes: string): StrainRecord => ({
    id,
    strainName: `Line ${id}`,
    bredBy: 'E2E',
    dateCreated: '2026-01-01',
    notes,
    loggedAt: at,
    recordFingerprint: 'ab'.repeat(32),
  });
  const sources = [
    plant('G-1', 'Variety registration: INASE RNC 4321'),
    ...PENDING.map((v, i) => plant(`P-${String(i)}`, `Variety registration: ${v}`)),
    plant('Q-1', `Variety registration pending: ${FILE}`),
    ...STATED.map((v, i) => plant(`S-${String(i)}`, `Variety registration: ${v}`)),
    plant('N-1', 'Mother room.'),
  ];
  const batch = {
    id: 'B-1',
    strainName: 'Doc B-1',
    bredBy: 'E2E association (test data)',
    dateCreated: '2026-11-25',
    notes: '',
    loggedAt: at,
    recordFingerprint: 'cd'.repeat(32),
    profile: DOCUMENT_PROFILE,
    refId: 'B-1',
    document: { type: 'other', issuer: '', files: [], about: sources.map((r) => ({ name: r.id, recordId: r.id })) },
    fieldSchema: KIND_SCHEMA_ID['grow-batch'],
    fieldSetRoot: 'ef'.repeat(32),
    fieldSet: { schema: 'veilcore/schema/grow-batch/v1', values: ['10', null, null], fieldSecret: '' },
  } as unknown as StrainRecord;

  it('prints only the strict granted shape in the number column, and lists only a variety with nothing as a gap', () => {
    expect(registrationOf(sources[0])).toBe('INASE RNC 4321');
    for (const r of sources.slice(1)) expect(registrationOf(r), r.notes).toBe('');
    const sel = selectPack([...sources, batch], { from: '2026-11-01', to: '2026-11-30' });
    expect(sel.sources).toHaveLength(sources.length);
    const pack = buildPack(
      sel,
      { dates: new Map(), labs: new Map(), links: new Map() },
      {},
      { madeAt: new Date('2026-11-30T12:00:00Z'), locked: 0 },
    );
    expect(pack.gaps.filter((g) => g.kind === 'registration')).toEqual([{ kind: 'registration', source: 'Line N-1' }]);
    const es = makeTranslator('es', appEs);
    for (const tr of [
      makeTranslator('en', appEn),
      es,
      makeTranslator('de', appDe),
      makeTranslator('fr', appFr),
      makeTranslator('ja', appJa),
    ]) {
      const html = renderToStaticMarkup(React.createElement(PackDocument, { pack, tr }));
      const numbers = [...html.matchAll(/data-registration="([^"]*)"/g)].map((m) => m[1]);
      expect(
        numbers.filter((n) => !['pending', 'stated', 'none'].includes(n)),
        tr.lang,
      ).toEqual(['INASE RNC 4321']);
      expect(
        numbers.filter((n) => n === 'pending'),
        tr.lang,
      ).toHaveLength(PENDING.length + 1);
      expect(
        numbers.filter((n) => n === 'stated'),
        tr.lang,
      ).toHaveLength(STATED.length);
    }
    const html = renderToStaticMarkup(React.createElement(PackDocument, { pack, tr: es }));
    expect(html).toContain(`Inscripción en trámite (${FILE})`);
    expect(html).toContain('Indicado por la asociación: Gorilla #4');
    expect(registrationStateOf(sources[sources.length - 1])).toEqual({ kind: 'none' });
    expect(gapWords({ kind: 'registration', source: 'Line N-1' }, es)).toContain('Line N-1');
  });
});

describe('numbers typed the Argentine way', () => {
  const g = 1; // a whole-number slot (grams, plants)
  const area = 100; // two decimals (m²)
  const pct = 1000; // three decimals (%)
  const ok = (t: string, scale: number, lang = 'es') => {
    const r = readNumber(t, scale, lang);
    return r.ok ? r.value : r.problem;
  };

  it('reads dots between thousands and a decimal comma in Spanish', () => {
    expect(ok('51.200', g)).toBe(51200n);
    expect(ok('1.379', g)).toBe(1379n);
    expect(ok('1.234.567', g)).toBe(1234567n);
    expect(ok('51 200', g)).toBe(51200n);
    expect(ok('51 200', g)).toBe(51200n);
    expect(ok('12,5', area)).toBe(1250n);
    expect(ok('1.234,5', area)).toBe(123450n);
    expect(ok('0,21', pct)).toBe(210n);
    expect(ok('51200', g)).toBe(51200n);
  });

  it('takes a dot that cannot be a thousands mark as the decimal point', () => {
    expect(ok('12.5', area)).toBe(1250n);
    expect(ok('0.210', pct)).toBe(210n);
    expect(ok('18.25', area)).toBe(1825n);
  });

  it('refuses, with the reason, what could be read two ways or not at all: never a guess', () => {
    expect(ok('12.345', pct)).toBe('ambiguous');
    expect(ok('1.500', area)).toBe('ambiguous');
    expect(ok('12,5', g)).toBe('places');
    expect(ok('0,2105', pct)).toBe('places');
    expect(ok('51,200.5', area)).toBe('format');
    expect(ok('1,2,3', g)).toBe('format');
    expect(ok('1.23.4', g)).toBe('format');
    expect(ok('12 kg', g)).toBe('format');
    expect(ok('-3', g)).toBe('format');
    expect(ok('1e3', g)).toBe('format');
  });

  it('reads other languages exactly as before', () => {
    for (const lang of [undefined, 'en', 'de', 'fr', 'ja'])
      for (const [t, scale] of [
        ['51.200', g],
        ['51.200', pct],
        ['12,5', area],
        ['0.2105', pct],
      ] as const) {
        const r = readNumber(t, scale, lang);
        expect(r.ok ? r.value : undefined, `${lang} ${t}`).toBe(storedNumber(t, scale));
      }
  });

  it('says which slots failed and why, for a grow batch and a harvest lot typed in Spanish', () => {
    const r = numbersOf('veilcore/schema/grow-batch/v1', { 0: '1.379', 1: '1.200', 2: '12.345' }, 'es');
    expect(r.values.slice(0, 3)).toEqual([1379n, 1200n, null]);
    expect(r.bad).toEqual([2]);
    expect(r.why).toEqual({ 2: 'ambiguous' });
    const lot = numbersOf('veilcore/schema/harvest-lot/v1', { 1: '51.200', 2: '12.300,5' }, 'es');
    expect(lot.values.slice(1, 3)).toEqual([51200n, null]);
    expect(lot.why).toEqual({ 2: 'places' });
    // English reads "51.200" as before: 51.2, which a whole-gram slot refuses.
    expect(numbersOf('veilcore/schema/harvest-lot/v1', { 1: '51.200' }, 'en').bad).toEqual([1]);
  });

  it('reads a bound typed to prove a number the same way, refusing what could be read two ways', () => {
    const v = (t: string, scale: number, lang?: string) => {
      const r = typedBound(t, scale, lang);
      return r.ok ? r.value : r.problem;
    };
    expect(v('1.379', g, 'es')).toBe(1379n);
    expect(v('1.379', pct, 'es')).toBe('ambiguous');
    expect(v('1,379', pct, 'es')).toBe(1379n);
    expect(v('12,5', area, 'es')).toBe(1250n);
    expect(v('', g, 'es')).toBe('format');
    // Other languages exactly as before: "1.379" is 1.379, "0,3" is 0.3.
    for (const lang of [undefined, 'en', 'de', 'fr', 'ja']) {
      expect(v('1.379', pct, lang), String(lang)).toBe(1379n);
      expect(v('1.379', g, lang), String(lang)).toBe('places');
      expect(v('0,3', pct, lang), String(lang)).toBe(300n);
    }
  });

  it('shows numbers back the Argentine way in Spanish, and as before elsewhere', () => {
    expect(shownNumberIn(51200n, 1, 'es')).toBe('51.200');
    expect(shownNumberIn('1250', 100, 'es')).toBe('12,50');
    expect(shownNumberIn('123456789', 100, 'es')).toBe('1.234.567,89');
    expect(shownNumberIn('210', 1000, 'es')).toBe('0,210');
    expect(shownNumberIn('1250', 100, 'en')).toBe('12.50');
    expect(shownNumberIn(51200n, 1)).toBe('51200');
  });
});

describe('the Spanish wording', () => {
  // app.doc.firma.* is about a signature found in a sealed PDF (Ley 25.506), which may well be a
  // firma digital (components/document/FirmaParts.tsx), not about one VeilCore makes.
  const spanish = [appEs, es, esMainnet].flatMap((d) =>
    Object.entries(d as Record<string, string>)
      .filter(([k]) => !k.startsWith('app.doc.firma.'))
      .map(([, v]) => v),
  );

  it('never calls a VeilCore signature "firma digital", except to say it is not one', () => {
    const offending = spanish.filter((v) =>
      /firma\s+digital|firmad[oa]\s+digitalmente/i.test(v.replace(/\b(?:ni|no es)\s+una\s+firma\s+digital/gi, '')),
    );
    expect(offending).toEqual([]);
    expect(appEs['app.lic.sign.whatItRecords']).toContain('ni una firma digital (Ley 25.506)');
    // The exception is only the firma digital check's own words.
    expect(Object.keys(appEs).filter((k) => k.startsWith('app.doc.firma.')).length).toBeGreaterThan(10);
  });

  it('no longer says registering means handing the material over, in any language', () => {
    expect(es['m.home.custody.p1']).not.toMatch(/significa entregarlo/);
    expect(es['m.home.custody.p1']).toMatch(/^VeilCore no reemplaza un registro oficial\./);
    expect(en['m.home.custody.p1']).not.toMatch(/means handing it over/);
    expect(de['m.home.custody.p1']).not.toMatch(/heißt, es herzugeben/);
    expect(fr['m.home.custody.p1']).not.toMatch(/c’est le remettre/);
    expect(ja['m.home.custody.p1']).not.toMatch(/差し出すことになります/);
  });

  it('carries the legal review’s drafted Argentina warnings word for word', () => {
    expect(appEs['app.lic.controlled.argentina']).toBe(
      'En la Argentina, vender o ceder semillas, esquejes o plantines de cannabis exige que la variedad esté inscripta en el Registro Nacional de Cultivares del INASE y una autorización (INASE, ARICCAME o el programa de la Ley 27.350). Sin eso, un acuerdo puede ser nulo y la actividad, delito (Ley 23.737). Sin título del Registro Nacional de la Propiedad de Cultivares no hay derecho de obtentor: lo que firme aquí es solo un contrato. Que lo revise un abogado antes de usarlo.',
    );
    expect(appEs['app.argentina.cannabisText']).toBe(
      'En la Argentina, cultivar cannabis o guardar sus semillas sin autorización es delito (Ley 23.737), salvo dentro del REPROCANN o con una licencia. Un registro fechado es evidencia de que usted hizo este registro a más tardar en esa fecha. En un proceso penal podría usarse para demostrar cuándo tuvo la planta o las semillas. Selle solo lo que tenga autorizado.',
    );
    expect(appEs['app.lic.f.territoryPh']).not.toMatch(/Argentina/);
    for (const d of [appEn, appDe, appFr, appJa]) {
      expect(d['app.lic.controlled.argentina']).toMatch(/Ley 23\.737/);
      expect(d['app.argentina.cannabisText']).toMatch(/Ley 23\.737/);
    }
  });

  it('calls the field what INASE calls it, with no example that could be a real number', () => {
    expect(appEs['app.log.registration']).toMatch(/^N\.º de inscripción/);
    for (const d of [appEn, appEs, appDe, appFr, appJa]) expect(d['app.log.registrationHelp']).not.toMatch(/12345/);
  });
});
