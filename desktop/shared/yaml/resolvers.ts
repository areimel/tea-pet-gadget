import type { ScalarTag } from "yaml";

/** PyYAML's implicit resolvers (yaml/resolver.py), so plain scalars read the same on both sides. */
const NULL = /^(?:~|null|Null|NULL|)$/;
const BOOL = /^(?:yes|Yes|YES|no|No|NO|true|True|TRUE|false|False|FALSE|on|On|ON|off|Off|OFF)$/;
const INT =
  /^(?:[-+]?0b[0-1_]+|[-+]?0[0-7_]+|[-+]?(?:0|[1-9][0-9_]*)|[-+]?0x[0-9a-fA-F_]+|[-+]?[1-9][0-9_]*(?::[0-5]?[0-9])+)$/;
const FLOAT =
  /^(?:[-+]?(?:[0-9][0-9_]*)\.[0-9_]*(?:[eE][-+][0-9]+)?|\.[0-9][0-9_]*(?:[eE][-+][0-9]+)?|[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*|[-+]?\.(?:inf|Inf|INF)|\.(?:nan|NaN|NAN))$/;
const TIMESTAMP =
  /^(?:\d{4}-\d\d-\d\d|\d{4}-\d\d?-\d\d?(?:[Tt]|[ \t]+)\d\d?:\d\d:\d\d(?:\.\d*)?(?:[ \t]*(?:Z|[-+]\d\d?(?::\d\d)?))?)$/;

export const isFloatSource = (source: string): boolean => FLOAT.test(source);

/** True when PyYAML would read this plain text as something other than the same string. */
export function resolvesToNonString(text: string): boolean {
  return [NULL, BOOL, INT, FLOAT, TIMESTAMP, /^(?:<<|=)$/].some((r) => r.test(text));
}

function number(source: string): number {
  let text = source.replace(/_/g, "").toLowerCase();
  const sign = text.startsWith("-") ? -1 : 1;
  if (/^[-+]/.test(text)) text = text.slice(1);
  if (text === ".inf") return sign * Infinity;
  if (text === ".nan") return NaN;
  if (text.includes(":")) return sign * text.split(":").reduce((sum, p) => sum * 60 + Number(p), 0);
  if (/^0[0-7]+$/.test(text)) return sign * parseInt(text, 8);
  return sign * Number(text);
}

const tag = (name: string, test: RegExp, resolve: (s: string) => unknown): ScalarTag => ({
  tag: `tag:yaml.org,2002:${name}`,
  default: true,
  test,
  resolve: (s: string) => resolve(s),
});

export const pyyamlTags: ScalarTag[] = [
  tag("null", NULL, () => null),
  tag("bool", BOOL, (s) => /^(?:yes|true|on)$/i.test(s)),
  tag("int", INT, number),
  tag("float", FLOAT, number),
  tag("timestamp", TIMESTAMP, (s) => new Date(s)),
];
