// A request the checker confirmed but could not yet close at the registry (it was offline, or the
// registry was busy): tried again every 30 seconds while the page is open, and when it is opened.
// A request made without a close token, or already closed, does nothing here (prove-relay.ts settleAsk).
// SPDX-License-Identifier: Apache-2.0

import { useEffect } from 'react';
import { settleAsk, type MyAsk } from './prove-relay';

const RETRY_MS = 30_000;

export const useSettleAsk = (ask: MyAsk, onSettled: (ask: MyAsk) => void): void => {
  useEffect(() => {
    if (!ask.closeToken || ask.closed || (!ask.toClear?.length && (!ask.confirmed || ask.closeRefused))) return;
    let live = true;
    const run = () =>
      void settleAsk(ask).then((next) => {
        if (live && next !== ask) onSettled(next);
      });
    run();
    const t = setInterval(run, RETRY_MS);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [ask]);
};
