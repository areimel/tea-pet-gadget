// The command line's Host: what the engine gets without Electron. run.ts installs it before a command runs.
import { statSync } from "node:fs";
import { homedir } from "node:os";
import type { Host } from "../electron/features/host";
import { failed } from "./errors";
import { emitEvent } from "./events";
import { openHop } from "./hop";
import { resolveDataDir, resolveResources } from "./paths";

export interface NodeHostOptions {
  dataDir?: string;
  env: Readonly<Record<string, string | undefined>>;
  cwd: string;
  verbose: boolean;
  /** Where warnings and errors go with --verbose. */
  echo(line: string): void;
}

/** A folder that is not there yet is made when first needed; a file in its place never works. */
function requireFolder(path: string): void {
  let folder: boolean;
  try {
    folder = statSync(path).isDirectory();
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOTDIR") return;    // reported when it is used
    throw failed(`The data folder ${path} cannot be used: part of its path is a file, not a folder.`);
  }
  if (!folder) throw failed(`The data folder ${path} is a file, not a folder.`);
}

export function nodeHost({ dataDir, env, cwd, verbose, echo }: NodeHostOptions): Host {
  const { packaged, sourceDir, pythonResources } = resolveResources(__dirname, process.platform);
  const userData = resolveDataDir({ flag: dataDir, env, cwd, platform: process.platform, home: homedir() });
  requireFolder(userData);
  return {
    userData,
    sourceDir,
    pythonResources,
    appVersion: __APP_VERSION__,
    packaged,
    logFile: "cli.log",
    echo: (level, line) => { if (verbose && level !== "info") echo(line); },
    emit: (event, ...payload) => emitEvent(event, payload[0]),
    openHop: (url, signal) => openHop(url, signal),
    fetch: (url, init) => fetch(url, init),
  };
}
