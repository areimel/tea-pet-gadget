import { FIRMWARE_PROJECT, firmwarePath } from "../lib/device";

/** All copy for the Make your own page. The files shown come from the repository. */
export const makers = {
  title: "Make your own",
  intro: {
    heading: "Make your own",
    lede: "Teas, pets and the look of every screen are files. Edit one, rebuild and flash.",
    detail:
      "The build checks each file. A mistake fails the build and names the key that is wrong, so you never flash a broken setup.",
  },
  app: {
    before:
      "Do not want to edit files? Tea Pet Studio, the desktop app, changes teas, pets and themes in a window. See",
    link: "the desktop app",
  },
  commandLine: {
    before:
      "You can also leave the files alone: Tea Pet Studio's command changes teas, pets and themes in its own copy, by hand or through an AI assistant. See",
    link: "the command line",
  },
  tea: {
    id: "add-a-tea",
    title: "Add a tea",
    text: "Every tea on the picker is an entry in one short file. Add an entry, or change one, and the picker follows. The comment at the top of the file states the rules.",
    path: firmwarePath("teas.yaml"),
  },
  pet: {
    id: "add-a-pet",
    title: "Add a pet",
    text: `A pet is a folder, ${firmwarePath("pets/<id>/")}. It holds a pet.yaml, a sprite sheet PNG, a 234x234 background PNG and a credit note. The build checks them and turns them into data for the firmware, so adding a pet needs no C++.`,
    path: firmwarePath("pets/sprout/pet.yaml"),
    animationsText:
      "This is Sprout's file. Its animations block lists frames from the sheet, and its states block says which animation goes with each moment of a session. Here is each animation playing.",
    honest:
      "Picking a pet on the device is planned and not built yet, so today the firmware shows the first pet.",
    licence:
      "Sprout's art is from Sprout Lands by Cup Nooble. It is free for non-commercial use and you may not redistribute it as a pack. For your own pet, bring your own art and credit its author.",
    licenceLink: "The licence terms are in CREDITS.md.",
    creditsPath: "CREDITS.md",
  },
  theme: {
    id: "re-skin-the-screens",
    title: "Re-skin the screens",
    text: `A theme is a folder, ${firmwarePath("ui/themes/<id>/")}. It holds the colours, text styles, sprites, font and the position of every element on every screen. Set ui.theme in ${firmwarePath("config.yaml")} to choose one. Adding a theme needs no C++.`,
    path: firmwarePath("ui/themes/sprout/theme.yaml"),
    partial: "Only the header of the file is shown here. The rest lists each screen.",
    docsPath: "firmware/docs/ui.md",
    and: "or",
    docsText: "read the format reference",
    fullText: "Read the whole theme file",
  },
  build: {
    id: "build-and-flash",
    title: "Build and flash",
    text: "Make a Python virtual environment, install the requirements, then build the firmware. A bad key stops the build and names it.",
    commands: [
      "python3 -m venv .venv",
      `.venv/bin/pip install -r ${firmwarePath("requirements.txt")}`,
      `.venv/bin/pio run -d ${FIRMWARE_PROJECT} -e stopwatch`,
    ].join("\n"),
    commandsPath: "firmware/docs/getting-started.md",
    guideText: "The getting started guide covers flashing, the serial log and WiFi.",
    noLink: "Flashing, the serial log and WiFi are covered in",
  },
};
