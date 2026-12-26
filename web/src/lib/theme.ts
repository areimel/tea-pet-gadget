import { resolve } from "node:path";
import { parse } from "yaml";
import { FIRMWARE_ROOT, readFirmwareFile, readSheetSize, SITE_PET } from "./device";
import {
  artFiles,
  buildSpec,
  CANVAS_SIZE,
  noticeFontName,
  type ScreenSpec,
  type ThemeFonts,
} from "./screen";

export { CANVAS_SIZE };

/**
 * The active UI theme, read at build time from the firmware project's
 * ui/themes/<id>/ (the same files the firmware build compiles). The site copies
 * no position, colour or font metric by hand. The Python build is the validator;
 * the shape checks are in @tea-pet/screen.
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

/** The parsed YAML one screen of the active theme is built from. */
export function readSceneSource(
  firmwareRoot: string = FIRMWARE_ROOT,
  petId: string = SITE_PET,
): { themeId: string; theme: unknown; fonts: ThemeFonts; pet: unknown } {
  const themeId = activeThemeId(firmwareRoot);
  const yaml = (path: string): unknown => parse(readFirmwareFile(path, firmwareRoot));
  const theme = yaml(themeFile(themeId, "theme.yaml"));
  const notice = noticeFontName(theme);
  const fonts = {
    font: yaml(themeFile(themeId, FONT_YAML)),
    noticeFont: notice ? yaml(themeFile(themeId, notice)) : undefined,
  };
  return { themeId, theme, fonts, pet: yaml(`pets/${petId}/pet.yaml`) };
}

/** One screen of the active theme with the pet and font it needs. */
export function readScreen(screen: string, firmwareRoot: string = FIRMWARE_ROOT, petId: string = SITE_PET): ScreenSpec {
  const { themeId, theme, fonts, pet } = readSceneSource(firmwareRoot, petId);
  const sheet = readSheetSize(petId, pet, firmwareRoot);
  return {
    theme: themeId,
    screen,
    ...buildSpec({ theme, fonts, pet, sheet, screen }),
    art: {
      background: `${ART_DIR}/background.png`,
      sprites: `${ART_DIR}/sprites.png`,
      font: `${ART_DIR}/${FONT_FILE}`,
      noticeFont: `${ART_DIR}/${NOTICE_FONT_FILE}`,
    },
  };
}

/** The pictures the site shows, as absolute paths, for the sync script. */
export function artPaths(
  firmwareRoot: string = FIRMWARE_ROOT,
  petId: string = SITE_PET,
): { sprites: string; background: string; font: string; noticeFont: string } {
  const { themeId, theme, fonts, pet } = readSceneSource(firmwareRoot, petId);
  const files = artFiles(theme, fonts.font, fonts.noticeFont, pet);
  const petYaml = `pets/${petId}/pet.yaml`;
  const at = (path: string, name: string | null, yamlFile: string, key: string) =>
    resolve(firmwareRoot, path, name ?? fail(yamlFile, `no ${key}`));
  const inTheme = themeFile(themeId, "");
  return {
    sprites: at(`pets/${petId}`, files.petSheet, petYaml, "sprite.sheet"),
    background: at(`pets/${petId}`, files.background, petYaml, "background"),
    font: at(inTheme, files.font, themeFile(themeId, FONT_YAML), "sheet"),
    noticeFont: at(inTheme, files.noticeFont, themeFile(themeId, noticeFontName(theme) ?? FONT_YAML), "sheet"),
  };
}
