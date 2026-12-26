// Waiting for work that reports its state as it goes. Pure: the work is passed in.
export interface Watched<S> {
  subscribe(listener: (state: S) => void): () => void;
  get(): Promise<S>;
  isDone(state: S): boolean;
  signal?: AbortSignal;
  /** Ends the work and resolves once it has ended. */
  cancel?(): Promise<void>;
}

/** The first state that is done: from the stream, or already there. Ctrl+C cancels and gives the state after. */
export async function waitForEnd<S>(w: Watched<S>): Promise<S> {
  let off = (): void => undefined;
  let stop = (): void => undefined;
  try {
    return await new Promise<S>((resolve, reject) => {
      const check = (state: S): void => { if (w.isDone(state)) resolve(state); };
      off = w.subscribe(check);
      stop = () => { void (async () => { await w.cancel?.(); resolve(await w.get()); })().catch(reject); };
      if (w.signal?.aborted) stop();
      else {
        w.signal?.addEventListener("abort", stop, { once: true });
        w.get().then(check, reject);
      }
    });
  } finally {
    off();
    w.signal?.removeEventListener("abort", stop);
  }
}
