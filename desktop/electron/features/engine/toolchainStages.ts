// The four install stages. Each one can be run again after being interrupted.
import { access, mkdir, mkdtemp, readdir, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import type { ToolchainStep } from "../../../shared/ipc/toolchain";
import type { DownloadedFile, FileOptions } from "../downloadCore";
import type { RunOptions, RunResult } from "./process";
import { kindFromOutput, ToolchainFailure } from "./toolchainErrors";
import { extractCommand, penvInstallCommand, pipInstallCommand, pkgInstallCommand, toolEnvFor, type Command, type ToolPaths } from "./toolchainPaths";
import { PYTHON_HOSTS, type PythonPin } from "./toolchainPins";

export interface StageContext {
  paths: ToolPaths;
  platform: NodeJS.Platform;
  env: NodeJS.ProcessEnv;           // the app's own environment, the base for childEnv
  pin: PythonPin;
  locks: { basic: string; full: string }; // file paths
  boardId: string;                  // the PlatformIO env the firmware is built with
  signal: AbortSignal;
  getProjectDir(): Promise<string>;
  download(o: FileOptions): Promise<DownloadedFile>;
  run(o: RunOptions): Promise<RunResult>;
  onProgress(received: number, total: number | null): void;
  onLine(line: string): void;
  log(message: string): void;
}

const TAIL = 40;

export const exists = (path: string): Promise<boolean> => access(path).then(() => true, () => false);

async function step(c: StageContext, cmd: Command, extra: { cwd?: string; env?: NodeJS.ProcessEnv } = {}): Promise<void> {
  c.signal.throwIfAborted();
  const tail: string[] = [];
  const result = await c.run({
    command: cmd.command, args: cmd.args, cwd: extra.cwd ?? c.paths.root, signal: c.signal,
    env: extra.env ?? toolEnvFor(c.env, c.paths, c.platform),
    onLine: (line) => {
      tail.push(line);
      if (tail.length > TAIL) tail.shift();
      c.onLine(line);
    },
  });
  c.signal.throwIfAborted();
  if (result.code === 0) return;
  c.log(`${cmd.command} ${cmd.args.join(" ")} failed (${result.code ?? result.signal})\n${tail.join("\n")}`);
  throw new ToolchainFailure(kindFromOutput(tail));
}

/** Downloads and unpacks beside the final place, then renames: a half-unpacked Python is never used. */
async function python(c: StageContext): Promise<void> {
  const { paths, pin } = c;
  for (const name of await readdir(paths.root)) {   // left behind by a killed app
    if (name.startsWith("python.tmp-")) await rm(join(paths.root, name), { recursive: true, force: true });
  }
  await rm(paths.downloads, { recursive: true, force: true });
  await mkdir(paths.downloads, { recursive: true });
  const archive = await c.download({
    url: pin.url, hosts: PYTHON_HOSTS, sha256: pin.sha256, size: pin.size, maxBytes: pin.size,
    dir: paths.downloads, fileName: "python.tar.gz", signal: c.signal,
    onProgress: (p) => c.onProgress(p.received, p.total ?? pin.size),
  });
  const tmp = await mkdtemp(join(paths.root, "python.tmp-"));
  try {
    await step(c, extractCommand(c.platform, c.env, archive.path, tmp), { env: c.env });
    await rm(paths.pythonDir, { recursive: true, force: true });
    await rename(join(tmp, "python"), paths.pythonDir);   // the archive's one top folder
    if (!(await exists(paths.python))) throw new ToolchainFailure("step", "The unpacked Python has no program in it");
  } finally {
    await rm(tmp, { recursive: true, force: true });
    await rm(paths.downloads, { recursive: true, force: true });
  }
}

async function firmwareTools(c: StageContext): Promise<void> {
  const projectDir = await c.getProjectDir();
  await step(c, pkgInstallCommand(c.paths, c.boardId, projectDir), { cwd: projectDir });
  if (!(await exists(c.paths.penvPython))) throw new ToolchainFailure("step", "The platform made no Python environment");
  if (!(await exists(c.paths.penvUv))) return c.log("No uv in the build environment; the first build installs PyYAML and Pillow");
  const env = { ...toolEnvFor(c.env, c.paths, c.platform), UV_CACHE_DIR: join(c.paths.coreDir, ".cache", "uv") };
  await step(c, penvInstallCommand(c.paths, c.locks.basic), { env });
}

export const STAGES: Record<ToolchainStep, (c: StageContext) => Promise<void>> = {
  python,
  packages: (c) => step(c, pipInstallCommand(c.paths, c.locks.basic)),
  platformio: (c) => step(c, pipInstallCommand(c.paths, c.locks.full)),
  "firmware-tools": firmwareTools,
};
