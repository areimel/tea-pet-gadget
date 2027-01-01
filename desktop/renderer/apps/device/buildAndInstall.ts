// "Build and install" in one click: ask for the device's port on the click, build, then install through the
// Device section's session. The state lives here, so leaving Home does not lose it.

import { useSyncExternalStore } from "react";
import { isBuilding } from "../../../shared/buildPhases";
import { IDLE, portProblem, type InstallState } from "../../../shared/flash/flashModel";
import type { BuildState } from "../../../shared/ipc/build";
import type { ArgsOf, InvokeChannel, ResultOf } from "../../../shared/ipc";
import type { ToolchainState } from "../../../shared/ipc/toolchain";
import { isSuperseded, supersededError } from "../../../shared/superseded";
import { errorMessage } from "../../utils/errorMessage";
import type { BuildStep } from "./buildAndInstallModel";
import { devicePortAlive, requestDevicePort, session } from "./deviceSession";
import type { FlashSession } from "./flashSession";

export type BuildAndInstallStatus =
  | "idle" | "preparing" | "needsTools" | "building" | "needsInstallClick"
  | "installing" | "done" | "failed" | "cancelled";

export interface BuildAndInstallState {
  status: BuildAndInstallStatus;
  /** This run's build as main last reported it. */
  build: BuildState | null;
  /** The last build step that was running, which a failed build no longer says. */
  buildStep: BuildStep;
  /** This run's build finished, so installing can be tried again without building. */
  built: boolean;
  cancelling: boolean;
  install: InstallState;
  tools: ToolchainState | null;
  /** Why it stopped, when the build and install states do not say. */
  message: string | null;
}

interface BuildAndInstallDeps<P> {
  requestPort(): Promise<P>;
  portAlive(port: P): Promise<boolean>;
  session: FlashSession<P>;
  invoke<C extends InvokeChannel>(channel: C, ...args: ArgsOf<C>): Promise<ResultOf<C>>;
  onBuildChanged(listener: (state: BuildState) => void): () => void;
}

interface BuildAndInstall {
  get(): BuildAndInstallState;
  subscribe(listener: () => void): () => void;
  /**
   * Call directly from a click: the browser only gives a port then. Ignored while a run is under way.
   * `before` runs once the port is granted; a false answer stops the run before anything is built.
   */
  start(before?: () => Promise<boolean>): void;
  /** Call directly from a click. Installs the finished build; ignored before there is one. */
  installNow(): void;
  /** Stops a build. An install is never interrupted. */
  cancel(): void;
}

export const BUILDING_ELSEWHERE = "A build is already running. Wait for it to finish, then try again.";
export const INSTALLING_ELSEWHERE = "An install is already running. Wait for it to finish, then try again.";
export const PORT_LOST = "The device is no longer connected. Plug it in, then press Install now.";
export const NOT_SAVED = "Your teas could not be saved, so nothing was built. Save them, then try again.";
export const NO_FIRMWARE = "The build finished, but its firmware could not be found. Build again.";

const START: BuildAndInstallState = {
  status: "idle", build: null, buildStep: "preparing", built: false, cancelling: false,
  install: IDLE, tools: null, message: null,
};

const busy = (s: BuildAndInstallStatus): boolean => s === "preparing" || s === "building" || s === "installing";

