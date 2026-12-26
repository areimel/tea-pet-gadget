// Which serial ports there are, which of them are the device, and which one to use. Listing opens nothing.
import { readdir, readlink } from "node:fs/promises";
import { resolve } from "node:path";
import { isDevicePort } from "../../electron/features/flash/serialPortsCore";
import type { PortOutcome } from "../../shared/ipc/flash";
import { notFound, usageError } from "../errors";

/** What SerialPort.list() gives: the USB ids are hexadecimal text. */
export interface SystemPort {
  path: string;
  vendorId?: string;
  productId?: string;
  serialNumber?: string;
  manufacturer?: string;
}

export interface ListedPort extends SystemPort {
  /** A name that stays the same when the device restarts, where the system has one. */
  stablePath: string | null;
}

export interface PortList {
  ports: ListedPort[];
  /** Serial ports that are not the device. */
  others: ListedPort[];
}

export interface DirReader {
  readdir(dir: string): Promise<string[]>;
  readlink(path: string): Promise<string>;
}

export const BY_ID = "/dev/serial/by-id";
const nodeDir: DirReader = { readdir: (d) => readdir(d), readlink: (p) => readlink(p) };

export const listSystemPorts = async (): Promise<SystemPort[]> => (await import("serialport")).SerialPort.list();

/** Real path to by-id path. Reads folder entries and links only, never a device. */
export async function stableNames(reader: DirReader = nodeDir, platform: string = process.platform): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  if (platform !== "linux") return names;
  for (const name of (await reader.readdir(BY_ID).catch(() => [])).sort()) {
    const link = `${BY_ID}/${name}`;
    const target = await reader.readlink(link).catch(() => null);
    if (target !== null) names.set(resolve(BY_ID, target), link);
  }
  return names;
}

export const usbNumber = (hex: string | undefined): number | undefined => (hex ? Number.parseInt(hex, 16) : undefined);

/** serialPortsCore reads a text of digits as decimal, so it is given numbers. */
export const isDevice = (p: SystemPort): boolean => isDevicePort({ vendorId: usbNumber(p.vendorId), productId: usbNumber(p.productId) });

export async function listPorts(system: () => Promise<SystemPort[]>, reader?: DirReader, platform?: string): Promise<PortList> {
  const [found, names] = [await system(), await stableNames(reader, platform)];
  const all = found.map((p): ListedPort => ({ ...p, stablePath: names.get(p.path) ?? null }));
  return { ports: all.filter(isDevice), others: all.filter((p) => !isDevice(p)) };
}

export const outcomeOf = (list: PortList): PortOutcome => (list.ports.length === 0 ? "none" : list.ports.length === 1 ? "one" : "several");

export const openPath = (p: ListedPort): string => p.stablePath ?? p.path;

const same = (p: ListedPort, typed: string): boolean => p.path === typed || p.stablePath === typed;

export const NO_DEVICE = "No device was found. Plug it in with a USB cable that carries data (some cables only charge), then try again. "
  + "On Linux you also need permission to use it: the rule that comes with the .deb package, or membership of the dialout group.";

/** The one port to use. Never a guess between two. */
export function selectPort(list: PortList, typed?: string, anyPort = false): ListedPort {
  if (anyPort && typed === undefined) throw usageError("--any-port needs --port, the port to use.");
  const names = list.ports.map(openPath).join(", ");
  if (typed !== undefined) {
    const match = list.ports.find((p) => same(p, typed));
    if (match) return match;
    if (anyPort) return list.others.find((p) => same(p, typed)) ?? { path: typed, stablePath: null };
    throw usageError(`${typed} is not a port of the device.${names ? ` The device is at ${names}.` : " No device was found."}`
      + " If your board has a different USB id, add --any-port.");
  }
  const [only] = list.ports;
  if (!only) throw notFound(NO_DEVICE);
  if (list.ports.length > 1) throw usageError(`More than one device was found. Name one with --port: ${names}.`);
  return only;
}
