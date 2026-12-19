// What the registry says it can do (its /health `features`), asked once and kept for the life
// of the page. A site that sends something only a newer registry understands asks first:
// "prove-close-v1" (a prove request the checker closes) and "invite-step-token-v1" (a license
// invite whose link works once). Asked of a registry that can't be reached or that lists nothing,
// the answer is "unknown": the caller stops and says it can't reach VeilCore, rather than quietly
// doing the old, weaker thing. Only a /health that was read and doesn't list the feature (an older
// registry) makes the site do what it did before.
// SPDX-License-Identifier: Apache-2.0

import { isObject, isString, readJson } from './json';

const BASE = import.meta.env.VITE_API_BASE ?? '';

export type RegistryFeature = 'prove-close-v1' | 'invite-step-token-v1';

let asked: Promise<readonly string[] | undefined> | undefined;

const ask = async (): Promise<readonly string[] | undefined> => {
  try {
    const res = await fetch(`${BASE}/health`, { cache: 'no-store' });
    // A registry still starting answers 503 and still lists what it serves.
    const body = await readJson(res).catch(() => undefined);
    if (!isObject(body) || !Array.isArray(body.features)) return undefined;
    return body.features.filter(isString);
  } catch {
    return undefined;
  }
};

export type FeatureState = 'listed' | 'absent' | 'unknown';

/** Whether the registry lists this feature. A failed look is not kept: the next ask looks again. */
export const registryFeature = async (feature: RegistryFeature): Promise<FeatureState> => {
  asked ??= ask();
  const features = await asked;
  if (!features) {
    asked = undefined;
    return 'unknown';
  }
  return features.includes(feature) ? 'listed' : 'absent';
};

export const resetRegistryFeaturesForTests = (): void => {
  asked = undefined;
};
