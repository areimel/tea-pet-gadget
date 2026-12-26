import { Transport } from "esptool-js";
import { describe, expect, it } from "vitest";
import { BY_ID, listPorts, selectPort, stableNames, type DirReader, type SystemPort } from "../../cli/serial/ports";
import { webSerialPort, type SerialTimeouts } from "../../cli/serial/webSerialPort";
import { fakeCtor, type FakePort } from "./serialFake";

const BAUD = { baudRate: 115200 };

function shim(prepare?: (p: FakePort) => void, timeouts?: Partial<SerialTimeouts>) {
  const { made, load } = fakeCtor(prepare);
  return { made, port: webSerialPort({ path: "/fake/port", vendorId: 0x303a, productId: 0x1001 }, { load, timeouts }) };
}

async function write(port: ReturnType<typeof shim>["port"], bytes: number[]) {
  const writer = port.writable!.getWriter();
  try { await writer.write(new Uint8Array(bytes)); } finally { writer.releaseLock(); }
}

describe("the serial shim", () => {
  it("has no streams while closed and reports the USB id", async () => {
    const { port } = shim();
    expect(port.readable).toBeNull();
    expect(port.writable).toBeNull();
    expect(port.getInfo()).toEqual({ usbVendorId: 0x303a, usbProductId: 0x1001 });
    await port.open(BAUD);
    expect(port.readable).not.toBeNull();
    await port.close();
    expect(port.readable).toBeNull();
    expect(port.writable).toBeNull();
  });

  it("passes bytes out and in", async () => {
    const { made, port } = shim();
    await port.open(BAUD);
    await write(port, [1, 2, 3]);
    expect(made[0]!.written).toEqual([1, 2, 3]);
    const reader = port.readable!.getReader();
    made[0]!.emit("data", Buffer.from([9, 8]));
    expect([...(await reader.read()).value!]).toEqual([9, 8]);
  });

  it("always sends DTR, RTS and break together, keeping what was not named", async () => {
    const { made, port } = shim();
    await port.open(BAUD);
    await port.setSignals({ dataTerminalReady: false });
    await port.setSignals({ requestToSend: false });
    await port.setSignals({ dataTerminalReady: true });
    await port.setSignals({ break: true });
    expect(made[0]!.sets).toEqual([
      { dtr: false, rts: true, brk: false },
      { dtr: false, rts: false, brk: false },
      { dtr: true, rts: false, brk: false },
      { dtr: true, rts: false, brk: true },
    ]);
  });

  it("changes the speed without reopening", async () => {
    const { made, port } = shim();
    await port.open(BAUD);
    await port.setBaudRate!(921600);
    expect(made[0]!.speeds).toEqual([921600]);
    expect(made).toHaveLength(1);
  });

  it("ends a waiting read when closed", async () => {
    const { port } = shim();
    await port.open(BAUD);
    const read = port.readable!.getReader().read();
    await port.close();
    expect((await read).done).toBe(true);
  });

  it("fails a waiting read and closes itself when unplugged", async () => {
    const { made, port } = shim();
    await port.open(BAUD);
    const read = port.readable!.getReader().read();
    made[0]!.unplug();
    await expect(read).rejects.toMatchObject({ name: "NetworkError" });
    expect(port.readable).toBeNull();
    await expect(port.setSignals({ requestToSend: true })).rejects.toThrow("closed");
    await port.close();
  });

  it("gives up on an operation that never answers", async () => {
    for (const [stuck, run] of [
      ["drain", (p: ReturnType<typeof shim>["port"]) => write(p, [1])],
      ["set", (p: ReturnType<typeof shim>["port"]) => p.setSignals({ break: false })],
      ["update", (p: ReturnType<typeof shim>["port"]) => p.setBaudRate!(9600)],
      ["close", (p: ReturnType<typeof shim>["port"]) => p.close()],
    ] as const) {
      const { port } = shim((p) => p.stuck.add(stuck), { io: 20, close: 20 });
      await port.open(BAUD);
      await expect(run(port)).rejects.toThrow("did not answer in time");
    }
  });

  it("closes a port that opens after the time limit, and can try again", async () => {
    let first = true;
    const { made, port } = shim((p) => { if (first) p.stuck.add("open"); first = false; }, { open: 20 });
    await expect(port.open(BAUD)).rejects.toThrow("did not answer in time");
    made[0]!.openLate();
    expect(made[0]!.isOpen).toBe(false);
    await port.open(BAUD);
    expect(made[1]!.isOpen).toBe(true);
  });

  it("passes on why a port could not be opened", async () => {
    const { port } = shim((p) => { p.openError = new Error("Permission denied"); });
    await expect(port.open(BAUD)).rejects.toThrow("Permission denied");
  });

  it("works under esptool-js's transport", async () => {
    const { made, port } = shim();
    const transport = new Transport(port as unknown as ConstructorParameters<typeof Transport>[0], false);
    transport.trace = () => {};
    await transport.connect(115200);
    const loop = transport.readLoop();
    await transport.write(new Uint8Array([1, 0xc0, 2]));
    expect(made[0]!.written).toEqual([0xc0, 1, 0xdb, 0xdc, 2, 0xc0]);
    made[0]!.emit("data", Buffer.from([0xc0, 7, 0xc0]));
    expect([...(await transport.read(1000))]).toEqual([7]);
    expect(await transport.changeBaudrate(460800)).toBe(false);
    await transport.disconnect();
    await loop;
    expect(made[0]!.isOpen).toBe(false);
  });
});

