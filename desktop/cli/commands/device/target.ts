// What `device info` and `device install` share: choosing the port and stopping cleanly on Ctrl+C.
import type { CommandContext, FlagSpec } from "../../command";
import { listPorts, openPath, selectPort, usbNumber, type ListedPort, type PortList } from "../../serial/ports";
import type { WebSerialLike } from "../../../shared/flash/esptoolDevice";
import { log } from "../../../electron/features/logger";
import { deviceDeps } from "./deps";

export const PORT_FLAGS: readonly FlagSpec[] = [
  { name: "port", type: "string", description: "Which port to use, when there are several (see 'device ports')" },
  { name: "any-port", type: "boolean", description: "Allow --port to name a port with another USB id" },
];

export const currentPorts = (): Promise<PortList> => listPorts(deviceDeps().listPorts, deviceDeps().dir);

export async function choose(ctx: CommandContext): Promise<ListedPort> {
  return selectPort(await currentPorts(), ctx.flags.string("port"), ctx.flags.boolean("any-port"));
}

export const serialPortFor = (p: ListedPort): WebSerialLike =>
  deviceDeps().createPort({ path: openPath(p), vendorId: usbNumber(p.vendorId), productId: usbNumber(p.productId) });

/** esptool-js's own lines go to the log file, never to the output. */
export const terminal = (line: string): void => log.info("device", line);

/** Extra help for the one failure the system's message does not explain. */
export const permissionHint = (error: string): string | undefined =>
  /permission denied|EACCES|access denied/i.test(error)
    ? "You are not allowed to use this port. On Linux, install the .deb package (it adds the rule) or join the dialout group, then plug the device in again."
    : undefined;

/** How long a stopped job gets to end by itself before the port is closed under it. */
export const STOP_WAIT_MS = 8000;

/** On Ctrl+C, waits for `job` to close the connection, and closes the port itself if it does not. */
export function closeOnCancel(ctx: CommandContext, job: Promise<unknown>, port: WebSerialLike, stuck: () => string): void {
  ctx.onCleanup(async () => {
    if (!ctx.signal.aborted) return;
    ctx.emitProgress({ message: "Stopping, and closing the connection to the device." });
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ended = await Promise.race([
      job.then(() => true, () => true),
      new Promise<boolean>((done) => { timer = setTimeout(() => done(false), STOP_WAIT_MS); }),
    ]);
    clearTimeout(timer);
    if (ended) return;
    await port.close().catch(() => {});
    ctx.emitProgress({ message: stuck() });
  });
}
