// Pure: the words of the Help page. Section names are checked against the registry by a test.
import { brand, type LinkKey } from "@tea-pet/brand";
import { SIZE_NOTE } from "../../shared/toolSizes";

export interface HelpStep { title: string; text: string }

export const STEPS: readonly HelpStep[] = [
  { title: "Change", text: "Change teas, pets or themes in their sections, or teas on Home." },
  {
    title: "Save",
    text: "In Teas, Pets and Themes nothing is written until you press Save. "
      + "Home saves each tea change at once.",
  },
  { title: "Build", text: `Set up the build tools once, in Build, then build. ${SIZE_NOTE}` },
  {
    title: "Install",
    text: "Plug the gadget in with a USB cable. In Device, choose “My build” and press Install. "
      + "The app checks the device and the firmware before it writes. "
      + "Installing from this app has not been tried on a real device yet.",
  },
];

export const STEPS_NOTE = "“Build and install” on Home does the last two steps together.";

/** One entry for Home and one for each section in the registry, in the sidebar's order. */
export const SECTION_HELP: readonly { id: string; name: string; text: string }[] = [
  {
    id: "home",
    name: "Home",
    text: "Try the timer on a picture of the gadget, edit teas quickly, and see what changed since "
      + "your last install from this app. The picture has no Start Menu, sound or vibration.",
  },
  {
    id: "teas",
    name: "Teas",
    text: "Add, copy, delete and reorder teas, and set names, water temperatures and steep times.",
  },
  {
    id: "pets",
    name: "Pets",
    text: "Choose the pet a build holds, replace its pictures, and set how it moves and reacts. "
      + "A new pet starts as a copy of one you have.",
  },
  {
    id: "themes",
    name: "Themes",
    text: "Change colours and text styles, move things on a screen, and edit words. You cannot add "
      + "or remove things on a screen, or change pictures or fonts. There is no title card editor "
      + "and no 3D preview.",
  },
  {
    id: "build",
    name: "Build",
    text: "Set up the tools, then build your own firmware. You can also save your teas, pets and "
      + "themes to one file, and load such a file.",
  },
  {
    id: "device",
    name: "Device",
    text: "Install the official release or your own build over USB. The app does not show what is "
      + "on the gadget now.",
  },
];

// The same words as the Device section.
export const NOT_FOUND = "Try another cable or USB port. On Linux, install the app from its package "
  + "(it sets up USB access) or add yourself to the “dialout” group, then sign out and in again.";

export const OWN_BUILD: readonly string[] = [
  "A build you make here has updates and wireless upload turned off, and its version ends in "
    + "“-custom”. It does not update itself over WiFi. For new features, update this app, build "
    + "again and install over USB.",
  "To get updates over WiFi back, install the official release from Device. It has the original "
    + "teas, pet and theme, not yours.",
];

export const SHARING: readonly string[] = [
  "In Build you can save the teas, pets and themes you changed or made to one file and share it.",
  "Some or all of the art is from Sprout Lands by Cup Nooble. It is free for non-commercial use "
    + "only, and the art packs themselves may not be passed on. The saved file carries the "
    + "credits: keep them with it.",
  "Assets - From: Sprout Lands - By: Cup Nooble",
];

export const LINKS: readonly { key: LinkKey; label: string }[] = [
  { key: "website", label: `${brand.name} website` },
  { key: "issues", label: "Report a problem" },
  { key: "cli", label: "The tea-pet command line" },
];
