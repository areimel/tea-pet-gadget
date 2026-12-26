/** Stored pictures as data: URLs (the page's Content-Security-Policy allows data:, not blob:). */
import type { ContentId, PickedPng } from "../../shared/ipc/content";
import { isContentFileName } from "../../shared/ipc/content";

export function pngDataUrl(data: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < data.length; i += 0x8000) binary += String.fromCharCode(...data.subarray(i, i + 0x8000));
  return `data:image/png;base64,${btoa(binary)}`;
}

const pendingUrls = new WeakMap<PickedPng, string>();

export function pendingUrl(image: PickedPng): string {
  let url = pendingUrls.get(image);
  if (url === undefined) pendingUrls.set(image, (url = pngDataUrl(image.data)));
  return url;
}

export interface ImageCache {
  /** The URL if known; otherwise starts reading and returns undefined. Listeners hear when it arrives. */
  get(id: ContentId, name: string): string | undefined;
  /** Everything is read again on next use; old URLs are shown until the new ones arrive. */
  invalidate(): void;
  subscribe(listener: () => void): () => void;
  version(): number;
}

export function createImageCache(read: (id: ContentId, name: string) => Promise<Uint8Array>): ImageCache {
  const entries = new Map<string, { url?: string; stale: boolean }>();
  const listeners = new Set<() => void>();
  let version = 0;
  const changed = () => {
    version++;
    for (const listener of [...listeners]) listener();
  };
  return {
    get(id, name) {
      if (!isContentFileName(name)) return undefined;
      const key = `${id}/${name}`;
      let entry = entries.get(key);
      if (!entry || entry.stale) {
        const next: { url?: string; stale: boolean } = { url: entry?.url, stale: false };
        entries.set(key, (entry = next));
        read(id, name).then(
          (data) => { next.url = pngDataUrl(data); changed(); },
          () => { next.url = undefined; changed(); }, // not asked again until invalidate()
        );
      }
      return entry.url;
    },
    invalidate() {
      for (const entry of entries.values()) entry.stale = true;
      changed();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    version: () => version,
  };
}
