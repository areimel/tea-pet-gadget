/** Parsed YAML to what the renderer draws, keeping the last good result while a file is half edited. */
// The deep imports keep canvas and DOM types out, so this also type-checks for Node.
import { parseTheme } from "../../../packages/screen/src/parse";
import { parsePetSpec } from "../../../packages/screen/src/parse-pet";
import { CANVAS_SIZE, type RenderSpec } from "../../../packages/screen/src/types";
import { errorMessage } from "../errorMessage";

export interface PreviewFonts { font: unknown; noticeFont?: unknown }

export interface SceneInput {
  theme: unknown;
  fonts: PreviewFonts;
  pet: unknown;
  /** The pet sheet picture's width and height. */
  sheet: readonly [number, number];
  screen: string;
}

/** Throws while something is missing or half typed. */
export function buildSpec(input: SceneInput): RenderSpec {
  const pet = parsePetSpec(input.pet, input.sheet);
  const theme = parseTheme(input.theme, input.fonts, { petScale: pet.scale });
  const content = theme.screens[input.screen];
  if (!content) throw new Error(`theme.yaml: no screen ${input.screen}`);
  const { layout, font, noticeFont, sprites } = theme;
  return { ...content, size: CANVAS_SIZE, layout, font, noticeFont, sprites, pet };
}

export interface LastGood<T> { value: T | null; problem: string | null }

export function lastGood<T>(previous: T | null, build: () => T): LastGood<T> {
  try {
    return { value: build(), problem: null };
  } catch (e) {
    return { value: previous, problem: errorMessage(e) };
  }
}

/** Changes when the renderer must be made anew. Elements and background are reread on every draw. */
export function structureKey(spec: RenderSpec): string {
  const { elements: _elements, background: _background, ...rest } = spec;
  return JSON.stringify(rest);
}
