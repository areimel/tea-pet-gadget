// The app's one toolchain, in <userData>/toolchain. The main process calls initToolchain() once when ready
// and shutdownToolchain() on quit; everything else here is for the IPC handlers, validation and building.
import { app } from "electron";
import { join } from "node:path";
import type { ToolchainLevel, ToolchainState } from "../../../shared/ipc/toolchain";
import { emit } from "../../ipc/handle";
import { downloadFile } from "../download";
import { log } from "../logger";
import { runProcess } from "./process";
import { createToolchain, type ManagerDeps, type Toolchain } from "./toolchainManager";
import type { Command } from "./toolchainPaths";

export type ToolchainOptions = Pick<ManagerDeps, "getProjectDir" | "firmwareKey">;

let current: Toolchain | null = null;

export function initToolchain(options: ToolchainOptions): void {
  current ??= createToolchain({
    ...options,
    root: join(app.getPath("userData"), "toolchain"),
    resourcesDir: app.isPackaged ? join(process.resourcesPath, "python") : join(app.getAppPath(), "resources", "python"),
    platform: process.platform,
    arch: process.arch,
    env: process.env,
    boardId: __PROJECT__.board.id,
    download: downloadFile,
    run: (o) => runProcess(o),
    log: (message) => log.warn("toolchain", message),
    onState: (state) => emit("toolchain:changed", state),
  });
}

export function toolchain(): Toolchain {
  if (!current) throw new Error("The toolchain is not set up yet");
  return current;
}

/** Aborts a running install and waits for its programs to end. */
export const shutdownToolchain = async (): Promise<void> => { await current?.shutdown(); };

export const pythonPath = (): string | null => current?.pythonPath() ?? null;
export const currentLevel = (): ToolchainLevel => current?.currentLevel() ?? "none";
export const toolEnv = (): Record<string, string> => toolchain().toolEnv();
export const pioCommand = (): Command => toolchain().pioCommand();
export const toolchainState = (): Promise<ToolchainState> => toolchain().state();
