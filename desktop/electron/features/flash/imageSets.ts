// The image set service wired to the real app: userData, the downloader, the log and the page.
import { app } from "electron";
import { join } from "node:path";
import type { FlashableImageSet } from "../../../shared/firmware/imageSet";
import { emit } from "../../ipc/handle";
import { downloadBytes } from "../download";
import { log } from "../logger";
import { createImageSetService, type ImageSetService } from "./imageSetService";

let service: ImageSetService | null = null;

export function imageSets(): ImageSetService {
  service ??= createImageSetService({
    root: join(app.getPath("userData"), "firmware"),
    boardId: __PROJECT__.board.id,
    updatesUrl: __PROJECT__.updatesUrl,
    download: downloadBytes,
    onProgress: (progress) => emit("flash:stock-progress", progress),
    onLocalChanged: (set) => emit("flash:image-set-changed", set),
    onError: (what, error) => log.warn("flash", what, error),
  });
  return service;
}

/** For the local build: `dir` holds index.json and parts as scripts/package_firmware.py writes them. */
export const registerLocalImageSet = (dir: string): Promise<FlashableImageSet> => imageSets().registerLocal(dir);
