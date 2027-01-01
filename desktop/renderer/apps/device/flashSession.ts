// The running install lives here, not in a component, so leaving the Device section cannot stop it.

import type { FlashableImageSet, ImageSource } from "../../../shared/firmware/imageSet";
import { runInstall } from "../../../shared/flash/flashDevice";
import { IDLE, type InstallDeps, type InstallState } from "../../../shared/flash/flashModel";

export interface SessionDeps<P> extends InstallDeps<P> {
  /** Keeps a note of what is now on the device. */
  recordInstall(source: ImageSource, id: string): Promise<void>;
}

export interface FlashSession<P = unknown> {
  get(): InstallState;
  subscribe(listener: () => void): () => void;
  /**
   * False, and nothing happens, while an install is running. With `port` (already granted by an earlier
   * click) no port is asked for; without it this must be called from a click.
   */
  start(set: FlashableImageSet, erase: boolean, port?: P): boolean;
}

export function createSession<P>(deps: SessionDeps<P>): FlashSession<P> {
  let state = IDLE;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    start(set, erase, port) {
      if (state.status === "running") return false;
      const used: InstallDeps<P> = port === undefined ? deps : { ...deps, requestPort: async () => port };
      void runInstall(set, erase, used, (next) => {
        state = next;
        // The device has the firmware whether or not the note can be saved.
        if (next.status === "done") {
          deps.recordInstall(set.source, set.id).catch((e: unknown) => console.warn("flash:record-install failed:", e));
        }
        for (const l of listeners) l();
      });
      return true;
    },
  };
}
