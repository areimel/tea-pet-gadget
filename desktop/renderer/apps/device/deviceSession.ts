// The app's one install session, wired to Web Serial, main and esptool-js.

import { createSession } from "./flashSession";
import { openEsptoolLink } from "./esptoolDevice";

export const session = createSession<SerialPort>({
  requestPort: () => navigator.serial.requestPort(),
  portOutcome: () => window.app.invoke("flash:port-outcome"),
  openLink: openEsptoolLink,
  readImage: (source, id) => window.app.invoke("flash:read-image", source, id),
  sleep: (ms) => new Promise((done) => setTimeout(done, ms)),
});

// Electron keeps the window open when beforeunload is cancelled.
window.addEventListener("beforeunload", (e) => {
  if (!session.mustHoldClose()) return;
  e.preventDefault();
  e.returnValue = "";
});
