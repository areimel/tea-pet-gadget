// One build at a time: start, cancel, the state and log the page sees, and whether the last build is still current.
// No electron import; see build.ts.
import { isBuilding } from "../../../shared/buildPhases";
import type { BuildState } from "../../../shared/ipc/build";
import type { ToolchainState } from "../../../shared/ipc/toolchain";
import { healContent, type BuildContent } from "./baseline";
import { createBuildLog } from "./buildLog";
import { initialBuildState, reduceBuild, type BuildEvent } from "./buildState";
import { BUILD_ERRORS, BuildFailure, runBuildSteps, type StepDeps } from "./buildSteps";
import { customVersion } from "./buildVersion";
import type { SourceInfo } from "./source";

export const RUNNING_MESSAGE = "A build is already running.";
export const NOT_READY_MESSAGE = "Set up the build tools first, then build.";

/** The last successful build, kept across restarts. */
export interface LastBuild {
  version: string; planHash: string | null; time: number; toolsKey: string;
  image?: string;                           // the saved image set's id
  content?: BuildContent;                   // what went into it, for the install record
}

export function healLastBuild(x: unknown): LastBuild | null {
  const o = (x ?? {}) as Record<string, unknown>;
  const { version, planHash, time, toolsKey } = o;
  if (typeof version !== "string" || typeof time !== "number" || typeof toolsKey !== "string") return null;
  const content = healContent(o.content);
  return {
    version, time, toolsKey, planHash: typeof planHash === "string" ? planHash : null,
    ...(typeof o.image === "string" && content ? { image: o.image, content } : {}),
  };
}

export interface BuildDeps extends StepDeps {
  sourceInfo(): Promise<SourceInfo>;
  tools(): Promise<Pick<ToolchainState, "level" | "phase">>;
  toolsKey(): Promise<string>;              // changes when a build needs other tools
  readLast(): Promise<LastBuild | null>;
  writeLast(last: LastBuild): Promise<void>;
  onState(state: BuildState): void;
  onLines(lines: string[]): void;
  log(message: string): void;
  lock?(what: string): Promise<() => void> | (() => void);   // shared with other processes; throws BusyError
  privateDir: string;                       // never shown to the page
  now?(): number;
}

export function createBuildService(d: BuildDeps) {
  let state = initialBuildState;
  let last: LastBuild | null = null;
  let running: { abort: AbortController; done: Promise<void> } | null = null;
  let starting = false;
  let closed = false;
  const buildLog = createBuildLog(d.onLines);

  function dispatch(e: BuildEvent): void {
    const next = reduceBuild(state, e);
    if (next === state) return;
    state = next;
    d.onState(state);
  }
  const line = (text: string): void => buildLog.push(text.replaceAll(d.privateDir, "app-data"));

  /** Call after the content changes. */
  async function refresh(): Promise<void> {
    const current = await d.planHash().catch(() => null);
    dispatch({ type: "up-to-date", value: current !== null && current === last?.planHash });
  }

  const ready = (async () => {
    const source = await d.sourceInfo();
    const toolsKey = await d.toolsKey();
    last = await d.readLast();
    dispatch({
      type: "loaded",
      workspace: { sourceVersion: source.version, sourceCommit: source.commit, firmwareVersion: customVersion(source.version) },
      firstBuild: last?.toolsKey !== toolsKey,
    });
    await refresh();
  })().catch((e: unknown) => d.log(`Could not read the build's starting state: ${String(e)}`));

  async function build(signal: AbortSignal, release: () => void): Promise<void> {
    const { firmwareVersion: version, sourceCommit: commit } = state.workspace;
    try {
      const built = await runBuildSteps(d, { version, commit, signal }, { event: dispatch, line });
      last = { version, ...built, time: (d.now ?? Date.now)(), toolsKey: await d.toolsKey() };
      await d.writeLast(last).catch((e: unknown) => d.log(`Could not save the build's summary: ${String(e)}`));
      await refresh();
      buildLog.flush();
      release();                                   // before anyone is told it is over
      dispatch({ type: "done" });
    } catch (e) {
      const detail = e instanceof Error ? e.message : String(e);
      if (signal.aborted) {
        release();
        buildLog.flush();
        dispatch({ type: "cancelled" });
        return;
      }
      d.log(`Build failed: ${detail}`);
      line(detail);
      buildLog.flush();
      release();
      dispatch({ type: "failed", error: BUILD_ERRORS[e instanceof BuildFailure ? e.phase : "preparing"] });
    }
  }

  async function cancel(): Promise<void> {
    running?.abort.abort();
    await running?.done;
  }

  return {
    ready,
    refresh: async (): Promise<void> => { await ready; await refresh(); },
    async state(): Promise<BuildState> { await ready; return state; },
    /** Another program may have built: take its summary if it is the newer one. */
    async reload(): Promise<void> {
      await ready;
      if (starting || running) return;
      const saved = await d.readLast();
      if (saved && (!last || saved.time >= last.time)) last = saved;
      dispatch({ type: "loaded", workspace: state.workspace, firstBuild: last?.toolsKey !== await d.toolsKey() });
      await refresh();
    },
    logLines: (): string[] => buildLog.lines(),
    /** Resolves once the build is under way, not when it ends. Rejects when another process is busy. */
    async start(): Promise<void> {
      if (starting || running) throw new Error(RUNNING_MESSAGE);
      starting = true;
      try {
        await ready;
        const tools = await d.tools();
        if (closed || tools.level !== "full" || tools.phase !== "idle") throw new Error(NOT_READY_MESSAGE);
        const release = (await d.lock?.("building the firmware")) ?? (() => {});
        const abort = new AbortController();
        try {
          if (closed) throw new Error(NOT_READY_MESSAGE);
          buildLog.clear();
          dispatch({ type: "start", at: (d.now ?? Date.now)() });   // the page clears its log on this
        } catch (e) {
          release();
          throw e;
        }
        if (!isBuilding(state.phase)) return release();
        const done = build(abort.signal, release).finally(() => { release(); running = null; });
        running = { abort, done };
      } finally {
        starting = false;
      }
    },
    cancel,
    /** Refuses further builds and waits for the running one's programs to end. */
    async shutdown(): Promise<void> {
      closed = true;
      await cancel();
    },
  };
}
export type BuildService = ReturnType<typeof createBuildService>;
