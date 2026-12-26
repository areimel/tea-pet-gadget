// The image set service wired to the real program: its data folder, the downloader, the log and its events.
import { join } from "node:path";
import type { FlashableImageSet } from "../../../shared/firmware/imageSet";
import { downloadBytes } from "../download";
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
  });
  return service;
}

/** For the local build: `dir` holds index.json and parts as scripts/package_firmware.py writes them. */
export const registerLocalImageSet = (dir: string): Promise<FlashableImageSet> => imageSets().registerLocal(dir);
