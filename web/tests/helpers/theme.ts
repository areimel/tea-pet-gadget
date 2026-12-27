import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { FIRMWARE_ROOT, pngSize, readSheetSize, SITE_PET } from "../../src/lib/device";
import { buildSpec, parsePetSpec, parseTheme, type RenderSpec, type SizedImage } from "../../src/lib/screen";
import { readSceneSource, themeFile } from "../../src/lib/theme";

/** The active theme and the site's pet, loaded the way another consumer of
 *  @tea-pet/screen would: parse the YAML, hand over the objects. */
const source = readSceneSource();
const id = source.themeId;
export const rawTheme = source.theme as { screens: Record<string, { elements: { type: string }[] }> };
const sheet = readSheetSize(SITE_PET, source.pet);
export const pet = parsePetSpec(source.pet, sheet);
export const theme = parseTheme(rawTheme, source.fonts, { petScale: pet.scale });

export const image = (width: number, height: number) => ({ width, height }) as unknown as SizedImage & HTMLImageElement;

export const spriteImages = Object.fromEntries(
  Object.entries(theme.sprites).map(([name, sprite]) => {
    const [w, h] = pngSize(readFileSync(resolve(FIRMWARE_ROOT, themeFile(id, sprite.file))));
    return [name, image(w, h)];
  }),
);

export function renderSpec(screen: string): RenderSpec {
  return buildSpec({ theme: rawTheme, fonts: source.fonts, pet: source.pet, sheet, screen });
}
