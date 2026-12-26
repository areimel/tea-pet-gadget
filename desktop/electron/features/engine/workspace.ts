// The app's own content store and build trees: the only engine file here that knows where they are on this computer.
import { app } from "electron";
import { join } from "node:path";
import { ContentStore } from "./contentStore";
import { writeTree } from "./overlayTree";
import { type SourceInfo, readSourceInfo } from "./source";

/** The bundled firmware source: beside the app when packaged, in desktop/resources in development. */
export const sourceDir = (): string =>
  app.isPackaged ? join(process.resourcesPath, "source") : join(app.getAppPath(), "resources", "source");

let store: ContentStore | null = null;

export function contentStore(): ContentStore {
  store ??= new ContentStore(sourceDir(), join(app.getPath("userData"), "content"));
  return store;
}

export const sourceInfo = (): Promise<SourceInfo> => readSourceInfo(sourceDir());

/** Refreshes a build tree from the current content and returns its folder. Its `.pio/` is kept between runs. */
export function prepareTree(kind: "check" | "build"): Promise<string> {
  return writeTree(contentStore(), join(app.getPath("userData"), "trees", kind), { allPets: kind === "check" });
}

/** Resolves when no content is being read or written: await it before quitting. */
export const settleContent = async (): Promise<void> => { await store?.settle(); };
