import { layoutText } from "./layout";
import type { FontSpec, TextElementSpec } from "./types";

export type ScreenContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type Surface = HTMLCanvasElement | OffscreenCanvas;
export type FontSheet = ImageBitmap | HTMLImageElement;
export type MakeCanvas = (w: number, h: number) => Surface;

export const defaultCanvas: MakeCanvas = (w, h) => {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Whether the RGBA pixel at byte offset `i` is font ink (`ink` as [r, g, b]). */
const isInk = (d: Uint8ClampedArray, i: number, ink: number[]) =>
  (d[i + 3] ?? 0) > 0 && d[i] === ink[0] && d[i + 1] === ink[1] && d[i + 2] === ink[2];

const context = (surface: Surface) => surface.getContext("2d") as ScreenContext;

/** The font sheet's pixels, to ask which are ink. */
function sheetPixels(sheet: FontSheet, make: MakeCanvas): ImageData {
  const ctx = context(make(sheet.width, sheet.height));
  ctx.drawImage(sheet, 0, 0);
  return ctx.getImageData(0, 0, sheet.width, sheet.height);
}

/** The font sheet with ink pixels recoloured and everything else transparent. */
function tint(sheet: FontSheet, ink: string, color: string, make: MakeCanvas): Surface {
  const canvas = make(sheet.width, sheet.height);
  const image = sheetPixels(sheet, make);
  const inkRgb = rgb(ink);
  const [r = 0, g = 0, b = 0] = rgb(color);
  const d = image.data;
  for (let i = 0; i < d.length; i += 4) {
    const on = isInk(d, i, inkRgb);
    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;
    d[i + 3] = on ? 255 : 0;
  }
  context(canvas).putImageData(image, 0, 0);
  return canvas;
}

/** Whether glyph pixel (x, y) of the sheet is ink, reading the sheet once. */
export function sheetInk(sheet: FontSheet, ink: string, make: MakeCanvas): (x: number, y: number) => boolean {
  let pixels: ImageData | null = null;
  const inkRgb = rgb(ink);
  return (x, y) => {
    pixels ??= sheetPixels(sheet, make);
    return isInk(pixels.data, (y * pixels.width + x) * 4, inkRgb);
  };
}

/** Draws a text element: its outline (eight offsets), then its fill. */
export function textPainter(ctx: ScreenContext, scale: number, make: MakeCanvas) {
  const tints = new Map<FontSheet, Map<string, Surface>>();
  const atlas = (sheet: FontSheet, ink: string, color: string) => {
    let byColor = tints.get(sheet);
    if (!byColor) tints.set(sheet, (byColor = new Map()));
    let surface = byColor.get(color);
    if (!surface) byColor.set(color, (surface = tint(sheet, ink, color, make)));
    return surface;
  };
  return (el: TextElementSpec, value: string, font: FontSpec, sheet: FontSheet) => {
    const size = el.style.scale;
    const glyphs = layoutText(el, value, font);
    const pass = (dx: number, dy: number, color: string) => {
      const source = atlas(sheet, font.ink, color);
      for (const g of glyphs) {
        const s = g.source;
        ctx.drawImage(source, s.x, s.y, s.w, s.h, (g.x + dx) * scale, (el.at[1] + dy) * scale, s.w * size * scale, s.h * size * scale);
      }
    };
    const { color, outline } = el.style;
    if (outline)
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) if (dx || dy) pass(dx * size, dy * size, outline);
    pass(0, 0, color);
  };
}
