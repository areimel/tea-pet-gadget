import { readFile, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { setDeviceDepsForTests, type DeviceDeps } from "../../cli/commands/device/deps";
import type { FlashableImageSet, ImagePartData } from "../../shared/firmware/imageSet";
import { fakeDevice, makeImage, type FakeOptions } from "../flash/deviceFakes";
import type { SystemPort } from "../../cli/serial/ports";
import { cli, tempDir } from "./helpers";

let data = "";
let image: { set: FlashableImageSet; parts: ImagePartData[] };

beforeAll(async () => {
  data = await tempDir("tea-device-");
  image = await makeImage();
});
afterAll(() => rm(data, { recursive: true, force: true }));
afterEach(() => setDeviceDepsForTests(null));

const DEVICE: SystemPort = { path: "/dev/ttyACM0", vendorId: "303a", productId: "1001", manufacturer: "Espressif" };
const OTHER: SystemPort = { path: "/dev/ttyUSB0", vendorId: "10c4", productId: "ea60" };

interface Options extends Partial<FakeOptions> {
  system?: SystemPort[];
  cached?: boolean;
  deps?: Partial<DeviceDeps>;
}

function fakes(o: Options = {}) {
  const fake = fakeDevice({ parts: image.parts, ...o });
  const fetched: string[] = [];
  let opened = 0;
  setDeviceDepsForTests({
    listPorts: async () => o.system ?? [DEVICE, OTHER],
    dir: { readdir: async () => [], readlink: async () => "" },
    createPort: () => ({ close: async () => {} }) as never,
    loadLink: async () => () => { opened++; return fake.deps.openLink("port"); },
    images: async () => ({
      imageSet: async () => (o.cached === false ? null : image.set),
      fetchStock: async () => { fetched.push("fetch"); return image.set; },
      readImage: async () => image.parts,
    }),
    sleep: async () => {},
    ...o.deps,
  });
  return { fake, fetched, opened: () => opened };
}

const run = (argv: string[], extra?: Parameters<typeof cli>[1]) => cli([...argv, "--data-dir", data], extra);
const lines = (out: string) => out.trim().split("\n").map((l) => JSON.parse(l));

describe("device ports", () => {
  it("lists the device's ports and counts the others, opening nothing", async () => {
    const f = fakes();
    const { code, out } = await run(["device", "ports", "--json"]);
    expect(code).toBe(0);
    expect(lines(out)[0].data).toEqual({
      usbId: "303a:1001",
      ports: [{ path: "/dev/ttyACM0", stablePath: null, vendorId: "303a", productId: "1001", serialNumber: null, manufacturer: "Espressif" }],
      otherPorts: 1,
    });
    expect(f.opened()).toBe(0);
  });

  it("says what to try when there is none", async () => {
    fakes({ system: [OTHER] });
    const { code, out } = await run(["device", "ports"]);
    expect(code).toBe(0);
    expect(out).toContain("No device was found");
    expect(out).toContain("Other serial ports ignored: 1.");
  });
});

describe("device install", () => {
  it("shows the plan and writes nothing without --yes", async () => {
    const f = fakes();
    const { code, err } = await run(["device", "install"]);
    expect(code).toBe(2);
    expect(err).toContain("firmware.bin: 128 bytes at 0x");
    expect(err).toContain("Install version v1.0.0 on the device at /dev/ttyACM0? Add --yes");
    expect(f.opened()).toBe(0);
    expect(f.fake.log).toEqual([]);
  });

  it("asks a different question before erasing", async () => {
    const f = fakes();
    const { code, err } = await run(["device", "install", "--erase"]);
    expect(code).toBe(2);
    expect(err).toContain("Erase everything on the device");
    expect(err).toContain("Saved settings and WiFi details on the device will be wiped.");
    expect(f.opened()).toBe(0);
  });

  it("installs, reporting progress lines and the restart under --json", async () => {
    const f = fakes();
    const { code, out } = await run(["device", "install", "--yes", "--json"]);
    expect(code).toBe(0);
    const all = lines(out);
    const progress = all.slice(0, -1).map((l) => l.progress);
    expect(progress[0]).toMatchObject({ step: "plan", port: "/dev/ttyACM0", version: "v1.0.0" });
    expect(progress.map((p) => p.step)).toEqual(expect.arrayContaining(["connect", "identify", "check", "write", "verify", "restart"]));
    expect(progress.filter((p) => p.percent !== undefined).at(-1)).toMatchObject({ part: "firmware.bin", percent: 100 });
    expect(all.at(-1)).toMatchObject({ ok: true, data: { status: "done", restarted: true, erased: false, problems: [] } });
    expect(f.fake.log).toEqual(["connect", "write", "close"]);
  });

  it("erases only when asked", async () => {
    const f = fakes();
    expect((await run(["device", "install", "--erase", "--yes"])).code).toBe(0);
    expect(f.fake.log).toEqual(["connect", "erase", "write", "close"]);
  });

  it("stops before writing on another chip, with exit 1", async () => {
    const f = fakes({ chip: { chipName: "ESP32-C3" } });
    const { code, out } = await run(["device", "install", "--yes", "--json"]);
    expect(code).toBe(1);
    expect(lines(out).at(-1).error.message).toContain("ESP32-C3");
    expect(lines(out).at(-1).error.message).toContain("Nothing was changed on the device.");
    expect(f.fake.written).toEqual([]);
  });

  it("lists the problems a check found", async () => {
    fakes({ chip: { flashSize: 0x400000 } });
    const { code, out } = await run(["device", "install", "--yes", "--json"]);
    expect(code).toBe(1);
    expect(lines(out).at(-1).error.details.problems).toEqual([expect.stringContaining("enough storage")]);
  });

  it("needs the release fetched first, or --fetch", async () => {
    const f = fakes({ cached: false });
    const without = await run(["device", "install", "--yes"]);
    expect(without.code).toBe(1);
    expect(without.err).toContain("tea-pet firmware fetch");
    expect(f.opened()).toBe(0);
    expect((await run(["device", "install", "--fetch", "--yes"])).code).toBe(0);
    expect(f.fetched).toEqual(["fetch"]);
    expect((await run(["device", "install", "--source", "local", "--fetch", "--yes"])).code).toBe(2);
  });

  it("finds nothing cached in an empty data folder", async () => {
    fakes();
    setDeviceDepsForTests({ listPorts: async () => [DEVICE], dir: { readdir: async () => [], readlink: async () => "" } });
    const { code, err } = await run(["device", "install", "--source", "local", "--yes"]);
    expect(code).toBe(1);
    expect(err).toContain("not built your own firmware");
  });

  it("will not choose between two devices, and does not use one that was unplugged", async () => {
    const two = fakes({ system: [DEVICE, { ...DEVICE, path: "/dev/ttyACM1" }] });
    expect((await run(["device", "install", "--yes"])).code).toBe(2);
    expect(two.opened()).toBe(0);
    let asked = 0;
    const gone = fakes({ deps: { listPorts: async () => (asked++ ? [] : [DEVICE]) } });
    const { code, err } = await run(["device", "install", "--yes"]);
    expect(code).toBe(1);
    expect(err).toContain("No device was found");
    expect(gone.opened()).toBe(0);
  });

  it("on Ctrl+C during the write, closes the link and says the device can be reached", async () => {
    const controller = new AbortController();
    const f = fakes();
    const link = f.fake.deps.openLink("port");
    setDeviceDepsForTests({
      listPorts: async () => [DEVICE],
      dir: { readdir: async () => [], readlink: async () => "" },
      createPort: () => ({ close: async () => {} }) as never,
      loadLink: async () => () => ({
        ...link,
        write: async (files, onProgress) => {
          onProgress(0, 1, files[0]!.data.length);
          controller.abort();
          onProgress(0, 2, files[0]!.data.length);
        },
      }),
      images: async () => ({ imageSet: async () => image.set, fetchStock: async () => image.set, readImage: async () => image.parts }),
      sleep: async () => {},
    });
    const { code, err } = await run(["device", "install", "--yes"], { signal: controller.signal });
    expect(code).toBe(130);
    expect(err).toContain("its built-in loader can always be reached");
    expect(f.fake.log).toEqual(["connect", "close"]);
  });
});

describe("the install record", () => {
  it("notes what was installed, which 'content changes' then compares with", async () => {
    // A release of the bundled source's own version: its content is then the bundled one.
    const { version } = JSON.parse(await readFile(resolve(__dirname, "../../resources/source/source.json"), "utf8")) as { version: string };
    const same = { ...image.set, version };
    fakes({ deps: { images: async () => ({ imageSet: async () => same, fetchStock: async () => same, readImage: async () => image.parts }) } });
    const own = await tempDir("tea-installed-");
    const run = (argv: string[]) => cli([...argv, "--data-dir", own]);
    const before = await run(["content", "changes", "--json"]);
    expect(lines(before.out).at(-1).data).toMatchObject({ from: "stock", version: null, teaChanges: [], changedItems: [] });
    const done = await run(["device", "install", "--yes", "--json"]);
    expect(lines(done.out).at(-1).data).toMatchObject({ recorded: true });
    expect((await run(["content", "set", "teas", "teas[0].temp_c", "75", "--no-check"])).code).toBe(0);
    const after = await run(["content", "changes", "--json"]);
    expect(lines(after.out).at(-1).data).toMatchObject({
      from: "installed", version, editedTeas: 1, sourceChanged: false,
      teaChanges: [{ what: "Green, water", from: "80 °C", to: "75 °C" }],
    });
    expect((await run(["content", "changes"])).out).toContain("Green, water: 80 °C -> 75 °C");
    await rm(own, { recursive: true, force: true });
  });
});

describe("device info", () => {
  it("needs --yes, because it restarts the device", async () => {
    const f = fakes();
    const { code, err } = await run(["device", "info"]);
    expect(code).toBe(2);
    expect(err).toContain("Restart the device");
    expect(f.opened()).toBe(0);
  });

  it("reads the chip, restarts it and closes, writing nothing", async () => {
    const f = fakes();
    const { code, out } = await run(["device", "info", "--yes", "--json"]);
    expect(code).toBe(0);
    expect(lines(out).at(-1).data).toEqual({ port: "/dev/ttyACM0", chip: "ESP32-S3", flashSize: 0x1000000, secureDownload: false, restarted: true });
    expect(f.fake.log).toEqual(["connect", "close"]);
    expect(f.fake.regs.length).toBeGreaterThan(0);
  });

  it("does not touch another chip's registers", async () => {
    const f = fakes({ chip: { chipName: "ESP32-C3" } });
    expect((await run(["device", "info", "--yes"])).out).toContain("press the power button");
    expect(f.fake.regs).toEqual([]);
  });

  it("explains a port it may not open", async () => {
    fakes({ deps: { loadLink: async () => () => ({
      connect: async () => { throw new Error("Error: Permission denied, cannot open /dev/ttyACM0"); },
      erase: async () => {}, write: async () => {}, writeReg: async () => {}, close: async () => {},
    }) } });
    const { code, err } = await run(["device", "info", "--yes"]);
    expect(code).toBe(1);
    expect(err).toContain("Nothing was changed on the device.");
    expect(err).toContain("dialout");
  });
});

describe("an official release this app does not hold the content of", () => {
  it("is never reported as unchanged by 'content changes'", async () => {
    const other = { ...image.set, version: "v1.0.1" };
    fakes({ deps: { images: async () => ({ imageSet: async () => other, fetchStock: async () => other, readImage: async () => image.parts }) } });
    const own = await tempDir("tea-unknown-");
    const run = (argv: string[]) => cli([...argv, "--data-dir", own]);
    expect((await run(["device", "install", "--yes"])).code).toBe(0);
    expect(lines((await run(["content", "changes", "--json"])).out).at(-1).data)
      .toMatchObject({ version: "v1.0.1", contentKnown: false, sourceChanged: true });
    const { out } = await run(["content", "changes"]);
    expect(out).toContain("your gadget has firmware v1.0.1");
    expect(out).not.toContain("No changes.");
    await rm(own, { recursive: true, force: true });
  });
});

describe("an install that stops half way", () => {
  it("forgets what was installed before; one stopped before writing keeps it", async () => {
    const own = await tempDir("tea-halfway-");
    const run = (argv: string[]) => cli([...argv, "--data-dir", own]);
    const from = async () => lines((await run(["content", "changes", "--json"])).out).at(-1).data.from;
    fakes();
    expect((await run(["device", "install", "--yes"])).code).toBe(0);
    fakes({ chip: { chipName: "ESP32-C3" } });
    expect((await run(["device", "install", "--yes"])).code).toBe(1);
    expect(await from()).toBe("installed");
    fakes({ failWrite: new Error("port lost") });
    expect((await run(["device", "install", "--yes"])).code).toBe(1);
    expect(await from()).toBe("stock");
    await rm(own, { recursive: true, force: true });
  });
});
