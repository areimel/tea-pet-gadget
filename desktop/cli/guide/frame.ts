// The hand-written part of the guide, as plain data. The command reference is not here: it is made from the
// registry (build.ts). A workflow step names its command without "tea-pet"; the builder adds the command's real
// usage line, and stops at a name the registry does not have.
import { brand } from "../../shared/brand";
import { EXIT } from "../errors";

export const PRODUCT = {
  name: brand.name,
  command: "tea-pet",
  description: `${brand.name} is the desktop app for the Tea Pet Gadget, and tea-pet is its command line. `
    + "The gadget is an M5Stack Stopwatch running a tea timer for several steeps, with a small pixel pet. "
    + "With it, people who do not code change the teas, the pet and the look of the screens, build their own "
    + "firmware (the program the device runs) and install it over USB.",
};

export const CONCEPTS: readonly { title: string; text: string }[] = [
  { title: "Items", text: "What can be changed is split into items: 'teas' (the teas and their steep times), "
    + "'title' (the title cards shown at start), 'pet:<name>' (a pet) and 'theme:<name>' (the look of the screens). "
    + "A build uses your teas, your title cards, and the pet and the theme that are active." },
  { title: "Your own copy", text: "A change is saved to your own copy in the data folder. The files shipped with the "
    + "app are never changed, so an item that came with it can be reset to the original. Resetting an item you added "
    + "deletes it. The app and tea-pet share the data folder; --data-dir chooses another one." },
  { title: "Results", text: "With --json the result is one line: {\"ok\":true,\"data\":...} or "
    + "{\"ok\":false,\"error\":{\"code\",\"message\",\"details\"}}. Long tasks print one {\"progress\":...} line per "
    + "step first. The exit code says how it ended." },
  { title: "Key paths", text: "One value in an item's file is named by a key path, such as teas[0].temp_c or "
    + "states.brewing.motion. The checker's messages use the same paths." },
  { title: "Numbers", text: "Commands number teas, steeps and theme elements from 1, as the lists show them. Key "
    + "paths count from 0, exactly as the checker prints them: teas[0].name is the name of the first tea." },
  { title: "Checking", text: "Content is checked with the firmware build's own rules. Each problem names the file and "
    + "the key path to fix. A change is saved even when the check then finds problems: read them and fix them. "
    + "Until the checking tools are installed, a change is saved unchecked and the result says so (ran: false, "
    + "ok: null)." },
  { title: "Tools", text: "The tools come in two levels: 'basic' checks content; 'full' also builds firmware and is a "
    + "large download." },
  { title: "Firmware and the device", text: "'stock' is the official release. A build makes the 'local' firmware from "
    + "your content. Installing writes to the device and needs --yes." },
];

export interface FrameStep { text: string; command?: string }
export interface FrameWorkflow { title: string; steps: readonly FrameStep[] }

export const WORKFLOWS: readonly FrameWorkflow[] = [
  { title: "See what is there", steps: [
    { text: "Read what is set up and what to do next.", command: "status" },
    { text: "List the items.", command: "content list" },
    { text: "List the teas.", command: "tea list" },
  ] },
  { title: "Change something and check it", steps: [
    { text: "Look at what is there now.", command: "content show" },
    { text: "To keep a pet or a theme as it is, copy it first and change the copy.", command: "content duplicate" },
    { text: "Change a tea. Other tea commands add, move, copy and remove teas.", command: "tea set" },
    { text: "Or change one value in any item.", command: "content set" },
    { text: "Check everything and fix what it reports.", command: "content validate" },
    { text: "Look at a screen as a picture.", command: "preview" },
  ] },
  { title: "Build and install", steps: [
    { text: "See which tools are installed.", command: "tools status" },
    { text: "Install the tools at level full (needed once; a large download).", command: "tools install" },
    { text: "Build your firmware from your content.", command: "build run" },
    { text: "Find the device on USB.", command: "device ports" },
    { text: "Only when the person asks for it: install on the device.", command: "device install" },
  ] },
  { title: "Keep or share your changes", steps: [
    { text: "Save your own items to one file.", command: "pack export" },
    { text: "Bring a pack in. With --dry-run it first shows what it would replace.", command: "pack import" },
  ] },
];

/** What an assistant must not do unasked, worded without a list of commands so that none can be missed. */
const askFirst = (marked: string, install: string, info: string): string =>
  `Never run anything that deletes, overwrites or acts on the device or the app (whatever ${marked}) unless the `
  + `person asked for exactly that. That includes ${install}, and ${info}, which restarts the device.`;

/** A change is saved before its check, and a cancelled call may never answer: so look before making it again. */
const AFTER_A_STOP = "After a change was stopped or cancelled, look at what is there before making it again: it may already be saved.";

export const RULES: readonly string[] = [
  askFirst("asks for --yes", "'device install'", "'device info'"),
  "Do not add --yes on your own to get past a question: ask the person first.",
  "Prefer --json and read the result.",
  "When a command or the check reports problems, read them and fix the cause. Do not just run it again.",
  AFTER_A_STOP,
  "Some commands take minutes: installing the full tools and the first build. Let them finish.",
  "Do not say that something works on the device unless the person has seen it there.",
];

export const EXIT_MEANINGS: Readonly<Record<keyof typeof EXIT, string>> = {
  ok: "Done",
  failed: "It failed",
  usage: "The command was typed wrongly, or needs --yes",
  notValid: "The content is not valid",
  busy: "Something else is using the same data; try again later",
  cancelled: "Cancelled",
};

/** What an assistant is told when it connects over MCP. */
export const INSTRUCTIONS = `${PRODUCT.description}

How the pieces fit: what can be changed is split into items (teas, title, pet:<name>, theme:<name>), and a change `
  + `goes to the person's own copy; the check runs the firmware build's own rules; a build turns the content into the 'local' firmware; installing writes it to the device.

The safe order of work: see what is there, change, check, preview, build, install. Each tool is one tea-pet command `
  + `(tea add is the tool tea_add). Give absolute file paths. Tools that delete, overwrite or act on the device need yes: true.

${askFirst("needs yes: true", "device_install", "device_info")} When a check reports problems, fix them rather than retrying. ${AFTER_A_STOP} Installing the full tools `
  + `and building can take minutes. Read the resource tea-pet://guide for the whole guide.`;
