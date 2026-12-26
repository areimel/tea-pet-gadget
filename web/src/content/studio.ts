/**
 * Hand-written copy for the Desktop app page. The facts about the app are desktop/README.md's. The version,
 * file names and links of the release come from lib/studio.ts, and the app's name from there too.
 */
export const studio = {
  title: "Desktop app",
  intro: {
    lede: "A desktop app that installs the firmware on your gadget over USB.",
    detail:
      "You can also change the teas, the pet and the look of the screens, then build your own firmware and install it, without writing code.",
    platform: "The app is for Linux today.",
  },
  install: {
    id: "install",
    title: "Install",
    button: "Download for Linux (.deb)",
    version: "Version",
    terminal: "Open the downloaded file to install it, or use a terminal:",
    checksum: "Checksum file (SHA256SUMS)",
    releasePage: "Release page",
    needTitle: "What you need",
    needs: [
      "A 64-bit (x64) Debian or Ubuntu Linux computer.",
      "An internet connection.",
      "An M5Stack Stopwatch and a USB data cable.",
    ],
    tools:
      "To build your own firmware, the app downloads its own build tools the first time. That is about 750 MB to download (an estimate) and about 7 GB of disk. Installing the official firmware does not need them.",
    notes: [
      "Windows and macOS versions are not available yet. They are set up but have never been run.",
      "The package is not signed.",
      "This package has not yet been installed and used by a person.",
    ],
  },
  features: {
    id: "what-it-does",
    title: "What it does",
    enlarge: "Open the picture at full size",
    saving: "Nothing is written until you press Save. “Reset to original” puts an item back.",
    cards: [
      {
        id: "device",
        title: "Device",
        alt:
          "The Device section, with a choice between the official release and your own build, and the install options.",
        text: "Plug the gadget in, choose the official release or your own build, and press Install. The app checks the chip and the firmware before writing.",
      },
      {
        id: "teas",
        title: "Teas",
        alt:
          "The Teas section, with a list of teas, one tea's temperature and steep times, and a preview of the gadget's tea picker.",
        text: "Add, copy, delete and reorder teas. Set the name, water temperature and steep times, and see a preview.",
      },
      {
        id: "pets",
        title: "Pets",
        alt:
          "The Pets section, with a table of the pet's animation and movement for each timer state, beside a preview of the pet on the gadget's screen.",
        text: "Choose a pet, replace its pictures, edit its animations and pick what it does while the timer runs or rests. A new pet starts as a copy of an existing one.",
      },
      {
        id: "themes",
        title: "Themes",
        alt:
          "The Themes section, with a list of screens, a preview of the Start Menu that can be edited, and a panel listing what is on it.",
        text: "Change colours and text styles, move things on a screen and edit words. You cannot yet add or remove things or change pictures or fonts, and a new theme starts as a copy.",
      },
      {
        id: "build",
        title: "Build",
        alt:
          "The Build section, with the tools to set up and buttons to save or load your content as a file.",
        text: "Set up the tools once, then build your own firmware. It shows progress, a log and any problems with your content.",
        extra:
          "Share: save the teas, pets and themes you changed or made to one file, and load it again. The file carries the credits for the art.",
      },
    ],
  },
  know: {
    id: "good-to-know",
    title: "Good to know",
    updates:
      "Firmware you build yourself does not update itself over WiFi. To get new features, update the app, build again and install over USB.",
    observed: "Installing on a real gadget from the app has not been observed yet.",
    art: "Some of the art that comes with the firmware is free for non-commercial use only.",
    creditsLink: "Art credits and licences",
    creditsPath: "CREDITS.md",
  },
  developers: {
    id: "for-developers",
    title: "For developers",
    cliBefore: "The app also has a command line,",
    cliName: "tea-pet",
    source: "How to run the app from source is in its README:",
    readmeLink: "Read the app's README",
    readmePath: "desktop/README.md",
  },
};
