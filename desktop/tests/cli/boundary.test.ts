// The command line runs in Node mode, where require("electron") throws: nothing it loads may import it.
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../..");

/** Every file and package cli/main.ts loads when it runs, lazy imports included; type imports are erased. */
function graph(entry: string): { files: Set<string>; packages: Map<string, string> } {
  const files = new Set<string>();
  const packages = new Map<string, string>();
  const walk = (file: string): void => {
    if (files.has(file)) return;
    files.add(file);
    const code = readFileSync(file, "utf8")
      .replace(/^\s*(import|export)\s+type\s[^;]*?from\s*"[^"]+";/gm, "").replace(/\/\/.*$/gm, "")
      .replace(/\bimport\("[^"]+"\)\./g, ""); // import("x").Type
    for (const [, specifier] of code.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)"([^"]+)"/g)) {
      if (!specifier.startsWith(".")) { packages.set(specifier, relative(root, file)); continue; }
      const base = resolve(dirname(file), specifier);
      const next = [base, `${base}.ts`, `${base}.mjs`, join(base, "index.ts")].find((p) => existsSync(p) && statSync(p).isFile());
      if (!next) throw new Error(`${relative(root, file)}: cannot resolve ${specifier}`);
      walk(next);
    }
  };
  walk(entry);
  return { files, packages };
}

describe("the command line's imports", () => {
  const { files, packages } = graph(join(root, "cli/main.ts"));

  it("follows the lazy command files", () => {
    expect([...files]).toContain(join(root, "cli/commands/overview.ts"));
  });

  it("never reaches electron", () => {
    const found = [...packages].filter(([name]) => name === "electron" || name.startsWith("electron/"));
    expect(found).toEqual([]);
  });

  it("never reaches the page", () => {
    expect([...files].filter((f) => relative(root, f).startsWith("renderer"))).toEqual([]);
  });
});
