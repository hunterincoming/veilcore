// Does this text look like it holds a person's details? Checked on the device before sealing a
// document, a grow batch or a harvest lot (whose sealed fields travel in its check link) and a
// plant, and only ever to warn: nothing is refused, nothing is sent (Argentina review, S10 and
// engineering 7h, 3 Dec 2026). An officer typing "Lote para paciente Juan P., DNI 30.123.456"
// into a batch's notes would otherwise seal it for good and hand it to whoever opens the link.
//
// What it looks for, Argentine formats first:
//   - an identity number: a DNI (7 or 8 digits, with dots, spaces or neither: 30.123.456,
//     30 123 456, 30123456, 5.123.456), a CUIT or CUIL (11 digits, NN-NNNNNNNN-N or run together), or a number after
//     "DNI", "CUIT" or "CUIL";
//   - a phone number: +54 and the rest; a number after "tel", "cel" and the like; or an area
//     code and number, 10 digits (351 456-7890, (351) 456-7890, 1154321234), or 11 to 13 with
//     the 0, 15 or 54 in front, split by spaces or dashes or run together;
//   - an e-mail address;
//   - a word that means a patient ("paciente", "patient", "Patientin", "患者");
//   - a courtesy title before a name ("Sr.", "Sra.", "Mr.", "Mrs.", "Frau", "Mme", "様"); not
//     "Dr.", which names labs and clinics too.
//
// What it must not take for one: dates (2026-03-15, 15/03/2026, a lot stamped 20260315), weights
// and counts written the Argentine way (51.200, 1.234.567 g, 30 123 456 plantines), a number right
// after a register's, lot's or code's name (INASE RNC 1234567, batch 2026 0315 0001, EC 1 234 567,
// código 1123456789), lot and file numbers made of digit groups joined to letters or dashes
// (LCH-000123-2026-0008, EX-2026-01234567-APN-DRV#INASE). A number that is part of a longer code
// is never read on its own. It is a hint, so a miss or a false alarm costs a glance, not a record.
//
// It runs as the person types, so its time must grow in step with the text and no faster: a pasted
// DNA sequence, key or file dump (thousands of characters with no space) once froze the page on
// every keystroke.
// No pattern here may try a long run again from each of its characters, or split a run of spaces
// two ways; a number's surroundings are read next to it, never from the start of the text. The
// tests hold both the speed and the same answers as the patterns this replaced.
// SPDX-License-Identifier: Apache-2.0

export type PersonalKind = 'id' | 'phone' | 'email' | 'patient' | 'title';
export const PERSONAL_KINDS: readonly PersonalKind[] = ['id', 'phone', 'email', 'patient', 'title'];

// A run of digits (and dots, dashes, spaces between them) that stands on its own: not joined to a
// letter, a digit, a dash, a slash, "#" or a dot on either side, so a part of a code never counts.
const ALONE_BEFORE = String.raw`(?<![\p{L}\p{N}\-/#.])`;
const ALONE_AFTER = String.raw`(?![\p{L}\p{N}\-/#]|[.,]\d)`;
// A number followed by a unit is a quantity, never a DNI ("1.234.567 g", "30 123 456 plantas").
const NO_UNIT = String.raw`(?!\s*(?:g|gr|gramos?|grams?|kg|kilos?|kilogramos?|mg|t|toneladas?|ml|l|litros?|liters?|litres?|m²|m2|m|cm|ha|%|plantas?|plants?|plantines?|esquejes?|clones?|semillas?|seeds?|unidades|units?)(?![\p{L}]))`;

