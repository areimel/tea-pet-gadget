// Runs scripts/check_content.py on a tree and reads its answer. No electron import; see validate.ts.
import { join } from "node:path";
import { isContentSlug, type ContentId, type ValidationError, type ValidationResult } from "../../../shared/ipc/content";
import { supersededError } from "../../../shared/superseded";
import type { RunOptions, RunResult } from "./process";

export const CHECK_TIMEOUT_MS = 60_000;

export const UNREADABLE_MESSAGE = "Your content could not be checked. Try again, or reinstall the app if this keeps happening.";
export const TIMEOUT_MESSAGE = "Checking your content took too long and was stopped. Try again.";

/** The item a checker's project-relative `file` belongs to. */
export function contentIdOfFile(file: string): ContentId | null {
  if (file === "teas.yaml") return "teas";
  if (file === "title-sequence.yaml") return "title";
  const [first, second, third] = file.split("/");
  if (first === "pets" && isContentSlug(second)) return `pet:${second}`;
  if (first === "ui" && second === "themes" && isContentSlug(third)) return `theme:${third}`;
  return null;
}

const oneError = (message: string): ValidationResult => ({
  ok: false, ran: true, warnings: [], errors: [{ file: "", contentId: null, keyPath: "", message }],
});

/** The checker's JSON; null when it is not what the script prints or it reports an internal error. */
export function parseCheckOutput(stdout: string, code: number | null): ValidationResult | null {
  if (code !== 0 && code !== 1) return null;
  let value: unknown;
  try { value = JSON.parse(stdout); } catch { return null; }
  if (typeof value !== "object" || value === null) return null;
  const { ok, errors, warnings } = value as { ok?: unknown; errors?: unknown; warnings?: unknown };
  if (typeof ok !== "boolean" || !Array.isArray(errors) || !Array.isArray(warnings)) return null;
  if (!warnings.every((w) => typeof w === "string")) return null;
  const read: ValidationError[] = [];
  for (const e of errors as unknown[]) {
    const { file, keyPath, message } = (e ?? {}) as Record<string, unknown>;
    if (typeof file !== "string" || typeof keyPath !== "string" || typeof message !== "string") return null;
    read.push({ file, contentId: contentIdOfFile(file), keyPath, message });
  }
  if (ok !== (code === 0) || ok !== (read.length === 0)) return null;
  return { ok, errors: read, warnings: warnings as string[], ran: true };
}

export interface CheckDeps {
  python: string;
  env: Record<string, string>;
  run(o: RunOptions): Promise<RunResult>;
  log(message: string): void;
  timeoutMs?: number;
}

/** Never rejects for a bad or hung checker: that is one plain error. A cancel by `signal` rejects. */
export async function checkTree(tree: string, d: CheckDeps, signal?: AbortSignal): Promise<ValidationResult> {
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), d.timeoutMs ?? CHECK_TIMEOUT_MS);
  const out: string[] = [];
  const err: string[] = [];
  try {
    const { code } = await d.run({
      command: d.python,
      args: [join(tree, "scripts", "check_content.py"), "--project", tree],
      cwd: tree, env: d.env,
      signal: signal ? AbortSignal.any([signal, timeout.signal]) : timeout.signal,
      onLine: (line, stream) => { (stream === "stdout" ? out : err).push(line); },
    });
    signal?.throwIfAborted();
    if (timeout.signal.aborted) return oneError(TIMEOUT_MESSAGE);
    const result = parseCheckOutput(out.join("\n"), code);
    if (result) return result;
    d.log(`The content check failed (exit ${code})\n${[...out, ...err].slice(-40).join("\n")}`);
    return oneError(UNREADABLE_MESSAGE);
  } catch (e) {
    if (signal?.aborted) throw e;
    d.log(`The content check could not start: ${String(e)}`);
    return oneError(UNREADABLE_MESSAGE);
  } finally {
    clearTimeout(timer);
  }
}

export interface ValidatorDeps {
  python(): Promise<string | null>;                 // null: not installed yet
  tree(): Promise<string>;                          // syncs the tree to check
  check(tree: string, python: string, signal: AbortSignal): Promise<ValidationResult>;
}

const NOT_RUN: ValidationResult = { ok: true, errors: [], warnings: [], ran: false };

/** One check at a time. A request that is still waiting when a newer one arrives is superseded. */
export function createValidator(d: ValidatorDeps) {
  const abort = new AbortController();
  let running: Promise<unknown> | null = null;
  let waiting: { resolve(r: Promise<ValidationResult>): void; reject(e: Error): void } | null = null;

  async function once(): Promise<ValidationResult> {
    abort.signal.throwIfAborted();
    const python = await d.python();
    if (!python) return { ...NOT_RUN };
    const tree = await d.tree();
    abort.signal.throwIfAborted();
    return d.check(tree, python, abort.signal);
  }

  function start(): Promise<ValidationResult> {
    const result = once();
    const next = (): void => {
      running = null;
      const queued = waiting;
      waiting = null;
      queued?.resolve(start());
    };
    running = result.then(next, next);
    return result;
  }

  return {
    validate(): Promise<ValidationResult> {
      if (!running) return start();
      waiting?.reject(supersededError());
      return new Promise((resolve, reject) => { waiting = { resolve, reject }; });
    },
    /** Stops the running check and waits for its program to end. */
    async shutdown(): Promise<void> {
      abort.abort();
      waiting?.reject(supersededError());
      waiting = null;
      await running;
    },
  };
}
