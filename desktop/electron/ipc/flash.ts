import type { ImageSource } from "../../shared/firmware/imageSet";
import { handle } from "./handle";
import { notBuilt } from "./notBuilt";
import { v } from "./validate";

const source = v.oneOf<ImageSource>(["stock", "local"]);
const imageId = v.string({ pattern: /^[0-9a-f]{64}$/ });   // FlashableImageSet.id: sha256 of firmware.bin

export function register(): void {
  handle("flash:image-set", v.args(source), notBuilt("flash:image-set"));
  handle("flash:fetch-stock", v.none, notBuilt("flash:fetch-stock"));
  handle("flash:read-image", v.args(source, imageId), notBuilt("flash:read-image"));
  handle("flash:port-outcome", v.none, notBuilt("flash:port-outcome"));
}