const ours = (path: string): SystemPort => ({ path, vendorId: "303a", productId: "1001", serialNumber: path });
const other: SystemPort = { path: "/dev/ttyUSB0", vendorId: "10c4", productId: "ea60" };

const dir = (links: Record<string, string>): DirReader => ({
  readdir: async (d) => { expect(d).toBe(BY_ID); return Object.keys(links); },
  readlink: async (p) => links[p.slice(BY_ID.length + 1)]!,
});
const list = (ports: SystemPort[], links: Record<string, string> = {}) => listPorts(async () => ports, dir(links), "linux");

describe("choosing the port", () => {
  it("keeps only the device's USB id, read as hexadecimal", async () => {
    const found = await list([ours("/dev/ttyACM0"), other, { path: "/dev/ttyS0" }, { ...ours("/dev/x"), productId: "03E9" }]);
    expect(found.ports.map((p) => p.path)).toEqual(["/dev/ttyACM0"]);
    expect(found.others).toHaveLength(3);
  });

  it("prefers the name under by-id", async () => {
    const found = await list([ours("/dev/ttyACM0")], { "usb-Espressif-if00": "../../ttyACM0", "usb-other": "../../ttyUSB0" });
    expect(selectPort(found).stablePath).toBe(`${BY_ID}/usb-Espressif-if00`);
    expect(selectPort(found, `${BY_ID}/usb-Espressif-if00`).path).toBe("/dev/ttyACM0");
  });

  it("has no by-id names off Linux or without the folder", async () => {
    expect((await stableNames(dir({ a: "../../ttyACM0" }), "darwin")).size).toBe(0);
    const missing: DirReader = { readdir: async () => { throw new Error("ENOENT"); }, readlink: async () => "" };
    expect((await stableNames(missing, "linux")).size).toBe(0);
  });

  it("says what to do with none, and will not guess between two", async () => {
    const none = await list([other]);
    expect(() => selectPort(none)).toThrow("No device was found");
    const two = await list([ours("/dev/ttyACM0"), ours("/dev/ttyACM1")]);
    expect(() => selectPort(two)).toThrow("/dev/ttyACM0, /dev/ttyACM1");
    expect(selectPort(two, "/dev/ttyACM1").path).toBe("/dev/ttyACM1");
  });

  it("takes another port only with --any-port", async () => {
    const found = await list([ours("/dev/ttyACM0"), other]);
    expect(() => selectPort(found, "/dev/ttyUSB0")).toThrow("--any-port");
    expect(selectPort(found, "/dev/ttyUSB0", true)).toMatchObject({ path: "/dev/ttyUSB0", vendorId: "10c4" });
    expect(selectPort(found, "COM9", true)).toEqual({ path: "COM9", stablePath: null });
    expect(() => selectPort(found, undefined, true)).toThrow("--port");
  });
});
