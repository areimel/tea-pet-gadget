import { describe, expect, it } from "vitest";
import { SETTINGS_VERSION, classifySettingsFile, defaultSettings, healSettings, healSettingsPatch } from "../../shared/settings";

describe("defaultSettings", () => {
  it("matches the contract defaults", () => {
    expect(defaultSettings()).toEqual({
      notifications: true, keepOnTop: false, sidebarOpen: true, autoCheckUpdates: true, skippedVersion: null,
    });
  });
});

describe("healSettings", () => {
  it("garbage gives defaults", () => {
    for (const raw of [undefined, null, 4, "x", [], {}]) expect(healSettings(raw)).toEqual(defaultSettings());
  });
  it("reads the stored envelope", () => {
    const values = { notifications: false, keepOnTop: true, sidebarOpen: false, autoCheckUpdates: false, skippedVersion: "1.2.3" };
    expect(healSettings({ version: SETTINGS_VERSION, values })).toEqual(values);
  });
  it("heals each key on its own and fills the rest", () => {
    expect(healSettings({ version: 1, values: { sidebarOpen: "no", keepOnTop: true, notifications: "no" } }))
      .toEqual({ ...defaultSettings(), keepOnTop: true });
  });
  it("a wrong-version envelope gives defaults, a bad version too", () => {
    const values = { keepOnTop: true };
    expect(healSettings({ version: SETTINGS_VERSION + 1, values })).toEqual(defaultSettings());
    expect(healSettings({ version: "1", values })).toEqual(defaultSettings());
    expect(healSettings({ values })).toEqual(defaultSettings());
  });
  it("also accepts bare values (an import bundle)", () => {
    expect(healSettings({ keepOnTop: true }).keepOnTop).toBe(true);
  });
});

describe("classifySettingsFile", () => {
  it("tells usable, newer and damaged files apart", () => {
    expect(classifySettingsFile({ version: 1, values: { keepOnTop: true } })).toBe("ok");
    expect(classifySettingsFile({ keepOnTop: true })).toBe("ok");
    expect(classifySettingsFile({ version: SETTINGS_VERSION + 1, values: {} })).toBe("newer");
    for (const raw of [null, 4, "x", [], { version: 1 }, { values: {} }, { version: "1", values: {} }, { version: 1, values: 7 }]) {
      expect(classifySettingsFile(raw), JSON.stringify(raw)).toBe("damaged");
    }
  });
});

describe("healSettingsPatch", () => {
  it("keeps valid keys only", () => {
    expect(healSettingsPatch({ sidebarOpen: false, keepOnTop: true, mode: "light", nope: 1 })).toEqual({ sidebarOpen: false, keepOnTop: true });
  });
  it("drops invalid values", () => {
    expect(healSettingsPatch({ notifications: "true", keepOnTop: "yes", sidebarOpen: 0, autoCheckUpdates: "no", skippedVersion: "1.2.3-beta.1" })).toEqual({});
  });
  it("non-objects give an empty patch", () => {
    for (const raw of [undefined, null, 1, "x", []]) expect(healSettingsPatch(raw)).toEqual({});
  });
});
