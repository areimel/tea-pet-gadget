import type { ScreenArt } from "./renderer";
import type { ScreenArtUrls } from "./types";

const load = (url: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`could not load ${url}`));
    img.src = url;
  });

/** Loads the screen's PNGs. `urls` are final URLs (run spec.art through withBase first). */
export async function loadScreenArt(urls: ScreenArtUrls): Promise<ScreenArt> {
  const [background, sprites, font, noticeFont] = await Promise.all(
    [urls.background, urls.sprites, urls.font, urls.noticeFont].map(load),
  );
  return { background, sprites, font, noticeFont };
}
