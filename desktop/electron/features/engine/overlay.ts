// A build tree: the bundled source with the user's items laid over it. `overlayPlan` is pure; `syncTree` makes a
// folder match a plan, touching only what differs so PlatformIO's incremental build stays valid.
import { lstat, readFile, readdir, rm, rmdir } from "node:fs/promises";
import { join } from "node:path";
import { getIn, insertKey, setIn, YamlEditError, type KeyPath } from "../../../shared/yaml";
import { itemOfPath, userRoot } from "./contentRules";
import { BUNDLE_METADATA } from "./source";
import { insideRoot, walkFiles, writeFileAtomic } from "./sourceFs";

export const CONFIG_FILE = "config.yaml";
const KEEP = ".pio";

export interface PlanEntry { path: string; from: "source" | "user" | "derived" }
export interface OverlayOptions {
  activePet: string;
  activeTheme: string;
  /** For checking: keep every pet, so each one is validated. A build holds the active pet only. */
  allPets?: boolean;
}

export function overlayPlan(sourceFiles: readonly string[], userFiles: readonly string[], o: OverlayOptions): PlanEntry[] {
  // A user's item replaces the stock one as a whole, so a stock file the user's copy no longer has is gone.
  const replaced = userFiles.flatMap((p) => {
    const item = itemOfPath(p);
    return item ? [userRoot(item.id)] : [];
  });
  const isReplaced = (p: string) => replaced.some((root) => p === root || p.startsWith(`${root}/`));
  const plan = new Map<string, PlanEntry["from"]>();
  for (const path of sourceFiles) if (!BUNDLE_METADATA.includes(path) && !isReplaced(path)) plan.set(path, "source");
  for (const path of userFiles) {
    if (itemOfPath(path) && !path.startsWith("title/")) plan.set(path, "user");
  }
  if (!o.allPets) {
    for (const path of plan.keys()) if (path.startsWith("pets/") && !path.startsWith(`pets/${o.activePet}/`)) plan.delete(path);
  }
  for (const [needed, what] of [[`pets/${o.activePet}/pet.yaml`, "pet"], [`ui/themes/${o.activeTheme}/theme.yaml`, "theme"], [CONFIG_FILE, "settings file"]] as const) {
    if (!plan.has(needed)) throw new Error(`The chosen ${what} is missing`);
  }
  plan.set(CONFIG_FILE, "derived");
  return [...plan].map(([path, from]) => ({ path, from })).sort((a, b) => a.path.localeCompare(b.path));
}

function put(text: string, path: [string, string], value: unknown): string {
  const [section, key] = path;
  const missing = (at: KeyPath) => {
    try { getIn(text, at); return false; } catch (e) {
      if (e instanceof YamlEditError && e.code === "not-found") return true;
      throw e;
    }
  };
  if (missing([section])) return insertKey(text, [], section, { [key]: value });
  return missing(path) ? insertKey(text, [section], key, value) : setIn(text, path, value);
}

/**
 * The stock config.yaml with updates off (an update would replace the user's content with the official release)
 * and the chosen theme. A user's config.yaml is never used: it can name Python to run.
 */
// Updates off: an official update must not replace the user's content. OTA off: a user's build has no
// secrets.yaml, so it could never be on, and leaving it asked for makes the checker warn about a password.
export const derivedConfig = (stock: string, activeTheme: string): string =>
  put(put(put(stock, ["updates", "enabled"], false), ["ota", "enabled"], false), ["ui", "theme"], activeTheme);

async function pruneEmpty(dir: string, top: boolean): Promise<void> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && !(top && entry.name === KEEP)) await pruneEmpty(join(dir, entry.name), false);
  }
  if (!top && (await readdir(dir)).length === 0) await rmdir(dir);
}

export interface SyncResult { written: string[]; removed: string[] }

/** Makes `destDir` hold exactly the plan, apart from `.pio/`, which is never touched. */
export async function syncTree(plan: readonly PlanEntry[], destDir: string, read: (entry: PlanEntry) => Promise<Uint8Array | string>): Promise<SyncResult> {
  const wanted = new Set(plan.map((e) => e.path));
  if ([...wanted].some((p) => p === KEEP || p.startsWith(`${KEEP}/`))) throw new Error("A build tree cannot hold its own output folder");
  const result: SyncResult = { written: [], removed: [] };
  for (const path of await walkFiles(destDir, [KEEP])) {
    if (wanted.has(path)) continue;
    await rm(insideRoot(destDir, path), { force: true });
    result.removed.push(path);
  }
  await pruneEmpty(destDir, true).catch((e: NodeJS.ErrnoException) => { if (e.code !== "ENOENT") throw e; });
  for (const entry of plan) {
    const target = insideRoot(destDir, entry.path);
    const data = Buffer.from(await read(entry));
    const stat = await lstat(target).catch(() => null);
    if (stat?.isFile() && stat.size === data.byteLength && data.equals(await readFile(target))) continue;
    if (stat && !stat.isFile()) await rm(target, { recursive: true, force: true });
    await writeFileAtomic(target, data);
    result.written.push(entry.path);
  }
  return result;
}
