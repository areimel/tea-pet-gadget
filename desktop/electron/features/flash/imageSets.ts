// The image set service wired to the real program: its data folder, the downloader, the log and its events.
import { join } from "node:path";
import type { FlashableImageSet } from "../../../shared/firmware/imageSet";
import { downloadBytes } from "../download";
import { withLock } from "../engine/processLock";
import { lockFile } from "../engine/workspace";
import { host } from "../host";
import { log } from "../logger";
import { createImageSetService, type ImageSetService } from "./imageSetService";

let service: ImageSetService | null = null;

export function imageSets(): ImageSetService {
  service ??= createImageSetService({
    root: join(host().userData, "firmware"),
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
