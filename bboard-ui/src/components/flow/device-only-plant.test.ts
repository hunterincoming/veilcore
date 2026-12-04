// Whether a plant draft is kept on this device only (device-only-plant.ts), with the switch on and
// off: a plant that comes from a record kept here (its next generation, or a parent picked for
// it) stays kept here when the parent's chip is taken off, and turning the switch off never
// quietly makes it an ordinary record. All IDs are test data.
// SPDX-License-Identifier: Apache-2.0

import { beforeEach, describe, expect, it, vi } from 'vitest';

const flags = vi.hoisted(() => ({ on: true, kept: new Set<string>() }));
vi.mock('../../config/network', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    get DEVICE_ONLY_PLANTS_ENABLED() {
      return flags.on;
    },
  };
});
vi.mock('../../veilcore/outbox', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  keptOnDeviceOnly: (id: string) => flags.kept.has(id),
}));

import { emptyDraft, nextStageDraft, parseDraft, type Draft } from './log-flow-state';
import { fromKeptHere, plantKeptHere, withParents } from './device-only-plant';

const KEPT = 'VEIL-KEPT-HERE-TEST';
const keptParent = { recordId: KEPT, name: 'Kept parent (test data)' };
const ordinaryParent = { recordId: 'VEIL-ORDINARY-TEST', name: 'Ordinary parent (test data)' };
const nextGeneration = (): Draft =>
  nextStageDraft({ id: KEPT, strainName: keptParent.name, bredBy: 'INASE EX-TEST', deviceOnly: true });
/** What the box's untick does once the holder says yes (DeviceOnlyPlantChoice.tsx). */
const untick = (d: Draft): Draft => {
  const { deviceOnly: _off, ...rest } = d;
  void _off;
  return rest;
};

beforeEach(() => {
  flags.on = true;
  flags.kept = new Set([KEPT]);
});

describe('with the switch off', () => {
  beforeEach(() => {
    flags.on = false;
  });

  it('a next generation with its parent chip taken off is still kept here, and asks before unticking', () => {
    const noChip = { ...nextGeneration(), parents: [] };
    expect(plantKeptHere(noChip)).toBe(true);
    expect(fromKeptHere(noChip)).toBe(true);
    // Only the holder unticking it (after the question) turns it off.
    expect(plantKeptHere(untick(noChip))).toBe(false);
  });

  it('a picked parent kept here, then taken off, leaves it kept here', () => {
    const picked = withParents(emptyDraft(), [keptParent]);
    const removed = withParents(picked, []);
    expect(plantKeptHere(removed)).toBe(true);
    expect(fromKeptHere(removed)).toBe(true);
  });

  it('a plain mark on a draft that comes from nothing kept here is not honoured', () => {
    expect(plantKeptHere({ ...emptyDraft(), deviceOnly: true })).toBe(false);
    expect(fromKeptHere(emptyDraft())).toBe(false);
  });
});

describe('a parent kept here, picked on a normal new plant, then taken off', () => {
  it('ticks the box, and taking the chip off leaves it ticked', () => {
    const picked = withParents(emptyDraft(), [keptParent, ordinaryParent]);
    expect(picked.deviceOnly).toBe(true);
    expect(plantKeptHere(picked)).toBe(true);
    const removed = withParents(picked, [ordinaryParent]);
    expect(removed.parents).toEqual([ordinaryParent]);
    expect(plantKeptHere(removed)).toBe(true);
    // Unticking asks first, as for a next generation.
    expect(fromKeptHere(removed)).toBe(true);
    expect(plantKeptHere(untick(removed))).toBe(false);
  });

  it('the mark survives the draft being saved and read back', () => {
    const named = { ...emptyDraft(), strainName: 'Child (test data)' };
    const removed = withParents(withParents(named, [keptParent]), []);
    const back = parseDraft(JSON.stringify(removed));
    expect(back && plantKeptHere(back)).toBe(true);
    expect(back && fromKeptHere(back)).toBe(true);
  });

  it('ordinary parents alone change nothing, and nothing asks before unticking', () => {
    const d = withParents(emptyDraft(), [ordinaryParent]);
    expect(d.deviceOnly).toBeUndefined();
    expect(plantKeptHere(d)).toBe(false);
    expect(fromKeptHere(d)).toBe(false);
  });

  it('an animal draft is never kept here', () => {
    const picked = withParents({ ...emptyDraft(), kind: 'animal' }, [keptParent]);
    expect(plantKeptHere(withParents(picked, []))).toBe(false);
  });
});
