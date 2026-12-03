// The clock-moving setup file (test-clock.ts) does what it says: nothing when not asked, and the
// asked number of days when asked. clock-guard.test.ts runs this file with the clock moved, so a
// guard run whose clock did not move fails here instead of passing for nothing.
import { describe, expect, it } from 'vitest';

describe('the test clock', () => {
  it('is the real clock, or moved on by VEILCORE_TEST_CLOCK_DAYS', () => {
    const days = Number(process.env.VEILCORE_TEST_CLOCK_DAYS ?? '') || 0;
    // performance's clock is not Date's, so it stays where it is.
    const real = performance.timeOrigin + performance.now();
    const moved = (Date.now() - real) / 86_400_000;
    expect(Math.abs(moved - days)).toBeLessThan(0.01);
    expect(Math.abs(new Date().getTime() - Date.now())).toBeLessThan(1_000);
    // A date that is given is never moved.
    expect(new Date(Date.UTC(2026, 11, 1)).toISOString()).toBe('2026-12-01T00:00:00.000Z');
    expect(new Date('2026-12-01T00:00:00Z').getTime()).toBe(Date.UTC(2026, 11, 1));
  });
});
