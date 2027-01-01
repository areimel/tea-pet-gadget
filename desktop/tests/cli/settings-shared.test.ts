// The app and the command line each keep their own settings store on one folder: two fresh copies of the module.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Host } from "../../electron/features/host";

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "settings-shared-")); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

async function open() {
  vi.resetModules();
  const { setHost } = await import("../../electron/features/host");
  setHost({ userData: dir, packaged: true, logFile: "t.log", echo: () => {} } as unknown as Host);
  return import("../../electron/store/settingsStore");
}
const pause = () => new Promise((done) => setTimeout(done, 80));

describe("two programs on one settings file", () => {
  it("see each other's writes and do not undo them", async () => {
    const app = await open();
    const cli = await open();
    expect(app.getSettings().notifications).toBe(true);
    cli.updateSettings({ notifications: false });
    expect(app.getSettings().notifications).toBe(false);
    cli.updateSettings({ skippedVersion: "9.9.9" });
    app.updateSettings({ keepOnTop: true });
    expect(cli.getSettings()).toMatchObject({ notifications: false, skippedVersion: "9.9.9", keepOnTop: true });
    cli.resetSettings();
    expect(app.getSettings()).toMatchObject({ notifications: true, skippedVersion: null, keepOnTop: false });
  });

  it("tells the listeners about an outside change once, and about its own only once", async () => {
    const app = await open();
    const cli = await open();
    const heard = vi.fn();
    app.onSettingsChanged(heard);
    const stop = app.watchSettings({ debounceMs: 10 });
    app.updateSettings({ sidebarOpen: false });
    await pause();
    expect(heard).toHaveBeenCalledTimes(1);
    cli.updateSettings({ notifications: false });
    await vi.waitFor(() => expect(heard).toHaveBeenCalledTimes(2));
    expect(heard.mock.lastCall?.[0]).toMatchObject({ notifications: false });
    await pause();
    expect(heard).toHaveBeenCalledTimes(2);
    cli.resetSettings();
    await vi.waitFor(() => expect(heard).toHaveBeenCalledTimes(3));
    stop();
    cli.updateSettings({ keepOnTop: true });
    await pause();
    expect(heard).toHaveBeenCalledTimes(3);
  });

  it("waits for the other's lock, then gives up as busy", async () => {
    const app = await open();
    const { tryLock } = await import("../../electron/features/engine/processLock");
    const release = tryLock(join(dir, "locks", "settings.lock"), "a test");
    expect(() => app.updateSettings({ keepOnTop: true })).toThrow("busy");
    release();
    expect(app.updateSettings({ keepOnTop: true }).keepOnTop).toBe(true);
  });
});
