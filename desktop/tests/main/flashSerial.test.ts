import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { choosePort, isAppOrigin, isDevicePort } from "../../electron/features/flash/serialPortsCore";
import { APP_ORIGIN } from "../../shared/csp";
import { DEVICE_USB_ID } from "../../shared/firmware/usbId";

const stopwatch = (portId: string) => ({ portId, vendorId: "12346", productId: "4097" });   // as Electron reports 303a:1001
const other = { portId: "ch340", vendorId: "6790", productId: "29987" };

describe("choosePort", () => {
  it("chooses only when exactly one port is the device", () => {
    expect(choosePort([])).toEqual({ outcome: "none", portId: "" });
    expect(choosePort([other, { portId: "ttyS0" }])).toEqual({ outcome: "none", portId: "" });
    expect(choosePort([other, stopwatch("a")])).toEqual({ outcome: "one", portId: "a" });
    expect(choosePort([stopwatch("a"), stopwatch("b")])).toEqual({ outcome: "several", portId: "" });
  });
});

describe("isDevicePort", () => {
  it("reads every form Electron reports", () => {
    for (const port of [
      { vendorId: "12346", productId: "4097" },
      { vendorId: "0x303a", productId: "0x1001" },
      { vendorId: "303A", productId: 4097 },
      { vendor_id: 12346, product_id: 4097 },
      { device_instance_id: "USB\\VID_303A&PID_1001&MI_00\\6&1&0" },
    ]) expect(isDevicePort(port), JSON.stringify(port)).toBe(true);
  });
  it("refuses another vendor, another product and missing ids", () => {
    for (const port of [
      { vendorId: "6790", productId: "4097" },
      { vendorId: "12346", productId: "2" },
      { vendorId: "12346" },
      { device_instance_id: "USB\\VID_1A86&PID_1001\\1" },
      {}, null, "303a:1001",
    ]) expect(isDevicePort(port), JSON.stringify(port)).toBe(false);
  });
});

describe("isAppOrigin", () => {
  const origins = [APP_ORIGIN, "http://localhost:5173/"];
  it("accepts the app's own pages, with or without a path", () => {
    for (const url of [APP_ORIGIN, `${APP_ORIGIN}/`, `${APP_ORIGIN}/index.html`, "http://localhost:5173"])
      expect(isAppOrigin(url, origins), url).toBe(true);
  });
  it("refuses everything else", () => {
    for (const url of [undefined, "", "null", "file:///x", "https://renderer", "http://localhost:9999", `${APP_ORIGIN}.evil`])
      expect(isAppOrigin(url, origins), String(url)).toBe(false);
  });
});

it("the udev rule names the same USB id", () => {
  const rules = readFileSync(join(__dirname, "../../build/60-tea-pet-studio.rules"), "utf8");
  const hex = (n: number) => n.toString(16).padStart(4, "0");
  const lines = rules.split("\n").filter((l) => l.startsWith("SUBSYSTEM"));
  expect(lines.length).toBeGreaterThan(0);
  for (const line of lines) {
    expect(line).toContain(`{idVendor}=="${hex(DEVICE_USB_ID.vendorId)}"`);
    expect(line).toContain(`{idProduct}=="${hex(DEVICE_USB_ID.productId)}"`);
  }
});
