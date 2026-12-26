import type { ScreenArt, ScreenContext } from "../../src/lib/screen";
import { image, spriteImages } from "./theme";

/** A 2D context that records its calls instead of drawing. */
export function fakeContext() {
  const calls: { op: string; args: unknown[] }[] = [];
  const record =
    (op: string) =>
    (...args: unknown[]) => {
      calls.push({ op, args });
    };
  const ctx = {
    imageSmoothingEnabled: true,
    fillStyle: "",
    drawImage: record("drawImage"),
    fillRect(...args: number[]) {
      calls.push({ op: "fillRect", args: [this.fillStyle, ...args] });
    },
    putImageData: record("putImageData"),
    getImageData: (_x: number, _y: number, width: number, height: number) => ({
      width,
      height,
      data: new Uint8ClampedArray(width * height * 4),
    }),
  };
  return { ctx: ctx as unknown as ScreenContext, calls };
}

export const createCanvas = (width: number, height: number) =>
  ({ width, height, getContext: () => fakeContext().ctx }) as unknown as OffscreenCanvas;

export const fakeArt = (): ScreenArt => ({
  background: image(234, 234),
  sprites: image(160, 448),
  font: image(128, 128),
  noticeFont: image(128, 128),
  themeSprites: spriteImages,
});
