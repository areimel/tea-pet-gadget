// Web Serial for the app's own page, and only for the device's USB id.
import { app } from "electron";
import { APP_ORIGIN } from "../../../shared/csp";
import type { PortOutcome } from "../../../shared/ipc/flash";
import { log } from "../logger";
import { choosePort, isAppOrigin, isDevicePort } from "./serialPortsCore";

let outcome: PortOutcome = "none";

/** How the last requestPort() ended ("none" before the first). */
export const lastPortOutcome = (): PortOutcome => outcome;

function appOrigins(): string[] {
  const dev = app.isPackaged ? undefined : process.env.VITE_DEV_SERVER_URL;
  return dev ? [APP_ORIGIN, dev] : [APP_ORIGIN];
}

/** For the session's permission handlers: true only for "serial" asked by the app's own page. */
export function allowsSerial(permission: string, requestingUrl: string | undefined): boolean {
  return permission === "serial" && isAppOrigin(requestingUrl, appOrigins());
}

export function setUpSerialPorts(ses: Electron.Session): void {
  ses.on("select-serial-port", (event, ports, contents, callback) => {
    event.preventDefault();
    if (!isAppOrigin(contents?.getURL(), appOrigins())) { callback(""); return; }
    const choice = choosePort(ports);
    outcome = choice.outcome;
    if (choice.outcome !== "one") log.info("serial", `No port chosen: ${choice.outcome} match the device`);
    callback(choice.portId);
  });
  // Replaces Electron's own record of granted devices: this answer is asked on every open.
  ses.setDevicePermissionHandler(({ deviceType, origin, device }) =>
    deviceType === "serial" && isAppOrigin(origin, appOrigins()) && isDevicePort(device));
}
