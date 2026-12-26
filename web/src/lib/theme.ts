import { resolve } from "node:path";
import { parse } from "yaml";
import { readPet, readRepoFile, REPO_ROOT, SITE_PET } from "./device";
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
 * The active UI theme, read at build time from ui/themes/<id>/ (the same files
 * the firmware build compiles). The site copies no position, colour or font
 * metric by hand. The Python build is the validator; the shape checks are in
 * packages/screen.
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
export function activeThemeId(root: string = REPO_ROOT): string {
  const id = (parse(readRepoFile("config.yaml", root)) as { ui?: { theme?: unknown } } | null)?.ui?.theme;
  return typeof id === "string" ? id : "sprout";
}

/** Path of a file in the theme's folder, relative to the repository root. */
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
export function readScreen(screen: string, root: string = REPO_ROOT, petId: string = SITE_PET): ScreenSpec {
  const theme = activeThemeId(root);
  const pet = readPet(petId, root);
  const petScale = pet.scale;
  const font = (file: string) => parseFont(readRepoFile(themeFile(theme, file), root), file);
  const themeText = readRepoFile(themeFile(theme, "theme.yaml"), root);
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
export function fontSheetPaths(root: string = REPO_ROOT): { font: string; notice: string } {
  const theme = activeThemeId(root);
  const sheet = (file: string) => {
    const name = (parse(readRepoFile(themeFile(theme, file), root)) as { sheet?: unknown } | null)?.sheet;
    return resolve(root, themeFile(theme, typeof name === "string" ? name : fail(file, "no sheet")));
  };
  const { notice } = parseLayout(readRepoFile(themeFile(theme, "theme.yaml"), root));
  return { font: sheet(FONT_YAML), notice: sheet(notice.font ?? FONT_YAML) };
}
