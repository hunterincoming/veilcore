// Where Home offers the pack for the authority (pack-placement.ts).
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { deviceInArgentina, packPlacement } from './pack-placement';
import { KIND_SCHEMA_ID } from './document-kind';

const tomato = { fieldSchema: undefined, species: 'Solanum lycopersicum' };
const batch = { fieldSchema: KIND_SCHEMA_ID['grow-batch'] };
const lot = { fieldSchema: KIND_SCHEMA_ID['harvest-lot'] };

describe('the pack on Home', () => {
  it('in Spanish in Argentina, on Home once there is a grow batch or a harvest lot, whatever a plant’s species says', () => {
    expect(packPlacement([tomato, batch], 'es', false, true)).toBe('home');
    expect(packPlacement([lot], 'es', false, true)).toBe('home');
  });
  it('Spanish elsewhere, or any other language: under More', () => {
    expect(packPlacement([batch], 'es', false, false)).toBe('more');
    for (const lang of ['en', 'de', 'fr', 'ja']) expect(packPlacement([batch], lang, false, true)).toBe('more');
  });
  it('nothing with no chain to make it from, or for a lab', () => {
    expect(packPlacement([tomato], 'es', false, true)).toBe('none');
    expect(packPlacement([batch], 'es', true, true)).toBe('none');
  });
  it('a device set to Argentina: es-AR, or an Argentine time zone', () => {
    expect(deviceInArgentina(['es-AR'], 'UTC')).toBe(true);
    expect(deviceInArgentina(['es-ES', 'en'], 'America/Argentina/Cordoba')).toBe(true);
    expect(deviceInArgentina(['es-ES', 'es'], 'Europe/Madrid')).toBe(false);
    expect(deviceInArgentina(['es-MX'], 'America/Mexico_City')).toBe(false);
    // The tz database's older names for Argentina's zones (its `backward` file).
    for (const z of [
      'America/Buenos_Aires',
      'America/Catamarca',
      'America/Cordoba',
      'America/Jujuy',
      'America/Mendoza',
      'America/Rosario',
      'America/Argentina/ComodRivadavia',
    ])
      expect(deviceInArgentina(['es'], z), z).toBe(true);
    // Not Argentina, though near it or named like it.
    for (const z of ['America/Montevideo', 'America/Santiago', 'America/Asuncion', 'America/Sao_Paulo'])
      expect(deviceInArgentina(['es'], z), z).toBe(false);
  });
});
