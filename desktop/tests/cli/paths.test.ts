import { describe, expect, it } from "vitest";
import { resolveDataDir, resolveResources } from "../../cli/paths";

const at = (platform: NodeJS.Platform, env: Record<string, string> = {}, flag?: string) =>
  resolveDataDir({ platform, env, flag, home: platform === "win32" ? "C:\\Users\\a" : "/home/a", cwd: platform === "win32" ? "C:\\w" : "/w" });

describe("the data folder", () => {
  it("is the app's own on each platform", () => {
    expect(at("linux")).toBe("/home/a/.config/tea-pet-studio");
    expect(at("linux", { XDG_CONFIG_HOME: "/cfg" })).toBe("/cfg/tea-pet-studio");
    expect(at("darwin")).toBe("/home/a/Library/Application Support/tea-pet-studio");
    expect(at("win32", { APPDATA: "D:\\Roam" })).toBe("D:\\Roam\\tea-pet-studio");
    expect(at("win32")).toBe("C:\\Users\\a\\AppData\\Roaming\\tea-pet-studio");
  });

  it("can be chosen: the option first, then the variable", () => {
    expect(at("linux", { TEA_PET_DATA_DIR: "/env" })).toBe("/env");
    expect(at("linux", { TEA_PET_DATA_DIR: "/env" }, "sub")).toBe("/w/sub");
    expect(at("linux", { TEA_PET_DATA_DIR: "rel" })).toBe("/w/rel");
    expect(at("linux", { TEA_PET_DATA_DIR: "" }, "/x")).toBe("/x");
  });

  it("is never the usual one when the chosen one is empty", () => {
    expect(() => at("linux", {}, "")).toThrow("--data-dir is empty");
    expect(() => at("linux", { TEA_PET_DATA_DIR: "" })).toThrow("TEA_PET_DATA_DIR is empty");
  });
});

describe("the shipped files", () => {
  it("are beside app.asar when packaged", () => {
    expect(resolveResources("/opt/App/resources/app.asar/dist-electron", "linux"))
      .toEqual({ packaged: true, sourceDir: "/opt/App/resources/source", pythonResources: "/opt/App/resources/python" });
  });

  it("are in desktop/resources in development", () => {
    expect(resolveResources("/r/desktop/dist-electron", "linux"))
      .toEqual({ packaged: false, sourceDir: "/r/desktop/resources/source", pythonResources: "/r/desktop/resources/python" });
  });
});
