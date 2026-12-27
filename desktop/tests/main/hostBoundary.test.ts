// The command line runs without Electron, where require("electron") throws: nothing it loads may import it.
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { resolveImport } from "../helpers/resolveImport";

const root = resolve(__dirname, "../..");

const roots = [
  ...["host", "logger", "download", "net"].map((n) => `electron/features/${n}.ts`),
  ...["jsonStore", "settingsStore"].map((n) => `electron/store/${n}.ts`),
  ...readdirSync(join(root, "electron/features/engine")).filter((n) => n.endsWith(".ts")).map((n) => `electron/features/engine/${n}`),
  ...["imageSets", "imageSetService", "imageStore", "stock", "verifyImageSet", "serialPortsCore"].map((n) => `electron/features/flash/${n}.ts`),
];

/** What a file loads when it runs: `import type` and `export type` are erased, so they are left out. */
function specifiers(source: string): string[] {
  const code = source.replace(/^\s*(import|export)\s+type\s[^;]*?from\s*"[^"]+";/gm, "").replace(/\/\/.*$/gm, "");
  const found = code.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)"([^"]+)"/g);
  return [...found].map((m) => m[1]);
}

/** The chain of files from `entry` to the first one that imports electron, or null. */
function chainToElectron(entry: string, seen: Set<string>): string[] | null {
  if (seen.has(entry)) return null;
  seen.add(entry);
  for (const specifier of specifiers(readFileSync(entry, "utf8"))) {
    if (specifier === "electron" || specifier.startsWith("electron/")) return [relative(root, entry)];
    const next = resolveImport(entry, specifier);
    if (!next) continue;
    const chain = chainToElectron(next, seen);
    if (chain) return [relative(root, entry), ...chain];
  }
  return null;
}

describe("the Electron boundary", () => {
  it("sees an Electron import", () => {
    expect(chainToElectron(join(root, "electron/electronHost.ts"), new Set())).not.toBeNull();
  });

  it.each(roots)("%s does not reach electron", (file) => {
    expect(chainToElectron(join(root, file), new Set())).toBeNull();
  });
});
