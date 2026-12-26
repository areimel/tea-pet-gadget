// Runs one child process: no shell, output as clean lines, and a cancel that takes the whole tree with it.
import { spawn, type SpawnOptions } from "node:child_process";
import type { EventEmitter } from "node:events";
import { killPlan, lineSplitter, type KillStep } from "./processCore";

export const KILL_GRACE_MS = 5000;

export type OutputStream = "stdout" | "stderr";
export interface RunOptions {
  command: string;
  args: readonly string[];
  cwd?: string;
  env?: NodeJS.ProcessEnv;               // the whole environment (see childEnv.ts); omitted = inherited
  onLine?(line: string, stream: OutputStream): void;
  signal?: AbortSignal;                  // cancels the process tree; the promise still resolves
}
export interface RunResult { code: number | null; signal: NodeJS.Signals | null }

/** What this file needs of a ChildProcess; a test fakes it with two emitters. */
export interface Child extends EventEmitter {
  pid?: number;
  stdout: (EventEmitter & { destroy?(): void }) | null;
  stderr: (EventEmitter & { destroy?(): void }) | null;
  kill(signal?: NodeJS.Signals): boolean;
}
export interface RunDeps {
  spawn(command: string, args: readonly string[], options: SpawnOptions): Child;
  kill(pid: number, signal: NodeJS.Signals): void;
  platform: NodeJS.Platform;
  graceMs: number;
}
const realDeps: RunDeps = {
  spawn: (command, args, options) => spawn(command, args, options),
  kill: (pid, signal) => { process.kill(pid, signal); },
  platform: process.platform,
  graceMs: KILL_GRACE_MS,
};

/**
 * Resolves with the exit code or signal once the process has ended and its output is read; a failed exit is
 * not a rejection. Rejects only when the process could not be started. After a cancel, check signal.aborted:
 * on Windows the result looks like an ordinary failure.
 */
export function runProcess(o: RunOptions, deps: RunDeps = realDeps): Promise<RunResult> {
  if (o.signal?.aborted) return Promise.resolve({ code: null, signal: "SIGTERM" });
  return new Promise<RunResult>((resolve, reject) => {
    const child = deps.spawn(o.command, o.args, {
      cwd: o.cwd, env: o.env, shell: false, windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
      detached: killPlan(deps.platform, 0).detached,
    });
    const splitters = (["stdout", "stderr"] as const).map((name) => {
      const splitter = lineSplitter((line) => {
        try { o.onLine?.(line, name); } catch { /* a listener's bug must not crash the main process */ }
      });
      child[name]?.on("data", (chunk: Buffer) => splitter.push(chunk));
      return splitter;
    });

    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    let settled = false;

    const run = (step: KillStep): void => {
      try {
        if (step.kind === "signal") { deps.kill(step.pid, step.signal); return; }
        const killer = deps.spawn(step.command, step.args, { shell: false, windowsHide: true, stdio: "ignore" });
        killer.on("error", () => { child.kill(); });
      } catch { /* already gone */ }
    };
    const finish = (result: RunResult): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      o.signal?.removeEventListener("abort", cancel);
      for (const s of splitters) s.end();
      resolve(result);
    };
    function cancel(): void {
      if (child.pid === undefined) return;
      cancelled = true;
      const plan = killPlan(deps.platform, child.pid);
      run(plan.first);
      timer = setTimeout(() => {
        if (plan.force) run(plan.force);
        // Something outside the tree may still hold the pipes: stop waiting for them.
        timer = setTimeout(() => {
          child.stdout?.destroy?.();
          child.stderr?.destroy?.();
          finish({ code: null, signal: "SIGKILL" });
        }, deps.graceMs);
      }, deps.graceMs);
    }

    child.on("error", (e: Error) => {
      if (child.pid !== undefined) return; // a running child: "close" still follows
      settled = true;
      o.signal?.removeEventListener("abort", cancel);
      reject(e);
    });
    child.on("close", (code: number | null, signal: NodeJS.Signals | null) => {
      // Group members that ignored SIGTERM and let go of the pipes would otherwise survive the cancel.
      if (cancelled && !settled && child.pid !== undefined) {
        const { force } = killPlan(deps.platform, child.pid);
        if (force) run(force);
      }
      finish({ code, signal });
    });
    o.signal?.addEventListener("abort", cancel, { once: true });
  });
}
