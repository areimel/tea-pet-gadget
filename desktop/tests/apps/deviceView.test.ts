import { describe, expect, it } from "vitest";
import { createSession } from "../../renderer/apps/device/flashSession";
import { IDLE, installSteps, type InstallState } from "../../renderer/apps/device/flashModel";
import { canInstall, detailRows, progressText, stepViews, successText, versionText } from "../../renderer/apps/device/deviceView";
import { fakeDevice, makeImage } from "./deviceFakes";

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
  it("keeps one install running without a listener, and holds the window open meanwhile", async () => {
    const { set, parts } = await makeImage();
    const fake = fakeDevice({ parts });
    const session = createSession(fake.deps);
    const leave = session.subscribe(() => {});
    session.start(set, false);
    session.start(set, true);
    expect(session.mustHoldClose()).toBe(false);
    leave();
    expect(session.mustHoldClose()).toBe(true);
    await new Promise<void>((done) => {
      const stop = session.subscribe(() => { if (session.get().status !== "running") { stop(); done(); } });
    });
    expect(session.get().status).toBe("done");
    expect(session.mustHoldClose()).toBe(false);
    expect(fake.log).toEqual(["connect", "write", "close"]);
  });
});