const DNI_SHAPES = [
  String.raw`\d{1,2}\.\d{3}\.\d{3}`, // 30.123.456
  String.raw`\d{1,2} \d{3} \d{3}`, // 30 123 456
  String.raw`\d{7,8}`, // 30123456
];
const DNI = new RegExp(`${ALONE_BEFORE}(?:${DNI_SHAPES.join('|')})${ALONE_AFTER}${NO_UNIT}`, 'gu');
const CUIT = new RegExp(`${ALONE_BEFORE}(?:20|23|24|27|30|33|34)-?\\d{8}-?\\d${ALONE_AFTER}`, 'u');
const ID_WORD = /(?<![\p{L}])(?:D\.?\s?N\.?\s?I|C\.?U\.?I\.?[TL])\.?\s*(?:n[.º°o]*\s*)?(?::\s*)?\d[\d.\s-]{5,}/iu;
// A number right after a register's, a lot's or a code's name is that number, never a person's:
// whole words only, so a name ending the same way ("Moreno", "Bruno", "Pilot") never counts.
// The name, then spaces, a colon or neither, then the number. Read backwards from the number and
// only as far as the longest name, so a list of a thousand lot numbers costs a thousand short looks.
const CODE_WORD_END =
  /(?<![\p{L}\p{N}])(?:RNC|RNPC|INASE|SENASA|ARICCAME|REPROCANN|SNICS|EC|lote|lot|batch|charge|c[oó]digo|code|temperatura|temperature|serie|serial|peso|pesos|weight|gewicht|poids|clon|clones|clone|klon|bouture|esqueje|esquejes|cantidad|total|expte\.?|expediente)$/iu;
/** Longer than any name above plus the character before it (which may take two code units). */
const CODE_WORD_WINDOW = 14;
const SPACE = /\s/u;
const LETTER_OR_DIGIT_END = /[\p{L}\p{N}]$/u;
/** Is the number that starts at `index` right after a register's, a lot's or a code's name? */
export const codeBefore = (text: string, index: number): boolean => {
  let end = index;
  while (end > 0 && SPACE.test(text[end - 1])) end -= 1;
  if (end > 0 && text[end - 1] === ':') {
    end -= 1;
    while (end > 0 && SPACE.test(text[end - 1])) end -= 1;
  }
  if (CODE_WORD_END.test(text.slice(Math.max(0, end - CODE_WORD_WINDOW), end))) return true;
  // "n.º", "nº", "no", "n°": an n, then any run of those marks, however long.
  let n = end;
  while (n > 0 && '.º°oO'.includes(text[n - 1])) n -= 1;
  if (n === end || n === 0 || (text[n - 1] !== 'n' && text[n - 1] !== 'N')) return false;
  return !LETTER_OR_DIGIT_END.test(text.slice(Math.max(0, n - 3), n - 1));
};
/** Eight digits that are a date (YYYYMMDD, 1900–2099): a lot or file stamp, not a DNI. */
const isDate8 = (d: string): boolean => {
  const m = /^(19|20)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])$/.exec(d);
  return !!m;
};

