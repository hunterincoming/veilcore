// The notice that dating on Midnight is paused. Two reasons, each in its own words:
//   - Midnight's network upgrade: off unless the build turns it on (DATING_PAUSED,
//     config/network.ts), and then shown everywhere, the site's header included;
//   - VeilCore's services say dating on Midnight is paused now (veilcore/chain/midnight-reach.ts):
//     shown only where a screen
//     sends to Midnight, which passes `on` from its own hook (useChainPaused). `kind` picks the
//     words: a record that was just saved ('record'), or an action that waits ('action').
// Plain markup, no MUI: the public pages show it too, and they do not load MUI for the first view.
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { DATING_PAUSED } from '../config/network';
import { useI18n } from '../i18n';

const STYLE: React.CSSProperties = {
  padding: '10px 16px',
  marginBottom: 24,
  border: '1px solid rgba(255,200,80,0.35)',
  borderRadius: 4,
  background: 'rgba(255,200,80,0.06)',
  fontSize: 14,
  lineHeight: 1.5,
};

/** The notice's key: the build's pause first, else Midnight out of reach, for a record or an action. */
export const pausedNoticeKey = (
  kind: 'record' | 'action',
  buildPaused: boolean = DATING_PAUSED,
): 'notice.datingPaused' | 'notice.midnightAway' | 'notice.midnightPaused' =>
  buildPaused ? 'notice.datingPaused' : kind === 'record' ? 'notice.midnightAway' : 'notice.midnightPaused';

export const DatingPausedNotice: React.FC<{ readonly on?: boolean; readonly kind?: 'record' | 'action' }> = ({
  on = DATING_PAUSED,
  kind = 'action',
}) => {
  const { t } = useI18n();
  if (!on) return null;
  return (
    <div role="status" data-dating-paused={DATING_PAUSED ? '' : 'midnight'} style={STYLE}>
      {t(pausedNoticeKey(kind))}
    </div>
  );
};
