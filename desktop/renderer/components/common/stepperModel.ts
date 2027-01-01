/** The arithmetic of Stepper. No limits: any number can be stepped from, and to. */

/** A plain decimal number, or null. The default `parse` of Stepper. */
export function parseNumber(text: string): number | null {
  const t = text.trim();
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

const decimals = (n: number) => /\.(\d+)/.exec(String(n))?.[1]?.length ?? 0;

export interface StepOptions {
  parse?(text: string): number | null;
  format?(value: number): string;
}

/** The text after adding `delta`, or null when `text` is not a number. */
export function stepText(text: string, delta: number, { parse = parseNumber, format = String }: StepOptions = {}): string | null {
  const n = parse(text);
  if (n === null) return null;
  // Round to the finer of the two, so 0.1 + 0.2 reads 0.3.
  const places = Math.max(decimals(n), decimals(delta));
  return format(Number((n + delta).toFixed(Math.min(places, 20))));
}
