// "Keep this record on this device and in my backup only" for a plant (docs/device-only-records.md,
// "Plants kept on this device only"): the last thing under the plant form's "More", off unless
// ticked. Ticked, what it means is shown under it, not folded: the form's "More" is already one
// level, and nothing folds inside it (docs/complexity-budget.md). A parent kept on this device only
// ticks it and keeps it ticked: the parents are sealed into the record, and an ordinary record
// would send that parent's name and ID to VeilCore in its locked copy (outbox.ts namesDeviceOnly).
// SPDX-License-Identifier: Apache-2.0

import React, { useId } from 'react';
import { Box, Checkbox, Collapse, FormControlLabel, Typography } from '@mui/material';
import { keptOnDeviceOnly } from '../../veilcore/outbox';
import { DEVICE_ONLY_PLANTS_ENABLED } from '../../config/network';
import { useT } from '../../i18n/app';
import type { Draft } from './log-flow-state';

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

export const DeviceOnlyPlantChoice: React.FC<{
  draft: Draft;
  setDraft: (d: Draft) => void;
}> = ({ draft, setDraft }) => {
  const { t } = useT();
  const id = useId();
  const forced = parentKeptHere(draft);
  if (!DEVICE_ONLY_PLANTS_ENABLED && !forced) return null;
  const on = plantKeptHere(draft);
  return (
    <Box data-device-only-choice="" data-device-only-plant={on ? 'on' : 'off'}>
      <FormControlLabel
        control={
          <Checkbox
            checked={on}
            disabled={forced}
            onChange={(e) => {
              const { deviceOnly: _off, ...rest } = draft;
              void _off;
              setDraft(e.target.checked ? { ...rest, deviceOnly: true } : rest);
            }}
            slotProps={{ input: { 'aria-describedby': `${id}-device-only` } }}
          />
        }
        label={t('app.doc.local.choice')}
        sx={{ minHeight: 44 }}
      />
      {forced && (
        <Typography variant="body2" color="text.secondary" sx={{ pl: 4 }} data-device-only-forced="">
          {t('app.dplant.forced')}
        </Typography>
      )}
      <Collapse in={on}>
        <Box id={`${id}-device-only`} sx={{ pl: 4, pt: 0.5 }}>
          <Typography variant="body2" color="text.secondary">
            {t('app.doc.local.before')}
          </Typography>
          <Box component="ul" sx={{ m: 0, pl: 2.5, color: 'text.secondary' }}>
            {(
              [
                'app.doc.local.p1',
                'app.doc.local.p2',
                'app.doc.local.p3',
                'app.dplant.p4',
                'app.dplant.p6',
                'app.doc.local.p5',
              ] as const
            ).map((k) => (
              <Typography key={k} component="li" variant="body2">
                {t(k)}
              </Typography>
            ))}
          </Box>
        </Box>
      </Collapse>
    </Box>
  );
};
