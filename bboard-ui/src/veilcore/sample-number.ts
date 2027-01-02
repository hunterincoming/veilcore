// Sending a sample by number: what the receiver is told instead of names.
//
// By default a delivery names nothing: the record goes as "Sample 48271-95306", with no breeder,
// date, animal ID or strain reference (transfers.ts offerPlaintext). The number is random, made
// for one send, and never worked out from the record, so neither it nor two of them together say
// which record they are. The holder's app keeps which number was which record inside the record's
// locked copy (records.ts sampleNumbers), so it comes back with a restore from a backup.
//
// It does not make a sample anonymous: the record's ID and proof code still go with it, so a
// receiver can tell that two samples are of one record.
// SPDX-License-Identifier: Apache-2.0
import type { Translator } from '../i18n/translate';

/**
 * The name a number-only record carries, sealed in the receiver's record. The same English word
 * on every send: the sender's language would be one more thing said about them.
 */
export const sampleNumberName = (number: string): string => `Sample ${number}`;

/**
 * The breeder or holder of a number-only animal or strain: their profiles refuse an empty one
 * (animal-profile.ts, strain-profile.ts), and a made-up breeder would be false. A plant's is empty.
 */
export const NOT_GIVEN = 'Not given by the sender';

/** Who bred, made or holds it, to show: NOT_GIVEN is stored in English, so it is said in the reader's language. */
export const breederWords = (r: { readonly bredBy?: string }, { t }: Pick<Translator, 't'>): string =>
  r.bredBy === NOT_GIVEN ? t('app.lab.facts.notGivenBy') : (r.bredBy ?? '');

const DIGITS = 10;

/** Ten random digits in two groups ("48271-95306"): easy to write on a tube and to read out. */
const randomNumber = (): string => {
  let out = '';
  while (out.length < DIGITS) {
    // 250 and up are thrown away, so each digit is as likely as any other.
    for (const b of crypto.getRandomValues(new Uint8Array(16)))
      if (b < 250 && out.length < DIGITS) out += String(b % 10);
  }
  return `${out.slice(0, 5)}-${out.slice(5)}`;
};

/** A number for one send, never one of `used` (every number this holder's records keep). */
export const newSampleNumber = (used: Iterable<string> = []): string => {
  const taken = new Set(used);
  let n = randomNumber();
  while (taken.has(n)) n = randomNumber();
  return n;
};

const NUMBER = /^\d{5}-\d{5}$/;
const NUMBER_NAME = /^Sample \d{5}-\d{5}$/;

/**
 * Whether a value is a number made here, not a label a person typed. The form is the only sign needed: a
 * typed label of the very same form is treated as a number too, and then the lab types it, as it would any.
 */
export const isSampleNumber = (v: unknown): v is string => typeof v === 'string' && NUMBER.test(v);

/** Letter case, accents, full-width and half-width forms aside. */
const folded = (s: string): string => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();

/** "Sample", "sample number", "sample ID" or only "No.", as a person may copy them off a screen or a label, in the app's five languages. */
const NO = '(numero|number|nummer|identifiant|no|nr|n\\.?[o°]?|id)';
const NUMBER_WORDS = [
  `sample( ?${NO})?`,
  `proben?[ -]?${NO}?`,
  `(${NO} de (la )?)?muestra( ?${NO})?`,
  `(${NO} d(e l)?['’] ?)?echantillon( ?${NO})?`,
  `(サンプル|検体) ?(番号|${NO})?`,
  `番号|${NO}`,
].map(folded);
const NUMBER_WORD = new RegExp(`^(${NUMBER_WORDS.join('|')})?[ .:#°\\p{Pd}]*(?=\\d)`, 'u');

/**
 * What a lab typed for a sample that was sent under a number made here: the number itself when those are
 * its ten digits, however they were spaced ("6091661196", "60916 - 61196", "Sample 60916–61196", full-width
 * digits). Anything else, another number too, stays exactly as typed, and so does whatever was typed for a
 * label a person wrote. Used before it is compared, signed or sent, so the registry's copy of that
 * comparison (custody.ts same) sees the same value.
 */
export const asSentNumber = (typed: string, sent: string | undefined): string => {
  if (!isSampleNumber(sent)) return typed;
  const rest = folded(typed).replace(/\s+/g, ' ').trim().replace(NUMBER_WORD, '');
  // Digits, spaces and dashes only (ー is the dash a Japanese keyboard gives): "60916-61196-B" is another label.
  if (!/^[\d\s\p{Pd}\u2212ー]+$/u.test(rest)) return typed;
  return rest.replace(/\D/g, '') === sent.replace('-', '') ? sent : typed;
};

/** The name of a record sent by number ("Sample 48271-95306"): what it went as, not a label anyone saw. */
export const isSampleNumberName = (v: unknown): v is string => typeof v === 'string' && NUMBER_NAME.test(v);

