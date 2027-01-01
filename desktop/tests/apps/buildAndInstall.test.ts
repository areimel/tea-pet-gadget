// The one-click flow with a fake port, fake main and the fake device: no serial port, network or process.
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BUILDING_ELSEWHERE, createBuildAndInstall, INSTALLING_ELSEWHERE, NO_FIRMWARE, NOT_SAVED, PORT_LOST,
} from "../../renderer/apps/device/buildAndInstall";
import { buildAndInstallView } from "../../renderer/apps/device/buildAndInstallModel";
import { createSession } from "../../renderer/apps/device/flashSession";
import type { BuildState } from "../../shared/ipc/build";
import type { ToolchainState } from "../../shared/ipc/toolchain";
import { fakeDevice, makeImage, type FakeOptions } from "../flash/deviceFakes";

const TOOLS: ToolchainState = {
  level: "full", phase: "idle", target: null, step: null, progress: null, detail: null, diskBytes: null, error: null,
};
const BUILD: BuildState = {
  phase: "idle", workspace: { sourceVersion: "v1", sourceCommit: "c", firmwareVersion: "v1-custom" },
  firstBuild: false, startedAt: null, compiled: 0, validation: null, error: null, upToDate: false,
};

interface Options {
  tools?: Partial<ToolchainState>;
  phase?: BuildState["phase"];
  noDevice?: boolean;
  noImage?: boolean;
  startError?: string;
  device?: Partial<FakeOptions>;
}

async function setup(o: Options = {}) {
  const { set, parts } = await makeImage();
  const device = fakeDevice({ parts, ...o.device });
  const calls: string[] = [];
  const port = { alive: true, asked: 0, none: !!o.noDevice };
  const recordInstall = vi.fn(async () => {});
  const session = createSession({ ...device.deps, recordInstall, forgetInstall: async () => {} });
  let listener: ((s: BuildState) => void) | null = null;
  const flow = createBuildAndInstall<string>({
    requestPort: async () => {
      port.asked++;
      calls.push("port");
      if (port.none) throw new Error("NotFoundError");
      return "port";
    },
    portAlive: async () => port.alive,
    session,
    invoke: (async (channel: string) => {
      calls.push(channel);
      if (channel === "toolchain:state") return { ...TOOLS, ...o.tools };
      if (channel === "build:state") return { ...BUILD, phase: o.phase ?? "idle" };
      if (channel === "flash:port-outcome") return "none";
      if (channel === "flash:image-set") return o.noImage ? null : set;
      if (channel === "build:start" && o.startError) throw new Error(o.startError);
      return undefined;
    }) as never,
    onBuildChanged: (l) => { listener = l; return () => { listener = null; }; },
  });
  const push = (patch: Partial<BuildState>) => listener?.({ ...BUILD, startedAt: 5, ...patch });
  const view = () => buildAndInstallView(flow.get(), 65_005);
  const until = (status: string) => vi.waitFor(() => expect(flow.get().status).toBe(status));
  const building = async () => { flow.start(); await vi.waitFor(() => expect(calls).toContain("build:start")); };
  return { flow, set, device, calls, port, push, view, until, building, session, recordInstall, listening: () => !!listener };
}

const ids = (v: ReturnType<typeof buildAndInstallView>) => v.buttons.map((b) => b.id);
const statuses = (v: ReturnType<typeof buildAndInstallView>) => v.steps.map((s) => s.status);

afterEach(() => { vi.restoreAllMocks(); });

