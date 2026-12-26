// Which serial ports are the device, and which pages may ask. Pure: no electron import.
import { DEVICE_USB_ID } from "../../../shared/firmware/usbId";
import type { PortOutcome } from "../../../shared/ipc/flash";

// Electron reports a USB id in more than one shape: `select-serial-port` gives decimal strings (vendorId),
// the device permission handler gives numbers (vendor_id on Linux and macOS) and on Windows only a
// device_instance_id such as "USB\VID_303A&PID_1001&MI_00\...".
function usbNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isInteger(value) && value >= 0 ? value : null;
  if (typeof value !== "string") return null;
  if (/^\d+$/.test(value)) return Number(value);
  return /^(0x[0-9a-f]+|[0-9a-f]*[a-f][0-9a-f]*)$/i.test(value) ? Number.parseInt(value, 16) : null;
}

export function isDevicePort(port: unknown): boolean {
  if (typeof port !== "object" || port === null) return false;
  const p = port as Record<string, unknown>;
  const instance = p["device_instance_id"] ?? p["deviceInstanceId"];
  const windows = typeof instance === "string" ? /VID_([0-9A-F]{4})&PID_([0-9A-F]{4})/i.exec(instance) : null;
  const vendor = usbNumber(p["vendorId"] ?? p["vendor_id"]) ?? (windows ? Number.parseInt(windows[1] ?? "", 16) : null);
  const product = usbNumber(p["productId"] ?? p["product_id"]) ?? (windows ? Number.parseInt(windows[2] ?? "", 16) : null);
  return vendor === DEVICE_USB_ID.vendorId && product === DEVICE_USB_ID.productId;
}

export interface PortChoice {
  outcome: PortOutcome;
  /** "" cancels the page's requestPort. */
  portId: string;
}

/** Chooses only when exactly one port is the device: never a guess between two. */
export function choosePort(ports: readonly { portId: string }[]): PortChoice {
  const found = ports.filter(isDevicePort);
  const [only] = found;
  if (!only) return { outcome: "none", portId: "" };
  return found.length === 1 ? { outcome: "one", portId: only.portId } : { outcome: "several", portId: "" };
}

/** scheme://host[:port]. `URL.origin` is "null" for the app's own scheme, so it is not used. */
function originKey(url: string): string | null {
  try {
    const u = new URL(url);
    return u.host ? `${u.protocol}//${u.host}` : null;
  } catch {
    return null;
  }
}

export function isAppOrigin(url: string | undefined, appOrigins: readonly string[]): boolean {
  const key = url ? originKey(url) : null;
  return key !== null && appOrigins.some((origin) => originKey(origin) === key);
}
