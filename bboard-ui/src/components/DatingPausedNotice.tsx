// The notice that dating on Midnight is paused. Two reasons, each in its own words:
//   - Midnight's network upgrade: off unless the build turns it on (DATING_PAUSED,
//     config/network.ts), and then shown everywhere, the site's header included;
//   - VeilCore's services say dating on Midnight is paused now (veilcore/chain/midnight-reach.ts):
//     shown only where a screen
//     sends to Midnight, which passes `on` from its own hook (useChainPaused). `kind` picks the
//     words: a record that was just saved ('record'), or an action that waits ('action'); `fee`
//     says whether the fee service itself says so. When only the read relay does, the fee service
//     may still be dating, and the notice says only that sending from this page is paused.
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

/**
 * The notice's key: the build's pause first; else, on the fee service's own word (`fee`), dating
 * on Midnight is paused, for a record or an action; else only the read relay says so, and the fee
 * service may still be dating, so it says only that sending from this page is paused.
 */
export const pausedNoticeKey = (
  kind: 'record' | 'action',
  buildPaused: boolean = DATING_PAUSED,
  fee = true,
): 'notice.datingPaused' | 'notice.midnightAway' | 'notice.midnightPaused' | 'notice.relayPaused' =>
  buildPaused
    ? 'notice.datingPaused'
    : !fee
      ? 'notice.relayPaused'
      : kind === 'record'
        ? 'notice.midnightAway'
        : 'notice.midnightPaused';

export const DatingPausedNotice: React.FC<{
  readonly on?: boolean;
  readonly kind?: 'record' | 'action';
  /** The fee service itself says dating is paused (useFeeServicePaused); false: the relay alone. */
  readonly fee?: boolean;
}> = ({ on = DATING_PAUSED, kind = 'action', fee = true }) => {
  const { t } = useI18n();
  if (!on) return null;
  const key = pausedNoticeKey(kind, DATING_PAUSED, fee);
  return (
    <div
      role="status"
      data-dating-paused={DATING_PAUSED ? '' : key === 'notice.relayPaused' ? 'relay' : 'midnight'}
      style={STYLE}
    >
      {t(key)}
    </div>
  );
};