const PHONE_INTL = /\+\s?\d[\d\s\-().]{7,}\d/u;
// A phone typed after the word that says so: "cel 1154321234", "Tel.: 011 4567-8901".
const PHONE_WORD =
  /(?<![\p{L}])(?:tel[eé]fono|telefono|tel|cel(?:ular)?|m[oó]vil|phone|mobile|whats?app|wsp|handy|t[eé]l[eé]phone|portable|電話)\.?\s*(?::\s*)?\(?\d[\d\s\-().]{7,}\d/iu;
// Without the word: an area code (with or without the 0, or in brackets), then groups split by
// spaces or dashes, or run together ("1154321234"); how many digits decides (phoneDigits).
const PHONE_LOCAL = new RegExp(
  `${ALONE_BEFORE}(?:\\(0?\\d{2,4}\\)|0?\\d{2,4})(?:[\\s-]*\\d{2,8}){1,3}${ALONE_AFTER}`,
  'gu',
);
const PHONE_RUN = new RegExp(`${ALONE_BEFORE}\\d{10}${ALONE_AFTER}`, 'gu');
/**
 * How many digits an Argentine phone has: 10 (area code and number: 351 456-7890, 1154321234),
 * or 11 to 13 with the trunk 0, the mobile 15 or the country code 54 in front. A 12-digit run that
 * starts otherwise ("2026 0315 0001") is not one.
 */
const phoneDigits = (d: string): boolean =>
  d.length === 10 || (d.length >= 11 && d.length <= 13 && /^(0|15|54)/.test(d));
// An e-mail address: name@domain.tld. Found from each "@" outwards (the name is the run of name
// characters before it, the domain is read after it), never by trying every character of a long
// run as a possible start.
const EMAIL_NAME_CHAR = /^[\p{L}\p{N}._%+-]$/u;
const EMAIL_DOMAIN = /[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/uy;
/** Where the character (one code unit or a pair) that ends just before `i` starts. */
const charStartBefore = (text: string, i: number): number => {
  const low = text.charCodeAt(i - 1);
  if (i >= 2 && low >= 0xdc00 && low <= 0xdfff) {
    const high = text.charCodeAt(i - 2);
    if (high >= 0xd800 && high <= 0xdbff) return i - 2;
  }
  return i - 1;
};
/** Every e-mail address in the text, as [start, end), left to right, none overlapping. */
export const emailSpans = (text: string): [number, number][] => {
  const spans: [number, number][] = [];
  let floor = 0; // the end of the last address: a name never reaches back into it
  let at = text.indexOf('@');
  while (at !== -1) {
    let start = at;
    while (start > floor) {
      const from = charStartBefore(text, start);
      if (from < floor || !EMAIL_NAME_CHAR.test(text.slice(from, start))) break;
      start = from;
    }
    let next = at + 1;
    if (start < at) {
      EMAIL_DOMAIN.lastIndex = at + 1;
      if (EMAIL_DOMAIN.test(text)) {
        floor = EMAIL_DOMAIN.lastIndex;
        spans.push([start, floor]);
        next = floor;
      }
    }
    at = text.indexOf('@', next);
  }
  return spans;
};
/** The text with every e-mail address replaced by one space. */
const withoutEmails = (text: string, spans: readonly [number, number][]): string => {
  if (!spans.length) return text;
  let out = '';
  let from = 0;
  for (const [start, end] of spans) {
    out += `${text.slice(from, start)} `;
    from = end;
  }
  return out + text.slice(from);
};
const PATIENT = /(?<![\p{L}])(?:pacientes?|patients?|patientin(?:nen)?|patiente?s?)(?![\p{L}])|患者/iu;
// A courtesy title before a capitalised name. Not "Dr.": a lab or a clinic is often named for one.
const TITLE = /(?<![\p{L}])(?:Sra?\.|Srta\.|Mrs?\.|Ms\.|Mme|Mlle|Frau|Herrn?)\s+\p{Lu}|\p{L}\s?(?:様|さん)/u;

/** A DNI-shaped number standing alone, not a date stamp and not a register's or a lot's number. */
const dniLike = (text: string): boolean => {
  for (const m of text.matchAll(DNI)) {
    const digits = m[0].replace(/\D/g, '');
    // Only eight digits run together are a date stamp: a dotted or spaced DNI (19.950.312) is not.
    if (/^\d{8}$/.test(m[0]) && isDate8(digits)) continue;
    if (codeBefore(text, m.index)) continue;
    return true;
  }
  return false;
};

/** A phone-like run, kept only when it has 10 to 13 digits (so a date or a weight never counts). */
const phoneLike = (text: string): boolean => {
  if (PHONE_INTL.test(text) || PHONE_WORD.test(text)) return true;
  // Ten digits run together on their own are a phone even right after other numbers ("OG 18
  // 3514567890", "CP 1414 3514567890"), which a grouped match would have swallowed.
  for (const m of text.matchAll(PHONE_RUN)) if (!codeBefore(text, m.index)) return true;
  for (const m of text.matchAll(PHONE_LOCAL)) {
    const digits = m[0].replace(/\D/g, '');
    if (phoneDigits(digits) && !codeBefore(text, m.index)) return true;
  }
  return false;
};

/** The kinds of personal detail these texts seem to hold, in PERSONAL_KINDS order (none: []). */
export const personalDataIn = (texts: readonly (string | undefined)[]): PersonalKind[] => {
  const found = new Set<PersonalKind>();
  for (const raw of texts) {
    const text = (raw ?? '').normalize('NFC');
    if (!text.trim()) continue;
    const emails = emailSpans(text);
    if (emails.length) found.add('email');
    // An e-mail's digits are not a phone or a DNI: read the rest without it.
    const rest = withoutEmails(text, emails);
    if (ID_WORD.test(rest) || CUIT.test(rest) || dniLike(rest)) found.add('id');
    if (phoneLike(rest)) found.add('phone');
    if (PATIENT.test(rest)) found.add('patient');
    if (TITLE.test(rest)) found.add('title');
  }
  return PERSONAL_KINDS.filter((k) => found.has(k));
};
