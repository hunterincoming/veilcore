// The certifiers AC Raíz has licensed, by the CUIT in their certificates
// (https://www.argentina.gob.ar/firmadigital/certificadoreslicenciados). Kept apart from the
// pinned certificates (ac-raiz.ts) so a page can name a certifier without loading them.
// SPDX-License-Identifier: Apache-2.0

/**
 * The certifiers AC Raíz licenses today (3 Dec 2026), by the CUIT in their certificate's
 * serialNumber, with the name people know them by. A certificate chaining to AC Raíz through a
 * certifier not listed here was issued under a licence that has since ended (ARCA, ANSES, Train
 * Solutions, Tecnología de Valores, Prisma): still a chain to AC Raíz, and the page says the
 * certifier is not on today's list.
 */
export const LICENSED_CERTIFIERS: Readonly<Record<string, string>> = {
  '30680604572': 'AC ONTI',
  '30715117564': 'AC MODERNIZACIÓN-PFDR',
  '30711103534': 'AC ENCODE',
  '30710964277': 'AC LAKAUT',
  '30704582370': 'AC BOX CUSTODIA DE ARCHIVOS',
  '30714128716': 'AC DIGILOGIX',
};

/** Certifiers once licensed, no longer on the list: named, never counted as current. */
export const FORMER_CERTIFIERS: Readonly<Record<string, string>> = {
  '33693450239': 'AC AFIP (ARCA)',
  '33637617449': 'AC ANSES',
  '30708802545': 'AC TRAIN SOLUTIONS',
  '30598910045': 'AC Banelco (Prisma Medios de Pago)',
};

/** When the licensed list above was read. */
export const LICENSED_LIST_DATE = '2026-12-03';

/** Whether a certifier's name, as a check gives it, is on today's licensed list. */
export const isLicensedName = (name: string): boolean => Object.values(LICENSED_CERTIFIERS).includes(name);
