// Small file helpers shared by the source bundle, the content store and the build trees (no electron import).
import { createHash, randomBytes } from "node:crypto";
import { mkdir, readdir, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";

export const sha256 = (data: Uint8Array | string): string => createHash("sha256").update(data).digest("hex");

/** `root` joined with a relative path; throws unless the result is strictly inside `root`. */
export function insideRoot(root: string, rel: string): string {
  const base = resolve(root);
  const full = resolve(base, rel);
  if (!full.startsWith(base.endsWith(sep) ? base : base + sep)) throw new Error("That file is outside the app's folder");
  return full;
}

/** Every non-folder below `root` as a "/"-separated relative path, sorted. `skip` names top-level entries. */
export async function walkFiles(root: string, skip: readonly string[] = []): Promise<string[]> {
  const out: string[] = [];
  const visit = async (rel: string): Promise<void> => {
    const entries = await readdir(join(root, rel), { withFileTypes: true }).catch((e: NodeJS.ErrnoException) => {
      if (e.code === "ENOENT") return [];
      throw e;
    });
    for (const entry of entries) {
      if (rel === "" && skip.includes(entry.name)) continue;
      const child = rel === "" ? entry.name : `${rel}/${entry.name}`;
      if (entry.isDirectory()) await visit(child);
      else out.push(child);
    }
  };
  await visit("");
  return out.sort();
}

/** Temp file beside the target, then rename, so a crash never leaves half a file. Creates the folder. */
export async function writeFileAtomic(path: string, data: Uint8Array | string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const tmp = `${path}.${randomBytes(4).toString("hex")}.tmp`;
  try {
    await writeFile(tmp, data, { flag: "wx" });
    await rename(tmp, path);
  } catch (e) {
    await rm(tmp, { force: true });
    throw e;
  }
}
