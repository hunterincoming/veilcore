// Where Home offers the pack for the authority (authority-pack.ts). Kept apart from the pack
// itself so Home loads none of it.
//
// It needs a production chain to be made from: a grow batch or a harvest lot. Home names it by
// Argentina's authorities ("Documentación de respaldo para REPROCANN / SEDRONAR") only for
// someone in Argentina using the site in Spanish: a device set to Argentina (es-AR, or an
// America/Argentina time zone), or one that has made a pack here before. An association's
// coordinator often never fills in a plant's species, so the species isn't asked (Argentina
// walkthrough, 3 Dec 2026, blocker 1). Anyone else finds it under More, with its plain label.
// SPDX-License-Identifier: Apache-2.0

import { documentKindOf } from './document-kind';

/** Set, on this device only, once a pack has been made here. Never sent anywhere. */
export const PACK_MADE_KEY = 'veilcore.pack.made.v1';

/**
 * Argentina's zones by their older names, which some devices still report: the tz database's
 * `backward` links to America/Argentina/* (America/Argentina/ComodRivadavia is covered by the
 * America/Argentina/ prefix).
 */
export const ARGENTINA_LEGACY_ZONES: readonly string[] = [
  'America/Buenos_Aires',
  'America/Catamarca',
  'America/Cordoba',
  'America/Jujuy',
  'America/Mendoza',
  'America/Rosario',
];

/** Whether this device is set to Argentina: an es-AR language, or an Argentine time zone. */
export const deviceInArgentina = (languages: readonly string[], timeZone: string | undefined): boolean =>
  languages.some((l) => /^[a-z]{2,3}-AR\b/i.test(l)) ||
  /^America\/Argentina\//.test(timeZone ?? '') ||
  ARGENTINA_LEGACY_ZONES.includes(timeZone ?? '');

/** This device's own settings, read safely. */
export const thisDeviceInArgentina = (): boolean => {
  try {
    const langs = typeof navigator !== 'undefined' ? [...(navigator.languages ?? []), navigator.language] : [];
    return deviceInArgentina(langs.filter(Boolean), Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch {
    return false;
  }
};

/** Whether a pack has been made in this browser before. */
export const packMadeHere = (): boolean => {
  try {
    return localStorage.getItem(PACK_MADE_KEY) === '1';
  } catch {
    return false;
  }
};

/** Remember, on this device, that a pack was made here. */
export const rememberPackMade = (): void => {
  try {
    localStorage.setItem(PACK_MADE_KEY, '1');
  } catch {
    // Private window or blocked storage: Home keeps it under More.
  }
};

/** 'home': a button on Home; 'more': under More; 'none': nothing to make it from. */
export const packPlacement = (
  records: readonly { readonly fieldSchema?: string }[],
  lang: string,
  labOnly: boolean,
  inArgentina: boolean,
): 'home' | 'more' | 'none' => {
  if (labOnly || !records.some((r) => documentKindOf(r) !== undefined)) return 'none';
  return lang === 'es' && inArgentina ? 'home' : 'more';
};
