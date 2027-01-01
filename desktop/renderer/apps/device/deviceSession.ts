// The app's one install session, wired to Web Serial, main and esptool-js.

import { closeGuard } from "../../shell/closeGuard";
import { INSTALL_HOLD } from "./deviceView";
import { createSession } from "./flashSession";
import { openEsptoolLink } from "../../../shared/flash/esptoolDevice";

let held: typeof INSTALL_HOLD | null = null;

/** Must be reached from a click. Main picks the port (only the device's USB id). */
export const requestDevicePort = (): Promise<SerialPort> => navigator.serial.requestPort();

/** False once a granted port has been unplugged or its permission lost. Nothing is opened. */
export const devicePortAlive = async (port: SerialPort): Promise<boolean> =>
  (await navigator.serial.getPorts()).includes(port);

export const session = createSession<SerialPort>({
  requestPort: requestDevicePort,
  portOutcome: () => window.app.invoke("flash:port-outcome"),
  openLink: openEsptoolLink,
  readImage: (source, id) => window.app.invoke("flash:read-image", source, id),
  sleep: (ms) => new Promise((done) => setTimeout(done, ms)),
  forgetInstall: () => window.app.invoke("flash:forget-install"),
  recordInstall: (source, id) => window.app.invoke("flash:record-install", source, id),
});

// Closing or quitting during an install asks first, whichever section is open.
session.subscribe(() => {
  const hold = session.get().status === "running" ? INSTALL_HOLD : null;
  if (hold !== held) closeGuard.setHold((held = hold));
});
