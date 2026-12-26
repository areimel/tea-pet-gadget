// The app's one install session, wired to Web Serial, main and esptool-js.

import { closeGuard } from "../../shell/closeGuard";
import { INSTALL_HOLD } from "./deviceView";
import { createSession } from "./flashSession";
import { openEsptoolLink } from "../../../shared/flash/esptoolDevice";

let held: typeof INSTALL_HOLD | null = null;

export const session = createSession<SerialPort>({
  requestPort: () => navigator.serial.requestPort(),
  portOutcome: () => window.app.invoke("flash:port-outcome"),
  openLink: openEsptoolLink,
  readImage: (source, id) => window.app.invoke("flash:read-image", source, id),
  sleep: (ms) => new Promise((done) => setTimeout(done, ms)),
});

// Closing or quitting during an install asks first, whichever section is open.
session.subscribe(() => {
  const hold = session.get().status === "running" ? INSTALL_HOLD : null;
  if (hold !== held) closeGuard.setHold((held = hold));
});
