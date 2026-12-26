import { resolve } from "node:path";
import { parse } from "yaml";
import { FIRMWARE_ROOT, readFirmwareFile, readPet, SITE_PET } from "./device";
import {
  CANVAS_SIZE,
  parseFont as fontSpec,
  parseLayout as layoutSpec,
  parseScreen as screenContent,
  type FontSpec,
  type GlobalLayoutSpec,
  type ScreenContent,
  type ScreenSpec,
} from "./screen";

export { CANVAS_SIZE };

/**
 * The active UI theme, read at build time from the firmware project's
 * ui/themes/<id>/ (the same files the firmware build compiles). The site copies
 * no position, colour or font metric by hand. The Python build is the validator;
 * the shape checks are in packages/screen.
 */

/** Where sync-device-assets.ts puts the art, relative to the site base. */
export const ART_DIR = "device";
export const FONT_FILE = "font.png";
export const NOTICE_FONT_FILE = "font_notice.png";
const FONT_YAML = "font.yaml";

function fail(file: string, message: string): never {
  throw new Error(`${file}: ${message}`);
}

/** `ui.theme` from config.yaml; sprout when it is absent. */
export function activeThemeId(firmwareRoot: string = FIRMWARE_ROOT): string {
  const id = (parse(readFirmwareFile("config.yaml", firmwareRoot)) as { ui?: { theme?: unknown } } | null)?.ui?.theme;
  return typeof id === "string" ? id : "sprout";
}

/** Path of a file in the theme's folder, relative to the firmware project. */
export const themeFile = (id: string, name: string) => `ui/themes/${id}/${name}`;

export function parseFont(text: string, file = FONT_YAML): FontSpec {
  return fontSpec(parse(text), file);
}

/** The `layout` block every screen shares. */
export function parseLayout(themeText: string, file = "theme.yaml"): GlobalLayoutSpec {
  return layoutSpec(parse(themeText), file);
}

export function parseScreen(themeText: string, screen: string, petScale: number, file = "theme.yaml"): ScreenContent {
  return screenContent(parse(themeText), screen, { petScale, file });
}

/** One screen of the active theme with the pet and font it needs. */
export function readScreen(screen: string, firmwareRoot: string = FIRMWARE_ROOT, petId: string = SITE_PET): ScreenSpec {
  const theme = activeThemeId(firmwareRoot);
  const pet = readPet(petId, firmwareRoot);
  const petScale = pet.scale;
  const font = (file: string) => parseFont(readFirmwareFile(themeFile(theme, file), firmwareRoot), file);
  const themeText = readFirmwareFile(themeFile(theme, "theme.yaml"), firmwareRoot);
  const { background, elements } = parseScreen(themeText, screen, petScale);
  const layout = parseLayout(themeText);
  return {
    theme,
    screen,
    size: CANVAS_SIZE,
    background,
    elements,
    layout,
    font: font(FONT_YAML),
    noticeFont: font(layout.notice.font ?? FONT_YAML),
    pet: { frame: pet.frame, columns: pet.grid.columns, animations: pet.animations, states: pet.states },
    art: {
      background: `${ART_DIR}/background.png`,
      sprites: `${ART_DIR}/sprites.png`,
      font: `${ART_DIR}/${FONT_FILE}`,
      noticeFont: `${ART_DIR}/${NOTICE_FONT_FILE}`,
    },
  };
}

/** The theme's font sheets, for the sync script. */
export function fontSheetPaths(firmwareRoot: string = FIRMWARE_ROOT): { font: string; notice: string } {
  const theme = activeThemeId(firmwareRoot);
  const sheet = (file: string) => {
    const name = (parse(readFirmwareFile(themeFile(theme, file), firmwareRoot)) as { sheet?: unknown } | null)?.sheet;
    return resolve(firmwareRoot, themeFile(theme, typeof name === "string" ? name : fail(file, "no sheet")));
  };
  const { notice } = parseLayout(readFirmwareFile(themeFile(theme, "theme.yaml"), firmwareRoot));
  return { font: sheet(FONT_YAML), notice: sheet(notice.font ?? FONT_YAML) };
}
