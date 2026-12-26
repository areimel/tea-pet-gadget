// Everything the device commands reach the outside world through. Tests replace parts of it with fakes;
// nothing a user can type or set changes it.
import type { DeviceLink } from "../../../shared/flash/flashModel";
import type { WebSerialLike } from "../../../shared/flash/esptoolDevice";
import type { ImageSetService } from "../../../electron/features/flash/imageSetService";
import { listSystemPorts, type DirReader, type SystemPort } from "../../serial/ports";
import { webSerialPort, type PortIds } from "../../serial/webSerialPort";

export type OpenLink = (port: WebSerialLike, terminal: (line: string) => void) => DeviceLink;

export interface DeviceDeps {
  listPorts(): Promise<SystemPort[]>;
  /** Left out, /dev/serial/by-id is read. */
  dir?: DirReader;
  createPort(ids: PortIds): WebSerialLike;
  loadLink(): Promise<OpenLink>;
  images(): Promise<Pick<ImageSetService, "imageSet" | "fetchStock" | "readImage">>;
  sleep(ms: number): Promise<void>;
}

const real: DeviceDeps = {
  listPorts: listSystemPorts,
  createPort: (ids) => webSerialPort(ids),
  loadLink: async () => {
    const { openEsptoolLink } = await import("../../../shared/flash/esptoolDevice");
    return (port, terminal) => openEsptoolLink(port, { terminal });
  },
  images: async () => (await import("../../../electron/features/flash/imageSets")).imageSets(),
  sleep: (ms) => new Promise((done) => setTimeout(done, ms)),
};

let current = real;

export const deviceDeps = (): DeviceDeps => current;

/** For tests only; null puts the real ones back. */
export function setDeviceDepsForTests(fakes: Partial<DeviceDeps> | null): void {
  current = fakes ? { ...real, ...fakes } : real;
}
