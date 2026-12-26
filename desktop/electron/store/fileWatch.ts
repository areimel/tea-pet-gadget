// Notices that another process changed a file in one folder. The folder is watched, not the file: a file that is
// replaced by a rename (every write here) or removed would end a watch on the file itself. No electron import.
import { mkdirSync, watch } from "node:fs";
import { log } from "../features/logger";

export const FILE_WATCH_DEBOUNCE_MS = 200;

/** Calls `onChange` shortly after one of `names` in `dir` changes, appears or goes. Returns "stop". */
export function watchFiles(dir: string, names: readonly string[], onChange: () => void, o: { debounceMs?: number } = {}): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const fire = (): void => {
    timer = undefined;
    try { onChange(); } catch (e) { log.warn("watch", `Could not look at ${names.join(", ")}`, e); }
  };
  mkdirSync(dir, { recursive: true });
  const watcher = watch(dir, (_event, file) => {
    if (stopped || timer !== undefined || (file !== null && !names.includes(String(file)))) return;
    timer = setTimeout(fire, o.debounceMs ?? FILE_WATCH_DEBOUNCE_MS);
  });
  watcher.on("error", (e) => log.warn("watch", `Stopped watching ${dir}`, e));
  return () => {
    stopped = true;
    clearTimeout(timer);
    watcher.close();
  };
}
