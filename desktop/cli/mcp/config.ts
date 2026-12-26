// Pure: what a person pastes into their assistant's MCP settings.
import { posix, win32 } from "node:path";
import { resolveResources } from "../paths";

export const CLIENTS = ["claude-code", "claude-desktop", "cursor", "generic"] as const;
export type Client = (typeof CLIENTS)[number];

export interface Launch {
  /** The folder of the running bundle (cli.js). */
  dirname: string;
  execPath: string;
  platform: NodeJS.Platform;
  /** Running on Electron's binary, which needs to be told to act as Node. */
  electron: boolean;
  /** Only when it is not the usual data folder. */
  dataDir?: string;
  /** Whether `tea-pet` can be run by name. Left out: assumed for the installed Linux package. */
  onPath?: boolean;
}

export interface ServerEntry { command: string; args: string[]; env?: Record<string, string> }

export function serverEntry({ dirname, execPath, platform, electron, dataDir, onPath }: Launch): ServerEntry {
  const path = platform === "win32" ? win32 : posix;
  const extra = dataDir ? ["--data-dir", dataDir] : [];
  // The Linux package puts `tea-pet` on the PATH. Elsewhere the program itself is named, which always works.
  if (onPath ?? (platform === "linux" && resolveResources(dirname, platform).packaged)) return { command: "tea-pet", args: ["mcp", ...extra] };
  return {
    command: execPath,
    args: [path.join(dirname, "cli.js"), "mcp", ...extra],
    ...(electron ? { env: { ELECTRON_RUN_AS_NODE: "1" } } : {}),
  };
}

const NAME = "tea-pet";

export const WHERE: Readonly<Record<Client, string>> = {
  "claude-code": "Put this in a file called .mcp.json in your project's folder.",
  "claude-desktop": "Add this to claude_desktop_config.json (Settings, Developer, Edit config), then restart the app.",
  cursor: "Add this to .cursor/mcp.json in your home folder or your project's folder.",
  generic: "Give your assistant this command and these arguments for a stdio MCP server.",
};

export function clientConfig(client: Client, entry: ServerEntry): object {
  if (client === "generic") return entry;
  return { mcpServers: { [NAME]: client === "claude-code" ? { type: "stdio", ...entry } : entry } };
}
