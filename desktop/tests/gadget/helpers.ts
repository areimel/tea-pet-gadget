import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { firmwareDir } from "../../scripts/lib/repoPaths.mjs";
import { newGadget, pressA, tick, type GadgetState, type GadgetTea } from "../../shared/gadget";

export const T = __PROJECT__.timing;
export const teas: GadgetTea[] = [
  { name: "Oolong", tempC: 95, steeps: [20, 8, 30] },
  { name: "Quick", tempC: 80, steeps: [5, 10] },
];
export const start = (): GadgetState => newGadget(0);

/** A single click at `at`, then the double-click time passes. */
export const clickA = (s: GadgetState, at: number): GadgetState => tick(pressA(s, teas, at), teas, at + T.doubleClickMs);

export const firmware = (path: string): string => readFileSync(resolve(firmwareDir, path), "utf8").replace(/\r\n/g, "\n");

/** The body of a function, from its signature to the closing brace in the first column. */
export function body(source: string, signature: string): string {
  const from = source.indexOf(signature);
  if (from < 0) throw new Error(`not found in the C++: ${signature}`);
  return source.slice(from, source.indexOf("\n}", from));
}

/** "SteepDone" to "steep_done". */
export const snake = (name: string): string => name.replace(/(?<=[a-z])(?=[A-Z])/g, "_").toLowerCase();
