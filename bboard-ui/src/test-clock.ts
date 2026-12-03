// Moves the clock every unit test sees, when VEILCORE_TEST_CLOCK_DAYS is set (vitest setup file).
//
// Why: a test that hard-codes a date and then reads the real clock passes until the real date
// moves past it, then fails on every branch at once (the pending-call tests did, a week after
// they were written). Run with the clock moved on, such a test fails today instead:
//
//   VEILCORE_TEST_CLOCK_DAYS=400 npm test
//
// src/veilcore/chain/clock-guard.test.ts does that for the pending-call tests on every run.
// A test that sets its own clock (vi.setSystemTime) is unaffected, which is the point.
const days = Number(process.env.VEILCORE_TEST_CLOCK_DAYS ?? '');
if (Number.isFinite(days) && days !== 0) {
  const Real = Date;
  const shift = days * 86_400_000;
  class Moved extends Real {
    constructor(...args: unknown[]) {
      if (args.length === 0) super(Real.now() + shift);
      else super(...(args as ConstructorParameters<typeof Date>));
    }
    static override now(): number {
      return Real.now() + shift;
    }
  }
  globalThis.Date = Moved as DateConstructor;
}
