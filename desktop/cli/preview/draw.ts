// One screen of a scene as a PNG, drawn by the package the website and the app's preview use. The canvas
// library is loaded on first use only, so other commands start fast.
import { createScreenRenderer, type ScreenArt } from "../../../packages/screen/src/renderer";
import { animationFrame, resolvePetState } from "../../../packages/screen/src/pet";
import type { RenderSpec, ScreenHints } from "../../../packages/screen/src/types";
import { buildSpec } from "../../shared/preview/scene";
import { errorMessage } from "../../shared/errorMessage";
import { notValid } from "../errors";
import type { Scene } from "./content";

export interface Shot {
  screen: string;
  state: string;
  /** The moment of the animation: a step of it, or a time. Neither means its start. */
  frame?: number;
  timeMs?: number;
  scale: number;
  slots: Readonly<Record<string, string>>;
  hints: ScreenHints;
  /** Cut to this circle (canvas pixels), transparent outside. */
  circle?: { center: number; radius: number };
}

export interface Picture { data: Uint8Array; side: number }

/** Milliseconds after which the state's animation shows its step `frame`. */
function frameTime(spec: RenderSpec, state: string, frame: number): number {
  const { animation } = resolvePetState(spec.pet, state);
  const time = Math.ceil((frame * 1000) / animation.fps);
  // Guard against rounding that would leave it one step early.
  return animationFrame(animation, time) === animationFrame(animation, time + 1) ? time : time + 1;
}

async function loadArt(scene: Scene) {
  const { loadImage } = await import("@napi-rs/canvas");
  const load = async (data: Uint8Array, what: string) => loadImage(Buffer.from(data)).catch((e: unknown) => {
    throw notValid(`The ${what} picture is not a PNG that can be opened: ${errorMessage(e)}`);
  });
  const p = scene.pictures;
  const themeSprites: Record<string, Awaited<ReturnType<typeof load>>> = {};
  for (const [name, data] of Object.entries(p.themeSprites)) themeSprites[name] = await load(data, `'${name}'`);
  const sprites = await load(p.sprites, "sprite sheet");
  const art = {
    background: await load(p.background, "background"), sprites,
    font: await load(p.font, "font"), noticeFont: await load(p.noticeFont, "small font"), themeSprites,
  } as unknown as ScreenArt;
  return { art, sheet: [sprites.width, sprites.height] as const };
}

/** Loads the pictures once and returns a function that draws any screen with them. */
export async function screenPainter(scene: Scene): Promise<(shot: Shot) => Promise<Picture>> {
  const { createCanvas } = await import("@napi-rs/canvas");
  const { art, sheet } = await loadArt(scene);

  return async (shot) => {
    let spec: RenderSpec;
    try {
      spec = buildSpec({ theme: scene.theme.value, fonts: scene.fonts, pet: scene.pet.value, sheet, screen: shot.screen });
    } catch (e) {
      throw notValid(`The screen ${shot.screen} cannot be drawn: ${errorMessage(e)}`);
    }
    const side = spec.size * shot.scale;
    const canvas = createCanvas(side, side);
    const ctx = canvas.getContext("2d");
    const renderer = createScreenRenderer(ctx as unknown as CanvasRenderingContext2D, spec, art, {
      scale: shot.scale, createCanvas: (w, h) => createCanvas(w, h) as unknown as HTMLCanvasElement,
    });
    const time = shot.timeMs ?? (shot.frame === undefined ? 0 : frameTime(spec, shot.state, shot.frame));
    const view = { state: shot.state };
    // The first draw starts the animation's clock; the second shows the moment asked for.
    renderer.draw(shot.slots, 0, shot.hints, view);
    if (time > 0) renderer.draw(shot.slots, time, shot.hints, view);
    if (shot.circle) {
      const { center, radius } = shot.circle;
      ctx.globalCompositeOperation = "destination-in";
      ctx.beginPath();
      ctx.arc(center * shot.scale, center * shot.scale, radius * shot.scale, 0, 2 * Math.PI);
      ctx.fill();
    }
    return { data: new Uint8Array(await canvas.encode("png")), side };
  };
}
