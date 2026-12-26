import { YamlEditError } from "./errors";

/** Map keys are strings, sequence indexes numbers. */
export type KeyPath = (string | number)[];

/** The validators' notation: `a[2].name`, `a.b.c[3]`. The root is "". */
export function formatKeyPath(path: KeyPath): string {
  return path.reduce<string>((out, part) => {
    if (typeof part === "number") return `${out}[${part}]`;
    return out ? `${out}.${part}` : part;
  }, "");
}

export function parseKeyPath(source: string): KeyPath {
  const path: KeyPath = [];
  const token = /\[(\d+)\]|(\.?)([^.[\]]+)/y;
  while (token.lastIndex < source.length) {
    const at = token.lastIndex;
    const found = token.exec(source);
    // A name needs a dot before it, except at the very start.
    const bad = !found || (found[3] !== undefined && (found[2] === ".") === (at === 0));
    if (bad) throw new YamlEditError("invalid", `not a key path: ${JSON.stringify(source)}`);
    path.push(found[1] !== undefined ? Number(found[1]) : (found[3] as string));
  }
  return path;
}
