// Where the private tools live and how they are called. Pure.
import { posix, win32 } from "node:path";
import { childEnv } from "./childEnv";

export interface ToolPaths {
  root: string;          // everything the app installs, and nothing of the user's
  downloads: string;
  markers: string;
  pythonDir: string;
  python: string;
  pythonBinDirs: string[];
  coreDir: string;       // PLATFORMIO_CORE_DIR
  penvPython: string;    // the venv the ESP32 platform makes inside coreDir; builds import from it
  penvUv: string;
}

export function toolPaths(root: string, platform: NodeJS.Platform): ToolPaths {
  const windows = platform === "win32";
  const { join } = windows ? win32 : posix;
  const pythonDir = join(root, "python");
  const coreDir = join(root, "platformio");
  const penvBin = join(coreDir, "penv", windows ? "Scripts" : "bin");
  return {
    root, coreDir, pythonDir,
    downloads: join(root, "downloads"),
    markers: join(root, "markers"),
    python: windows ? join(pythonDir, "python.exe") : join(pythonDir, "bin", "python3"),
    pythonBinDirs: windows ? [pythonDir, join(pythonDir, "Scripts")] : [join(pythonDir, "bin")],
    penvPython: join(penvBin, windows ? "python.exe" : "python"),
    penvUv: join(penvBin, windows ? "uv.exe" : "uv"),
  };
}

export const toolEnvFor = (base: NodeJS.ProcessEnv, p: ToolPaths, platform: NodeJS.Platform): Record<string, string> =>
  childEnv(base, { pythonBinDir: p.pythonBinDirs, platformioCoreDir: p.coreDir, platform });

export interface Command { command: string; args: string[] }

export const pioCommandFor = (p: ToolPaths): Command => ({ command: p.python, args: ["-m", "platformio"] });

/** The system tar. Named in full on Windows, where a GNU tar on PATH would choke on "C:" paths. */
export function extractCommand(platform: NodeJS.Platform, env: NodeJS.ProcessEnv, archive: string, into: string): Command {
  const command = platform === "win32" ? win32.join(env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe") : "tar";
  return { command, args: ["-xzf", archive, "-C", into] };
}

const HASHED = ["--require-hashes", "--only-binary", ":all:"];

/** --isolated: the user's pip settings and PIP_ variables play no part. */
export const pipInstallCommand = (p: ToolPaths, lock: string): Command => ({
  command: p.python,
  args: ["-m", "pip", "--isolated", "--no-cache-dir", "--disable-pip-version-check", "install", "--no-input", ...HASHED, "-r", lock],
});

export const pkgInstallCommand = (p: ToolPaths, env: string, projectDir: string): Command => {
  const pio = pioCommandFor(p);
  return { command: pio.command, args: [...pio.args, "pkg", "install", "-e", env, "-d", projectDir] };
};

/** PyYAML and Pillow into the build's venv, so the first build's pre-script finds them and downloads nothing. */
export const penvInstallCommand = (p: ToolPaths, lock: string): Command => ({
  command: p.penvUv,
  args: ["pip", "install", "--no-config", `--python=${p.penvPython}`, ...HASHED, "-r", lock],
});
