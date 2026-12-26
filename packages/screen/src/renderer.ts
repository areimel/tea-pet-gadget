import { labelPainter } from "./draw-labels";
import { drawQrPlaceholder, drawSprite, type SizedImage } from "./draw-sprites";
import { defaultCanvas, textPainter, type FontSheet, type MakeCanvas, type ScreenContext } from "./draw-text";
import { frameSource, petRect, textWidth, type Rect } from "./layout";
import { motionOffset } from "./motion";
import { animationFrame, resolvePetState } from "./pet";
import { elementRect } from "./rect";
import type { ButtonElementSpec, ElementSpec, RenderSpec, ScreenHints, TextElementSpec } from "./types";

export type { ScreenContext, SizedImage };

export interface ScreenArt {
  /** The pet's background; used when spec.background is "pet". */
  background: CanvasImageSource;
  /** The pet's sprite sheet. */
  sprites: CanvasImageSource;
  /** The font sheet PNG. */
  font: FontSheet;
  /** The notice's font sheet. */
  noticeFont: FontSheet;
  /** Theme sprite name to image; a sprite or button without one is not drawn. */
  themeSprites?: Record<string, SizedImage>;
}

export interface RendererOptions {
  /** Canvas pixels per firmware pixel. Default 2. The ctx's canvas must be size * scale square. */
  scale?: number;
  /** Pet state to show unless a draw names another. Default "idle". */
  state?: string;
  /** Pet animation name; overrides the state's animation and motion. */
  animation?: string;
  /** Makes scratch canvases for tinted glyph sheets. Default: OffscreenCanvas, else a DOM canvas. */
  createCanvas?: MakeCanvas;
}

export interface DrawView {
  /** Pet state; a change restarts its animation and motion. */
  state?: string;
  /** Index of the focused button; -1 for none. Default: the first button, as on the device. */
  focus?: number;
}

export interface ScreenRenderer {
  /** Draws `slots` (slot name to text), `hints` and the pet at `nowMs`. Returns true only if
   *  pixels changed since the last call, so a texture needs uploading only then. spec.elements
   *  and spec.background are read on every call; after any other change make a new renderer. */
  draw(slots: Readonly<Record<string, string>>, nowMs: number, hints: ScreenHints, view?: DrawView): boolean;
}

export function createScreenRenderer(
  ctx: ScreenContext,
  spec: RenderSpec,
  art: ScreenArt,
  options: RendererOptions = {},
): ScreenRenderer {
  const S = options.scale ?? 2;
  const make = options.createCanvas ?? defaultCanvas;
  const drawText = textPainter(ctx, S, make);
  const drawLabel = labelPainter(ctx, S, spec, art.font, make);
  let shown: string | null = null;
  let startMs = 0;
  let last: string | null = null;

  const textOf = (el: ElementSpec, slots: Readonly<Record<string, string>>) =>
    el.type === "text" ? (el.text ?? slots[el.bind ?? ""] ?? "") : "";

  const themeSprite = (name: string, target: Rect, scale: number) => {
    const image = art.themeSprites?.[name];
    const sprite = spec.sprites?.[name];
    if (image && sprite) drawSprite(ctx, image, sprite, target, scale, S);
  };

  // The label centred in the button's rectangle, shrunk by the outline margin.
  const drawButton = (el: ButtonElementSpec, target: Rect, focused: boolean) => {
    themeSprite(focused ? el.focusSprite : el.sprite, target, 1);
    const { scale, outline } = el.style;
    const m = outline ? scale : 0;
    const chars = el.label.length;
    const width = textWidth(chars, scale, spec.font);
    const x = target.x + m + Math.trunc((target.w - 2 * m - width) / 2);
    const y = target.y + Math.trunc((target.h - spec.font.cell[1] * scale) / 2);
    const text: TextElementSpec = { type: "text", at: [x, y], align: "left", style: el.style, text: el.label, bind: null, chars };
    drawText(text, el.label, spec.font, art.font);
  };

  const drawNotice = (lines: readonly string[]) => {
    const n = spec.layout.notice;
    lines.forEach((line, i) => {
      const el: TextElementSpec = { type: "text", at: [n.at[0], n.at[1] + i * n.lineHeight], align: "center",
        style: n.style, text: line, bind: null, chars: n.chars };
      drawText(el, line, spec.noticeFont, art.noticeFont);
    });
  };

  return {
    draw(slots, nowMs, hints, view = {}) {
      const state = view.state ?? options.state ?? "idle";
      if (shown !== state) {
        shown = state;
        startMs = nowMs;
      }
      const resolved = resolvePetState(spec.pet, state);
      const override = options.animation === undefined ? undefined : spec.pet.animations[options.animation];
      const animation = override ?? resolved.animation;
      const frame = animationFrame(animation, nowMs - startMs);
      const offset = motionOffset(override ? "none" : resolved.motion, nowMs - startMs);
      const focus = view.focus ?? spec.elements.findIndex((e) => e.type === "button");
      const texts = spec.elements.map((e) => textOf(e, slots));
      const key = JSON.stringify([frame, offset, focus, spec.background, spec.elements, texts, hints]);
      if (key === last) return false;
      last = key;

      ctx.imageSmoothingEnabled = false;
      if (spec.background === "pet") ctx.drawImage(art.background, 0, 0, spec.size * S, spec.size * S);
      else {
        ctx.fillStyle = spec.background;
        ctx.fillRect(0, 0, spec.size * S, spec.size * S);
      }
      spec.elements.forEach((el, i) => {
        if (el.type === "text") return drawText(el, texts[i] ?? "", spec.font, art.font);
        if (el.type === "pet") {
          const r = petRect(el, spec.pet);
          const f = frameSource(spec.pet, frame);
          return ctx.drawImage(art.sprites, f.x, f.y, f.w, f.h, (r.x + offset.dx) * S, (r.y + offset.dy) * S, r.w * S, r.h * S);
        }
        const r = elementRect(spec, i, art.themeSprites);
        if (!r) return;
        if (el.type === "sprite") themeSprite(el.sprite, r, el.scale);
        else if (el.type === "button") drawButton(el, r, i === focus);
        else drawQrPlaceholder(ctx, r, S);
      });
      drawLabel(spec.layout.buttons.a, hints.a);
      drawLabel(spec.layout.buttons.b, hints.b);
      drawNotice(hints.notice);
      return true;
    },
  };
}
