// Where Home offers the pack for the authority (pack-placement.ts).
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { packPlacement } from './pack-placement';
import { KIND_SCHEMA_ID } from './document-kind';

const tomato = { fieldSchema: undefined, species: 'Solanum lycopersicum' };
const batch = { fieldSchema: KIND_SCHEMA_ID['grow-batch'] };
const lot = { fieldSchema: KIND_SCHEMA_ID['harvest-lot'] };

describe('the pack on Home', () => {
  it('in Spanish, on Home as soon as there is a grow batch or a harvest lot, whatever a plant’s species says', () => {
    expect(packPlacement([tomato, batch], 'es', false)).toBe('home');
    expect(packPlacement([lot], 'es', false)).toBe('home');
  });
  it('in any other language, under More', () => {
    for (const lang of ['en', 'de', 'fr', 'ja']) expect(packPlacement([batch], lang, false)).toBe('more');
  });
  it('nothing with no chain to make it from, or for a lab', () => {
    expect(packPlacement([tomato], 'es', false)).toBe('none');
    expect(packPlacement([batch], 'es', true)).toBe('none');
  });
});