/** A received record whose sender sent only a number. */
export const isNumberOnly = (r: {
  readonly strainName?: string;
  readonly bredBy?: string;
  readonly receivedFrom?: string;
}): boolean => !!r.receivedFrom && isSampleNumberName(r.strainName) && (!r.bredBy || r.bredBy === NOT_GIVEN);

/** The numbers a record was sent under, by delivery; anything else in the field is dropped. */
export const sampleNumbersOf = (r: { readonly sampleNumbers?: unknown }): [transferId: string, number: string][] =>
  r.sampleNumbers && typeof r.sampleNumbers === 'object' && !Array.isArray(r.sampleNumbers)
    ? Object.entries(r.sampleNumbers).filter((e): e is [string, string] => isSampleNumber(e[1]))
    : [];

// ---- A number for a lab's own form (docs/own-form-sample.md) ----
//
// Most labs don't use VeilCore: the holder fills in the lab's own submission form. For those, the
// app makes a number like any other here and the holder writes it on the form in place of the name.
// Nothing is sent to the lab or to VeilCore: the number is kept with the record, locked, in the same
// two fields as a delivery's number (sampleNumbers, and sentTo for the lab's name if one is typed),
// under a key of its own. So it comes back with a backup, is found by search and is never given
// twice, as a delivery's is. The key is never a transfer id: nothing sends it to the registry.
//
// A report saved for the sample adds a second entry, the same number under the key with "-D" and
// the time: added, never renamed, so a merge with an older copy (records.ts, the outbox) can't
// make an answered sample open again.

const OWN_KEY = /^OWN-([0-9A-Z]{1,11})-([0-9A-F]{8})$/;
const OWN_DONE = /^(OWN-[0-9A-Z]{1,11}-[0-9A-F]{8})-D([0-9A-Z]{1,11})$/;

const base36 = (ms: number): string => Math.max(0, Math.floor(ms)).toString(36).toUpperCase();
const hex8 = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();

/** The key a new own-form number is kept under: when it was made, and a random part. */
export const ownFormKey = (at: number = Date.now()): string => `OWN-${base36(at)}-${hex8()}`;

/** The key that says a report was saved for that sample, at `at`. */
export const ownFormDoneKey = (key: string, at: number = Date.now()): string => `${key}-D${base36(at)}`;

/** Whether a sampleNumbers or sentTo key is an own-form number's (or its answer), not a delivery's. */
export const isOwnFormKey = (k: string): boolean => OWN_KEY.test(k) || OWN_DONE.test(k);

export type OwnFormSample = {
  readonly key: string;
  readonly number: string;
  readonly madeAt: number;
  /** The lab's name, as the holder typed it (only they see it). */
  readonly lab?: string;
  /** When a report was saved for it. */
  readonly reportSavedAt?: number;
};

/** A record's own-form numbers, oldest first; anything else in the fields is left out. */
export const ownFormSamplesOf = (r: {
  readonly sampleNumbers?: unknown;
  readonly sentTo?: Readonly<Record<string, string>>;
}): OwnFormSample[] => {
  const entries = sampleNumbersOf(r);
  const done = new Map<string, number>();
  for (const [k] of entries) {
    const m = OWN_DONE.exec(k);
    if (!m) continue;
    const at = parseInt(m[2], 36);
    const was = done.get(m[1]);
    if (was === undefined || at < was) done.set(m[1], at);
  }
  const out: OwnFormSample[] = [];
  for (const [k, number] of entries) {
    const m = OWN_KEY.exec(k);
    if (!m) continue;
    const raw: unknown = r.sentTo?.[k];
    const lab = typeof raw === 'string' ? raw.trim() : '';
    const savedAt = done.get(k);
    out.push({
      key: k,
      number,
      madeAt: parseInt(m[1], 36),
      ...(lab ? { lab } : {}),
      ...(savedAt !== undefined ? { reportSavedAt: savedAt } : {}),
    });
  }
  return out.sort((a, b) => a.madeAt - b.madeAt);
};

/** The own-form numbers no report has been saved for yet, oldest first. */
export const openOwnFormSamples = (r: Parameters<typeof ownFormSamplesOf>[0]): OwnFormSample[] =>
  ownFormSamplesOf(r).filter((s) => s.reportSavedAt === undefined);

/** A delivery's numbers only (the ones a lab using VeilCore got), by transfer id. */
export const deliveryNumbersOf = (r: { readonly sampleNumbers?: unknown }): [transferId: string, number: string][] =>
  sampleNumbersOf(r).filter(([k]) => !isOwnFormKey(k));

/** A number without its dash, for a form that takes digits only. */
export const digitsOnly = (number: string): string => number.replace(/\D/g, '');
