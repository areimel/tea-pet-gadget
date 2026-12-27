// How the boundary tests follow an import to a file in the repository.
import { existsSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve, join } from "node:path";

/**
 * The file `specifier` names from `from`: a relative path, or one of the repository's own packages
 * (`@tea-pet/*`, which are bundled into the app). null for any other package; throws when it cannot resolve.
 */
export function resolveImport(from: string, specifier: string): string | null {
  if (specifier.startsWith("@tea-pet/")) return createRequire(from).resolve(specifier);
  if (!specifier.startsWith(".")) return null;
  const base = resolve(dirname(from), specifier);
  const tries = [base, `${base}.ts`, `${base}.mjs`, join(base, "index.ts")];
  const found = tries.find((p) => existsSync(p) && statSync(p).isFile());
  if (!found) throw new Error(`${from}: cannot resolve ${specifier}`);
  return found;
}
