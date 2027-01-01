import type { FlashableImageSet, ImagePartData, ImageSource } from "../firmware/imageSet";
import { event, invoke } from "./define";

export type PortOutcome = "none" | "one" | "several";
export interface StockProgress { received: number; total: number }

export const flashIpc = {
  "flash:image-set": invoke<[ImageSource], FlashableImageSet | null>(),   // cached stock set or last local build; no network
  "flash:fetch-stock": invoke<[], FlashableImageSet>(),                   // download, verify, cache
  "flash:read-image": invoke<[source: ImageSource, id: string], ImagePartData[]>(), // re-verified on read
  "flash:forget-install": invoke<[], void>(),                             // an install is about to write to the device
  "flash:record-install": invoke<[source: ImageSource, id: string], void>(), // after a successful install of that set
  "flash:port-outcome": invoke<[], PortOutcome>(),                        // why requestPort found nothing
  "flash:stock-progress": event<StockProgress>(),
  "flash:image-set-changed": event<FlashableImageSet>(),
} as const;
