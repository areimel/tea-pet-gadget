// The files that read the Host, against a fake one on a temporary folder: no Electron, no network.
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Host } from "../../electron/features/host";

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "host-"));
  vi.resetModules();   // the host, the log and the settings are module state
});
afterEach(() => {
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

async function setup(patch: Partial<Host> = {}) {
  const echo = vi.fn();
  const fake: Host = {
    userData: dir, sourceDir: join(dir, "source"), pythonResources: join(dir, "python"),
    appVersion: "1.0.0", packaged: false, logFile: "test.log", echo, emit: () => {},
    openHop: () => Promise.reject(new Error("no network")),
    fetch: () => Promise.reject(new Error("no network")),
    ...patch,
  };
  const { setHost } = await import("../../electron/features/host");
  setHost(fake);
  return { echo };
}

const logText = (): string => readFileSync(join(dir, "logs", "test.log"), "utf8");

describe("the engine's wiring on a host", () => {
  it("keeps JSON files in the host's data folder", async () => {
    await setup();
    const { readJson, readJsonFile, writeJson } = await import("../../electron/store/jsonStore");
    expect(readJsonFile("thing.json")).toEqual({ status: "missing" });
    expect(writeJson("thing.json", { a: 1 })).toBe(true);
    expect(JSON.parse(readFileSync(join(dir, "thing.json"), "utf8"))).toEqual({ a: 1 });
    expect(readJson("thing.json", (raw) => raw)).toEqual({ a: 1 });
  });

  it("logs to the host's file and echoes when not packaged", async () => {
    const { echo } = await setup();
    const { log } = await import("../../electron/features/logger");
    log.warn("scope", "hello");
    expect(logText()).toContain("WARN  [scope] hello");
    expect(echo).toHaveBeenCalledWith("warn", expect.stringContaining("hello"));
  });

  it("leaves it to the host whether a line is shown when packaged", async () => {
    const { echo } = await setup({ packaged: true });
    const { log } = await import("../../electron/features/logger");
    log.info("scope", "quiet");
    expect(logText()).toContain("quiet");
    expect(echo).toHaveBeenCalledWith("info", expect.stringContaining("quiet"));
  });

  it("still writes the file when echo throws", async () => {
    await setup({ echo: () => { throw new Error("closed"); } });
    const { log } = await import("../../electron/features/logger");
    expect(() => log.error("scope", "kept")).not.toThrow();
    expect(logText()).toContain("kept");
  });

  it("does not throw before the host is set", async () => {
    const shown = vi.spyOn(console, "error").mockImplementation(() => {});
    const { log } = await import("../../electron/features/logger");
    expect(() => log.info("scope", "early")).not.toThrow();
    expect(shown).toHaveBeenCalledWith(expect.stringContaining("early"));
    expect(existsSync(join(dir, "logs"))).toBe(false);
  });

  it("saves, reports and resets settings", async () => {
    await setup();
    const store = await import("../../electron/store/settingsStore");
    const seen: string[] = [];
    store.onSettingsChanged((s) => seen.push(s.mode));
    const mode = store.getSettings().mode === "dark" ? "light" : "dark";
    expect(store.updateSettings({ mode }).mode).toBe(mode);
    expect(JSON.parse(readFileSync(join(dir, "settings.json"), "utf8")).values.mode).toBe(mode);
    store.resetSettings();
    expect(existsSync(join(dir, "settings.json"))).toBe(false);
    expect(seen).toEqual([mode, store.getSettings().mode]);
  });

  it("downloads and fetches through the host", async () => {
    const openHop = vi.fn<Host["openHop"]>(() => Promise.reject(new Error("no network")));
    const fetch = vi.fn<Host["fetch"]>(async () => new Response('{"a":1}'));
    await setup({ openHop, fetch });
    const download = await import("../../electron/features/download");
    await expect(download.openHop("https://example.test/x", new AbortController().signal)).rejects.toThrow("no network");
    expect(openHop).toHaveBeenCalledOnce();
    const { fetchJson } = await import("../../electron/features/net");
    await expect(fetchJson("https://api.github.com/x", (raw) => raw)).resolves.toEqual({ a: 1 });
    expect(fetch).toHaveBeenCalledOnce();
  });
});
