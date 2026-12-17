import { layoutText, frameSource, petRect } from "./layout";
import { animationFrame } from "./pet";
import type { ScreenSpec, TextElementSpec } from "./types";

type Img = CanvasImageSource;
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Surface = HTMLCanvasElement | OffscreenCanvas;

export interface ScreenArt {
  background: Img;
  sprites: Img;
  /** The font sheet PNG. */
  font: ImageBitmap | HTMLImageElement;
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
  draw(slots: Record<string, string>, nowMs: number): boolean;
}

const defaultCanvas = (w: number, h: number): Surface => {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** The font sheet with ink pixels recoloured and everything else transparent. */
function tint(font: ScreenArt["font"], ink: string, color: string, make: (w: number, h: number) => Surface): Surface {
  const w = font.width, h = font.height;
  const canvas = make(w, h);
  const ctx = canvas.getContext("2d") as Ctx;
  ctx.drawImage(font, 0, 0);
  const image = ctx.getImageData(0, 0, w, h);
  const [ir, ig, ib] = rgb(ink);
  const [r, g, b] = rgb(color);
  const d = image.data;
  for (let i = 0; i < d.length; i += 4) {
    const isInk = d[i + 3] > 0 && d[i] === ir && d[i + 1] === ig && d[i + 2] === ib;
    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;
    d[i + 3] = isInk ? 255 : 0;
  }
  ctx.putImageData(image, 0, 0);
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
  const atlas = (color: string) => {
    if (!tints.has(color)) tints.set(color, tint(art.font, spec.font.ink, color, make));
    return tints.get(color)!;
  };
  let startMs: number | null = null;
  let last: string | null = null;

  const text = (el: TextElementSpec, value: string, dx: number, dy: number, color: string) => {
    const scale = el.style.scale;
    for (const g of layoutText(el, value, spec.font)) {
      const s = g.source;
      ctx.drawImage(atlas(color), s.x, s.y, s.w, s.h, (g.x + dx) * S, (el.at[1] + dy) * S, s.w * scale * S, s.h * scale * S);
    }
  };

  const bound = (el: TextElementSpec, slots: Record<string, string>) =>
    (el.text ?? slots[el.bind ?? ""] ?? "").toUpperCase();

  return {
    draw(slots, nowMs) {
      startMs ??= nowMs;
      const frame = animationFrame(animation, nowMs - startMs);
      const key = JSON.stringify([frame, spec.elements.map((e) => (e.type === "text" ? bound(e, slots) : ""))]);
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
        const value = bound(el, slots);
        const { color, outline, scale } = el.style;
        if (outline)
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) if (dx || dy) text(el, value, dx * scale, dy * scale, outline);
        text(el, value, 0, 0, color);
      }
      return true;
    },
  };
}
