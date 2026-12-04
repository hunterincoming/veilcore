// Named sign-offs (SDK SPEC 11.13, a draft): this module against the SDK's vectors, which were
// made from the specification's text with node:crypto alone (veilcore-sdk,
// conformance/signoffs-vectors.mjs), and copied here unchanged as fixtures/signoffs-v1.json.
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import vectors from './fixtures/signoffs-v1.json';
import {
  checkSignoffObject,
  disclosureOpens,
  nameCommit,
  proofSigners,
  readHistory,
  signoffObjectId,
  type HistoryInput,
} from './signoffs';

describe('name commitments (SPEC 11.13.1)', () => {
  for (const v of vectors.nameCommits) {
    it(v.name, () => {
      if ('refused' in v) expect(nameCommit(v.salt, v.fullName, v.staffId)).toBeUndefined();
      else {
        expect(nameCommit(v.salt, v.fullName, v.staffId)).toBe(v.nameCommit);
        expect(disclosureOpens([v.salt, v.fullName, v.staffId], v.nameCommit)).toBe(true);
        expect(disclosureOpens([v.salt, `${v.fullName}x`, v.staffId], v.nameCommit)).toBe(false);
      }
    });
  }
});

describe('objects of correct form (SPEC 11.13.2)', () => {
  for (const v of vectors.objects) {
    it(`${v.kind}: its form, its id, its proofs`, () => {
      expect(checkSignoffObject(v.object)).toEqual({ ok: true, kind: v.kind });
      expect(signoffObjectId(v.object)).toBe(v.id);
      expect(proofSigners(v.object as Record<string, unknown>)).toBeDefined();
    });
  }
});

describe('objects refused for their form (SPEC 11.13.2 to 11.13.8)', () => {
  for (const v of vectors.refusals) {
    it(v.name, () => {
      expect(checkSignoffObject(v.object).ok).toBe(false);
    });
  }
});

describe('histories: what a verifier reports (SPEC 11.13.9)', () => {
  for (const v of vectors.histories) {
    it(v.name, () => {
      expect(readHistory(v.input as unknown as HistoryInput)).toEqual(v.expect);
    });
  }
});

describe('the counts the SPEC states', () => {
  it('6 name commitments, 5 objects, 53 refusals, 21 histories', () => {
    expect([
      vectors.nameCommits.length,
      vectors.objects.length,
      vectors.refusals.length,
      vectors.histories.length,
    ]).toEqual([6, 5, 53, 21]);
  });
});
