import { describe, expect, it, vi } from "vitest";
import { createSession, NOT_NOTED } from "../../renderer/apps/device/flashSession";
import { IDLE, installSteps, type InstallState } from "../../shared/flash/flashModel";
import { successText } from "../../shared/flash/flashModel";
import { canInstall, detailRows, progressText, stepViews, versionText } from "../../renderer/apps/device/deviceView";
import { fakeDevice, makeImage } from "../flash/deviceFakes";

const state = (patch: Partial<InstallState>): InstallState => ({ ...IDLE, steps: installSteps(false), ...patch });

describe("device view", () => {
  it("marks steps done, current and waiting, or failed", () => {
    const running = stepViews(state({ status: "running", step: "check" })).map((s) => s.status);
    expect(running).toEqual(["done", "done", "current", "waiting", "waiting", "waiting"]);
    expect(stepViews(state({ status: "failed", step: "write" }))[3]!.status).toBe("failed");
    expect(stepViews(state({ status: "done", step: "restart" })).every((s) => s.status === "done")).toBe(true);
  });

  it("words progress, success and a missing firmware", () => {
    expect(progressText(state({ progress: { part: "firmware.bin", partFraction: 0.5, overall: 0.25 } }))).toBe("25% (writing firmware.bin, 50%)");
    expect(successText(true)).toContain("You should see");
    expect(successText(false)).toContain("press the power button briefly");
    expect(versionText("local", null)).toContain("Build section");
    expect(versionText("stock", null)).toContain("Check for the latest");
  });

  it("lists parts with their offsets and allows Install only when ready", async () => {
    const { set } = await makeImage();
    expect(detailRows(set).find((r) => r.label === "firmware.bin")!.value).toBe("128 B at 0x10000");
    expect(canInstall(IDLE, set, false)).toBe(true);
    expect(canInstall(IDLE, null, false)).toBe(false);
    expect(canInstall(IDLE, set, true)).toBe(false);
    expect(canInstall(state({ status: "running" }), set, false)).toBe(false);
  });
});

describe("flash session", () => {
  it("keeps one install running without a listener", async () => {
    const { set, parts } = await makeImage();
    const fake = fakeDevice({ parts });
    const recordInstall = vi.fn(async () => {});
    const session = createSession({ ...fake.deps, recordInstall, forgetInstall: async () => {} });
    const leave = session.subscribe(() => {});
    session.start(set, false);
    session.start(set, true);
    leave();
    await new Promise<void>((done) => {
      const stop = session.subscribe(() => { if (session.get().status !== "running") { stop(); done(); } });
    });
    expect(session.get().status).toBe("done");
    expect(fake.log).toEqual(["connect", "write", "close"]);
    expect(recordInstall.mock.calls).toEqual([[set.source, set.id]]);
  });

  it("uses a port it is given without asking, and records nothing when the install fails", async () => {
    const { set, parts } = await makeImage();
    const fake = fakeDevice({ parts, failWrite: new Error("port lost") });
    const requestPort = vi.fn(fake.deps.requestPort);
    const recordInstall = vi.fn(async () => {});
    const session = createSession({ ...fake.deps, requestPort, recordInstall, forgetInstall: async () => {} });
    expect(session.start(set, false, "held")).toBe(true);
    expect(session.start(set, false, "held")).toBe(false);
    await vi.waitFor(() => expect(session.get().status).toBe("failed"));
    expect(requestPort).not.toHaveBeenCalled();
    expect(recordInstall).not.toHaveBeenCalled();
  });

  it("drops the old record when writing begins, and not before", async () => {
    const { set, parts } = await makeImage();
    const run = async (options: Partial<Parameters<typeof fakeDevice>[0]>, erase: boolean) => {
      const fake = fakeDevice({ parts, ...options });
      const session = createSession({
        ...fake.deps, recordInstall: async () => {}, forgetInstall: async () => { fake.log.push("forget"); },
      });
      session.start(set, erase);
      await vi.waitFor(() => expect(session.get().status).not.toBe("running"));
      return fake.log;
    };
    expect(await run({ failWrite: new Error("port lost") }, false)).toEqual(["connect", "forget", "write", "close"]);
    expect(await run({}, true)).toEqual(["connect", "forget", "erase", "write", "close"]);
    expect(await run({ chip: { chipName: "ESP32-C3" } }, false)).toEqual(["connect", "close"]);
  });

  it("says so when the install worked but could not be noted", async () => {
    const { set, parts } = await makeImage();
    const session = createSession({
      ...fakeDevice({ parts }).deps, forgetInstall: async () => {},
      recordInstall: async () => { throw new Error("replaced"); },
    });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    session.start(set, false);
    await vi.waitFor(() => expect(session.get().status).toBe("done"));
    expect(session.get().note).toBe(NOT_NOTED);
    vi.restoreAllMocks();
  });
});
