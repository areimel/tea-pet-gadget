import type { ImageSource } from "../../shared/firmware/imageSet";
import { imageSets } from "../features/flash/imageSets";
import { lastPortOutcome } from "../features/flash/serialPorts";
import { handle } from "./handle";
import { v } from "./validate";

const source = v.oneOf<ImageSource>(["stock", "local"]);
const imageId = v.string({ pattern: /^[0-9a-f]{64}$/ });   // FlashableImageSet.id: sha256 of firmware.bin

export function register(): void {
  handle("flash:image-set", v.args(source), (from) => imageSets().imageSet(from));
  handle("flash:fetch-stock", v.none, () => imageSets().fetchStock());
  handle("flash:read-image", v.args(source, imageId), (from, id) => imageSets().readImage(from, id));
  handle("flash:port-outcome", v.none, lastPortOutcome);
}
