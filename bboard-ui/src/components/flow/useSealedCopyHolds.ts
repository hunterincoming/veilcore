// Whether a record's locked copy on VeilCore covers its keys, as the registry holds it now.
//
// keys-only-here.ts answers from what this browser last knew (the row is open, nothing waits to
// be sent). Before something that can't be undone (the key's date stamp) the stricter check is
// asked for: the registry holds exactly this row as this browser last saved it, with no save in
// flight (api-store.ts isStoredAsIs). False until that is known.
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useState } from 'react';
import { isStoredAsIs } from '../../veilcore/api-store';
import { RECORDS_KEY, type StrainRecord } from '../../veilcore/records';
import { useVaultNeedsBackup } from '../../veilcore/vault';
import { sealedCopyCovers } from './keys-only-here';

/** How often, and how many times, it is asked again while the answer is still no (a save on its way). Nothing is sent. */
const AGAIN_MS = 2000;
const AGAIN_TIMES = 30;

export const useSealedCopyHolds = (
  record: StrainRecord | undefined,
  keys: { readonly recordSecret: string; readonly dnaOnChain?: unknown } | undefined,
): boolean => {
  const vaultUnbacked = useVaultNeedsBackup();
  const [holds, setHolds] = useState(false);
  const secret = keys?.recordSecret;
  const paired = keys?.dnaOnChain !== undefined;
  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let asked = 0;
    const ask = async () => {
      const yes =
        !!record &&
        !!keys &&
        sealedCopyCovers(record, keys) &&
        (await isStoredAsIs(RECORDS_KEY, record as unknown as Record<string, unknown>).catch(() => false));
      if (!live) return;
      setHolds(yes);
      if (!yes && record && keys && !paired && !vaultUnbacked && ++asked < AGAIN_TIMES)
        timer = setTimeout(() => void ask(), AGAIN_MS);
    };
    void ask();
    return () => {
      live = false;
      if (timer !== undefined) clearTimeout(timer);
    };
    // `record` is a new object whenever the record changes (records.ts), so this re-asks then.
  }, [record, secret, paired, vaultUnbacked]);
  return holds;
};
