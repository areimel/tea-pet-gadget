// Fetch the STL into a gitignored cache and check its sha256.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const sha256 = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");

export async function loadStl(id: string, url: string, expected: string, cacheDir: string): Promise<Uint8Array> {
  const file = join(cacheDir, `${id}.stl`);
  if (!existsSync(file)) {
    mkdirSync(cacheDir, { recursive: true });
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${id}: download failed (${res.status}) from ${url}`);
    writeFileSync(file, new Uint8Array(await res.arrayBuffer()));
  }
  const bytes = readFileSync(file);
  const got = sha256(bytes);
  if (got !== expected) throw new Error(`${id}: sha256 of ${file} is ${got}, config expects ${expected}. Delete the cache file or update model.yaml.`);
  return bytes;
}
