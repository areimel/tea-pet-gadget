/** Small helpers for `heal()` functions: each takes `unknown` and returns a valid value. */

export const isObject = (x: unknown): x is Record<string, unknown> =>
  typeof x === "object" && x !== null && !Array.isArray(x);
