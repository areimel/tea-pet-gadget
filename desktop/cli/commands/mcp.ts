// `tea-pet mcp`: the commands as tools for an AI assistant, and the settings text to connect one.
import { homedir } from "node:os";
import { defineCommand, type Command } from "../command";
import { usageError } from "../errors";
import { CLIENTS, type Client, clientConfig, serverEntry, WHERE } from "../mcp/config";
import { DATA_DIR_ENV, resolveDataDir } from "../paths";
import type { CliIo } from "../run";
import { host } from "../../electron/features/host";

const server = defineCommand({
  name: "mcp",
  summary: "Serve the commands to an AI assistant over the Model Context Protocol.",
  details: "Your assistant starts this itself: see 'tea-pet mcp config' for what to give it. It talks over "
    + "standard input and output and stops when the input ends.",
  examples: ["tea-pet mcp", "tea-pet mcp --data-dir ~/tea-pet-test"],
  changes: "nothing",
  longRunning: true,
  run: async (ctx) => {
    if (ctx.json) throw usageError("'mcp' speaks its own protocol: leave out --json.");
    const { serve } = await import("../mcp/serve");
    await serve(ctx.io, {
      version: host().appVersion, dataDir: host().userData, env: ctx.io.env, cwd: ctx.io.cwd,
      registry: (ctx.io as CliIo).registry, onStderr: ctx.stderr,
    }, ctx.signal);
  },
  text: () => "",
});

const config = defineCommand({
  name: "mcp config",
  summary: "Show the settings that connect an AI assistant to tea-pet.",
  details: "Prints the text to paste into the assistant's MCP settings. No file is written.",
  flags: [{ name: "client", type: "string", description: "The assistant", choices: CLIENTS, default: "generic" }],
  examples: ["tea-pet mcp config --client claude-code", "tea-pet mcp config --client claude-desktop"],
  changes: "nothing",
  run: async (ctx) => {
    const client = ctx.flags.required("client") as Client;
    const { [DATA_DIR_ENV]: _chosen, ...env } = ctx.io.env;
    const usual = resolveDataDir({ env, platform: process.platform, home: homedir(), cwd: ctx.io.cwd });
    const entry = serverEntry({
      dirname: __dirname, execPath: process.execPath, platform: process.platform,
      electron: process.versions.electron !== undefined,
      dataDir: host().userData === usual ? undefined : host().userData,
    });
    // On the error stream, so what is printed can be piped straight into a file.
    if (!ctx.json) ctx.stderr(`${WHERE[client]}\n`);
    return { client, where: WHERE[client], config: clientConfig(client, entry) };
  },
  text: (data) => JSON.stringify(data.config, null, 2),
});

export const commands: readonly Command[] = [server, config];
