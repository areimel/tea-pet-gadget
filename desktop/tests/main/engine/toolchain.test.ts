// The toolchain's pure parts: pins, lock files, commands, the state machine, errors and markers.
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DownloadError, isHttpsOnHost } from "../../../electron/features/downloadCore";
import { failureKind, kindFromOutput, ToolchainFailure } from "../../../electron/features/engine/toolchainErrors";
import { levelFrom, readDone, removeMarkers, stageKeys, writeMarker } from "../../../electron/features/engine/toolchainMarkers";
import * as paths from "../../../electron/features/engine/toolchainPaths";
import { PYTHON_HOSTS, PYTHON_VERSION, selectPythonPin } from "../../../electron/features/engine/toolchainPins";
import { detailOf, initialState, reduce, type ToolchainEvent } from "../../../electron/features/engine/toolchainState";
import { firmwareDir } from "../../../scripts/lib/repoPaths.mjs";

const desktop = resolve(import.meta.dirname, "../../..");

describe("Python pins", () => {
  it("has one for each computer type, on the allowed hosts", () => {
    for (const [platform, arch] of [["linux", "x64"], ["win32", "x64"], ["darwin", "arm64"], ["darwin", "x64"]] as const) {
      const pin = selectPythonPin(platform, arch);
      expect(pin, `${platform}-${arch}`).not.toBeNull();
      expect(isHttpsOnHost(pin!.url, PYTHON_HOSTS)).toBe(true);
      expect(pin!.url).toContain(PYTHON_VERSION);
      expect(pin!.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(pin!.size).toBeGreaterThan(0);
    }
    expect(selectPythonPin("linux", "arm64")).toBeNull();
  });
  it("is a Python that Pillow and the PlatformIO platform accept (3.11 to 3.14)", () => {
    const [major, minor] = PYTHON_VERSION.split(".").map(Number);
    expect(major).toBe(3);
    expect(minor).toBeGreaterThanOrEqual(11);
    expect(minor).toBeLessThanOrEqual(14);
  });
});

describe("lock files", () => {
  const pinsIn = async (path: string): Promise<Map<string, string>> => {
    const text = await readFile(path, "utf8");
    return new Map([...text.matchAll(/^([A-Za-z0-9_.-]+)==([^\s;\\]+)/gm)].map((m) => [m[1]!.toLowerCase(), m[2]!]));
  };
  it("pin what firmware/requirements.txt pins, every entry with a hash", async () => {
    const wanted = await pinsIn(resolve(firmwareDir, "requirements.txt"));
    for (const [name, names] of [["basic", ["pyyaml", "pillow"]], ["full", [...wanted.keys()]]] as const) {
      const file = resolve(desktop, `resources/python/${name}.lock.txt`);
      const locked = await pinsIn(file);
      for (const n of names) expect(locked.get(n), `${name}: ${n}`).toBe(wanted.get(n));
      const entries = (await readFile(file, "utf8")).split(/^(?=[A-Za-z0-9])/m).slice(1);
      expect(entries).toHaveLength(locked.size);
      for (const e of entries) expect(e).toContain("--hash=sha256:");
    }
    expect([...(await pinsIn(resolve(desktop, "resources/python/basic.lock.txt"))).keys()].sort()).toEqual(["pillow", "pyyaml"]);
  });
});

describe("commands", () => {
  const linux = paths.toolPaths("/data/toolchain", "linux");
  const windows = paths.toolPaths("C:\\data\\toolchain", "win32");
  it("places the programs per platform and keeps PlatformIO in the app's folder", () => {
    expect(linux.python).toBe("/data/toolchain/python/bin/python3");
    expect(windows.python).toBe("C:\\data\\toolchain\\python\\python.exe");
    const env = paths.toolEnvFor({ PATH: "/usr/bin", PLATFORMIO_CORE_DIR: "/home/me/.platformio" }, linux, "linux");
    expect(env.PLATFORMIO_CORE_DIR).toBe("/data/toolchain/platformio");
    expect(env.PATH).toBe("/data/toolchain/python/bin:/usr/bin");
    expect(paths.pioCommandFor(linux)).toEqual({ command: linux.python, args: ["-m", "platformio"] });
  });
  it("uses the system tar", () => {
    expect(paths.extractCommand("linux", {}, "a.tar.gz", "d")).toEqual({ command: "tar", args: ["-xzf", "a.tar.gz", "-C", "d"] });
    expect(paths.extractCommand("win32", { SystemRoot: "D:\\Win" }, "a", "d").command).toBe("D:\\Win\\System32\\tar.exe");
  });
  it("installs only hashed wheels and fetches the build packages for the board's env", () => {
    const pip = paths.pipInstallCommand(linux, "/r/basic.lock.txt");
    expect(pip.command).toBe(linux.python);
    expect(pip.args.join(" ")).toContain("--isolated");
    expect(pip.args.slice(-6)).toEqual(["--no-input", "--require-hashes", "--only-binary", ":all:", "-r", "/r/basic.lock.txt"]);
    expect(paths.pkgInstallCommand(linux, "board", "/src").args).toEqual(["-m", "platformio", "pkg", "install", "-e", "board", "-d", "/src"]);
    expect(paths.penvInstallCommand(linux, "l").args).toContain(`--python=${linux.penvPython}`);
  });
});

describe("state machine", () => {
  const run = (...events: ToolchainEvent[]) => events.reduce(reduce, initialState);
  it("tracks a step's progress and output, and clears them when the step changes", () => {
    const s = run({ type: "install", target: "full" }, { type: "step", step: "python" },
      { type: "progress", received: 1, total: 2 }, { type: "output", line: "  Unpacking   files " });
    expect(s).toMatchObject({ phase: "installing", target: "full", step: "python", progress: { received: 1, total: 2 }, detail: "Unpacking files" });
    expect(reduce(s, { type: "step", step: "packages" })).toMatchObject({ progress: null, detail: null });
    expect(reduce(s, { type: "finished", error: "no" })).toMatchObject({ phase: "idle", target: null, step: null, detail: null, error: "no" });
  });
  it("does one operation at a time and ignores work events when idle", () => {
    const busy = run({ type: "install", target: "basic" });
    expect(reduce(busy, { type: "remove" })).toBe(busy);
    expect(reduce(busy, { type: "install", target: "full" })).toBe(busy);
    for (const e of [{ type: "step", step: "python" }, { type: "output", line: "text" }, { type: "finished", error: "x" }] as const) {
      expect(reduce(initialState, e)).toBe(initialState);
    }
  });
  it("drops an old error when work starts again", () => {
    expect(run({ type: "remove" }, { type: "finished", error: "x" }, { type: "install", target: "basic" }).error).toBeNull();
  });
  it("shows only lines that say something, cut short", () => {
    expect(detailOf("")).toBeNull();
    expect(detailOf("[####    ] 45%")).toBeNull();
    expect(detailOf("x".repeat(500))).toHaveLength(160);
  });
});

describe("failures", () => {
  it("classifies by output, download kind and file system code", () => {
    expect(kindFromOutput(["OSError: [Errno 28] No space left on device"])).toBe("disk");
    expect(kindFromOutput(["Failed to establish a new connection: [Errno -3]"])).toBe("offline");
    expect(kindFromOutput(["SyntaxError"])).toBe("step");
    expect(failureKind(new DownloadError("mismatch"))).toBe("check");
    expect(failureKind(new DownloadError("timeout"))).toBe("offline");
    expect(failureKind(new DownloadError("write"))).toBe("disk");
    expect(failureKind(Object.assign(new Error("full"), { code: "ENOSPC" }))).toBe("disk");
    expect(failureKind(new ToolchainFailure("unsupported"))).toBe("unsupported");
    expect(failureKind("odd")).toBe("step");
  });
});

describe("markers", () => {
  let dir: string;
  beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), "markers-")); });
  afterEach(async () => { await rm(dir, { recursive: true, force: true }); });
  const sources = { python: "p", basicLock: "b", fullLock: "f", firmware: "ini" };

  it("counts a stage only while its pins are unchanged", async () => {
    const keys = stageKeys(sources);
    expect(levelFrom(await readDone(dir, keys))).toBe("none");
    for (const step of ["python", "packages"] as const) await writeMarker(dir, step, keys);
    expect(levelFrom(await readDone(dir, keys))).toBe("basic");
    for (const step of ["platformio", "firmware-tools"] as const) await writeMarker(dir, step, keys);
    expect(levelFrom(await readDone(dir, keys))).toBe("full");
    expect(levelFrom(await readDone(dir, stageKeys({ ...sources, firmware: "new" })))).toBe("basic");
    expect(levelFrom(await readDone(dir, stageKeys({ ...sources, fullLock: "new" })))).toBe("basic");
    expect(levelFrom(await readDone(dir, stageKeys({ ...sources, basicLock: "new" })))).toBe("none");
    expect(levelFrom(await readDone(dir, stageKeys({ ...sources, python: "new" })))).toBe("none");
    await removeMarkers(dir, ["python"]);
    expect(levelFrom(await readDone(dir, keys))).toBe("none");
  });
});
