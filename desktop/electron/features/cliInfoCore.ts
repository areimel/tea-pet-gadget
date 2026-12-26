// Pure: what Settings > Command line says about reaching `tea-pet` on this computer.
import { posix, win32 } from "node:path";
import { CLIENTS, type Client, clientConfig, serverEntry, WHERE } from "../../cli/mcp/config";
import type { CliCommandExample, CliInfo } from "../../shared/ipc/app";

export interface CliInfoInput {
  platform: NodeJS.Platform;
  packaged: boolean;
  /** The app's own program. */
  execPath: string;
  /** The folder of the bundles, which holds cli.js: `<resources>/app.asar/dist-electron` when packaged. */
  dirname: string;
  /** Whether the .deb's /usr/bin/tea-pet is there. */
  wrapperInstalled: boolean;
  /** Only when it is not the usual data folder. */
  dataDir?: string;
  /** The command declarations, to take the examples from. */
  docs: readonly { name: string; summary: string; examples: readonly string[] }[];
}

/** The commands offered to try first, each with the module that declares it, so that neither comes without
 * the other. Their words come from the declarations. */
export const FIRST_COMMANDS = [
  { name: "status", load: () => import("../../cli/commands/status") },
  { name: "tea list", load: () => import("../../cli/commands/tea") },
  { name: "tea add", load: () => import("../../cli/commands/tea") },
  { name: "pack export", load: () => import("../../cli/commands/pack") },
] as const;

/** The declarations of those commands (and of their neighbours). Only these modules are loaded: the registry
 * would bring the drawing code, which needs the page's types, into the main process. */
export async function firstCommandDocs(): Promise<CliInfoInput["docs"]> {
  const modules = await Promise.all([...new Set(FIRST_COMMANDS.map((c) => c.load))].map((load) => load()));
  return [...new Set(modules)].flatMap((m) => [...m.commands]);
}

const LABELS: Readonly<Record<Client, string>> = {
  "claude-code": "Claude Code",
  "claude-desktop": "Claude Desktop",
  cursor: "Cursor",
  generic: "Other",
};

const PLAIN = /^[A-Za-z0-9_\-./:\\]+$/;

/** One word of a command line, quoted for PowerShell on Windows and for a POSIX shell elsewhere. */
function quote(word: string, platform: NodeJS.Platform): string {
  if (PLAIN.test(word)) return word;
  return `'${word.replaceAll("'", platform === "win32" ? "''" : "'\\''")}'`;
}

/** The whole command line for a copy that is not on the PATH. */
function fullCommand({ platform, packaged, execPath, dirname }: CliInfoInput): string {
  const bundle = (platform === "win32" ? win32 : posix).join(dirname, "cli.js");
  const q = (word: string) => quote(word, platform);
  // In development Node runs the bundle. The app's own program does it when packaged, told to act as Node.
  if (!packaged) return `node ${q(bundle)}`;
  if (platform === "win32") return `$env:ELECTRON_RUN_AS_NODE=1; & ${q(execPath)} ${q(bundle)}`;
  return `ELECTRON_RUN_AS_NODE=1 ${q(execPath)} ${q(bundle)}`;
}

export function buildCliInfo(input: CliInfoInput): CliInfo {
  const { platform, packaged, execPath, dirname, wrapperInstalled, dataDir, docs } = input;
  const installedOnPath = platform === "linux" && packaged && wrapperInstalled;
  const command = installedOnPath ? "tea-pet" : fullCommand(input);
  const entry = serverEntry({ dirname, execPath, platform, electron: true, dataDir, onPath: installedOnPath });
  return {
    command,
    installedOnPath,
    guideCommand: `${command} guide`,
    clients: CLIENTS.map((id) => ({
      id, label: LABELS[id], where: WHERE[id], config: JSON.stringify(clientConfig(id, entry), null, 2),
    })),
    firstCommands: FIRST_COMMANDS.flatMap(({ name }): CliCommandExample[] => {
      const doc = docs.find((d) => d.name === name);
      return doc?.examples[0] ? [{ name, summary: doc.summary, example: doc.examples[0] }] : [];
    }),
  };
}
