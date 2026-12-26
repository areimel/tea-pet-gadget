import { describe, expect, it } from "vitest";
import { childEnv } from "../../electron/features/engine/childEnv";

const opts = { pythonBinDir: "/py/bin", platformioCoreDir: "/core", platform: "linux" as const };

describe("childEnv", () => {
  it("drops inherited Python, PlatformIO, IDF, pip and venv variables", () => {
    const env = childEnv({
      HOME: "/h", PATH: "/usr/bin", PYTHONPATH: "x", PYTHONHOME: "x", PLATFORMIO_PACKAGES_DIR: "x",
      IDF_PATH: "x", PIP_INDEX_URL: "x", VIRTUAL_ENV: "x", EMPTY: undefined,
    }, opts);
    expect(env).toEqual({
      HOME: "/h", PATH: "/py/bin:/usr/bin", PLATFORMIO_CORE_DIR: "/core", PLATFORMIO_SETTING_ENABLE_TELEMETRY: "false",
      PYTHONNOUSERSITE: "1", PYTHONDONTWRITEBYTECODE: "1",
    });
  });
  it("keeps Windows's Path casing, uses ; and leaves one path variable", () => {
    const env = childEnv({ Path: "C:\\Windows", PATH: "other", pythonpath: "x" },
      { ...opts, platform: "win32", pythonBinDir: ["C:\\py", "C:\\py\\Scripts"] });
    expect(env.Path).toBe("C:\\py;C:\\py\\Scripts;C:\\Windows");
    expect(env).not.toHaveProperty("PATH");
    expect(env).not.toHaveProperty("pythonpath");
  });
  it("adds no empty entry when there is no PATH", () => {
    expect(childEnv({}, opts).PATH).toBe("/py/bin");
    expect(childEnv({}, { ...opts, platform: "win32" }).Path).toBe("/py/bin");
  });
});
