// Does this text look like it holds a person's details? Checked on the device before sealing a
// document, a grow batch or a harvest lot (whose sealed fields travel in its check link) and a
// plant, and only ever to warn: nothing is refused, nothing is sent (Argentina review, S10 and
// engineering 7h, 3 Dec 2026). An officer typing "Lote para paciente Juan P., DNI 30.123.456"
// into a batch's notes would otherwise seal it for good and hand it to whoever opens the link.
//
// What it looks for, Argentine formats first:
//   - an identity number: a DNI (7 or 8 digits, with or without the dots: 30.123.456, 30123456,
//     5.123.456), a CUIT or CUIL (11 digits, NN-NNNNNNNN-N or run together), or a number after
//     "DNI", "CUIT" or "CUIL";
//   - a phone number: +54 and the rest, or 10 or more digits split by spaces, dashes or brackets;
//   - an e-mail address;
//   - a word that means a patient ("paciente", "patient", "Patientin", "患者");
//   - a courtesy title before a name ("Sr.", "Sra.", "Dr.", "Mr.", "Mrs.", "Frau", "Mme", "様").
//
// What it must not take for one: dates (2026-03-15, 15/03/2026), weights written the Argentine
// way (51.200), lot and file numbers made of digit groups joined to letters or dashes
// (LCH-000123-2026-0008, EX-2026-01234567-APN-DRV#INASE). A number that is part of a longer code
// is never read on its own. It is a hint, so a miss or a false alarm costs a glance, not a record.
// SPDX-License-Identifier: Apache-2.0

export type PersonalKind = 'id' | 'phone' | 'email' | 'patient' | 'title';
export const PERSONAL_KINDS: readonly PersonalKind[] = ['id', 'phone', 'email', 'patient', 'title'];

// A run of digits (and dots, dashes, spaces between them) that stands on its own: not joined to a
// letter, a digit, a dash, a slash, "#" or a dot on either side, so a part of a code never counts.
const ALONE_BEFORE = String.raw`(?<![\p{L}\p{N}\-/#.])`;
const ALONE_AFTER = String.raw`(?![\p{L}\p{N}\-/#]|\.\d)`;

const DNI_DOTTED = new RegExp(`${ALONE_BEFORE}\\d{1,2}\\.\\d{3}\\.\\d{3}${ALONE_AFTER}`, 'u');
const DNI_PLAIN = new RegExp(`${ALONE_BEFORE}\\d{7,8}${ALONE_AFTER}`, 'u');
const CUIT = new RegExp(`${ALONE_BEFORE}(?:20|23|24|27|30|33|34)-?\\d{8}-?\\d${ALONE_AFTER}`, 'u');
const ID_WORD = /(?<![\p{L}])(?:D\.?\s?N\.?\s?I|C\.?U\.?I\.?[TL])\.?\s*(?:n[.º°o]*\s*)?:?\s*\d[\d.\s-]{5,}/iu;
const PHONE_INTL = /\+\s?\d[\d\s\-().]{7,}\d/u;
const PHONE_LOCAL = new RegExp(`${ALONE_BEFORE}\\(?\\d{2,5}\\)?(?:[\\s-]+\\d{2,8}){1,3}${ALONE_AFTER}`, 'u');
const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/u;
const PATIENT = /(?<![\p{L}])(?:pacientes?|patients?|patientin(?:nen)?|patiente?s?)(?![\p{L}])|患者/iu;
const TITLE = /(?<![\p{L}])(?:Sra?\.|Srta\.|Dra?\.|Mrs?\.|Ms\.|Mme|Mlle|Frau|Herrn?)\s+\p{Lu}|\p{L}+\s?(?:様|さん)/u;

/** A phone-like run, kept only when it has 10 or more digits (so a date or a weight never counts). */
const phoneLike = (text: string): boolean => {
  if (PHONE_INTL.test(text)) return true;
  const g = new RegExp(PHONE_LOCAL.source, 'gu');
  for (const m of text.matchAll(g)) {
    const digits = m[0].replace(/\D/g, '');
    if (digits.length >= 10 && digits.length <= 13) return true;
  }
  return false;
};

/** The kinds of personal detail these texts seem to hold, in PERSONAL_KINDS order (none: []). */
export const personalDataIn = (texts: readonly (string | undefined)[]): PersonalKind[] => {
  const found = new Set<PersonalKind>();
  for (const raw of texts) {
    const text = (raw ?? '').normalize('NFC');
    if (!text.trim()) continue;
    if (EMAIL.test(text)) found.add('email');
    // An e-mail's digits are not a phone or a DNI: read the rest without it.
    const rest = text.replace(new RegExp(EMAIL.source, 'gu'), ' ');
    if (ID_WORD.test(rest) || CUIT.test(rest) || DNI_DOTTED.test(rest) || DNI_PLAIN.test(rest)) found.add('id');
    if (phoneLike(rest)) found.add('phone');
    if (PATIENT.test(rest)) found.add('patient');
    if (TITLE.test(rest)) found.add('title');
  }
  return PERSONAL_KINDS.filter((k) => found.has(k));
};
