/**
 * Hand-written copy for the Command line page. Nothing about a command is written here: names, usage, flags,
 * examples, rules and exit codes come from cli-reference.json. The facts about the app are desktop/README.md's.
 */
export const cli = {
  title: "Command line",
  intro: {
    heading: "Command line",
    lede: "tea-pet is the command line of Tea Pet Studio, made so that AI assistants and developers can change the gadget without clicking.",
  },
  app: {
    id: "tea-pet-studio",
    title: "What is Tea Pet Studio?",
    text: "A desktop app for the Tea Pet Gadget. It installs the firmware over USB, and it lets people who do not code change the teas, the pet and the look of the screens, build their own firmware and install that. A firmware you build yourself does not update itself over WiFi.",
    platforms:
      "It is developed on Linux x64, so use it there. Windows and macOS builds are configured and have never been run.",
    observed:
      "Much of the app has not been tried by a person or on a device. In particular, installing on a device from the app or from tea-pet has not been observed yet.",
    link: "Read the app's README",
    readme: "desktop/README.md",
  },
  get: {
    id: "get-the-command",
    title: "Get the command",
    installed:
      "The app's Linux package (.deb) puts the tea-pet command on your PATH. In the app, Settings > Command line shows how to run it on your machine. The package has not been tried yet, and this site does not offer it for download.",
    source:
      "To run it from the repository you need Node 24, pnpm and a Python with PyYAML in .venv at the repository's root. In a checkout, this builds the command and shows its help. Write pnpm cli where this page writes tea-pet.",
    commands: ["cd desktop", "pnpm install", "pnpm build:electron", "pnpm cli --help"].join("\n"),
  },
  assistant: {
    id: "use-it-with-an-ai-assistant",
    title: "Use it with an AI assistant",
    mcp: "Over the Model Context Protocol (MCP): ask tea-pet for the settings and paste them into your assistant. Each command then appears as a tool.",
    clients: "Choose your assistant with --client:",
    shell: "Without MCP: an assistant that can run commands in a terminal only needs to be told to run this first.",
    llms: "The same guide, with every command, is a plain text file:",
    llmsLink: "llms.txt",
  },
  how: { id: "how-it-works", title: "How it works" },
  example: {
    id: "a-worked-example",
    title: "A worked example",
    text: "Add a tea, check it, look at it, then build and install. Each line is one of the command's own examples. The tools are a large download and are needed once.",
    install:
      "The last step writes to the device, and --yes skips the question it would ask. Leave it out to be asked first.",
  },
  safety: {
    id: "safety-rules",
    title: "Safety rules",
    text: "These are the rules tea-pet gives to assistants. Hold yours to them.",
  },
  codes: {
    id: "exit-codes-and-options",
    title: "Exit codes and options",
    exitCaption: "Exit codes",
    exitHeadings: ["Code", "Meaning"],
    flagCaption: "Options for every command",
    flagHeadings: ["Option", "What it does"],
  },
  reference: {
    id: "all-commands",
    title: "All commands",
    text: "Made from the command declarations of version",
    contents: "Command groups",
    usage: "Usage",
    args: "Arguments",
    flags: "Options",
    example: "Example",
    changes: "changes",
    destructive: "asks first (--yes)",
    overwrites: "asks before replacing something (--yes)",
    longRunning: "can take a long time",
  },
};

/** The worked example: which command, and a part of the example line to pick. The words shown are its own. */
export const exampleSteps: readonly { command: string; part?: string }[] = [
  { command: "tools install", part: "full" },
  { command: "tea list" },
  { command: "tea add" },
  { command: "content validate" },
  { command: "preview", part: "menu" },
  { command: "build run" },
  { command: "device install", part: "--source local" },
];
