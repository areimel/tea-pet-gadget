// The two installable firmwares as main has them, and the download of the official one.

import { useCallback, useEffect, useState } from "react";
import type { FlashableImageSet, ImageSource } from "../../../shared/firmware/imageSet";
import type { StockProgress } from "../../../shared/ipc/flash";
import { isSuperseded } from "../../../shared/superseded";
import { useAppEvent } from "../../hooks/useAppEvent";
import { errorMessage } from "../../utils/errorMessage";

export function useImageSets() {
  const [sets, setSets] = useState<Record<ImageSource, FlashableImageSet | null>>({ stock: null, local: null });
  const [fetching, setFetching] = useState(false);
  const [progress, setProgress] = useState<StockProgress | null>(null);
  const [error, setError] = useState("");
  const store = useCallback((set: FlashableImageSet) => setSets((s) => ({ ...s, [set.source]: set })), []);

  useEffect(() => {
    let live = true;
    for (const source of ["stock", "local"] as const) {
      window.app.invoke("flash:image-set", source)
        .then((set) => { if (live && set) store(set); })
        .catch((e: unknown) => { if (live) setError(errorMessage(e)); });
    }
    return () => { live = false; };
  }, [store]);

  useAppEvent("flash:image-set-changed", store);
  useAppEvent("flash:stock-progress", setProgress);

  const fetchStock = useCallback(() => {
    setFetching(true);
    setProgress(null);
    setError("");
    window.app.invoke("flash:fetch-stock")
      .then(store)
      .catch((e: unknown) => {
        if (!isSuperseded(e)) setError(`The latest release could not be downloaded. Check your internet connection. (${errorMessage(e)})`);
      })
      .finally(() => setFetching(false));
  }, [store]);

  return { sets, fetching, progress, error, fetchStock };
}