describe("build and install", () => {
  it("asks for the port on the click, builds, installs without erasing and records it", async () => {
    const t = await setup();
    expect(t.view()).toMatchObject({ steps: [], percent: null, working: false });
    expect(ids(t.view())).toEqual(["start"]);
    t.flow.start();
    expect(t.port.asked).toBe(1);          // before anything is awaited
    expect(ids(t.view())).toEqual(["cancel"]);
    await vi.waitFor(() => expect(t.calls).toContain("build:start"));

    t.push({ phase: "compiling", compiled: 3 });
    expect(t.view()).toMatchObject({ headline: "Compiling", percent: null, working: true, detail: "3 files compiled" });
    expect(t.view().notes).toEqual(["Time so far 1:05"]);
    expect(statuses(t.view()).slice(0, 4)).toEqual(["done", "done", "current", "pending"]);
    expect(statuses(t.view()).slice(4).every((s) => s === "pending")).toBe(true);

    const seen: (number | null)[] = [];
    t.flow.subscribe(() => { if (t.flow.get().status === "installing") seen.push(t.view().percent); });
    t.push({ phase: "done" });
    await t.until("done");
    expect(seen).toContain(100);
    expect(t.port.asked).toBe(1);
    expect(t.device.log).toEqual(["connect", "write", "close"]);
    expect(t.recordInstall.mock.calls).toEqual([[t.set.source, t.set.id]]);
    expect(t.view().success).toContain("Start Menu");
    expect(statuses(t.view()).every((s) => s === "done")).toBe(true);
    expect(t.listening()).toBe(false);
  });

  it("builds only once what must happen first has", async () => {
    const t = await setup();
    let saved = (_ok: boolean): void => {};
    t.flow.start(() => { t.calls.push("before"); return new Promise((done) => { saved = done; }); });
    expect(t.port.asked).toBe(1);          // the port is still asked for on the click
    await vi.waitFor(() => expect(t.calls).toContain("before"));
    expect(t.calls).not.toContain("build:start");
    saved(true);
    await vi.waitFor(() => expect(t.calls).toContain("build:start"));
  });

  it("builds nothing when the teas could not be saved", async () => {
    const t = await setup();
    t.flow.start(async () => false);
    await t.until("failed");
    expect(t.view().error).toBe(NOT_SAVED);
    expect(ids(t.view())).toEqual(["start"]);
    expect(t.calls).not.toContain("build:start");
  });

  it("ignores a second click and an older build's state", async () => {
    const t = await setup();
    await t.building();
    t.flow.start();
    expect(t.port.asked).toBe(1);
    t.push({ startedAt: null, phase: "done" });
    expect(t.flow.get().status).toBe("building");
  });

  it("does not build without the tools", async () => {
    for (const [tools, words] of [[{ level: "basic" }, "Building needs"], [{ phase: "installing" }, "being set up"]] as const) {
      const t = await setup({ tools });
      t.flow.start();
      await t.until("needsTools");
      expect(t.view().headline).toContain(words);
      expect(ids(t.view())).toEqual(["setUp", "start"]);
      expect(t.calls).not.toContain("build:start");
    }
  });

  it("does not start while a build or an install is running elsewhere", async () => {
    const t = await setup({ phase: "compiling" });
    t.flow.start();
    await t.until("failed");
    expect(t.view().error).toBe(BUILDING_ELSEWHERE);
    expect(t.calls).not.toContain("build:start");

    const other = await setup();
    other.session.start(other.set, false);
    other.flow.start();
    expect(other.view().error).toBe(INSTALLING_ELSEWHERE);
    expect(other.port.asked).toBe(0);
  });

  it("says why when there is no device, and does not build", async () => {
    const t = await setup({ noDevice: true });
    t.flow.start();
    await t.until("failed");
    expect(t.view().error).toContain("No device was found");
    expect(ids(t.view())).toEqual(["start"]);
    expect(t.calls).not.toContain("build:start");
  });

  it("shows main's refusal of a second build", async () => {
    const t = await setup({ startError: "Tea Pet Studio is busy: building the firmware." });
    t.flow.start();
    await t.until("failed");
    expect(t.view().error).toContain("is busy");
    expect(t.listening()).toBe(false);
  });

  it("shows a failed build with its problems, and installs nothing", async () => {
    const t = await setup();
    await t.building();
    t.push({ phase: "validating" });
    t.push({
      phase: "failed", error: "Some content is wrong.",
      validation: { ok: false, errors: [{ contentId: null, file: "teas.yaml", keyPath: "a", message: "bad" }], warnings: [] } as never,
    });
    await t.until("failed");
    expect(t.view()).toMatchObject({ headline: "The build failed", error: "Some content is wrong." });
    expect(t.view().problems[0]!.lines).toEqual(["teas.yaml: bad"]);
    expect(statuses(t.view()).slice(0, 3)).toEqual(["done", "failed", "pending"]);
    expect(ids(t.view())).toEqual(["start"]);
    expect(t.device.log).toEqual([]);
    t.flow.installNow();
    expect(t.port.asked).toBe(1);
  });

  it("cancels a build", async () => {
    const t = await setup();
    await t.building();
    await Promise.resolve();
    t.flow.cancel();
    expect(t.view().buttons[0]).toMatchObject({ id: "cancel", disabled: true });
    await vi.waitFor(() => expect(t.calls).toContain("build:cancel"));
    t.push({ phase: "cancelled" });
    await t.until("cancelled");
    expect(t.view().headline).toBe("Build cancelled");
    expect(t.device.log).toEqual([]);
  });

  it("does not install a build that finished while it was being cancelled", async () => {
    const t = await setup();
    await t.building();
    t.flow.cancel();
    t.push({ phase: "done" });
    await t.until("cancelled");
    expect(t.device.log).toEqual([]);
  });

  it("cancels before the build starts", async () => {
    const t = await setup();
    t.flow.start();
    t.flow.cancel();
    await new Promise((done) => setTimeout(done, 0));
    expect(t.flow.get().status).toBe("cancelled");
    expect(t.calls).not.toContain("build:start");
  });

  it("asks for a click when the held port has gone, then installs", async () => {
    const t = await setup();
    await t.building();
    t.port.alive = false;
    t.push({ phase: "done" });
    await t.until("needsInstallClick");
    expect(t.view().error).toBe(PORT_LOST);
    expect(ids(t.view())).toEqual(["installNow", "cancel"]);
    expect(t.device.log).toEqual([]);

    t.port.none = true;
    t.flow.installNow();
    await vi.waitFor(() => expect(t.view().error).toContain("No device was found"));
    expect(t.flow.get().status).toBe("needsInstallClick");

    t.port.none = false;
    t.port.alive = true;
    t.flow.installNow();
    expect(t.port.asked).toBe(3);
    await t.until("done");
    expect(t.device.log).toEqual(["connect", "write", "close"]);
    expect(t.calls.filter((c) => c === "build:start")).toHaveLength(1);
  });

  it("shows a failed install and offers to try again without building", async () => {
    const t = await setup({ device: { failWrite: new Error("port lost") } });
    await t.building();
    t.push({ phase: "done" });
    await t.until("failed");
    expect(t.view().headline).toBe("The install stopped");
    expect(t.view().error).toContain("interrupted");
    expect(statuses(t.view())).toContain("failed");
    expect(ids(t.view())).toEqual(["installNow", "start"]);
    expect(t.recordInstall).not.toHaveBeenCalled();
  });

  it("stops when the build left no firmware", async () => {
    const t = await setup({ noImage: true });
    await t.building();
    t.push({ phase: "done" });
    await t.until("failed");
    expect(t.view().error).toBe(NO_FIRMWARE);
    expect(ids(t.view())).toEqual(["start"]);
  });

  it("cannot be cancelled while installing", async () => {
    const t = await setup();
    await t.building();
    let tried = false;
    t.flow.subscribe(() => {
      if (tried || t.flow.get().status !== "installing") return;
      tried = true;
      expect(t.view().buttons).toEqual([]);
      t.flow.cancel();
    });
    t.push({ phase: "done" });
    await t.until("done");
    expect(tried).toBe(true);
  });
});
