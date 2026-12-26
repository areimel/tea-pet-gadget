/** Shape checks for parsed YAML. Errors read "<file>: <message>". The Python build is
 *  the validator; these only check what drawing needs. */
export type Obj = Readonly<Record<string, unknown>>;

export function fail(file: string, message: string): never {
  throw new Error(`${file}: ${message}`);
}

export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

/** `v` as a mapping, or an empty one. */
export const obj = (v: unknown): Obj => (isObj(v) ? v : {});

export const isCount = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v > 0;

export const num = (v: unknown, where: string, file: string): number =>
  typeof v === "number" && Number.isFinite(v) ? v : fail(file, `${where}: not a number`);

export const str = (v: unknown, where: string, file: string): string =>
  typeof v === "string" ? v : fail(file, `${where}: not a string`);

export function point(v: unknown, where: string, file: string): [number, number] {
  if (Array.isArray(v) && v.length === 2) return [num(v[0], where, file), num(v[1], where, file)];
  return fail(file, `${where}: bad point`);
}
