import { useCallback, useEffect, useRef } from "react";
import { useLatest } from "../hooks/useLatest";
import { AUTO_SAVE_MS, nextAttempted, saveStateOf, shouldAutoSave, type SaveStateWord } from "./autoSaveModel";

interface Doc {
  text: string;
  dirty: boolean;
  saving: boolean;
  sending: string | null;
  save(): Promise<void>;
}

/** Saves the document shortly after it changes, and again when it changed while a save was under way. */
export function useAutoSave({ text, dirty, saving, sending, save }: Doc): { saveState: SaveStateWord; saveNow(): void } {
  const attempted = useRef<string | null>(null);
  const latest = useLatest({ text, dirty, saving, save });
  attempted.current = nextAttempted({ text, dirty, saving, sending, attempted: attempted.current });

  const saveNow = useCallback(() => {
    const now = latest.current;
    if (!now.dirty || now.saving) return;
    attempted.current = now.text;
    void now.save();
  }, [latest]);

  useEffect(() => {
    if (!shouldAutoSave({ text, dirty, saving, attempted: attempted.current })) return;
    const timer = setTimeout(saveNow, AUTO_SAVE_MS);
    return () => clearTimeout(timer);
  }, [text, dirty, saving, saveNow]);

  return { saveState: saveStateOf({ text, dirty, saving, attempted: attempted.current }), saveNow };
}
