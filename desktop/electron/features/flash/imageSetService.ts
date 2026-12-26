// What the four flash channels and the local build do with image sets. No electron import: everything is injected.
import { createHash } from "node:crypto";
import { join } from "node:path";
import { PART_NAMES, type FlashableImageSet, type ImagePartData, type ImageSource } from "../../../shared/firmware/imageSet";
import { isSuperseded } from "../../../shared/superseded";
import { DownloadError } from "../downloadError";
import { createImageStore, nodeStoreFs, type StoreFs } from "./imageStore";
import { fetchStock, type StockDeps } from "./stock";
import { ImageSetError, describeIndex, verifyParts } from "./verifyImageSet";

export interface ImageSetDeps extends StockDeps {
  root: string;
  fs?: StoreFs;
  now?: () => number;
  onLocalChanged?(set: FlashableImageSet): void;
  /** Runs a save alone among every program on this data folder: a save clears the other folders beside its own. */
  saving?<T>(save: () => Promise<T>): Promise<T>;
  onError?(what: string, error: unknown): void;
}

export interface ImageSetService {
  /** The cached set of that source; null when there is none or it is damaged. No network. */
  imageSet(source: ImageSource): Promise<FlashableImageSet | null>;
  fetchStock(): Promise<FlashableImageSet>;
  registerLocal(dir: string): Promise<FlashableImageSet>;
  readImage(source: ImageSource, id: string): Promise<ImagePartData[]>;
}

export function createImageSetService(deps: ImageSetDeps): ImageSetService {
  const fs = deps.fs ?? nodeStoreFs;
  const store = createImageStore({ root: deps.root, boardId: deps.boardId, fs, now: deps.now });
  let fetching: Promise<FlashableImageSet> | null = null;
  const saving = deps.saving ?? (<T>(save: () => Promise<T>): Promise<T> => save());

  // Raw file system errors carry paths and jargon: only our own sentences leave this module.
  async function plain<T>(what: string, fallback: string, job: () => Promise<T>): Promise<T> {
    try {
      return await job();
    } catch (e) {
      if (e instanceof ImageSetError || e instanceof DownloadError || isSuperseded(e)) throw e;
      deps.onError?.(what, e);
      throw new ImageSetError(fallback);
    }
  }

  return {
    async imageSet(source) {
      try {
        return (await store.load(source))?.set ?? null;
      } catch (e) {
        deps.onError?.(`cached ${source} firmware`, e);
        return null;
      }
    },

    fetchStock() {
      fetching ??= plain("fetch firmware", "Could not save the firmware on this computer.", async () => {
        const { index, verified } = await fetchStock(deps);
        return saving(() => store.install("stock", index, verified));
      }).finally(() => { fetching = null; });
      return fetching;
    },

    registerLocal: (dir) => plain("register local firmware", "Could not read or save the built firmware.", async () => {
      const index = await fs.readFile(join(dir, "index.json"));
      const verified = await verifyParts(describeIndex(index, deps.boardId), (file) => fs.readFile(join(dir, ...file.path.split("/"))));
      const set = await saving(() => store.install("local", index, verified));
      deps.onLocalChanged?.(set);
      return set;
    }),

    readImage: (source, id) => plain("read firmware", "Could not read the saved firmware.", async () => {
      const loaded = await store.load(source);
      if (!loaded || loaded.set.id !== id) throw new ImageSetError("That firmware has been replaced or removed. Choose it again.");
      return PART_NAMES.map((name) => {
        const part = loaded.set.parts.find((p) => p.name === name)!;
        const data = loaded.data.get(name)!;
        return { ...part, data, md5: createHash("md5").update(data).digest("hex") };
      });
    }),
  };
}
