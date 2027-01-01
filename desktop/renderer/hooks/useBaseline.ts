import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { editedTeaCount, teaChanges, type TeaChange } from "../../shared/edits/teaChanges";
import type { Baseline } from "../../shared/ipc/content";
import { useAppEvent } from "./useAppEvent";

/** What the content is compared with (content:baseline), fetched again when main says it changed. null until known. */
export function useBaseline(): Baseline | null {
  const [baseline, setBaseline] = useState<Baseline | null>(null);
  // Counts requests; only the latest may answer, and none after unmount.
  const latest = useRef(0);
  const load = useCallback(() => {
    const mine = ++latest.current;
    window.app.invoke("content:baseline").then(
      (b) => { if (mine === latest.current) setBaseline(b); },
      (e: unknown) => console.warn("content:baseline failed:", e),
    );
  }, []);
  useEffect(() => {
    load();
    return () => { latest.current++; };
  }, [load]);
  useAppEvent("content:baseline-changed", load);
  return baseline;
}

export interface Changes { baseline: Baseline | null; changes: TeaChange[]; editedTeas: number }

/** How `text` (teas.yaml, null while unknown) differs from the baseline's. No changes until both are known. */
export function useChanges(text: string | null): Changes {
  const baseline = useBaseline();
  const base = baseline?.teas;
  const changes = useMemo(() => (base === undefined || text === null ? [] : teaChanges(base, text)), [base, text]);
  return { baseline, changes, editedTeas: editedTeaCount(changes) };
}
