import { defineCommand } from "../../command";
import { DEVICE_USB_ID } from "../../../shared/firmware/usbId";
import { NO_DEVICE, type ListedPort } from "../../serial/ports";
import { currentPorts } from "./target";

const row = (p: ListedPort) => ({
  path: p.path,
  stablePath: p.stablePath,
  vendorId: p.vendorId?.toLowerCase() ?? null,
  productId: p.productId?.toLowerCase() ?? null,
  serialNumber: p.serialNumber ?? null,
  manufacturer: p.manufacturer ?? null,
});

const hex = (n: number): string => n.toString(16).padStart(4, "0");

export const ports = defineCommand({
  name: "device ports",
  summary: "List the serial ports where the device is plugged in.",
  details: "Only reads the system's list of ports: nothing is opened and nothing on the device changes.",
  examples: ["tea-pet device ports", "tea-pet device ports --json"],
  changes: "nothing",
  run: async () => {
    const list = await currentPorts();
    return {
      usbId: `${hex(DEVICE_USB_ID.vendorId)}:${hex(DEVICE_USB_ID.productId)}`,
      ports: list.ports.map(row),
      otherPorts: list.others.length,
    };
  },
  text: (data) => {
    const lines = data.ports.length
      ? data.ports.map((p) => [p.stablePath ?? p.path, p.stablePath ? `(${p.path})` : "", p.manufacturer ?? "", p.serialNumber ?? ""].filter(Boolean).join("  "))
      : [NO_DEVICE];
    if (data.otherPorts) lines.push(`Other serial ports ignored: ${data.otherPorts}.`);
    return lines.join("\n");
  },
});
