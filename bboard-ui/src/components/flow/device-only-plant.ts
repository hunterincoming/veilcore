// Whether a plant draft will be kept on this device only (docs/device-only-records.md, plants):
// plain functions, apart from the box that shows them (DeviceOnlyPlantChoice.tsx), so the data
// rules can be tested without a page.
// SPDX-License-Identifier: Apache-2.0

import { keptOnDeviceOnly } from '../../veilcore/outbox';
import { DEVICE_ONLY_PLANTS_ENABLED } from '../../config/network';
import type { Draft } from './log-flow-state';

/** Whether this draft is the next stage of a record kept on this device only (log-flow-state.ts nextStageDraft). */
export const stageOfKeptHere = (draft: Pick<Draft, 'stageOf'>): boolean =>
  !!draft.stageOf && keptOnDeviceOnly(draft.stageOf);

/** Whether a parent picked for this plant is a record kept on this device only. */
export const parentKeptHere = (draft: Pick<Draft, 'parents'>): boolean =>
  draft.parents.some((p) => !!p.recordId && keptOnDeviceOnly(p.recordId));

/**
 * Whether this plant comes from a record kept on this device only: it is that record's next
 * generation, or such a parent was picked for it (even if its chip was taken off since). Unticking
 * the box then asks first (app.dplant.untickConfirm), and the box is shown even with the switch
 * off, so that turning the switch off never quietly makes such a plant an ordinary record.
 */
export const fromKeptHere = (draft: Pick<Draft, 'stageOf' | 'fromKeptHere'>): boolean =>
  stageOfKeptHere(draft) || draft.fromKeptHere === true;

/**
 * Whether this plant will be kept on this device only: the holder ticked the box (where it is
 * offered), a parent is kept here, or it comes from a record kept here and the box is still
 * ticked. Only a plant: an animal or strain draft never is.
 */
export const plantKeptHere = (
  draft: Pick<Draft, 'parents' | 'deviceOnly' | 'kind' | 'stageOf' | 'fromKeptHere'>,
): boolean =>
  (draft.kind === undefined || draft.kind === 'plant') &&
  (parentKeptHere(draft) || (draft.deviceOnly === true && (DEVICE_ONLY_PLANTS_ENABLED || fromKeptHere(draft))));

/**
 * The parents as the holder changed them on the form. Picking a parent kept on this device only
 * ticks the box and keeps it ticked: taking that parent's chip off again leaves it ticked, as for
 * a next generation. Only the holder unticking it turns it off.
 */
export const withParents = (draft: Draft, parents: Draft['parents']): Draft =>
  parentKeptHere({ parents }) ? { ...draft, parents, deviceOnly: true, fromKeptHere: true } : { ...draft, parents };
