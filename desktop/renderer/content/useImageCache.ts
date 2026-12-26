import { useSyncExternalStore } from "react";
import { createImageCache, type ImageCache } from "./imageCache";

let shared: ImageCache | null = null;

function sharedCache(): ImageCache {
  if (!shared) {
    const cache = createImageCache((id, name) => window.app.invoke("content:read-image", id, name));
    window.app.on("content:changed", () => cache.invalidate());
    shared = cache;
  }
  return shared;
}

/** The one picture cache; the component renders again when a picture arrives. */
export function useImageCache(): ImageCache {
  const cache = sharedCache();
  useSyncExternalStore(cache.subscribe, cache.version);
  return cache;
}
