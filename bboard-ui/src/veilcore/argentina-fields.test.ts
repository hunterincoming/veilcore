// What Argentine users need from a record (Argentina review, 3 Dec 2026):
//   - a variety registration applied for and not granted is sealed under its own line, so nothing
//     reads an INASE file number (EX-…) as a registration number, and older records read as before;
//   - numbers typed the Argentine way (51.200, 12,5) are read as meant or refused with the
//     reason, never misread, and shown back the Argentine way;
//   - the Spanish wording the legal review asked for: no "firma digital" for any VeilCore
//     signature, a home-page line that doesn't set VeilCore against official registration, and
//     the drafted Argentina warnings word for word.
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

describe('a variety registration that is still pending', () => {
  it('knows an INASE file number or a "pending" word, and leaves real numbers alone', () => {
    for (const v of [
      FILE,
      'EX-2025-123456- -APN-INASE',
      'ex-2026-00000001',
      'En trámite, expediente EX-2026-01234567-APN-DRV#INASE',
      'en tramite',
      'Pendiente',
      'pending',
      'In Bearbeitung',
      'en cours',
      '申請中',
      'Expediente EX-2026-1234',
      'expte. EX-2026-01234567-APN-DRV#INASE',
      'Expte 1234/2026',
    ])
      expect(looksPending(v), v).toBe(true);
    for (const v of [
      'INASE RNC 12345',
      'RNC n.º 1234',
      'SNICS 999',
      'TEX-2026-0001',
      'Trámites varios 1',
      // A granted number that mentions its old file number: the tick decides, the form points it out.
      `RNC 1234 (expte ${FILE})`,
      `INASE RNC 1234, antes ${FILE}`,
      '',
      undefined,
    ])
      expect(looksPending(v), String(v)).toBe(false);
    expect(mentionsFile(`RNC 1234 (expte ${FILE})`)).toBe(true);
    expect(mentionsFile('INASE RNC 1234')).toBe(false);
  });

  // Review of #316, round 2: a file number with words around it and no number of its own.
  const WORDED = [
    `Solicitud en trámite ${FILE}`,
    `Inscripción en trámite ${FILE}`,
    `N.º de expediente ${FILE}`,
    `Nro. expte ${FILE}`,
    `Presentado ${FILE}`,
    `INASE ${FILE}`,
    `${FILE} (en trámite)`,
    `${FILE}.`,
    `${FILE}, presentado en marzo`,
    'Presentado EX-2026-01234567- -APN-DRV#INASE',
  ];

  it('a file number with words around it and no digits of its own is pending, sealed or typed', () => {
    for (const v of WORDED) {
      expect(looksPending(v), v).toBe(true);
      // Typed in the number box without the tick: sealed as pending.
      expect(sealedRegistration(v, false), v).toEqual({ registration: '', registrationPending: v });
      // Sealed as "Variety registration:" before the pending line existed: read as pending.
      const old = parseOriginBlock(`Variety registration: ${v}`).origin;
      expect(registrationState(old), v).toEqual({ kind: 'pending', file: v });
      expect(shownOriginLines(old), v).toEqual([['registrationPending', v]]);
    }
    // Digits of its own beside the file number: a granted number, as typed (the tick decides).
    for (const v of [`RNC 1234 (expte ${FILE})`, `INASE RNC 1234, antes ${FILE}`, `${FILE} → RNC 5678`]) {
      expect(looksPending(v), v).toBe(false);
      expect(registrationState({ registration: v }), v).toEqual({ kind: 'registered', number: v });
    }
  });

  it('seals a pending application under its own line, never as a registration number', () => {
    const ticked = originNotes(sealedRegistration(FILE, true), 'Madre.');
    expect(ticked).toBe(`Variety registration pending: ${FILE}\n\nMadre.`);
    // Typed into the number box without ticking: still sealed as pending, and the form says so.
    expect(sealedRegistration(`En trámite, expediente ${FILE}`, false)).toEqual({
      registration: '',
      registrationPending: `En trámite, expediente ${FILE}`,
    });
    expect(sealedRegistration('INASE RNC 4321', false)).toEqual({
      registration: 'INASE RNC 4321',
      registrationPending: '',
    });
    // A granted number that mentions a file number is sealed as granted unless ticked.
    expect(sealedRegistration(`RNC 1234 (expte ${FILE})`, false)).toEqual({
      registration: `RNC 1234 (expte ${FILE})`,
      registrationPending: '',
    });
    expect(sealedRegistration(`RNC 1234 (expte ${FILE})`, true).registrationPending).toBe(`RNC 1234 (expte ${FILE})`);
    // A ticked number is pending whatever it looks like: the holder said so.
    expect(sealedRegistration('RNC 4321', true)).toEqual({ registration: '', registrationPending: 'RNC 4321' });
  });

  it('reads the two back apart; an old record reads exactly as before', () => {
    const pending = parseOriginBlock(`Variety registration pending: ${FILE}\n\nMadre.`);
    expect(pending.origin).toEqual({ registrationPending: FILE });
    expect(pending.origin.registration).toBeUndefined();
    expect(registrationState(pending.origin)).toEqual({ kind: 'pending', file: FILE });

    const old = parseOriginBlock('Permit: P-1\nVariety registration: INASE RNC 12345\n\nNotes.');
    expect(old).toEqual({ origin: { permit: 'P-1', registration: 'INASE RNC 12345' }, rest: 'Notes.' });
    expect(registrationState(old.origin)).toEqual({ kind: 'registered', number: 'INASE RNC 12345' });

    // Sealed before the pending line existed, with the file number typed as a "registration":
    // read as pending, so no reader prints it as a number.
    const typedBefore = parseOriginBlock(`Variety registration: En trámite, expediente ${FILE}`).origin;
    expect(registrationState(typedBefore)).toEqual({ kind: 'pending', file: `En trámite, expediente ${FILE}` });
    expect(registrationState({})).toEqual({ kind: 'none' });
    expect(registrationState({ registration: `RNC 1234 (expte ${FILE})` })).toEqual({
      kind: 'registered',
      number: `RNC 1234 (expte ${FILE})`,
    });
  });

  it('shows a pending value as pending on every screen that lists the lines', () => {
    expect(shownOriginLines({ permit: 'P-1', registrationPending: FILE })).toEqual([
      ['permit', 'P-1'],
      ['registrationPending', FILE],
    ]);
    // Typed in the number box before the pending line existed: shown as pending, never as a number.
    expect(shownOriginLines({ registration: FILE })).toEqual([['registrationPending', FILE]]);
    expect(shownOriginLines({ registration: 'INASE RNC 7' })).toEqual([['registration', 'INASE RNC 7']]);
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
  const granted = plant('P-1', 'Variety registration: INASE RNC 4321');
  const pending = plant('P-2', `Variety registration pending: ${FILE}`);
  // Sealed with the file number in the number box (before the pending line existed).
  const typedBefore = plant('P-3', `Variety registration: ${FILE}`);
  const wordedBefore = plant('P-4', `Variety registration: Solicitud en trámite ${FILE}.`);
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
    document: {
      type: 'other',
      issuer: '',
      files: [],
      about: ['P-1', 'P-2', 'P-3', 'P-4'].map((a) => ({ name: a, recordId: a })),
    },
    fieldSchema: KIND_SCHEMA_ID['grow-batch'],
    fieldSetRoot: 'ef'.repeat(32),
    fieldSet: { schema: 'veilcore/schema/grow-batch/v1', values: ['10', null, null], fieldSecret: '' },
  } as unknown as StrainRecord;

  it('never prints a pending application in the registration-number column', () => {
    expect(registrationOf(granted)).toBe('INASE RNC 4321');
    expect(registrationOf(pending)).toBe('');
    expect(registrationOf(typedBefore)).toBe('');
    expect(registrationStateOf(typedBefore)).toEqual({ kind: 'pending', file: FILE });
    expect(registrationOf(wordedBefore)).toBe('');
    const sel = selectPack([granted, pending, typedBefore, wordedBefore, batch], {
      from: '2026-11-01',
      to: '2026-11-30',
    });
    expect(sel.sources.map((r) => r.id).sort()).toEqual(['P-1', 'P-2', 'P-3', 'P-4']);
    const pack = buildPack(
      sel,
      { dates: new Map(), labs: new Map(), links: new Map() },
      {},
      { madeAt: new Date('2026-11-30T12:00:00Z'), locked: 0 },
    );
    expect(pack.gaps).toContainEqual({ kind: 'registration', source: 'Line P-2', pending: FILE });
    expect(pack.gaps).toContainEqual({ kind: 'registration', source: 'Line P-3', pending: FILE });
    expect(pack.gaps.some((g) => g.kind === 'registration' && g.source === 'Line P-1')).toBe(false);
    const es = makeTranslator('es', appEs);
    expect(gapWords({ kind: 'registration', source: 'Line P-2', pending: FILE }, es)).toBe(
      `Line P-2: inscripción en trámite (${FILE}).`,
    );
    for (const tr of [
      makeTranslator('en', appEn),
      es,
      makeTranslator('de', appDe),
      makeTranslator('fr', appFr),
      makeTranslator('ja', appJa),
    ]) {
      const html = renderToStaticMarkup(React.createElement(PackDocument, { pack, tr }));
      expect(html, tr.lang).toContain('data-registration="INASE RNC 4321"');
      expect(html.match(/data-registration="pending"/g), tr.lang).toHaveLength(3);
      expect(html, tr.lang).not.toContain(`data-registration="Solicitud`);
      expect(html, tr.lang).not.toContain(`data-registration="${FILE}"`);
      expect(html, tr.lang).toContain(tr.t('app.pack.doc.regPending', { file: FILE }).replace('#', '#'));
    }
    expect(renderToStaticMarkup(React.createElement(PackDocument, { pack, tr: es }))).toContain(
      `Inscripción en trámite (${FILE})`,
    );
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
  const spanish = [appEs, es, esMainnet].flatMap((d) => Object.values(d as Record<string, string>));

  it('never calls a VeilCore signature "firma digital", except to say it is not one', () => {
    const offending = spanish.filter((v) =>
      /firma\s+digital|firmad[oa]\s+digitalmente/i.test(v.replace(/\b(?:ni|no es)\s+una\s+firma\s+digital/gi, '')),
    );
    expect(offending).toEqual([]);
    expect(appEs['app.lic.sign.whatItRecords']).toContain('ni una firma digital (Ley 25.506)');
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
      'En la Argentina, cultivar cannabis o guardar sus semillas sin autorización es delito (Ley 23.737), salvo dentro del REPROCANN o con una licencia. Un registro fechado muestra que usted lo tenía a esa fecha. Selle solo lo que tenga autorizado.',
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
