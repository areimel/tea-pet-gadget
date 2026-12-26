import { sheetInk, type FontSheet, type MakeCanvas, type ScreenContext } from "./draw-text";
import { ArcPixel, arcSample, glyphSource } from "./layout";
import type { KeyLabelSpec, RenderSpec } from "./types";

/** Draws the labels bent along the rim beside the buttons. */
export function labelPainter(ctx: ScreenContext, scale: number, spec: RenderSpec, sheet: FontSheet, make: MakeCanvas) {
  const ink = sheetInk(sheet, spec.font.ink, make);
  // Ink of glyph `ch` at (x, y) in its cell.
  const inkAt = (ch: string, x: number, y: number) => {
    const g = glyphSource(spec.font, ch);
    return g !== null && ink(g.x + x, g.y + y);
  };

  // Flat list of (x, y, pixel kind) for one label; the text hardly changes, so each is sampled once.
  const cache = new Map<string, Int32Array>();
  const labelPixels = (key: KeyLabelSpec, text: string) => {
    const id = `${key.angle}|${key.style.outline !== null}|${text}`;
    let px = cache.get(id);
    if (px) return px;
    const { radius } = spec.layout.buttons;
    const arc = { font: spec.font, text, angle: (key.angle * Math.PI) / 180, radius, size: spec.size,
      outline: key.style.outline !== null, inkAt };
    const found: number[] = [];
    const lo = (radius - 2) ** 2, hi = (radius + spec.font.cell[1] + 2) ** 2, c = spec.size / 2;
    for (let y = 0; y < spec.size; y++)
      for (let x = 0; x < spec.size; x++) {
        const r2 = (x + 0.5 - c) ** 2 + (y + 0.5 - c) ** 2;
        if (r2 < lo || r2 > hi) continue;
        const kind = arcSample(arc, x, y);
        if (kind !== ArcPixel.None) found.push(x, y, kind);
      }
    px = Int32Array.from(found);
    cache.set(id, px);
    return px;
  };

  return (key: KeyLabelSpec, text: string) => {
    if (!text) return;
    const px = labelPixels(key, text);
    for (let i = 0; i < px.length; i += 3) {
      ctx.fillStyle = px[i + 2] === ArcPixel.Ink ? key.style.color : (key.style.outline ?? key.style.color);
      ctx.fillRect((px[i] ?? 0) * scale, (px[i + 1] ?? 0) * scale, scale, scale);
    }
  };
}
