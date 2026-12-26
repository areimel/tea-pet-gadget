// Starts and stops the engine (tools, build, checking, content) the same way in the app and the command line.
// No electron import: the host says where everything is.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { log } from "../logger";
import { buildService, shutdownBuild } from "./build";
import { watchContent } from "./contentWatch";
import { settleWithin } from "./lifecycle";
import { initToolchain, shutdownToolchain } from "./toolchain";
import { shutdownValidation } from "./validate";
import { contentStore, prepareTree, settleContent, sourceDir } from "./workspace";

let stopWatching: (() => void) | null = null;

/** `watch`: also notice content another program changed (the app does; a single command does not need to). */
export function startEngine(o: { watch: boolean }): void {
  initToolchain({
    getProjectDir: () => prepareTree("build"),
    firmwareKey: () => readFile(join(sourceDir(), "platformio.ini"), "utf8"),
  });
  buildService();
  if (o.watch) stopWatching ??= watchContent(contentStore(), { log: (m) => log.warn("content", m) });
}

/** Ends the programs the engine started and lets content writes finish. False: something did not end in time. */
export function stopEngine(): Promise<boolean> {
  stopWatching?.();
  stopWatching = null;
  return settleWithin([shutdownBuild, shutdownValidation, shutdownToolchain, settleContent]);
}