export function createBuildAndInstall<P>(deps: BuildAndInstallDeps<P>): BuildAndInstall {
  let state = START;
  let run = 0;                       // a newer run (or a cancel) makes the older one's steps stop
  let buildStarted = false;          // build:start has answered, so the build is ours to cancel
  const listeners = new Set<() => void>();
  const set = (patch: Partial<BuildAndInstallState>): void => {
    state = { ...state, ...patch };
    for (const l of listeners) l();
  };
  const check = (mine: number): void => { if (mine !== run) throw supersededError(); };

  /** Asks now, while the click still counts; the answer is looked at later. */
  function askPort(): Promise<{ port: P } | { problem: string }> {
    return deps.requestPort().then(
      (port) => ({ port }),
      // Never rejects: the answer is not awaited when the run stops first.
      async () => ({ problem: portProblem(await deps.invoke("flash:port-outcome").catch(() => "one" as const)) }),
    );
  }

  function guard(mine: number, work: Promise<void>): void {
    work.catch((e: unknown) => {
      if (mine === run && !isSuperseded(e)) set({ status: "failed", cancelling: false, message: errorMessage(e) });
    });
  }

  async function install(mine: number, port: P): Promise<void> {
    const image = await deps.invoke("flash:image-set", "local");
    check(mine);
    if (!image) return set({ status: "failed", built: false, message: NO_FIRMWARE });
    const alive = await deps.portAlive(port);
    check(mine);
    if (!alive) return set({ status: "needsInstallClick", message: PORT_LOST });
    let off = (): void => {};
    const follow = (): void => {
      const now = deps.session.get();
      const status = now.status === "done" ? "done" : now.status === "failed" ? "failed" : "installing";
      if (status !== "installing") off();
      set({ status, install: now, message: null });
    };
    if (deps.session.get().status === "running") return set({ status: "needsInstallClick", message: INSTALLING_ELSEWHERE });
    off = deps.session.subscribe(follow);
    // Never erases: that is only for someone who ticked and confirmed it in the Device section.
    deps.session.start(image, false, port);
  }

  async function buildThenInstall(
    mine: number, asked: ReturnType<typeof askPort>, before?: () => Promise<boolean>,
  ): Promise<void> {
    const tools = await deps.invoke("toolchain:state");
    const earlier = await deps.invoke("build:state");
    check(mine);
    if (tools.level !== "full" || tools.phase !== "idle") return set({ status: "needsTools", tools, build: earlier });
    if (isBuilding(earlier.phase)) return set({ status: "failed", message: BUILDING_ELSEWHERE });
    const answer = await asked;
    check(mine);
    if ("problem" in answer) return set({ status: "failed", message: answer.problem });
    if (before) {
      const ready = await before();
      check(mine);
      if (!ready) return set({ status: "failed", message: NOT_SAVED });
    }

    let off = (): void => {};
    const ended = new Promise<BuildState>((resolve) => {
      off = deps.onBuildChanged((s) => {
        // Only the build started here: an older one keeps its own start time.
        if (mine !== run || s.startedAt === null || s.startedAt === earlier.startedAt) return;
        if (isBuilding(s.phase)) set({ build: s, buildStep: s.phase as BuildStep });
        else resolve(s);
      });
    });
    try {
      buildStarted = false;
      set({ status: "building", tools, build: null });
      await deps.invoke("build:start");
      check(mine);
      buildStarted = true;
      if (state.cancelling) await deps.invoke("build:cancel");
      const result = await ended;
      check(mine);
      if (result.phase !== "done" || state.cancelling) {
        const failed = result.phase === "failed";
        return set({ status: failed ? "failed" : "cancelled", build: result, cancelling: false });
      }
      set({ build: result, built: true });
    } finally {
      off();
    }
    await install(mine, answer.port);
  }

  return {
    get: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    start(before) {
      if (busy(state.status)) return;
      const mine = ++run;
      if (deps.session.get().status === "running") return set({ ...START, status: "failed", message: INSTALLING_ELSEWHERE });
      set({ ...START, status: "preparing" });
      guard(mine, buildThenInstall(mine, askPort(), before));
    },
    installNow() {
      if (!state.built || (state.status !== "needsInstallClick" && state.status !== "failed")) return;
      const mine = ++run;
      if (deps.session.get().status === "running") return set({ status: "needsInstallClick", message: INSTALLING_ELSEWHERE });
      set({ status: "installing", install: IDLE, message: null });
      const asked = askPort();
      guard(mine, asked.then((answer) => {
        check(mine);
        if ("problem" in answer) return set({ status: "needsInstallClick", message: answer.problem });
        return install(mine, answer.port);
      }));
    },
    cancel() {
      if (state.status === "preparing" || (state.status === "building" && state.built)) {
        run++;
        set({ status: "cancelled" });
      } else if (state.status === "building" && !state.cancelling) {
        const mine = run;
        set({ cancelling: true });
        if (buildStarted) guard(mine, deps.invoke("build:cancel"));
      } else if (state.status === "needsInstallClick") {
        run++;
        set(START);
      }
    },
  };
}

export const buildAndInstall: BuildAndInstall = createBuildAndInstall<SerialPort>({
  requestPort: requestDevicePort,
  portAlive: devicePortAlive,
  session,
  invoke: (channel, ...args) => window.app.invoke(channel, ...args),
  onBuildChanged: (listener) => window.app.on("build:changed", listener),
});

export function useBuildAndInstall(): BuildAndInstallState {
  return useSyncExternalStore(buildAndInstall.subscribe, buildAndInstall.get);
}
