// Imports no file that needs canvas or DOM types, so this also type-checks for Node.
import { parseTheme, type ThemeFonts } from "./parse";
import { parsePetSpec } from "./parse-pet";
import { CANVAS_SIZE, type RenderSpec } from "./types";

export interface SceneInput {
  theme: unknown;
  fonts: ThemeFonts;
  pet: unknown;
  /** The pet sheet picture's width and height. */
  sheet: readonly [number, number];
  screen: string;
}

/** Parsed YAML to what the renderer draws. Throws while something is missing or half typed. */
export function buildSpec(input: SceneInput): RenderSpec {
  const pet = parsePetSpec(input.pet, input.sheet);
  const theme = parseTheme(input.theme, input.fonts, { petScale: pet.scale });
  const content = theme.screens[input.screen];
  if (!content) throw new Error(`theme.yaml: no screen ${input.screen}`);
  const { layout, font, noticeFont, sprites } = theme;
  return { ...content, size: CANVAS_SIZE, layout, font, noticeFont, sprites, pet };
}
