// The app's one toolchain, in <userData>/toolchain. The main process calls initToolchain() once when ready
// and shutdownToolchain() on quit; everything else here is for the IPC handlers, validation and building.
import { join } from "node:path";
import type { ToolchainLevel, ToolchainState } from "../../../shared/ipc/toolchain";
import { downloadFile } from "../download";
import { host } from "../host";
import { log } from "../logger";
import { runProcess } from "./process";
import { tryLock } from "./processLock";
import { createToolchain, type ManagerDeps, type Toolchain } from "./toolchainManager";
import type { Command } from "./toolchainPaths";
import { lockFile } from "./workspace";

export type ToolchainOptions = Pick<ManagerDeps, "getProjectDir" | "firmwareKey">;

let current: Toolchain | null = null;

/** Where the tools are installed. */
export const toolchainDir = (): string => join(host().userData, "toolchain");

export function initToolchain(options: ToolchainOptions): void {
  current ??= createToolchain({
    ...options,
    root: toolchainDir(),
    resourcesDir: host().pythonResources,
    platform: process.platform,
    arch: process.arch,
    env: process.env,
    boardId: __PROJECT__.board.id,
    download: downloadFile,
    run: (o) => runProcess(o),
    lock: (what) => tryLock(lockFile("work"), what),
    log: (message) => log.warn("toolchain", message),
    onState: (state) => host().emit("toolchain:changed", state),
  });
}

export function toolchain(): Toolchain {
  if (!current) throw new Error("The toolchain is not set up yet");
  return current;
}

/** Aborts a running install and waits for its programs to end. */
export async function shutdownToolchain(): Promise<void> {
  const ending = current;
  current = null;   // a later initToolchain() (the next command of an MCP server) starts a fresh one
  await ending?.shutdown();
}

export const pythonPath = (): string | null => current?.pythonPath() ?? null;
export const currentLevel = (): ToolchainLevel => current?.currentLevel() ?? "none";
export const toolEnv = (): Record<string, string> => toolchain().toolEnv();
export const pioCommand = (): Command => toolchain().pioCommand();
export const toolchainState = (): Promise<ToolchainState> => toolchain().state();
