import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "yaml";
import { FIRMWARE_ROOT, pngSize, readFirmwareFile, SITE_PET } from "../../src/lib/device";
import { CANVAS_SIZE, parseLayout, parsePetSpec, parseTheme, type RenderSpec, type SizedImage } from "../../src/lib/screen";
import { activeThemeId, themeFile } from "../../src/lib/theme";

/** The active theme and the site's pet, loaded the way another consumer of
 *  @tea-pet/screen would: parse the YAML, hand over the objects. */
const id = activeThemeId();
const yaml = (path: string) => parse(readFirmwareFile(path)) as unknown;
export const rawTheme = yaml(themeFile(id, "theme.yaml")) as {
  screens: Record<string, { elements: { type: string }[] }>;
};
const { notice } = parseLayout(rawTheme);
const sheet = pngSize(readFileSync(resolve(FIRMWARE_ROOT, `pets/${SITE_PET}/sprites.png`)));
export const pet = parsePetSpec(yaml(`pets/${SITE_PET}/pet.yaml`), sheet);
export const theme = parseTheme(
  rawTheme,
  {
    font: yaml(themeFile(id, "font.yaml")),
    noticeFont: notice.font ? yaml(themeFile(id, notice.font)) : undefined,
  },
  { petScale: pet.scale },
);

export const image = (width: number, height: number) => ({ width, height }) as unknown as SizedImage & HTMLImageElement;

export const spriteImages = Object.fromEntries(
  Object.entries(theme.sprites).map(([name, sprite]) => {
    const [w, h] = pngSize(readFileSync(resolve(FIRMWARE_ROOT, themeFile(id, sprite.file))));
    return [name, image(w, h)];
  }),
);

export function renderSpec(screen: string): RenderSpec {
  const content = theme.screens[screen];
  if (!content) throw new Error(`no screen ${screen}`);
  const { layout, font, noticeFont, sprites } = theme;
  return { ...content, size: CANVAS_SIZE, layout, font, noticeFont, sprites, pet };
}
