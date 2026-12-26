import type { FontSpec, PetElementSpec, PetSpec, TextElementSpec } from "./types";

/** Pure layout, the same arithmetic as firmware/lib/sprite/src/PixelText.h and
 *  firmware/lib/ui/src/UiLayout.h. Canvas pixels; no drawing here. */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Characters advance by (cell width + spacing) * scale, so changing text never jitters. */
export const advance = (font: FontSpec, scale: number) => (font.cell[0] + font.spacing) * scale;

/** n characters at `scale`, without the trailing spacing: n * 9 * s - s for the sprout font. */
export function textWidth(n: number, scale: number, font: FontSpec): number {
  return n > 0 ? n * advance(font, scale) - font.spacing * scale : 0;
}

/** Left edge of the element's reserved box of glyphs (without the outline margin). */
export function textBoxX(el: TextElementSpec, font: FontSpec): number {
  const box = textWidth(el.chars, el.style.scale, font);
  switch (el.align) {
    case "left":
      return el.at[0];
    case "center":
      return el.at[0] - Math.trunc(box / 2);
    case "right":
      return el.at[0] - box;
  }
}

/** Left edge of the first glyph of `value` in the element's reserved box. */
export function textX(el: TextElementSpec, value: string, font: FontSpec): number {
  const scale = el.style.scale;
  const gap = textWidth(el.chars, scale, font) - textWidth(value.length, scale, font);
  const shift = el.align === "left" ? 0 : el.align === "center" ? Math.trunc(gap / 2) : gap;
  // The firmware grows the box by `scale` for an outline and shrinks it back for the glyphs, so the margin cancels.
  return textBoxX(el, font) + shift;
}

/** The glyph's source rectangle in the font sheet, or null when the font lacks it. A lowercase
 *  letter the font lacks shows as its capital. */
export function glyphSource(font: FontSpec, ch: string): Rect | null {
  return findGlyph(font, ch) ?? findGlyph(font, ch.toUpperCase());
}

function findGlyph(font: FontSpec, c: string): Rect | null {
  for (const [row, chars] of font.rows.entries()) {
    const col = chars.indexOf(c);
    if (col >= 0)
      return {
        x: font.origin[0] + font.pitch[0] * col,
        y: font.origin[1] + font.pitch[1] * row,
        w: font.cell[0],
        h: font.cell[1],
      };
  }
  return null;
}

export interface GlyphPlacement {
  /** Canvas x of the glyph's left edge. */
  x: number;
  source: Rect;
}

/** Where each drawable glyph of `value` goes; spaces and unknown characters only advance. */
export function layoutText(el: TextElementSpec, value: string, font: FontSpec): GlyphPlacement[] {
  const step = advance(font, el.style.scale);
  const x0 = textX(el, value, font);
  const out: GlyphPlacement[] = [];
  [...value].forEach((ch, i) => {
    const source = glyphSource(font, ch);
    if (source) out.push({ x: x0 + i * step, source });
  });
  return out;
}

/** The pet's canvas rectangle: `at` is its bottom centre. */
export function petRect(el: PetElementSpec, pet: PetSpec): Rect {
  const w = pet.frame[0] * el.scale;
  const h = pet.frame[1] * el.scale;
  return { x: el.at[0] - Math.trunc(w / 2), y: el.at[1] - h, w, h };
}

/** Top-left of frame `frame` in the sprite sheet. */
export function frameSource(pet: PetSpec, frame: number): Rect {
  const [w, h] = pet.frame;
  return { x: (frame % pet.columns) * w, y: Math.floor(frame / pet.columns) * h, w, h };
}

/** Text bent along the rim in hard pixels: the same arithmetic as firmware/lib/ui/src/ArcText.h. */
export const ArcPixel = { None: 0, Ink: 1, Outline: 2 } as const;
export type ArcPixel = (typeof ArcPixel)[keyof typeof ArcPixel];

export interface Arc {
  font: FontSpec;
  text: string;
  /** Radians clockwise from 12 o'clock: the centre of the text. */
  angle: number;
  /** Baseline radius from the canvas centre; letter tops point outward. */
  radius: number;
  /** Canvas edge in pixels. */
  size: number;
  /** Also mark pixels touching ink. */
  outline: boolean;
  /** Ink at (x, y) inside glyph `ch`'s cell; false for characters the font lacks. */
  inkAt: (ch: string, x: number, y: number) => boolean;
}

/** Radius of the mid-line of the letters; characters advance by a fixed pixel step measured here. */
const midRadius = (arc: { font: FontSpec; radius: number }) => arc.radius + arc.font.cell[1] / 2;

/** Angle in degrees from the label's centre to the middle of character `i`. */
export function arcCharDegrees(font: FontSpec, radius: number, text: string, i: number): number {
  const step = advance(font, 1);
  const u = i * step + font.cell[0] / 2 - textWidth(text.length, 1, font) / 2;
  return ((u / midRadius({ font, radius })) * 180) / Math.PI;
}

/** What the canvas pixel (x, y) shows of the bent text. */
export function arcSample(arc: Arc, x: number, y: number): ArcPixel {
  const { font, text } = arc;
  const [cw, ch] = font.cell;
  const step = advance(font, 1);
  const c = arc.size / 2;
  const dx = x + 0.5 - c;
  const dy = y + 0.5 - c;
  const r = Math.hypot(dx, dy);
  let a = Math.atan2(dx, -dy) - arc.angle;
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  const u = a * midRadius(arc) + textWidth(text.length, 1, font) / 2;
  const v = ch - (r - arc.radius);
  const ink = (ui: number, vi: number) => {
    if (ui < 0 || vi < 0 || vi >= ch || ui >= text.length * step) return false;
    const cx = ui % step;
    return cx < cw && arc.inkAt(text.charAt(Math.floor(ui / step)), cx, vi);
  };
  const ui = Math.floor(u);
  const vi = Math.floor(v);
  if (ink(ui, vi)) return ArcPixel.Ink;
  if (arc.outline)
    for (let du = -1; du <= 1; du++)
      for (let dv = -1; dv <= 1; dv++) if ((du || dv) && ink(ui + du, vi + dv)) return ArcPixel.Outline;
  return ArcPixel.None;
}
