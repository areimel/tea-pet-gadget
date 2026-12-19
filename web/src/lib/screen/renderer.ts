import { ArcPixel, arcSample, glyphSource, layoutText, frameSource, petRect } from "./layout";
import { animationFrame } from "./pet";
import { STEEPING_HINTS } from "../deviceText";
import type { FontSpec, KeyLabelSpec, ScreenHints, ScreenSpec, TextElementSpec } from "./types";

type Img = CanvasImageSource;
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Surface = HTMLCanvasElement | OffscreenCanvas;

export interface ScreenArt {
  background: Img;
  sprites: Img;
  /** The font sheet PNG. */
  font: ImageBitmap | HTMLImageElement;
  /** The notice's font sheet. */
  noticeFont: ImageBitmap | HTMLImageElement;
}

export interface RendererOptions {
  /** Canvas pixels per firmware pixel. Default 2. The ctx's canvas must be size * scale square. */
  scale?: number;
  /** Pet animation name; default the animation of the `brewing` state. */
  animation?: string;
  /** Makes scratch canvases for tinted glyph sheets. Default: OffscreenCanvas, else a DOM canvas. */
  createCanvas?: (w: number, h: number) => Surface;
}

export interface ScreenRenderer {
  /** Draws `slots` (slot name to text) and the pet frame for `nowMs`. Returns true only if
   *  pixels changed since the last call, so a texture needs uploading only then. */
  draw(slots: Record<string, string>, nowMs: number, hints?: ScreenHints): boolean;
}

const defaultCanvas = (w: number, h: number): Surface => {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Whether the RGBA pixel at byte offset `i` is font ink (`ink` as [r, g, b]). */
const isInk = (d: Uint8ClampedArray, i: number, ink: number[]) =>
  d[i + 3] > 0 && d[i] === ink[0] && d[i + 1] === ink[1] && d[i + 2] === ink[2];

/** The font sheet's pixels, to ask which are ink. */
function sheetPixels(font: ScreenArt["font"], make: (w: number, h: number) => Surface): ImageData {
  const ctx = make(font.width, font.height).getContext("2d") as Ctx;
  ctx.drawImage(font, 0, 0);
  return ctx.getImageData(0, 0, font.width, font.height);
}

/** The font sheet with ink pixels recoloured and everything else transparent. */
function tint(font: ScreenArt["font"], ink: string, color: string, make: (w: number, h: number) => Surface): Surface {
  const w = font.width, h = font.height;
  const canvas = make(w, h);
  const image = sheetPixels(font, make);
  const inkRgb = rgb(ink);
  const [r, g, b] = rgb(color);
  const d = image.data;
  for (let i = 0; i < d.length; i += 4) {
    const on = isInk(d, i, inkRgb);
    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;
    d[i + 3] = on ? 255 : 0;
  }
  (canvas.getContext("2d") as Ctx).putImageData(image, 0, 0);
  return canvas;
}

export function createScreenRenderer(
  ctx: Ctx,
  spec: ScreenSpec,
  art: ScreenArt,
  options: RendererOptions = {},
): ScreenRenderer {
  const S = options.scale ?? 2;
  const make = options.createCanvas ?? defaultCanvas;
  const animation = spec.pet.animations[options.animation ?? spec.pet.states.brewing] ?? spec.pet.animations.idle;
  const tints = new Map<string, Surface>();
  const atlas = (font: FontSpec, color: string) => {
    const notice = font === spec.noticeFont;
    const id = `${notice}|${color}`;
    if (!tints.has(id)) tints.set(id, tint(notice ? art.noticeFont : art.font, font.ink, color, make));
    return tints.get(id)!;
  };
  const labels = new Map<string, Int32Array>();
  let sheet: ImageData | null = null;
  let startMs: number | null = null;
  let last: string | null = null;

  const text = (el: TextElementSpec, font: FontSpec, value: string, dx: number, dy: number, color: string) => {
    const scale = el.style.scale;
    for (const g of layoutText(el, value, font)) {
      const s = g.source;
      ctx.drawImage(atlas(font, color), s.x, s.y, s.w, s.h, (g.x + dx) * S, (el.at[1] + dy) * S, s.w * scale * S, s.h * scale * S);
    }
  };

  // A text element's outline (eight offsets), then its fill.
  const drawElementText = (el: TextElementSpec, value: string, font = spec.font) => {
    const { color, outline, scale } = el.style;
    if (outline)
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) if (dx || dy) text(el, font, value, dx * scale, dy * scale, outline);
    text(el, font, value, 0, 0, color);
  };

  // Ink of glyph `ch` at (x, y) in its cell, read from the font sheet.
  const inkAt = (ch: string, x: number, y: number) => {
    const g = glyphSource(spec.font, ch);
    if (!g) return false;
    sheet ??= sheetPixels(art.font, make);
    return isInk(sheet.data, ((g.y + y) * sheet.width + g.x + x) * 4, inkRgb);
  };
  const inkRgb = rgb(spec.font.ink);

  // Flat list of (x, y, pixel kind) for one label; the text hardly changes, so each is sampled once.
  const labelPixels = (key: KeyLabelSpec, text: string) => {
    const id = `${key.angle}|${text}`;
    let px = labels.get(id);
    if (px) return px;
    const { radius } = spec.layout.buttons;
    const arc = { font: spec.font, text: text.toUpperCase(), angle: (key.angle * Math.PI) / 180, radius, size: spec.size,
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
    labels.set(id, px);
    return px;
  };

  const drawLabel = (key: KeyLabelSpec, text: string) => {
    if (!text) return;
    const px = labelPixels(key, text);
    for (let i = 0; i < px.length; i += 3) {
      ctx.fillStyle = px[i + 2] === ArcPixel.Ink ? key.style.color : key.style.outline!;
      ctx.fillRect(px[i] * S, px[i + 1] * S, S, S);
    }
  };

  const drawNotice = (lines: string[]) => {
    const n = spec.layout.notice;
    lines.forEach((line, i) => {
      const el: TextElementSpec = { type: "text", at: [n.at[0], n.at[1] + i * n.lineHeight], align: "center",
        style: n.style, text: line, bind: null, chars: n.chars };
      drawElementText(el, line, spec.noticeFont);
    });
  };

  const bound = (el: TextElementSpec, slots: Record<string, string>) =>
    (el.text ?? slots[el.bind ?? ""] ?? "").toUpperCase();

  return {
    draw(slots, nowMs, hints = STEEPING_HINTS) {
      startMs ??= nowMs;
      const frame = animationFrame(animation, nowMs - startMs);
      const key = JSON.stringify([frame, spec.elements.map((e) => (e.type === "text" ? bound(e, slots) : "")), hints]);
      if (key === last) return false;
      last = key;

      ctx.imageSmoothingEnabled = false;
      if (spec.background === "pet") ctx.drawImage(art.background, 0, 0, spec.size * S, spec.size * S);
      else {
        ctx.fillStyle = spec.background;
        ctx.fillRect(0, 0, spec.size * S, spec.size * S);
      }
      for (const el of spec.elements) {
        if (el.type === "pet") {
          const r = petRect(el, spec.pet);
          const f = frameSource(spec.pet, frame);
          ctx.drawImage(art.sprites, f.x, f.y, f.w, f.h, r.x * S, r.y * S, r.w * S, r.h * S);
          continue;
        }
        drawElementText(el, bound(el, slots));
      }
      drawLabel(spec.layout.buttons.a, hints.a);
      drawLabel(spec.layout.buttons.b, hints.b);
      drawNotice(hints.notice);
      return true;
    },
  };
}
