import { firmwarePath } from "../lib/device";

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
      "Press A to start the first steep. Sprout watches while the countdown runs.",
      "When the steep ends, a jingle plays and the device buzzes until you press A.",
      "Press A to start the next steep, and so on to the last one.",
    ],
  },
  teas: {
    title: "The teas",
    intro: "Each tea has a water temperature and a list of steep times, one per infusion. Later steeps run longer, as the leaves have less left to give.",
    sourceBefore: `The teas live in ${firmwarePath("teas.yaml")}, and you can change them. See`,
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
      "Sprout reacting to the timer: watching, getting excited, cheering, dozing off",
      "A tea-ready jingle with vibration, repeated until you dismiss it",
      "Mute, which keeps the vibration",
      "The screen dims and Sprout sleeps when left alone",
      "A Demo page that plays Sprout's animations",
      "A hardware self-test on the About page",
      "WiFi setup over USB (Improv Serial)",
    ],
    plannedTitle: "Still to come",
    planned: [
      "A pet picker",
      "A second pet",
    ],
    observed:
      "Seen on the real device so far: the Start Menu and Demo pages, the self-test (beep, buzz and brightness), a full tea session run with the buttons, and the chosen tea surviving a power cycle. Sprout's reactions, the jingle, mute and dimming are built and pass their tests on a computer, and have not been checked on the device yet.",
  },
};
