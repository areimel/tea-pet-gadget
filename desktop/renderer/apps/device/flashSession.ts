// The running install lives here, not in a component, so leaving the Device section cannot stop it.

import type { FlashableImageSet } from "../../../shared/firmware/imageSet";
import { runInstall } from "./flashDevice";
import { IDLE, type InstallDeps, type InstallState } from "./flashModel";

export interface FlashSession {
  get(): InstallState;
  subscribe(listener: () => void): () => void;
  /** Ignored while an install is running. */
  start(set: FlashableImageSet, erase: boolean): void;
  /** True when closing now would cut a write short and no screen is up to ask about it. */
  mustHoldClose(): boolean;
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
    // While the Device section is open its navigation guard asks; after it is left, only this holds.
    mustHoldClose: () => state.status === "running" && listeners.size === 0,
  };
}
