// The build's output: the last lines kept for the page, and new ones sent in batches.

export const LOG_LIMIT = 500;
export const LOG_INTERVAL_MS = 100;

export interface BuildLog {
  push(line: string): void;
  /** Everything kept. Sends what is waiting first, so nothing in this answer arrives again afterwards. */
  lines(): string[];
  flush(): void;
  clear(): void;
}

export function createBuildLog(send: (lines: string[]) => void, limit = LOG_LIMIT, intervalMs = LOG_INTERVAL_MS): BuildLog {
  let kept: string[] = [];
  let waiting: string[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;

  const trim = (list: string[]): void => { if (list.length > limit) list.splice(0, list.length - limit); };
  function flush(): void {
    clearTimeout(timer);
    timer = undefined;
    if (waiting.length === 0) return;
    const batch = waiting;
    waiting = [];
    send(batch);
  }
  return {
    push(line) {
      kept.push(line);
      waiting.push(line);
      trim(kept);
      trim(waiting);
      timer ??= setTimeout(flush, intervalMs);
    },
    lines() { flush(); return [...kept]; },
    flush,
    clear() {
      clearTimeout(timer);
      timer = undefined;
      kept = [];
      waiting = [];
    },
  };
}
