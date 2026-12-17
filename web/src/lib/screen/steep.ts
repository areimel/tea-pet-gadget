import { formatSteep, steepLabel, STEEPING_STATUS } from "../deviceText";

/** Where a looping demo of a tea's steeps is after `ticks` whole seconds. */
export interface SteepView {
  steepIndex: number;
  secondsLeft: number;
  /** "STEEP 2/6" */
  label: string;
  /** "0:15" */
  time: string;
}

/**
 * The steeping screen counts each steep down to 0:00, shows 0:00 for one tick,
 * then starts the next steep, wrapping to the first after the last. So steep i
 * lasts steeps[i] + 1 ticks. Pure; the caller owns the clock.
 */
export function steepAt(steeps: readonly number[], ticks: number): SteepView {
  const period = steeps.reduce((sum, s) => sum + s + 1, 0);
  let rest = ((Math.floor(ticks) % period) + period) % period;
  let steepIndex = 0;
  while (rest > steeps[steepIndex]) rest -= steeps[steepIndex++] + 1;
  const secondsLeft = steeps[steepIndex] - rest;
  return {
    steepIndex,
    secondsLeft,
    label: steepLabel(steepIndex, steeps.length),
    time: formatSteep(secondsLeft),
  };
}

/** The theme's value slots for the steeping screen at `ticks`. */
export function steepSlots(steeps: readonly number[], ticks: number): Record<string, string> {
  const v = steepAt(steeps, ticks);
  return { steep: v.label, time_left: v.time, status: STEEPING_STATUS };
}
