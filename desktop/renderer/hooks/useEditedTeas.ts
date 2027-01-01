import { useCallback, useEffect, useRef, useState } from "react";
import { useAppEvent } from "./useAppEvent";
import { useChanges } from "./useBaseline";

/** How many saved teas differ from the last install (or the stock teas). */
export function useEditedTeas(): number {
  const [text, setText] = useState<string | null>(null);
  const latest = useRef(0);
  const load = useCallback(() => {
    const mine = ++latest.current;
    window.app.invoke("content:read", "teas").then(
      (doc) => { if (mine === latest.current) setText(doc.text); },
      (e: unknown) => console.warn("content:read failed:", e),
    );
  }, []);
  useEffect(() => {
    load();
    return () => { latest.current++; };
  }, [load]);
  useAppEvent("content:changed", load);
  return useChanges(text).editedTeas;
}
