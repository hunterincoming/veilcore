// When the Argentina cannabis caution shows (components/flow/ArgentinaCannabisCaution.tsx, Ley 23.737).
//
// It showed only in Spanish. An Argentine grower whose phone is set to English never saw it, so it
// also shows on a device set to an Argentine time zone (America/Argentina/*, or one of the older
// names some devices still report), in the visitor's own language. It still needs a species that
// looks like cannabis (royalty-terms.ts isCannabisRecord), on the plant form and on the review
// screen before sealing (Argentina audit, 17 Dec 2026). Only the time zone is read: nothing is sent.
// SPDX-License-Identifier: Apache-2.0

import { ARGENTINA_LEGACY_ZONES } from './pack-placement';
import { isCannabisRecord } from './royalty-terms';

/** Whether this time zone is Argentina's. */
export const argentineTimeZone = (timeZone: string | undefined): boolean =>
  /^America\/Argentina\//.test(timeZone ?? '') || ARGENTINA_LEGACY_ZONES.includes(timeZone ?? '');

/** This device's time zone, read safely. */
export const deviceTimeZone = (): string | undefined => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
};

/** Whether a plant with this species gets the caution, for this language and time zone. */
export const showsArgentinaCannabisCaution = (
  taxon: string | undefined,
  lang: string,
  timeZone: string | undefined = deviceTimeZone(),
): boolean =>
  (lang === 'es' || argentineTimeZone(timeZone)) && isCannabisRecord({ profile: 'plant', taxon: taxon ?? '' });
