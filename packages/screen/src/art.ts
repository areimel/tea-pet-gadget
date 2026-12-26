import type { ScreenArt } from "./renderer";
import type { ScreenArtUrls } from "./types";

const load = (url: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`could not load ${url}`));
    img.src = url;
  });

/** Loads the screen's PNGs. `urls` are final URLs (the site runs spec.art through withBase first). */
export async function loadScreenArt(urls: ScreenArtUrls): Promise<ScreenArt> {
  const themeSprites = Object.entries(urls.themeSprites ?? {}).map(
    async ([name, url]) => [name, await load(url)] as const,
  );
  const [background, sprites, font, noticeFont, named] = await Promise.all([
    load(urls.background),
    load(urls.sprites),
    load(urls.font),
    load(urls.noticeFont),
    Promise.all(themeSprites),
  ]);
  return { background, sprites, font, noticeFont, themeSprites: Object.fromEntries(named) };
}
