const otaNote =
  "Release builds have OTA disabled. OTA is for local development builds, enabled by an ota_password in your own secrets.yaml.";

/** Copy for the install page. */
export const install = {
  noRelease:
    "No release published yet. Build locally with pio run, or publish a release to enable browser install.",
  otaNote,
  /** Update this when more behaviors have been observed on hardware. */
  hardwareNote:
    "Development status: the firmware currently draws the first pet idling. The tea timer and pet reactions are not built yet, and nothing has been installed through this page on hardware.",
  settingsNote:
    "The installer never writes the NVS settings partition, so the layout is meant to keep stored settings across a reflash unless you choose to erase. This has not been observed.",
  steps: [
    "Connect the Stopwatch over USB with a data cable.",
    "Press Install.",
    "Pick the serial port in the browser prompt and confirm.",
    "Wait for the flash to finish.",
  ],
  faq: [
    {
      q: "Which browsers work?",
      a: "Chromium-based browsers that provide Web Serial, such as Chrome, Edge and Opera. Safari and Firefox cannot flash.",
    },
    {
      q: "The port does not appear.",
      a: "Use a USB data cable and close any serial monitor. If the device still does not show up, put it into download mode as described in M5Stack's documentation.",
    },
    {
      q: "Does the released firmware support OTA updates?",
      a: `No. ${otaNote}`,
    },
    {
      q: "How do I recover a bad flash?",
      a: "Reflash from this page and choose to erase the device (the erase option has not been tried on hardware), or run pio run -t erase followed by pio run -t upload.",
    },
  ],
};
