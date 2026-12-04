// A thin bar across the top of the screen while the next page's files are on their way.
//
// On a link from one page to another the router keeps the old page on screen until the next one
// has loaded (App.tsx), so no page goes blank. On a slow phone network that wait was up to 6 or 7 s
// with nothing moving: a tap looked ignored, and people tap again or leave (mobile-data review, 3 Dec
// 2026: "Crear un registro" took 6.4 to 6.9 s to show anything). Now anything a page waits for as it
// draws (its files: App.tsx page(); the app's words in another language: i18n/app.tsx) is counted
// here, and while anything is, this bar shows. It fades in after a tenth of a second, so a page
// that is already here never flashes it. No words, nothing to tap: it says "working" and nothing more.
// SPDX-License-Identifier: Apache-2.0

import React, { useSyncExternalStore } from 'react';

let waiting = 0;
const listeners = new Set<() => void>();
const changed = () => {
  for (const l of listeners) l();
};

/** Count `p` as something the screen is waiting for, until it settles. Returns `p`. */
export const trackLoad = <T,>(p: Promise<T>): Promise<T> => {
  waiting++;
  changed();
  const done = () => {
    waiting = Math.max(0, waiting - 1);
    changed();
  };
  p.then(done, done);
  return p;
};

/** Tests: how many loads the screen is waiting for now. */
export const loadsWaiting = (): number => waiting;

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const snapshot = () => waiting > 0;

const CSS = `
@keyframes vc-nav-in { from { opacity: 0 } to { opacity: 1 } }
@keyframes vc-nav-run { from { transform: translateX(-100%) } to { transform: translateX(250%) } }
.vc-nav-progress { position: fixed; inset: 0 0 auto 0; height: 3px; z-index: 2000; overflow: hidden;
  pointer-events: none; opacity: 0; animation: vc-nav-in 120ms linear 100ms forwards; }
.vc-nav-progress > span { position: absolute; inset: 0 auto 0 0; width: 40%;
  background: var(--accent, #c9a227); animation: vc-nav-run 1.1s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .vc-nav-progress > span { width: 100%; animation: none; opacity: 0.8; }
}`;

export const NavProgress: React.FC = () => {
  const busy = useSyncExternalStore(subscribe, snapshot, () => false);
  if (!busy) return null;
  return (
    <div className="vc-nav-progress" data-nav-progress="" aria-hidden="true">
      <style>{CSS}</style>
      <span />
    </div>
  );
};
