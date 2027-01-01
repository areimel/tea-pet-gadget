/** The teas as the virtual gadget runs them: what the firmware's TeaDef holds. */
import type { Tea } from "../edits/teas";

export interface GadgetTea {
  name: string;
  tempC: number;
  /** Seconds, in order; never empty. */
  steeps: readonly number[];
}

const isCount = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x > 0;

/**
 * The teas the gadget can run, from `readTeas(parsed teas.yaml)`. A half-typed tea is left out:
 * the build would refuse it, so no device ever holds it. No limits here.
 */
export function gadgetTeas(teas: readonly Tea[] | null): GadgetTea[] {
  return (teas ?? []).flatMap((t) =>
    t.readable && t.name && isCount(t.temp) && t.steeps?.length && t.steeps.every(isCount)
      ? [{ name: t.name, tempC: t.temp, steeps: t.steeps as number[] }]
      : []);
}
