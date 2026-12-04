// What the before-sealing warning takes for a person's details, Argentine formats first, and what
// it must leave alone (dates, Argentine weights, lot and file numbers). personal-data.ts.
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { personalDataIn } from './personal-data';

const one = (s: string) => personalDataIn([s]);

describe('personal details in what is about to be sealed', () => {
  it('finds a DNI with or without the dots, 7 or 8 digits, and after the word DNI', () => {
    expect(one('Lote para paciente Juan P., DNI 30.123.456')).toEqual(['id', 'patient']);
    expect(one('30123456')).toEqual(['id']);
    expect(one('titular 5.123.456')).toEqual(['id']);
    expect(one('5123456')).toEqual(['id']);
    expect(one('D.N.I. n.º 30 123 456')).toEqual(['id']);
    expect(one('dni: 12345678')).toEqual(['id']);
    expect(one('titular 30 123 456')).toEqual(['id']);
    expect(one('30 123 456')).toEqual(['id']);
    // A name that ends like a register's or lot's word is still a name.
    expect(one('Juan Moreno 30.123.456')).toEqual(['id']);
    expect(one('Bruno 30123456')).toEqual(['id']);
    expect(one('Pilot 30123456')).toEqual(['id']);
    // A dotted DNI that happens to read as a date is still a DNI: only 8 digits run together are a stamp.
    expect(one('19.950.312')).toEqual(['id']);
    expect(one('20 260 315')).toEqual(['id']);
  });

  it('finds a CUIT or CUIL, with dashes or run together', () => {
    expect(one('CUIT 30-71234567-8')).toEqual(['id']);
    expect(one('20-12345678-9')).toEqual(['id']);
    expect(one('27123456789')).toEqual(['id']);
    expect(one('CUIL: 23-30123456-4')).toEqual(['id']);
  });

  it('finds a phone, an e-mail, a patient and a courtesy title', () => {
    expect(one('Llamar al +54 9 11 2345-6789')).toEqual(['phone']);
    expect(one('Tel. 011 4567-8901')).toEqual(['phone']);
    expect(one('(0351) 456-7890')).toEqual(['phone']);
    expect(one('1154321234')).toEqual(['phone']);
    expect(one('cel 1154321234')).toEqual(['phone']);
    expect(one('whatsapp: 3514567890')).toEqual(['phone']);
    expect(one('351 456-7890')).toEqual(['phone']);
    expect(one('(351) 456-7890')).toEqual(['phone']);
    expect(one('221 456 7890')).toEqual(['phone']);
    expect(one('15-2345-6789')).toEqual(['phone']);
    // Right after other numbers, still a phone.
    expect(one('OG 18 3514567890')).toEqual(['phone']);
    expect(one('CP 1414 3514567890')).toEqual(['phone']);
    expect(one('escribir a maria.perez@example.com')).toEqual(['email']);
    expect(one('Para la Sra. Gómez')).toEqual(['title']);
    expect(one('Pacientes vinculados: 40')).toEqual(['patient']);
    expect(one('for patient use')).toEqual(['patient']);
    expect(one('患者用')).toEqual(['patient']);
    expect(one('Frau Schmidt')).toEqual(['title']);
    expect(one('Para el Sr. Pérez')).toEqual(['title']);
  });

  it('reads several fields together, and lists each kind once', () => {
    expect(personalDataIn(['Sr. Pérez', undefined, '', 'DNI 30123456', 'otro 20-12345678-9'])).toEqual(['id', 'title']);
  });

  it('leaves dates, Argentine numbers, lot IDs and file numbers alone', () => {
    for (const s of [
      'Cosecha 2026-03-15',
      '15/03/2026',
      '51.200 g',
      '1.379 plantas',
      'Lote LCH-000123-2026-0008',
      'LCH-000123-2026-0008-A',
      'En trámite, expediente EX-2026-01234567-APN-DRV#INASE',
      'INASE RNC n.º 1234',
      'THC 18,5 %',
      'Sala 3, 120 m²',
      'Batch 2026-11-30T10:15:00Z',
      'version 1.2.3',
      'Doctor Bud x Mango, F3',
      'Notes from the mother room',
      'Lote 20260315',
      '51.200 gramos',
      '30 123 456 plantines',
      '1.234.567 esquejes',
      '12.345.678 unidades',
      '1.234.567 kilos',
      '2.345.678 litros',
      '1.234.567 kg',
      '3.456.789 ml',
      '7.654.321 plantas',
      'EC 1 234 567',
      'código 1123456789',
      'Peso 1.234.567',
      'Clon 12.345.678',
      'peso: 30 123 456',
      'temperatura 1154321234',
      '20261130',
      '1.234.567 g',
      '30 123 456 plantas',
      'INASE RNC 1234567',
      'RNC n.º 30123456',
      'batch 2026 0315 0001',
      'Dr. Smith lab',
      'Analizado en el laboratorio del Dr. García',
      'patio',
    ])
      expect(one(s), s).toEqual([]);
  });

  it('never reads the digits of an e-mail address as a phone or a DNI', () => {
    expect(one('lab30123456@example.org')).toEqual(['email']);
  });
});
