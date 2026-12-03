// Keep the screen from locking while this device makes a proof (actions.ts, claims-call.ts).
// A phone that locks its screen, or a tab that goes to the background, stops the page's
// JavaScript and its prover with it, and a claim can take minutes on a phone. The Screen Wake Lock API keeps the screen on while the page is showing: Safari
// from iOS 16.4, Chrome on Android and desktop. Where it is missing or refused (low battery, a
// browser setting) nothing happens and the proof goes on as before.
//
// The browser lets go of the lock by itself when the page is hidden; it is taken again when the
// page is shown, for as long as the proof is still going. It can't stop the person switching
// away: the claim screens say to keep the page open and on screen (document/ProvingStatus.tsx).
// SPDX-License-Identifier: Apache-2.0

type Sentinel = { readonly released?: boolean; release: () => Promise<void> };
type WakeLockApi = { request: (type: 'screen') => Promise<Sentinel> };
type Doc = {
  readonly visibilityState?: string;
  addEventListener: (type: 'visibilitychange', fn: () => void) => void;
  removeEventListener: (type: 'visibilitychange', fn: () => void) => void;
};

/**
 * Keep the screen on until the returned function is called (it may be called more than once).
 * `nav` and `doc` are the browser's own unless a test passes stand-ins.
 */
export const keepScreenOn = (
  nav: { readonly wakeLock?: WakeLockApi } | undefined = typeof navigator === 'undefined' ? undefined : navigator,
  doc: Doc | undefined = typeof document === 'undefined' ? undefined : document,
): (() => void) => {
  const api = nav?.wakeLock;
  if (!api || typeof api.request !== 'function' || !doc) return () => undefined;
  let holding = true;
  let sentinel: Sentinel | undefined;
  let asking = false;
  const take = async (): Promise<void> => {
    if (!holding || asking || doc.visibilityState === 'hidden') return;
    if (sentinel && !sentinel.released) return;
    asking = true;
    try {
      const s = await api.request('screen');
      if (holding) sentinel = s;
      else await s.release().catch(() => undefined);
    } catch {
      // Refused (low battery, a policy, the page not showing): the proof goes on without it.
    } finally {
      asking = false;
    }
  };
  const onVisible = (): void => {
    if (doc.visibilityState !== 'hidden') void take();
  };
  doc.addEventListener('visibilitychange', onVisible);
  void take();
  return () => {
    if (!holding) return;
    holding = false;
    doc.removeEventListener('visibilitychange', onVisible);
    const s = sentinel;
    sentinel = undefined;
    if (s && !s.released) void s.release().catch(() => undefined);
  };
};
