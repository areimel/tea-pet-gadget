// The MCP server: one tool per command, plus the guide as resources. Calls run one at a time, because the
// command line's host, events and engine are shared by the whole process.
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  CallToolRequestSchema, type CallToolResult, ErrorCode, ListResourcesRequestSchema, ListToolsRequestSchema, McpError,
  ReadResourceRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { brand } from "../../shared/brand";
import { errorMessage } from "../../shared/errorMessage";
import { buildGuide, INSTRUCTIONS, renderGuideMarkdown } from "../guide";
import { toCliError } from "../errors";
import { describeCommands } from "../help";
import { progressText } from "../output";
import { GROUPS } from "../registry";
import type { CliIo } from "../run";
import { type Outcome, pictures, runCommand } from "./call";
import { toArgv, toolDescription, type ToolSpec, toolSpecs } from "./schema";

export interface ServerOptions {
  version: string;
  /** Forwarded to every command, so all of them use the data folder the server was started with. */
  dataDir: string;
  env: CliIo["env"];
  cwd: string;
  registry?: CliIo["registry"];
  onStderr(text: string): void;
}

const GUIDE_URI = "tea-pet://guide";
const COMMANDS_URI = "tea-pet://commands";

function errorResult(error: { code: string; message: string; details?: unknown }): CallToolResult {
  return { isError: true, content: [{ type: "text", text: JSON.stringify(error) }] };
}

export async function createMcpServer(o: ServerOptions) {
  const groups = o.registry ?? GROUPS;
  const tools = new Map(toolSpecs(await describeCommands(groups)).map((t) => [t.name, t]));
  const server = new Server(
    { name: brand.packageName, title: brand.name, version: o.version },
    { capabilities: { tools: {}, resources: {} }, instructions: INSTRUCTIONS },
  );
  const running = new AbortController();
  let queue: Promise<unknown> = Promise.resolve();

  server.setRequestHandler(ListToolsRequestSchema, () => ({
    tools: [...tools.values()].map((t) => ({
      name: t.name,
      description: toolDescription(t),
      inputSchema: t.inputSchema,
      annotations: { readOnlyHint: t.doc.changes === "nothing" && !t.doc.destructive, destructiveHint: t.doc.destructive || t.doc.overwrites },
    })),
  }));

  async function call(
    tool: ToolSpec, input: Record<string, unknown>, signal: AbortSignal, progress: (message: string) => void,
  ): Promise<CallToolResult> {
    let outcome: Outcome;
    try {
      signal.throwIfAborted();
      const { argv, stdin } = toArgv(tool, input, o.dataDir);
      outcome = await runCommand(argv, {
        env: o.env, cwd: o.cwd, registry: o.registry, stdin, signal, onStderr: o.onStderr,
        onProgress: (p) => progress(progressText(p)),
      });
    } catch (e) {
      const { code, message, details } = toCliError(e);
      return errorResult({ code, message, details });
    }
    if (!outcome.ok) return errorResult(outcome.error);
    const { data } = outcome;
    const object = typeof data === "object" && data !== null && !Array.isArray(data);
    return {
      content: [{ type: "text", text: JSON.stringify(data) }, ...(await pictures(data, o.cwd))],
      structuredContent: object ? (data as Record<string, unknown>) : { result: data },
    };
  }

  server.setRequestHandler(CallToolRequestSchema, (request, extra) => {
    const tool = tools.get(request.params.name);
    if (!tool) throw new McpError(ErrorCode.InvalidParams, `There is no tool '${request.params.name}'.`);
    const progressToken = extra._meta?.progressToken;
    let step = 0;
    const progress = (message: string): void => {
      if (progressToken === undefined) return;
      extra.sendNotification({ method: "notifications/progress", params: { progressToken, progress: ++step, message } })
        .catch((e: unknown) => o.onStderr(`Progress could not be sent: ${errorMessage(e)}\n`));
    };
    const signal = AbortSignal.any([extra.signal, running.signal]);
    const result = queue.then(() => call(tool, request.params.arguments ?? {}, signal, progress));
    queue = result.catch(() => undefined);
    return result;
  });

  server.setRequestHandler(ListResourcesRequestSchema, () => ({
    resources: [
      { uri: GUIDE_URI, name: "guide", title: "How to use tea-pet", mimeType: "text/markdown" },
      { uri: COMMANDS_URI, name: "commands", title: "Every command, as data", mimeType: "application/json" },
    ],
  }));

  server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    const { uri } = request.params;
    if (uri !== GUIDE_URI && uri !== COMMANDS_URI) throw new McpError(ErrorCode.InvalidParams, `There is no resource '${uri}'.`);
    const guide = await buildGuide({ groups: o.registry, version: o.version });
    return {
      contents: [uri === GUIDE_URI
        ? { uri, mimeType: "text/markdown", text: renderGuideMarkdown(guide) }
        : { uri, mimeType: "application/json", text: JSON.stringify(guide) }],
    };
  });

  return {
    server,
    /** Resolves when no call is running or waiting and the answers have been handed to the transport. */
    async idle(): Promise<void> {
      let seen: Promise<unknown>;
      do {
        await new Promise((done) => setImmediate(done));   // requests just read are not yet dispatched
        seen = queue;
        await seen;
        await new Promise((done) => setImmediate(done));
      } while (seen !== queue);
    },
    /** Cancels what is running, as Ctrl+C would. */
    abort: (): void => running.abort(),
  };
}
