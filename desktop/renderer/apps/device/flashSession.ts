// The running install lives here, not in a component, so leaving the Device section cannot stop it.

import type { FlashableImageSet } from "../../../shared/firmware/imageSet";
import { runInstall } from "../../../shared/flash/flashDevice";
import { IDLE, type InstallDeps, type InstallState } from "../../../shared/flash/flashModel";

export interface FlashSession {
  get(): InstallState;
  subscribe(listener: () => void): () => void;
  /** Ignored while an install is running. */
  start(set: FlashableImageSet, erase: boolean): void;
}

export function createSession<P>(deps: InstallDeps<P>): FlashSession {
  let state = IDLE;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    start(set, erase) {
      if (state.status === "running") return;
      void runInstall(set, erase, deps, (next) => {
        state = next;
        for (const l of listeners) l();
      });
    },
  };
}
