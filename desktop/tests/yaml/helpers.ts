import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { type KeyPath, getIn } from "../../shared/yaml";

export const repo = resolve(fileURLToPath(new URL("../../..", import.meta.url)));
export const read = (file: string): string => readFileSync(resolve(repo, file), "utf8");

export const FILES = [
  "teas.yaml",
  "pets/sprout/pet.yaml",
  "ui/themes/sprout/theme.yaml",
  "ui/themes/sprout/font.yaml",
  "title-sequence.yaml",
];

/** Line numbers (from 0) that differ; only for edits that keep the line count. */
export function changedLines(a: string, b: string): number[] {
  const x = a.split("\n");
  const y = b.split("\n");
  if (x.length !== y.length) throw new Error(`line count ${x.length} -> ${y.length}`);
  return x.flatMap((line, i) => (line === y[i] ? [] : [i]));
}

export const comments = (text: string): string[] =>
  text.split("\n").flatMap((l) => /(?:^\s*|\s{2,}|[\]}]\s+)(#.*)$/.exec(l)?.[1] ?? []);

/** Every path below the root, parents before children. */
export function paths(text: string, at: KeyPath = []): KeyPath[] {
  const value = getIn(text, at);
  if (typeof value !== "object" || value === null) return [];
  const keys: (string | number)[] = Array.isArray(value) ? value.map((_, i) => i) : Object.keys(value);
  return keys.flatMap((k) => [[...at, k], ...paths(text, [...at, k])]);
}
