// Starts and stops the engine (tools, build, checking, content) the same way in the app and the command line.
// No electron import: the host says where everything is.
import { readFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { existsSync } from "node:fs";
import { watchFiles } from "../../store/fileWatch";
import { watchSettings } from "../../store/settingsStore";
import { imageSets } from "../flash/imageSets";
import { host } from "../host";
import { log } from "../logger";
import { buildService, shutdownBuild } from "./build";
import { watchContent } from "./contentWatch";
import { settleWithin } from "./lifecycle";
import { initToolchain, shutdownToolchain, toolchain } from "./toolchain";
import { shutdownValidation } from "./validate";
import { contentStore, lockFile, prepareTree, settleContent, sourceDir } from "./workspace";

let stopWatching: (() => void) | null = null;

/**
 * Another program (the command line) may have set up tools, built or saved firmware: reads them again and tells the page. Safe to
 * call at any time; it leaves this program's own running work alone.
 */
export async function refreshFromDisk(): Promise<void> {
  try {
    await toolchain().refresh();
    await buildService().reload();
    for (const source of ["stock", "local"] as const) {
      const set = await imageSets().imageSet(source);
      if (set) host().emit("flash:image-set-changed", set);
    }
    host().emit("content:baseline-changed");     // it may have recorded an install
  } catch (e) {
    log.warn("engine", "Could not look for outside changes", e);
  }
}

/** Another process has finished a build, a change to the tools or a firmware download when its lock goes. */
function watchWork(): () => void {
  const locks = [lockFile("work"), lockFile("firmware")];
  return watchFiles(dirname(locks[0]), locks.map((l) => basename(l)), () => { if (!locks.some((l) => existsSync(l))) void refreshFromDisk(); });
}

/** `watch`: also notice what another program changed (the app does; a single command does not need to). */
export function startEngine(o: { watch: boolean }): void {
  initToolchain({
    getProjectDir: () => prepareTree("build"),
    firmwareKey: () => readFile(join(sourceDir(), "platformio.ini"), "utf8"),
  });
  buildService();
  if (o.watch && !stopWatching) {
    const stops = [watchContent(contentStore(), { log: (m) => log.warn("content", m) }), watchSettings(), watchWork()];
    stopWatching = () => { for (const stop of stops) stop(); };
  }
}

/** Ends the programs the engine started and lets content writes finish. False: something did not end in time. */
export function stopEngine(): Promise<boolean> {
  stopWatching?.();
  stopWatching = null;
  return settleWithin([shutdownBuild, shutdownValidation, shutdownToolchain, settleContent]);
}
