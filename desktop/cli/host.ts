// The command line's Host: what the engine gets without Electron. run.ts installs it before a command runs.
import { homedir } from "node:os";
import type { Host } from "../electron/features/host";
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

export function nodeHost({ dataDir, env, cwd, verbose, echo }: NodeHostOptions): Host {
  const { packaged, sourceDir, pythonResources } = resolveResources(__dirname, process.platform);
  return {
    userData: resolveDataDir({ flag: dataDir, env, cwd, platform: process.platform, home: homedir() }),
    sourceDir,
    pythonResources,
    appVersion: __APP_VERSION__,
    // logger.ts echoes only when this is false; --verbose asks for the echo in the app too.
    packaged: packaged && !verbose,
    logFile: "cli.log",
    echo: (level, line) => { if (verbose && level !== "info") echo(line); },
    emit: (event, ...payload) => emitEvent(event, payload[0]),
    openHop: (url, signal) => openHop(url, signal),
    fetch: (url, init) => fetch(url, init),
  };
}
