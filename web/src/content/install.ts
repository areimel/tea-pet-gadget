const otaNote =
  "Release builds have wireless upload turned off. It is for local development builds, enabled by an ota_password in your own secrets.yaml.";

/** Copy for the install page. */
export const install = {
  intro:
    "You need an M5Stack Stopwatch, a USB data cable and a Chromium-based browser such as Chrome, Edge or Opera.",
  deviceCaption: "This is the M5Stack Stopwatch the firmware runs on. Drag to turn it.",
  noRelease:
    "No release has been published yet, so there is nothing to install from this page. To build the firmware yourself, run pio run -d firmware -e stopwatch from the repository.",
  otaNote,
  /** Update this when more behaviors have been observed on hardware. */
  hardwareNote:
    "Installing through this page has not been tried on the real device yet. Flashing over USB with PlatformIO has.",
  imagesNote:
    "The installer writes four images: bootloader, partition table, boot_app0 and firmware. It never writes the settings partition, so saved settings should survive a reflash. This has not been observed yet.",
  steps: [
    "Connect the Stopwatch over USB with a data cable.",
    "Press the install button.",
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
      q: "Does the released firmware update itself?",
      a: `Releases from v0.1.1 on do. Set up WiFi on the device first (the installer offers Improv WiFi setup after a flash). Then it checks this site about once a day and shows an update on its Start Menu. Devices running v0.1.0 have no updater and need one more install from this page. ${otaNote}`,
    },
    {
      q: "How do I recover a bad flash?",
      a: "Reflash from this page and choose to erase the device (the erase option has not been tried on hardware), or run pio run -d firmware -t erase followed by pio run -d firmware -t upload.",
    },
  ],
};
