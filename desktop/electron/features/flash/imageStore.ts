// The cache: <root>/<source>/<set id>/ holds index.json, meta.json and the four parts, flat. A set is written
// to a dot-named folder and renamed into place; only the newest is kept. The file system is injected.
import { randomUUID } from "node:crypto";
import * as nodeFs from "node:fs/promises";
import { join } from "node:path";
import type { FlashableImageSet, ImageSource, PartName } from "../../../shared/firmware/imageSet";
import { describeIndex, verifyParts, type VerifiedSet } from "./verifyImageSet";

export interface StoreFs {
  readFile(path: string): Promise<Uint8Array>;
  writeFile(path: string, data: Uint8Array): Promise<void>;
  mkdir(path: string): Promise<void>;
  readdir(path: string): Promise<string[]>;
  rename(from: string, to: string): Promise<void>;
  remove(path: string): Promise<void>;            // recursive; a missing path is fine
}

export const nodeStoreFs: StoreFs = {
  readFile: (path) => nodeFs.readFile(path),
  writeFile: (path, data) => nodeFs.writeFile(path, data),
  mkdir: async (path) => { await nodeFs.mkdir(path, { recursive: true }); },
  readdir: (path) => nodeFs.readdir(path),
  rename: (from, to) => nodeFs.rename(from, to),
  remove: (path) => nodeFs.rm(path, { recursive: true, force: true }),
};

export interface LoadedSet { set: FlashableImageSet; data: Map<PartName, Uint8Array> }

export interface ImageStore {
  install(source: ImageSource, index: Uint8Array, verified: VerifiedSet): Promise<FlashableImageSet>;
  /** The newest cached set, re-verified; null when there is none. Throws when it is damaged. */
  load(source: ImageSource): Promise<LoadedSet | null>;
}

/** Where a saved set's files are: <root>/<source>/<set id>. */
export const setFolder = (root: string, source: ImageSource, id: string): string => join(root, source, id);

export function createImageStore(o: { root: string; boardId: string; fs?: StoreFs; now?: () => number }): ImageStore {
  const fs = o.fs ?? nodeStoreFs;
  const now = o.now ?? Date.now;
  let queue: Promise<unknown> = Promise.resolve();
  // One at a time: a read never sees a set being swapped out.
  const inTurn = <T>(job: () => Promise<T>): Promise<T> => {
    const result = queue.then(job, job);
    queue = result.catch(() => undefined);
    return result;
  };
  const json = (value: unknown): Uint8Array => new TextEncoder().encode(JSON.stringify(value));
  const names = async (dir: string): Promise<string[]> => fs.readdir(dir).catch((e: unknown) => {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  });

  async function createdAt(dir: string): Promise<number> {
    try {
      const meta = JSON.parse(new TextDecoder().decode(await fs.readFile(join(dir, "meta.json")))) as { createdAt?: unknown };
      return typeof meta.createdAt === "number" ? meta.createdAt : 0;
    } catch {
      return 0;
    }
  }

  async function install(source: ImageSource, index: Uint8Array, { set, data }: VerifiedSet): Promise<FlashableImageSet> {
    const base = join(o.root, source);
    const temp = join(base, `.new-${randomUUID()}`);
    const target = setFolder(o.root, source, set.id);
    const old = join(base, `.old-${randomUUID()}`);
    const at = now();
    try {
      await fs.mkdir(temp);
      await fs.writeFile(join(temp, "index.json"), index);
      await fs.writeFile(join(temp, "meta.json"), json({ createdAt: at }));
      for (const [name, bytes] of data) await fs.writeFile(join(temp, name), bytes);
      const replacing = (await names(base)).includes(set.id);
      if (replacing) await fs.rename(target, old);
      try {
        await fs.rename(temp, target);
      } catch (e) {
        if (replacing) await fs.rename(old, target);
        throw e;
      }
    } catch (e) {
      await fs.remove(temp).catch(() => undefined);
      throw e;
    }
    for (const name of await names(base)) if (name !== set.id) await fs.remove(join(base, name)).catch(() => undefined);
    return { ...set, source, createdAt: at };
  }

  async function load(source: ImageSource): Promise<LoadedSet | null> {
    const base = join(o.root, source);
    let newest: { dir: string; at: number } | null = null;
    for (const name of await names(base)) {
      if (name.startsWith(".")) continue;
      const at = await createdAt(join(base, name));
      if (!newest || at > newest.at) newest = { dir: join(base, name), at };
    }
    if (!newest) return null;
    const { dir, at } = newest;
    const index = await fs.readFile(join(dir, "index.json"));
    const { set, data } = await verifyParts(describeIndex(index, o.boardId), (file) => fs.readFile(join(dir, file.name)));
    return { set: { ...set, source, createdAt: at }, data };
  }

  return {
    install: (source, index, verified) => inTurn(() => install(source, index, verified)),
    load: (source) => inTurn(() => load(source)),
  };
}
