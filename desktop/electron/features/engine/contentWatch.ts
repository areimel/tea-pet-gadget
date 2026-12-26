// Notices content changed by another process (the command line) and has the store tell its listeners, as it does
// for its own changes. No electron import.
import { mkdirSync, watch } from "node:fs";
import type { ContentStore } from "./contentStore";

export const WATCH_DEBOUNCE_MS = 200;

/**
 * Returns the function that stops watching. Every change by the store takes the lock file in the content folder
 * itself, so watching that one folder hears of all of them, however deep the changed file is.
 */
export function watchContent(store: ContentStore, o: { debounceMs?: number; log?(message: string): void } = {}): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const schedule = (): void => {
    if (stopped || timer !== undefined) return;
    timer = setTimeout(() => { timer = undefined; void check(); }, o.debounceMs ?? WATCH_DEBOUNCE_MS);
  };

  async function check(): Promise<void> {
    try {
      // First without the lock: taking it makes a file here, which would wake this watcher again for ever.
      if (stopped || !(await store.differs())) return;
      await store.locked(async () => { if (!stopped && (await store.differs())) await store.changed(); });
    } catch (e) {
      o.log?.(`Could not look for outside changes: ${String(e)}`);
    }
  }

  mkdirSync(store.contentDir, { recursive: true });
  const watcher = watch(store.contentDir, schedule);
  watcher.on("error", (e) => o.log?.(`Stopped watching the content folder: ${String(e)}`));
  // What is there now is the starting point, unless the store has already announced something.
  void store.locked(() => store.remember()).catch((e: unknown) => o.log?.(`Could not look at the content: ${String(e)}`));

  return () => {
    stopped = true;
    clearTimeout(timer);
    watcher.close();
  };
}
