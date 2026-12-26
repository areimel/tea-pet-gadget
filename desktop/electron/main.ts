import { app, protocol } from "electron";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { brand } from "../shared/brand";
import { setupDevCapture } from "./devCapture";
import { deliverDeepLink, markRendererGone, registerDeepLinks } from "./features/deepLink";
import { argvLink } from "./features/deepLinkParse";
import { buildService, shutdownBuild } from "./features/engine/build";
import { createQuitGate, settleWithin } from "./features/engine/lifecycle";
import { initToolchain, shutdownToolchain } from "./features/engine/toolchain";
import { shutdownValidation } from "./features/engine/validate";
import { prepareTree, settleContent, sourceDir } from "./features/engine/workspace";
import { log } from "./features/logger";
import { APP_SCHEME_ENTRY, applyDevCsp, registerAppProtocol } from "./features/appProtocol";
import { initUpdates, relaunchIfRequested, shutdownUpdates } from "./features/update";
import { registerIpc } from "./ipc/index";
import { buildMenu } from "./menu";
import { readLaunchOptions } from "./store/launchOptions";
import { X11_RELAUNCH_EXIT, needsX11Relaunch } from "./store/launchOptionsShape";
import { applySettingsToNative } from "./store/settings";
import { createWindow, getWindow, handleBeforeQuit, lockDownContents, lockDownSession, setWindowOpener, showWindow } from "./window";

/** The real shutdown path: after the close guard let the quit through (not from a before-quit that can still be cancelled). */
function shutdown(): void {
  shutdownUpdates();
  relaunchIfRequested();   // only after "Restart" in the update flow and a quit nothing held back
}

/** Ends the programs the app started and lets content writes finish. */
async function windDown(): Promise<void> {
  const done = await settleWithin([shutdownBuild, shutdownValidation, shutdownToolchain, settleContent]);
  if (!done) log.warn("main", "Quitting before all work had ended");
}
const quitGate = createQuitGate(windDown, () => app.quit());

function startEngine(): void {
  initToolchain({
    getProjectDir: () => prepareTree("build"),
    firmwareKey: () => readFile(join(sourceDir(), "platformio.ini"), "utf8"),
  });
  buildService();
}

function openMainWindow(): void {
  createWindow({ onClosed: markRendererGone });
}
setWindowOpener(openMainWindow);   // showWindow() reopens a closed window (macOS)

// The product name has spaces and ESP toolchains can fail on such paths, so the data folder is named after the
// package. Before anything reads userData; --user-data-dir (tests, captures) keeps its own folder.
if (!app.commandLine.hasSwitch("user-data-dir")) app.setPath("userData", join(app.getPath("appData"), brand.packageName));
if (process.platform === "win32") app.setAppUserModelId(brand.appId);
protocol.registerSchemesAsPrivileged([APP_SCHEME_ENTRY]); // privileged schemes: once, before ready

process.on("uncaughtException", (e) => log.error("main", "Uncaught exception", e));
process.on("unhandledRejection", (e) => log.error("main", "Unhandled rejection", e));

// Linux with "Use X11" on: start again with --ozone-platform=x11 on the real command line (see needsX11Relaunch).
// Packaged, the app relaunches itself; in dev, scripts/dev.mjs restarts Electron when it sees X11_RELAUNCH_EXIT.
const relaunchX11 = needsX11Relaunch({
  platform: process.platform, linuxX11: readLaunchOptions().linuxX11, ozone: app.commandLine.getSwitchValue("ozone-platform"),
});

if (relaunchX11) {
  if (app.isPackaged) app.relaunch({ args: [...process.argv.slice(1), "--ozone-platform=x11"] });
  app.exit(app.isPackaged ? 0 : X11_RELAUNCH_EXIT);
} else if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", (_e, argv) => {
    showWindow();
    const link = argvLink(argv);
    if (link) deliverDeepLink(link);
  });
  app.on("web-contents-created", (_e, contents) => lockDownContents(contents));
  app.on("activate", () => { if (!getWindow()) openMainWindow(); });                // macOS dock click
  // The close guard is asked first; nothing is stopped until the quit is certain.
  app.on("before-quit", (e) => { handleBeforeQuit(e); if (!e.defaultPrevented && quitGate(e)) shutdown(); });
  // The app stays alive without a window on macOS only.
  app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
  for (const sig of ["SIGINT", "SIGTERM"] as const) {
    process.on(sig, () => { void windDown().then(() => { shutdown(); app.exit(0); }); });
  }
  registerDeepLinks(deliverDeepLink);

  void app.whenReady().then(() => {
    log.info("main", `Starting ${brand.name} ${app.getVersion()} (${process.platform}, electron ${process.versions.electron})`);
    lockDownSession();
    const dev = process.env.VITE_DEV_SERVER_URL;
    if (dev) applyDevCsp(dev); else registerAppProtocol();
    registerIpc();
    startEngine();
    openMainWindow();
    applySettingsToNative();
    const win = getWindow();
    if (win) setupDevCapture(win);
    buildMenu();
    initUpdates();
  });
}
