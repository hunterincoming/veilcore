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
 * Whether this plant will be kept on this device only: the holder ticked the box (where it is
 * offered), or a parent is kept here. Only a plant: an animal or strain draft never is.
 */
export const plantKeptHere = (draft: Pick<Draft, 'parents' | 'deviceOnly' | 'kind'>): boolean =>
  (draft.kind === undefined || draft.kind === 'plant') &&
  (parentKeptHere(draft) || (DEVICE_ONLY_PLANTS_ENABLED && draft.deviceOnly === true));
