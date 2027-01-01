// The running install lives here, not in a component, so leaving the Device section cannot stop it.

import type { FlashableImageSet, ImageSource } from "../../../shared/firmware/imageSet";
import { runInstall } from "../../../shared/flash/flashDevice";
import { IDLE, type InstallDeps, type InstallState } from "../../../shared/flash/flashModel";

export const NOT_NOTED = "Installed, but the app could not note what was installed, so Home compares with the original teas.";

interface SessionDeps<P> extends InstallDeps<P> {
  /** Drops the note of what is on the device: it is about to be overwritten. */
  forgetInstall(): Promise<void>;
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
  const publish = (next: InstallState): void => {
    state = next;
    for (const l of listeners) l();
  };
  return {
    get: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    start(set, erase, port) {
      if (state.status === "running") return false;
      const used: InstallDeps<P> = {
        ...deps, beforeWrite: () => deps.forgetInstall(),
        ...(port === undefined ? {} : { requestPort: async () => port }),
      };
      void runInstall(set, erase, used, (next) => {
        if (next.status !== "done") return publish(next);
        // "Done" waits for the note, so that it can say when there is none. The device has the firmware either way.
        void deps.recordInstall(set.source, set.id).then(() => publish(next), (e: unknown) => {
          console.warn("flash:record-install failed:", e);
          publish({ ...next, note: NOT_NOTED });
        });
      });
      return true;
    },
  };
}
