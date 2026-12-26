import { useEffect, useState } from "react";
import { loadScreenArt, type ScreenArt } from "../../../packages/screen/src";
import { errorMessage } from "../utils/errorMessage";

export interface PreviewImages {
  background: string;
  petSheet: string;
  font: string;
  noticeFont: string;
  /** Theme sprite name to URL. */
  themeSprites: Record<string, string>;
}

/** Loads the pictures; the previous ones stay until the new ones are ready. */
export function useScreenArt(images: PreviewImages): { art: ScreenArt | null; problem: string | null } {
  const [state, setState] = useState<{ art: ScreenArt | null; problem: string | null }>({ art: null, problem: null });
  const key = JSON.stringify(images);
  useEffect(() => {
    let live = true;
    const { petSheet, ...urls } = JSON.parse(key) as PreviewImages;
    loadScreenArt({ ...urls, sprites: petSheet }).then(
      (art) => { if (live) setState({ art, problem: null }); },
      (e: unknown) => { if (live) setState((s) => ({ art: s.art, problem: errorMessage(e) })); },
    );
    return () => { live = false; };
  }, [key]);
  return state;
}
