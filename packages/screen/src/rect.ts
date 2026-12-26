import { petRect, textBoxX, textWidth, type Rect } from "./layout";
import type { RenderSpec } from "./types";

/** Theme sprite name to its image size. A ScreenArt's `themeSprites` fits. */
export type SpriteSizes = Readonly<Record<string, { readonly width: number; readonly height: number }>>;

/** The canvas rectangle element `index` owns, at rest (no pet motion): for drawing, hit
 *  testing and selection outlines. Text: the reserved width, outline margin included.
 *  Null for a missing index, or a sprite whose image size is not in `sizes`. */
export function elementRect(spec: RenderSpec, index: number, sizes: SpriteSizes = {}): Rect | null {
  const el = spec.elements[index];
  if (!el) return null;
  switch (el.type) {
    case "text": {
      const { scale, outline } = el.style;
      const m = outline ? scale : 0;
      return {
        x: textBoxX(el, spec.font) - m,
        y: el.at[1] - m,
        w: textWidth(el.chars, scale, spec.font) + 2 * m,
        h: spec.font.cell[1] * scale + 2 * m,
      };
    }
    case "pet":
      return petRect(el, spec.pet);
    case "sprite": {
      const size = sizes[el.sprite];
      return size ? { x: el.at[0], y: el.at[1], w: size.width * el.scale, h: size.height * el.scale } : null;
    }
    case "button":
      return { x: el.at[0], y: el.at[1], w: el.size[0], h: el.size[1] };
    case "qr":
      return { x: el.at[0], y: el.at[1], w: el.size, h: el.size };
  }
}
