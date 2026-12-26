// Quitting waits for the app's own work: child programs run in their own process group and would outlive it.

export const QUIT_TIMEOUT_MS = 15_000;

/** Runs every task and resolves when all have ended, or after `ms`: false means something did not end in time. */
export async function settleWithin(tasks: readonly (() => Promise<unknown>)[], ms = QUIT_TIMEOUT_MS): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<boolean>((resolve) => { timer = setTimeout(() => resolve(false), ms); });
  const all = Promise.allSettled(tasks.map(async (task) => task())).then(() => true);
  try {
    return await Promise.race([all, timedOut]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * For "before-quit", after anything that may refuse the quit: holds the first quit back, winds down once,
 * then calls `quit` again, which this lets through.
 */
export function createQuitGate(windDown: () => Promise<unknown>, quit: () => void) {
  let started = false;
  let finished = false;
  return (e: { preventDefault(): void }): boolean => {
    if (finished) return true;
    e.preventDefault();
    if (started) return false;
    started = true;
    void windDown().catch(() => undefined).then(() => { finished = true; quit(); });
    return false;
  };
}
