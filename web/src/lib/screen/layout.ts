import type { FontSpec, PetElementSpec, PetSpec, TextElementSpec } from "./types";

/** Pure layout, the same arithmetic as lib/sprite/src/PixelText.h and
 *  lib/ui/src/UiLayout.h. Canvas pixels; no drawing here. */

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

/** Left edge of the first glyph of `value` in the element's reserved box. */
export function textX(el: TextElementSpec, value: string, font: FontSpec): number {
  const scale = el.style.scale;
  const box = textWidth(el.chars, scale, font);
  const gap = box - textWidth(value.length, scale, font);
  // The firmware grows the box by `scale` for an outline and shrinks it back for the glyphs, so the margin cancels.
  switch (el.align) {
    case "left":
      return el.at[0];
    case "center":
      return el.at[0] - Math.trunc(box / 2) + Math.trunc(gap / 2);
    case "right":
      return el.at[0] - box + gap;
  }
}

/** The glyph's source rectangle in the font sheet, or null when the font lacks it. */
export function glyphSource(font: FontSpec, ch: string): Rect | null {
  const c = ch.toUpperCase();
  for (let row = 0; row < font.rows.length; row++) {
    const col = font.rows[row].indexOf(c);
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
