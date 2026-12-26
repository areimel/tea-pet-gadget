import { useEffect, useState } from "react";

export interface LoadedImage { url: string; width: number; height: number }

/** A picture's pixel size; null while it loads or when it cannot be read. */
export function useLoadedImage(url: string | undefined): LoadedImage | null {
  const [image, setImage] = useState<LoadedImage | null>(null);
  useEffect(() => {
    if (!url) return setImage(null);
    let live = true;
    const element = new Image();
    element.onload = () => { if (live) setImage({ url, width: element.naturalWidth, height: element.naturalHeight }); };
    element.onerror = () => { if (live) setImage(null); };
    element.src = url;
    return () => { live = false; };
  }, [url]);
  return url ? image : null;
}
