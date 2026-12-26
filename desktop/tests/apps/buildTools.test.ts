import { describe, expect, it } from "vitest";
import { BUILD_TOOLS_DISK_ESTIMATE, BUILD_TOOLS_DOWNLOAD_ESTIMATE } from "../../renderer/apps/build/constants";
import { retryRequest, toolsModel } from "../../renderer/apps/build/toolsViewModel";
import type { ToolchainState } from "../../shared/ipc/toolchain";

const state = (over: Partial<ToolchainState> = {}): ToolchainState => ({
  level: "none", phase: "idle", target: null, step: null, progress: null, detail: null, diskBytes: null, error: null, ...over,
});
const ids = (s: ToolchainState, building = false) => toolsModel(s, building).actions.map((a) => a.id);

describe("build tools panel", () => {
  it("offers both set ups when nothing is installed, with the sizes worded as estimates", () => {
    const m = toolsModel(state(), false);
    expect(ids(state())).toEqual(["setup-basic", "setup-full"]);
    expect(m.sizeNote).toContain(BUILD_TOOLS_DOWNLOAD_ESTIMATE);
    expect(m.sizeNote).toContain(BUILD_TOOLS_DISK_ESTIMATE);
    expect(BUILD_TOOLS_DOWNLOAD_ESTIMATE).toMatch(/^about /);
    expect(BUILD_TOOLS_DISK_ESTIMATE).toMatch(/^about /);
    expect(m.disk).toBeNull();
  });

  it("lets leftovers on disk be removed", () => {
    expect(ids(state({ diskBytes: 2048 }))).toContain("remove");
  });

  it("offers building when only checking is installed", () => {
    const m = toolsModel(state({ level: "basic", diskBytes: 40 * 1024 * 1024 }), false);
    expect(m.headline).toBe("Checking is set up");
    expect(m.actions.map((a) => a.id)).toEqual(["setup-full", "repair", "remove"]);
    expect(m.sizeNote).not.toBeNull();
    expect(m.disk).toBe("Using 40.0 MB");
  });

  it("offers repair and remove when everything is installed", () => {
    const m = toolsModel(state({ level: "full", diskBytes: 5.8 * 1024 ** 3 }), false);
    expect(m.actions.map((a) => a.id)).toEqual(["repair", "remove"]);
    expect(m.disk).toBe("Using 5.8 GB");
    expect(m.sizeNote).toBeNull();
  });

  it("blocks repair and remove during a build", () => {
    expect(toolsModel(state({ level: "full" }), true).actions.every((a) => a.disabled)).toBe(true);
  });

  it.each([
    ["python", "Getting Python"],
    ["packages", "Adding the helper packages"],
    ["platformio", "Getting PlatformIO, the build program"],
    ["firmware-tools", "Getting the firmware compilers"],
  ] as const)("names the %s step", (step, words) => {
    const m = toolsModel(state({ phase: "installing", target: "full", step }), false);
    expect(m.lines).toEqual([words]);
    expect(m.actions.map((a) => a.id)).toEqual(["cancel"]);
  });

  it("shows byte progress, or an indeterminate bar with the detail line", () => {
    const installing = state({ phase: "installing", target: "basic", step: "python" });
    const known = toolsModel({ ...installing, progress: { received: 1024, total: 4096 } }, false);
    expect(known.headline).toBe("Setting up checking");
    expect(known.progress).toEqual({ percent: 25, text: "25%, 1.0 KB of 4.0 KB" });
    const unknown = toolsModel({ ...installing, progress: { received: 2048, total: null } }, false);
    expect(unknown.progress).toEqual({ percent: null, text: "2.0 KB downloaded" });
    const none = toolsModel({ ...installing, detail: "Unpacking" }, false);
    expect(none.progress).toEqual({ percent: null, text: null });
    expect(none.detail).toBe("Unpacking");
  });

  it("has nothing to press while removing", () => {
    const m = toolsModel(state({ phase: "removing", level: "full" }), false);
    expect(m.headline).toBe("Removing the build tools");
    expect(m.actions).toEqual([]);
    expect(m.progress?.percent).toBeNull();
  });

  it("shows a failure with Try again", () => {
    const m = toolsModel(state({ error: "The download stopped.", target: "full" }), false);
    expect(m.error).toBe("The download stopped.");
    expect(m.actions[0]).toMatchObject({ id: "retry", variant: "primary" });
    expect(m.actions.filter((a) => a.variant === "primary")).toHaveLength(1);
  });

  it("retries the failed target, else the last request, else one level up", () => {
    expect(retryRequest(state({ target: "full" }), "basic")).toBe("full");
    expect(retryRequest(state({ level: "full" }), "remove")).toBe("remove");
    expect(retryRequest(state(), null)).toBe("basic");
    expect(retryRequest(state({ level: "basic" }), null)).toBe("full");
    expect(retryRequest(state({ level: "full" }), null)).toBe("repair");
  });
});
