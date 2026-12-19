import { describe, expect, it } from 'vitest';
import { hasRecordsHere, holdsRecordsHere, HOLDER_STORAGE, OUTBOX_STORAGE, RECORDS_STORAGE } from './returning';

const store = (items: Record<string, string>) => ({ getItem: (k: string) => items[k] ?? null });

describe('hasRecordsHere', () => {
  it('is false for a first visit', () => expect(hasRecordsHere(store({}))).toBe(false));
  it('is true with a holder key', () => expect(hasRecordsHere(store({ [HOLDER_STORAGE]: 'a'.repeat(64) }))).toBe(true));
  it('ignores a malformed key', () => expect(hasRecordsHere(store({ [HOLDER_STORAGE]: 'nope' }))).toBe(false));
  it('is true with records waiting in the outbox', () =>
    expect(hasRecordsHere(store({ [OUTBOX_STORAGE]: '[{"id":"x"}]' }))).toBe(true));
  it('is false for an empty outbox', () => expect(hasRecordsHere(store({ [OUTBOX_STORAGE]: '[]' }))).toBe(false));
  it('never throws when storage does', () =>
    expect(
      hasRecordsHere({
        getItem: () => {
          throw new Error('blocked');
        },
      }),
    ).toBe(false));
});

describe('holdsRecordsHere (what decides whether "Your records" waits for the fingerprint circuit)', () => {
  it('is false for a first visit and for an empty record store', () => {
    expect(holdsRecordsHere(store({}))).toBe(false);
    for (const empty of ['[]', '{}', ' [ ] ', 'null', ''])
      expect(holdsRecordsHere(store({ [RECORDS_STORAGE]: empty })), empty).toBe(false);
  });
  it('is true with a holder key, an outbox, or any record kept here (including one with no holder key)', () => {
    expect(holdsRecordsHere(store({ [HOLDER_STORAGE]: 'a'.repeat(64) }))).toBe(true);
    expect(holdsRecordsHere(store({ [OUTBOX_STORAGE]: '[{"id":"x"}]' }))).toBe(true);
    expect(holdsRecordsHere(store({ [RECORDS_STORAGE]: '[{"id":"x"}]' }))).toBe(true);
    expect(holdsRecordsHere(store({ [RECORDS_STORAGE]: 'locked:abc' }))).toBe(true);
  });
  it('waits when it cannot tell', () =>
    expect(
      holdsRecordsHere({
        getItem: () => {
          throw new Error('blocked');
        },
      }),
    ).toBe(true));
});
