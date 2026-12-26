// The image set service wired to the real program: its data folder, the downloader, the log and its events.
import { join } from "node:path";
import type { FlashableImageSet, ImageSource } from "../../../shared/firmware/imageSet";
import { downloadBytes } from "../download";
import { withLock } from "../engine/processLock";
import { lockFile } from "../engine/workspace";
import { host } from "../host";
import { log } from "../logger";
import { createImageSetService, type ImageSetService } from "./imageSetService";
import { setFolder } from "./imageStore";

let service: ImageSetService | null = null;
const root = (): string => join(host().userData, "firmware");

/** The folder that holds a saved set's parts. */
export const imageSetFolder = (source: ImageSource, id: string): string => setFolder(root(), source, id);

export function imageSets(): ImageSetService {
  service ??= createImageSetService({
    root: root(),
    boardId: __PROJECT__.board.id,
    updatesUrl: __PROJECT__.updatesUrl,
    download: downloadBytes,
    onProgress: (progress) => host().emit("flash:stock-progress", progress),
    onLocalChanged: (set) => host().emit("flash:image-set-changed", set),
    onError: (what, error) => log.warn("flash", what, error),
    saving: (save) => withLock(lockFile("firmware"), save, { waitMs: 30_000, what: "saving firmware" }),
  });
  return service;
}

/** For the local build: `dir` holds index.json and parts as scripts/package_firmware.py writes them. */
export const registerLocalImageSet = (dir: string): Promise<FlashableImageSet> => imageSets().registerLocal(dir);
