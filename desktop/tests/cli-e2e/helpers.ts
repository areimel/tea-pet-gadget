// Spawns the built command line as a real process, always inside a temporary folder that is also its HOME.
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";

export const DESKTOP = resolve(import.meta.dirname, "../..");
export const BUNDLE = join(DESKTOP, "dist-electron", "cli.js");
export const ELECTRON = join(DESKTOP, "node_modules/electron/dist", process.platform === "win32" ? "electron.exe" : "electron");
export const hasElectron = existsSync(ELECTRON);
// `pnpm test:cli` downloads the binary first (install-electron). In CI its absence must fail, not skip the
// Electron cases without a word.
if (!hasElectron && process.env.CI) throw new Error(`Electron is not installed at ${ELECTRON}: run install-electron`);
const GUARD = join(import.meta.dirname, "guard.cjs");

export type Runtime = "node" | "electron";
export interface Result { code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }
export interface RunOptions {
  input?: string;
  env?: Record<string, string | undefined>;
  runtime?: Runtime;
  cwd?: string;
  timeoutMs?: number;
}

/** Arguments that would restart, read or write an attached device. No test may pass them. */
function forbid(args: readonly string[]): void {
  const at = args.indexOf("device");
  if (at >= 0 && ["info", "install"].includes(args[at + 1]) && args.some((a) => a === "--yes" || a === "-y")) {
    throw new Error(`The suite never runs '${args.join(" ")}'`);
  }
}

export function environment(home: string, extra: RunOptions["env"] = {}): NodeJS.ProcessEnv {
  return {
    PATH: process.env.PATH, HOME: home, USERPROFILE: home, APPDATA: join(home, "AppData"),
    NODE_OPTIONS: `--require "${GUARD}"`, ...extra,
  };
}

export function start(args: readonly string[], home: string, o: RunOptions = {}): ChildProcessWithoutNullStreams {
  forbid(args);
  const electron = o.runtime === "electron";
  return spawn(electron ? ELECTRON : process.execPath, [BUNDLE, ...args], {
    cwd: o.cwd ?? home,
    env: environment(home, { ...(electron ? { ELECTRON_RUN_AS_NODE: "1" } : {}), ...o.env }),
    detached: process.platform !== "win32",
  });
}

export function run(args: readonly string[], home: string, o: RunOptions = {}): Promise<Result> {
  return new Promise((done, reject) => {
    const child = start(args, home, o);
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    child.stdout.on("data", (c: Buffer) => out.push(c));
    child.stderr.on("data", (c: Buffer) => err.push(c));
    child.stdin.on("error", () => undefined);
    child.stdin.end(o.input ?? "");
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error(`tea-pet ${args.join(" ")} did not end in time`));
    }, o.timeoutMs ?? 60_000);
    child.on("error", reject);
    child.on("close", (code, signal) => {
      clearTimeout(timer);
      done({ code, signal, stdout: Buffer.concat(out).toString("utf8"), stderr: Buffer.concat(err).toString("utf8") });
    });
  });
}

/** A temporary folder with its own data folder ("data"), and ways to run commands on it. */
export function sandbox() {
  const dir = mkdtempSync(join(tmpdir(), "tea-pet-e2e-"));
  const data = join(dir, "data");
  const tp = (args: readonly string[], o?: RunOptions) => run([...args, "--data-dir", data], dir, o);
  return {
    dir,
    data,
    run: tp,
    /** Runs with --json, expects success and returns `data`. */
    async ok<T = any>(args: readonly string[], o?: RunOptions): Promise<T> {
      const r = await tp([...args, "--json"], o);
      if (r.code !== 0) throw new Error(`tea-pet ${args.join(" ")} ended with ${r.code}: ${r.stdout}${r.stderr}`);
      return envelope(r).data as T;
    },
    remove: () => rmSync(dir, { recursive: true, force: true }),
  };
}
export type Sandbox = ReturnType<typeof sandbox>;

/** The result line of a --json run: stdout must be exactly one line of JSON and nothing may be on stderr. */
export function envelope(r: Result): any {
  if (r.stderr !== "") throw new Error(`Unexpected stderr: ${r.stderr}`);
  if (!r.stdout.endsWith("\n") || r.stdout.trimEnd().includes("\n")) throw new Error(`Not one line: ${r.stdout.slice(0, 500)}`);
  return JSON.parse(r.stdout);
}

/** Every file under a folder with its hash, to tell whether anything at all was changed. */
export function snapshot(root: string): Record<string, string> {
  const found: Record<string, string> = {};
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (!name.includes("lock")) found[relative(root, path)] = createHash("sha256").update(readFileSync(path)).digest("hex");
    }
  };
  if (existsSync(root)) walk(root);
  return found;
}

export interface GuideCommand {
  name: string;
  args: { name: string; required?: boolean }[];
  flags: { name: string; required?: boolean }[];
  examples: string[];
  changes: string;
  destructive: boolean;
}

let guide: Promise<GuideCommand[]> | null = null;
export function commands(): Promise<GuideCommand[]> {
  guide ??= (async () => {
    const box = sandbox();
    const r = await box.run(["guide", "--format", "json"]);
    box.remove();
    const parsed = JSON.parse(r.stdout);
    return (parsed.data ?? parsed).groups.flatMap((g: { commands: GuideCommand[] }) => g.commands) as GuideCommand[];
  })();
  return guide;
}

/** Runs at most `size` of the jobs at once. */
export async function pool<T, R>(items: readonly T[], size: number, job: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    for (let at = next++; at < items.length; at = next++) results[at] = await job(items[at]);
  }));
  return results;
}

/** The words of an example line, with double quotes taken off. */
export const words = (example: string): string[] =>
  [...example.matchAll(/"([^"]*)"|(\S+)/g)].map((m) => m[1] ?? m[2]).slice(1);
