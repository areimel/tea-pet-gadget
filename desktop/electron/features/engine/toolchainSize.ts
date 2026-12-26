// Disk questions about the toolchain folder.
import { lstat, readdir, statfs } from "node:fs/promises";
import { join } from "node:path";

/** Bytes of every file under `dir` (links not followed), or null when there is no such folder. `signal` ends a long walk early with an error. */
export async function folderBytes(dir: string, signal?: AbortSignal): Promise<number | null> {
  const root = await lstat(dir).catch(() => null);
  if (!root) return null;
  let total = 0;
  const pending = [dir];
  for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
    signal?.throwIfAborted();
    for (const entry of await readdir(next, { withFileTypes: true }).catch(() => [])) {
      const path = join(next, entry.name);
      if (entry.isDirectory()) pending.push(path);
      else total += (await lstat(path).catch(() => null))?.size ?? 0;
    }
  }
  return total;
}

export async function freeBytes(dir: string): Promise<number> {
  const s = await statfs(dir);
  return s.bavail * s.bsize;
}
