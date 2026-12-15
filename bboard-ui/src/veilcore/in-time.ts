// A request given a time limit. One the server lets in and never answers would otherwise wait
// until the browser gives up, with its button saying it is busy all that time.
// SPDX-License-Identifier: Apache-2.0

/**
 * `work` given `stop`, or 'late' once `ms` pass: `stop` is aborted then, so a fetch that honours
 * it stops too, and one that doesn't is no longer waited for (the race records.ts
 * savesSettledInTime uses). An error thrown because of that abort is 'late' too.
 */
export const inTime = async <T>(ms: number, work: (stop: AbortSignal) => Promise<T>): Promise<T | 'late'> => {
  const stop = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<'late'>((r) => {
    timer = setTimeout(() => {
      r('late');
      stop.abort();
    }, ms);
  });
  try {
    return await Promise.race([work(stop.signal), late]);
  } catch (e) {
    if (stop.signal.aborted) return 'late';
    throw e;
  } finally {
    clearTimeout(timer);
  }
};
