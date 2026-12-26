import { describe, expect, it, vi } from "vitest";
import { runInstall } from "../../renderer/apps/device/flashDevice";
import { ERASE_CONFIRM, installWithConfirm, normalizeChip } from "../../renderer/apps/device/flashModel";
import { resetByWatchdog } from "../../renderer/apps/device/watchdogReset";
import { collect, fakeDevice, makeImage, type FakeOptions } from "./deviceFakes";

async function install(over: Partial<FakeOptions> = {}, erase = false) {
  const { set, parts } = await makeImage();
  const fake = fakeDevice({ parts, ...over });
  const states = await collect((report) => runInstall(set, erase, fake.deps, report));
  return { set, fake, states, last: states.at(-1)! };
}

describe("install", () => {
  it("writes the four parts separately at the set's offsets, in order, without erasing", async () => {
    const { set, fake, last } = await install();
    expect(last).toMatchObject({ status: "done", restarted: true, error: "" });
    expect(fake.written.map((f) => [f.address, f.data.length])).toEqual(set.parts.map((p) => [p.offset, p.size]));
    expect(fake.written.every((f) => /^[0-9a-f]{32}$/.test(f.md5))).toBe(true);
    expect(fake.log).toEqual(["connect", "write", "close"]);
  });

  it("reports progress overall and per part, ending in the verify step", async () => {
    const { states } = await install();
    const seen = states.flatMap((s) => (s.progress ? [s.progress] : []));
    expect(seen.map((p) => p.part)).toEqual(["bootloader.bin", "partitions.bin", "boot_app0.bin", "firmware.bin"]);
    expect(seen.at(-1)!.overall).toBe(1);
    expect(states.some((s) => s.step === "verify")).toBe(true);
  });

  it("writes nothing to a different chip, and does not poke its registers", async () => {
    const { fake, last } = await install({ chip: { chipName: "ESP32-C3" } });
    expect(last.status).toBe("failed");
    expect(last.error).toContain("ESP32-C3");
    expect(fake.log).toEqual(["connect", "close"]);
    expect(fake.regs).toEqual([]);
  });

  it("refuses secure download mode and an unreadable storage size", async () => {
    for (const chip of [{ secureDownload: true }, { flashSize: undefined }]) {
      const { fake, last } = await install({ chip });
      expect(last.status).toBe("failed");
      expect(fake.written).toEqual([]);
    }
  });

  it("writes nothing when a check fails, shows why, and restarts the device", async () => {
    const { fake, last } = await install({ chip: { flashSize: 0x400000 } }, true);
    expect(last.status).toBe("failed");
    expect(last.problems).toEqual([expect.stringContaining("enough storage")]);
    expect(fake.log).toEqual(["connect", "close"]);
    expect(fake.regs.length).toBeGreaterThan(0);
  });

  it("writes nothing when the bytes are not the ones that were shown", async () => {
    const { set, parts } = await makeImage();
    const fake = fakeDevice({ parts: parts.map((p) => (p.name === "firmware.bin" ? { ...p, data: new Uint8Array(p.size) } : p)) });
    const states = await collect((r) => runInstall(set, false, fake.deps, r));
    expect(states.at(-1)!.problems).toEqual([expect.stringContaining("firmware.bin")]);
    expect(fake.written).toEqual([]);
  });

  it("writes nothing when the images are for another chip", async () => {
    const { set, parts } = await makeImage(5);
    const fake = fakeDevice({ parts });
    const states = await collect((r) => runInstall(set, false, fake.deps, r));
    expect(states.at(-1)!.problems.length).toBeGreaterThan(0);
    expect(fake.written).toEqual([]);
  });

  it("erases before writing only when asked", async () => {
    const { fake, last } = await install({}, true);
    expect(last.steps).toContain("erase");
    expect(fake.log).toEqual(["connect", "erase", "write", "close"]);
  });

  it("asks before erasing, and a no installs nothing", async () => {
    const { set } = await makeImage();
    const start = vi.fn();
    const no = vi.fn(async () => false);
    await installWithConfirm(set, true, no, start);
    expect(no).toHaveBeenCalledWith(ERASE_CONFIRM);
    expect(ERASE_CONFIRM.body).toMatch(/WiFi, tea and mute/);
    expect(start).not.toHaveBeenCalled();
    await installWithConfirm(set, true, async () => true, start);
    expect(start).toHaveBeenLastCalledWith(set, true);
    const unasked = vi.fn(async () => true);
    await installWithConfirm(set, false, unasked, start);
    expect(unasked).not.toHaveBeenCalled();
    expect(start).toHaveBeenLastCalledWith(set, false);
  });

  it("says so when what was written does not match, and leaves the device in its loader", async () => {
    const { fake, last } = await install({ failWrite: new Error("MD5 of file does not match data in flash!") });
    expect(last.error).toMatch(/does not match.*not damaged.*press Install again/);
    expect(fake.regs).toEqual([]);
    expect(fake.log.at(-1)).toBe("close");
  });

  it("gives a retry message after a failure mid-write", async () => {
    const { last } = await install({ failWrite: new Error("Timeout") });
    expect(last.status).toBe("failed");
    expect(last.error).toMatch(/not damaged/);
  });

  it("explains why no port was picked", async () => {
    expect((await install({ noPort: "none" })).last.error).toContain("No device was found");
    expect((await install({ noPort: "several" })).last.error).toContain("Unplug the others");
  });

  it("asks for a restart by hand when the reset could not be sent", async () => {
    const { last } = await install({ lostAtReg: 1 });
    expect(last).toMatchObject({ status: "done", restarted: false });
  });
});

describe("watchdog reset", () => {
  const sleep = async () => {};

  it("writes esptool's registers in order", async () => {
    const calls: unknown[][] = [];
    expect(await resetByWatchdog(async (...a) => { calls.push(a.filter((x) => x !== undefined)); }, sleep)).toBe(true);
    expect(calls).toEqual([
      [0x6000812c, 0, 1],
      [0x600080b0, 0x50d83aa1],
      [0x6000809c, 2000],
      [0x60008098, 0xd0000102],
      [0x600080b0, 0],
    ]);
  });

  it("treats a port lost after arming as success, and before arming as not sent", async () => {
    const lostAt = (address: number) => async (a: number) => { if (a === address) throw new Error("gone"); };
    expect(await resetByWatchdog(lostAt(0x60008098), sleep)).toBe(true);
    expect(await resetByWatchdog(lostAt(0x6000809c), sleep)).toBe(false);
    expect(await resetByWatchdog(lostAt(0x6000812c), sleep)).toBe(true);
  });

  it("compares chip names loosely", () => {
    expect(normalizeChip("esp32s3")).toBe(normalizeChip("ESP32-S3"));
  });
});
