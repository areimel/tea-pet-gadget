const otaNote =
  "Release builds have OTA disabled. OTA is for local development builds, enabled by an ota_password in your own secrets.yaml.";

/** Site copy. Project identity from firmware/index.json overrides `project`. */
export const site = {
  project: {
    name: "Tea Pet Gadget",
    tagline: "Firmware in development.",
    description: "Firmware for the M5Stack Stopwatch. The timer and the pet are not built yet.",
  },
  /** Source link for forks: REPO_URL, else GitHub Actions' repository, else none. */
  repository:
    process.env.REPO_URL ||
    (process.env.GITHUB_REPOSITORY
      ? `https://github.com/${process.env.GITHUB_REPOSITORY}`
      : undefined),
  noRelease:
    "No release published yet. Build locally with pio run, or publish a release to enable browser install.",
  otaNote,
  /** Update this when more behaviors have been observed on hardware. */
  hardwareNote:
    "Development status: the firmware currently draws the first pet idling. The tea timer and pet reactions are not built yet, and nothing has been installed through this page on hardware.",
  settingsNote:
    "The installer never writes the NVS settings partition, so the layout is meant to keep stored settings across a reflash unless you choose to erase. This has not been observed.",
  features: [
    {
      title: "Target",
      body: "The M5Stack Stopwatch (ESP32-S3, 16 MB flash). No other board is supported.",
    },
    {
      title: "Planned",
      body: "A multi-steep tea timer with a virtual pixel pet. None of it works yet.",
    },
    {
      title: "Safe browser flashing",
      body: "The installer writes four images: bootloader, partition table, boot_app0 and firmware. It never writes the settings partition.",
    },
  ],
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
