import type { ScreenContext } from "./draw-text";
import type { Rect } from "./layout";
import { ninePlan } from "./slice";
import type { SpriteSpec } from "./types";

export type SizedImage = HTMLImageElement | ImageBitmap | HTMLCanvasElement | OffscreenCanvas;

/** A nine-slice (or plain) theme sprite filling `target`: each planned piece is tiled across
 *  its destination and cropped at the piece's edge. */
export function drawSprite(
  ctx: ScreenContext,
  image: SizedImage,
  sprite: SpriteSpec,
  target: Rect,
  spriteScale: number,
  scale: number,
) {
  const source = { width: image.width, height: image.height, slice: sprite.slice };
  for (const { src, dst } of ninePlan(source, target, spriteScale)) {
    const tw = src.w * spriteScale, th = src.h * spriteScale;
    for (let y = dst.y; y < dst.y + dst.h; y += th)
      for (let x = dst.x; x < dst.x + dst.w; x += tw) {
        const w = Math.min(tw, dst.x + dst.w - x), h = Math.min(th, dst.y + dst.h - y);
        ctx.drawImage(image, src.x, src.y, w / spriteScale, h / spriteScale, x * scale, y * scale, w * scale, h * scale);
      }
  }
}

/** Stands in for a QR code: a white box with a black edge. */
export function drawQrPlaceholder(ctx: ScreenContext, r: Rect, scale: number) {
  const fill = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(x * scale, y * scale, w * scale, h * scale);
  };
  fill("#000000", r.x, r.y, r.w, r.h);
  fill("#ffffff", r.x + 1, r.y + 1, Math.max(0, r.w - 2), Math.max(0, r.h - 2));
}
