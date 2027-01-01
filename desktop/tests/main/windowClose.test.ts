// The close guard in main with a fake window: no display or process.
import { beforeEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({ quit: vi.fn(), close: vi.fn() }));

vi.mock("electron", () => {
  class BrowserWindow {
    webContents = { on: () => {}, once: () => {} };
    on(): void {}
    once(): void {}
    isDestroyed(): boolean { return false; }
    isVisible(): boolean { return true; }
    isMinimized(): boolean { return false; }
    isAlwaysOnTop(): boolean { return false; }
    setAlwaysOnTop(): void {}
    setMenuBarVisibility(): void {}
    show(): void {}
    focus(): void {}
    close = fake.close;
    loadURL(): Promise<void> { return Promise.resolve(); }
  }
  return {
    BrowserWindow, app: { quit: fake.quit, isPackaged: true, isReady: () => true, commandLine: { getSwitchValue: () => "" } },
    screen: { getAllDisplays: () => [] }, session: {},
  };
});
vi.mock("../../electron/ipc/handle", () => ({ emit: () => {} }));
vi.mock("../../electron/features/logger", () => ({ log: { warn: () => {}, error: () => {} } }));
vi.mock("../../electron/features/appProtocol", () => ({ appUrl: () => "app://x" }));
vi.mock("../../electron/features/flash/serialPorts", () => ({ allowsSerial: () => false, setUpSerialPorts: () => {} }));
vi.mock("../../electron/store/settings", () => ({ getSettings: () => ({ keepOnTop: false }), onSettingsChanged: () => () => {} }));
vi.mock("../../electron/store/windowState", () => ({
  loadWindowState: () => ({}), fitToDisplays: () => ({}), trackWindowState: () => {},
}));

beforeEach(() => { vi.resetModules(); fake.quit.mockClear(); fake.close.mockClear(); });

describe("a quit held back for unsaved work", () => {
  it("is still a quit when the page saved, and so cleared the guard, before confirming", async () => {
    const w = await import("../../electron/window");
    w.createWindow({});
    w.setCloseGuard("Unsaved");
    const preventDefault = vi.fn();
    w.handleBeforeQuit({ preventDefault });
    expect(preventDefault).toHaveBeenCalled();
    w.setCloseGuard(null);
    w.confirmClose();
    expect(fake.quit).toHaveBeenCalled();
    expect(fake.close).not.toHaveBeenCalled();
  });
});
