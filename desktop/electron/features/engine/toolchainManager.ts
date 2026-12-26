// One toolchain operation at a time: install, repair, remove, cancel. No electron import; see toolchain.ts.
import { mkdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import type { ToolchainLevel, ToolchainState, ToolchainStep } from "../../../shared/ipc/toolchain";
import { FAILURE_MESSAGES, failureKind, ToolchainFailure } from "./toolchainErrors";
import { levelFrom, readDone, removeMarkers, stageKeys, STEPS, writeMarker, type StageKeys } from "./toolchainMarkers";
import { pioCommandFor, toolEnvFor, toolPaths, type Command } from "./toolchainPaths";
import { REQUIRED_FREE_BYTES, selectPythonPin } from "./toolchainPins";
import { folderBytes, freeBytes } from "./toolchainSize";
import { exists, STAGES, type StageContext } from "./toolchainStages";
import { initialState, reduce, type ToolchainEvent, type ToolchainTarget } from "./toolchainState";

export const BUSY_MESSAGE = "The tools are already being set up or removed. Wait, or cancel first.";
const EMIT_EVERY_MS = 150;

export interface ManagerDeps extends Pick<StageContext, "platform" | "env" | "boardId" | "getProjectDir" | "download" | "run" | "log"> {
  root: string;                 // <userData>/toolchain
  resourcesDir: string;         // holds the lock files
  arch: string;
  firmwareKey?(): Promise<string>; // the shipped platformio.ini's text: a change makes "firmware-tools" due again
  freeBytes?(dir: string): Promise<number>;
  onState(state: ToolchainState): void;
  lock?(what: string): Promise<() => void> | (() => void);   // shared with other processes; throws BusyError
}

export function createToolchain(d: ManagerDeps) {
  const paths = toolPaths(d.root, d.platform);
  const locks = { basic: join(d.resourcesDir, "basic.lock.txt"), full: join(d.resourcesDir, "full.lock.txt") };
  const pin = selectPythonPin(d.platform, d.arch);
  let state = initialState;
  let running: { abort: AbortController; done: Promise<void> } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function flush(): void {
    clearTimeout(timer);
    timer = undefined;
    d.onState(state);
  }
  /** Output lines and download progress are many: those reach the page a few times a second. */
  function dispatch(e: ToolchainEvent): void {
    const next = reduce(state, e);
    if (next === state) return;
    state = next;
    if (e.type !== "output" && e.type !== "progress") flush();
    else timer ??= setTimeout(flush, EMIT_EVERY_MS);
  }

  async function keys(): Promise<StageKeys> {
    return stageKeys({
      python: pin?.sha256 ?? "",
      basicLock: await readFile(locks.basic, "utf8"),
      fullLock: await readFile(locks.full, "utf8"),
      firmware: (await d.firmwareKey?.()) ?? "",
    });
  }
  async function done(k: StageKeys): Promise<Set<ToolchainStep>> {
    if (!(await exists(paths.python))) return new Set();
    const set = await readDone(paths.markers, k);
    if (!(await exists(paths.coreDir))) set.delete("firmware-tools");
    return set;
  }
  const detectLevel = async (): Promise<void> => dispatch({ type: "level", level: levelFrom(await done(await keys())) });
  // The walk over the tools takes seconds once they are installed; shutdown ends it so a short command can exit.
  const sizing = new AbortController();
  const measure = async (): Promise<void> => dispatch({ type: "disk", bytes: await folderBytes(paths.root, sizing.signal) });

  const ready = detectLevel().catch((e) => d.log(`Could not check the tools: ${String(e)}`));
  void ready.then(measure).catch(() => undefined);

  async function installStages(target: ToolchainTarget, signal: AbortSignal): Promise<void> {
    if (!pin) throw new ToolchainFailure("unsupported");
    await mkdir(paths.root, { recursive: true });
    const k = await keys();
    const have = await done(k);
    const due = STEPS[target].filter((s) => !have.has(s));
    if (due.length > 0 && target === "full") {
      const needed = REQUIRED_FREE_BYTES - ((await folderBytes(paths.root)) ?? 0); // what is there counts
      if ((await (d.freeBytes ?? freeBytes)(paths.root)) < needed) throw new ToolchainFailure("disk");
    }
    const context: StageContext = {
      ...d, paths, pin, locks, signal,
      onProgress: (received, total) => dispatch({ type: "progress", received, total }),
      // The page is never shown where the app keeps things.
      onLine: (line) => dispatch({ type: "output", line: line.replaceAll(paths.root, "tools") }),
    };
    for (const step of due) {
      signal.throwIfAborted();
      dispatch({ type: "step", step });
      // A new Python takes its packages with it; otherwise only this stage is in doubt.
      await removeMarkers(paths.markers, step === "python" ? STEPS.full : [step]);
      await STAGES[step](context);
      await writeMarker(paths.markers, step, k);
      await detectLevel();
    }
  }

  /**
   * Runs `work` as the one operation; its failure ends up in state.error, not in the promise. Like a second call
   * here, another process being busy rejects the promise and leaves the state alone.
   */
  function operate(what: string, start: ToolchainEvent, work: (signal: AbortSignal) => Promise<void>): Promise<void> {
    if (running) return Promise.reject(new Error(BUSY_MESSAGE));
    const abort = new AbortController();
    const done_ = (async () => {
      let release: (() => void) | undefined;
      if (d.lock) {
        try {
          release = await Promise.resolve().then(() => d.lock?.(what));   // later, so `running` is set by now
        } catch (e) {
          running = null;
          throw e;
        }
        if (abort.signal.aborted) { release?.(); running = null; return; }
      }
      let error: string | null = null;
      try {
        await ready;
        dispatch(start);
        await work(abort.signal);
      } catch (e) {
        if (!abort.signal.aborted) {
          error = FAILURE_MESSAGES[failureKind(e)];
          d.log(`Toolchain: ${e instanceof Error ? (e.stack ?? e.message) : String(e)}`);
        }
      }
      await detectLevel().catch(() => undefined);
      release?.();
      running = null;
      dispatch({ type: "finished", error });
      void measure().catch(() => undefined);
    })();
    running = { abort, done: done_ };
    return done_;
  }

  async function cancel(): Promise<void> {
    running?.abort.abort();
    await running?.done.catch(() => undefined);    // a refusal is for whoever asked
  }

  return {
    install: (target: ToolchainTarget): Promise<void> => operate("setting up the build tools", { type: "install", target }, (s) => installStages(target, s)),
    repair: (): Promise<void> => operate("repairing the build tools", { type: "install", target: "full" }, async (s) => {
      await removeMarkers(paths.markers, ["platformio", "firmware-tools"]);
      await rm(paths.coreDir, { recursive: true, force: true, maxRetries: 3 });
      await installStages("full", s);
    }),
    remove: (): Promise<void> => operate("removing the build tools", { type: "remove" }, async () => {
      await removeMarkers(paths.markers, STEPS.full);
      await rm(paths.root, { recursive: true, force: true, maxRetries: 3 });
    }),
    cancel,
    shutdown: async () => { sizing.abort(); await cancel(); },
    /** Another program may have set up or removed the tools: look at the disk again. */
    async refresh(): Promise<void> {
      await ready;
      if (running) return;
      await detectLevel();
      void measure().catch(() => undefined);
    },
    async state(): Promise<ToolchainState> { await ready; return state; },
    currentLevel: (): ToolchainLevel => state.level,
    pythonPath: (): string | null => (state.level === "none" ? null : paths.python),
    toolEnv: (): Record<string, string> => toolEnvFor(d.env, paths, d.platform),
    pioCommand: (): Command => pioCommandFor(paths),
  };
}
export type Toolchain = ReturnType<typeof createToolchain>;
