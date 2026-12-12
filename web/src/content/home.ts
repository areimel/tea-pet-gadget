/** Copy for the home page. Teas and the version are read from the repository, not written here. */
export const home = {
  hero: {
    lede: "Sprout keeps you company while your tea steeps. It runs on the M5Stack Stopwatch, a round-screen gadget with two buttons.",
    detail: "Pick a tea, press a button, and count each steep.",
    install: "Install the firmware",
  },
  session: {
    title: "How a session goes",
    steps: [
      "The Start Menu opens with three choices: Timer, Demo and About. Open Timer.",
      "Press B to pick a tea.",
      "Press A to start the first steep. The countdown runs while Sprout idles below it.",
      "A beep marks the end of the steep.",
      "Press A to start the next steep, and so on to the last one.",
    ],
  },
  teas: {
    title: "The teas",
    intro: "Each tea has a water temperature and a list of steep times, one per infusion. Later steeps run longer, as the leaves have less left to give.",
    sourceBefore: "The teas live in teas.yaml, and you can change them. See",
    sourceLink: "make your own",
    sourceAfter: "for how.",
  },
  status: {
    title: "Where the project is",
    builtTitle: "Built today",
    built: [
      "Start Menu with Timer, Demo and About",
      "Tea timer with a tea picker",
      "The chosen tea is remembered",
      "Sprout idling on every screen",
      "A beep at the end of each steep",
      "A Demo page that plays Sprout's animations",
      "A hardware self-test on the About page",
      "WiFi setup over USB (Improv Serial)",
    ],
    plannedTitle: "Still to come",
    planned: [
      "Sprout reacting to the timer",
      "A tea-ready jingle with vibration",
      "Mute",
      "Dimming when idle",
      "A pet picker",
      "A second pet",
    ],
    observed:
      "On the real device, the Start Menu and Demo pages looked right, and the self-test (beep, buzz and brightness) passed. A full tea session on the device has not been checked yet.",
  },
};
