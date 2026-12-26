// The app's own content store and build trees: the only engine file here that knows where they are on this computer.
import { join } from "node:path";
import { host } from "../host";
import { ContentStore } from "./contentStore";
import { writeTree } from "./overlayTree";
import { type SourceInfo, readSourceInfo } from "./source";

/** The bundled firmware source: beside the app when packaged, in desktop/resources in development. */
export const sourceDir = (): string => host().sourceDir;

let store: ContentStore | null = null;

export function contentStore(): ContentStore {
  store ??= new ContentStore(sourceDir(), join(host().userData, "content"));
  return store;
}

export const sourceInfo = (): Promise<SourceInfo> => readSourceInfo(sourceDir());

/** Refreshes a build tree from the current content and returns its folder. Its `.pio/` is kept between runs. */
export function prepareTree(kind: "check" | "build"): Promise<string> {
  return writeTree(contentStore(), join(host().userData, "trees", kind), { allPets: kind === "check" });
}

/** A lock file shared with any other program on this data folder (the app and the command line). */
export const lockFile = (name: "work" | "check" | "firmware"): string => join(host().userData, "locks", `${name}.lock`);

/** Resolves when no content is being read or written: await it before quitting. */
export const settleContent = async (): Promise<void> => { await store?.settle(); };
