import { isScalar } from "yaml";
import { isFloatSource, resolvesToNonString } from "./resolvers";

const CONTROL = /[\x00-\x1f\x7f-\x9f\u2028\u2029\ufeff]/;

function plainSafe(text: string, inFlow: boolean): boolean {
  if (text === "" || text !== text.trim() || CONTROL.test(text)) return false;
  if (resolvesToNonString(text) || /^[yYnN]$/.test(text)) return false;
  // Number-like text PyYAML keeps as a string (1e3, 08) is still quoted, for other readers.
  if (/^[-+]?\.?\d[\d_.:a-fA-FoOxX+-]*$/.test(text)) return false;
  if (/^[-?:,[\]{}#&*!|>'"%@`]/.test(text) || /^(?:---|\.\.\.)/.test(text)) return false;
  if (text.includes("#") || /:(?:\s|$)/.test(text)) return false;
  return !(inFlow && /[,?:[\]{}]/.test(text));
}

const doubleQuoted = (text: string): string =>
  JSON.stringify(text).replace(
    new RegExp(CONTROL.source, "g"),
    (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );

function formatNumber(value: number, keepFloat: boolean): string {
  if (Number.isNaN(value)) return ".nan";
  if (!Number.isFinite(value)) return value > 0 ? ".inf" : "-.inf";
  const text = String(value);
  // PyYAML needs a dot in exponent notation.
  if (text.includes("e")) return text.includes(".") ? text : text.replace("e", ".0e");
  return keepFloat && !text.includes(".") ? `${text}.0` : text;
}

/** `template` is the node being replaced, or a sibling: its quoting and number style are kept. */
export function formatScalar(value: unknown, inFlow: boolean, template?: unknown): string {
  const scalar = isScalar(template) ? template : undefined;
  if (value === null) return "null";
  if (typeof value === "boolean") return String(value);
  if (typeof value === "number")
    return formatNumber(value, scalar?.type === "PLAIN" && isFloatSource(scalar.source ?? ""));
  const text = String(value);
  if (scalar?.type === "QUOTE_SINGLE" && !CONTROL.test(text)) return `'${text.replace(/'/g, "''")}'`;
  if (scalar?.type === "QUOTE_DOUBLE") return doubleQuoted(text);
  return plainSafe(text, inFlow) ? text : doubleQuoted(text);
}
