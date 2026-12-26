// The server over an in-memory transport, on the real `version` and `data path` plus a few made-up commands.
import { rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { defineCommand } from "../../cli/command";
import { failed } from "../../cli/errors";
import { createMcpServer } from "../../cli/mcp/server";
import { GROUPS, type Group } from "../../cli/registry";
import { cli, tempDir } from "./helpers";

const overview = GROUPS.find((g) => g.name === "overview") as Group;
let ran: string[] = [];
const fake = [
  defineCommand({
    name: "fake wipe", summary: "Wipe the fake.", details: "All of it goes.", examples: ["tea-pet fake wipe"],
    changes: "content", destructive: true,
    run: async (ctx) => { if (!(await ctx.confirm("Wipe?"))) throw failed("no"); ran.push("wipe"); return { wiped: true }; },
  }),
  defineCommand({
    name: "fake break", summary: "Fail.", examples: ["tea-pet fake break"], changes: "nothing",
    run: async () => { throw failed("It broke.", { why: "always" }); },
  }),
  defineCommand({
    name: "fake draw", summary: "Draw.", examples: ["tea-pet fake draw"], changes: "nothing", overwrites: true,
    args: [{ name: "out", description: "File", required: true }],
    run: async (ctx) => {
      ctx.emitProgress({ message: "Drawing." });
      const file = ctx.resolvePath(ctx.args.required("out"));
      await writeFile(file, "png-bytes");
      return { file };
    },
  }),
  defineCommand({
    name: "fake replace", summary: "Replace.", examples: ["tea-pet fake replace"], changes: "nothing", overwrites: true,
    run: async (ctx) => { if (!(await ctx.confirm("Replace it?"))) throw failed("no"); return { replaced: true }; },
  }),
  defineCommand({
    name: "fake take", summary: "Take text.", examples: ["tea-pet fake take"], changes: "nothing",
    flags: [{ name: "file", type: "string", description: "A file, or - for standard input", required: true, stdin: true }],
    run: async (ctx) => ({ text: await ctx.readInput(ctx.flags.required("file")) }),
  }),
];
const registry: Group[] = [
  // Only the commands that were there first: the real groups grow.
  { ...overview, load: async () => (await overview.load()).filter((c) => ["version", "data path", "links"].includes(c.name)) },
  { name: "fake", description: "Made up", words: ["fake"], load: async () => fake },
];

let dir: string;
let client: Client;

beforeAll(async () => {
  dir = await tempDir("tea-pet-mcp-");
  const mcp = await createMcpServer({ version: "9.9.9", dataDir: dir, env: {}, cwd: dir, registry, onStderr: () => {} });
  const [a, b] = InMemoryTransport.createLinkedPair();
  client = new Client({ name: "test", version: "1" });
  await mcp.server.connect(a);
  await client.connect(b);
});
afterAll(async () => { await client.close(); await rm(dir, { recursive: true, force: true }); });

type Result = { isError?: boolean; content: { type: string; text?: string; data?: string }[]; structuredContent?: unknown };
const call = async (name: string, args: Record<string, unknown> = {}, options = {}): Promise<Result> =>
  (await client.callTool({ name, arguments: args }, undefined, options)) as Result;
const errorOf = (r: Result) => JSON.parse(r.content[0].text as string) as { code: string; message: string; details?: unknown };

describe("the MCP server", () => {
  it("introduces itself", () => {
    expect(client.getServerVersion()).toMatchObject({ name: "tea-pet-studio", version: "9.9.9" });
    expect(client.getInstructions()).toContain("device_install");
  });

  it("lists one tool per command with its hints", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name)).toEqual(["version", "data_path", "links", "fake_wipe", "fake_break", "fake_draw", "fake_replace", "fake_take"]);
    const wipe = tools.find((t) => t.name === "fake_wipe");
    expect(wipe?.annotations).toEqual({ readOnlyHint: false, destructiveHint: true });
    expect(wipe?.inputSchema.required).toEqual(["yes"]);
    expect(wipe?.description).toContain("All of it goes.");
    expect(tools[0].annotations).toEqual({ readOnlyHint: true, destructiveHint: false });
    // A command that may replace something is destructive to a client, though it needs no yes to run.
    const draw = tools.find((t) => t.name === "fake_draw");
    expect(draw?.annotations?.destructiveHint).toBe(true);
    expect(draw?.inputSchema.required).not.toContain("yes");
  });

  it("runs commands and keeps stdout to itself", async () => {
    const write = vi.spyOn(process.stdout, "write");
    const version = await call("version");
    expect(version.structuredContent).toHaveProperty("app");
    expect(JSON.parse(version.content[0].text as string)).toEqual(version.structuredContent);
    // Twice, and at once: calls are queued, and one run does not spoil the next.
    const both = await Promise.all([call("data_path"), call("data_path")]);
    for (const r of both) expect(r.structuredContent).toEqual({ path: dir });
    expect((await call("links")).structuredContent).toHaveProperty("result");
    expect(write).not.toHaveBeenCalled();
    write.mockRestore();
  });

  it("does nothing destructive without yes", async () => {
    ran = [];
    for (const args of [{}, { yes: false }]) {
      const refused = await call("fake_wipe", args);
      expect(refused.isError).toBe(true);
      expect(errorOf(refused).message).toContain("yes: true");
      expect(errorOf(refused).message).not.toContain("--yes");
    }
    expect(ran).toEqual([]);
    expect((await call("fake_wipe", { yes: true })).structuredContent).toEqual({ wiped: true });
    expect(ran).toEqual(["wipe"]);
  });

  it("says how to say yes over MCP when a command asks", async () => {
    const refused = await call("fake_replace");
    expect(errorOf(refused).message).toBe("Replace it? Ask the person, then call it again with yes: true.");
    expect((await call("fake_replace", { yes: true })).structuredContent).toEqual({ replaced: true });
    // The command line still says it its own way.
    const typed = await cli(["fake", "replace", "--data-dir", dir], { registry });
    expect(typed.code).toBe(2);
    expect(typed.err).toContain("Replace it? Add --yes to go ahead.");
  });

  it("reports a failing command, a wrong argument and an unknown tool", async () => {
    const broken = await call("fake_break");
    expect(broken.isError).toBe(true);
    expect(errorOf(broken)).toEqual({ code: "failed", message: "It broke.", details: { why: "always" } });
    expect(errorOf(await call("version", { nope: 1 })).code).toBe("usage");
    await expect(call("nothing_here")).rejects.toThrow(/no tool/);
  });

  it("sends progress and the picture a command made", async () => {
    const seen: string[] = [];
    const drawn = await call("fake_draw", { out: "-screen.png" }, { onprogress: (p: { message?: string }) => seen.push(p.message ?? "") });
    expect(seen).toEqual(["Drawing."]);
    expect(drawn.content[1]).toEqual({ type: "image", data: Buffer.from("png-bytes").toString("base64"), mimeType: "image/png" });
  });

  it("takes text for a command that reads standard input", async () => {
    expect((await call("fake_take", { stdin: "--hello\n" })).structuredContent).toEqual({ text: "--hello\n" });
    // Never a path: the text only, so the server cannot be made to read a file of the person's.
    expect(errorOf(await call("fake_take", { file: "/etc/hostname" })).message).toContain("does not take 'file'");
    expect(errorOf(await call("fake_take", {})).message).toContain("stdin");
  });

  it("serves the guide and the commands as resources", async () => {
    const guide = await client.readResource({ uri: "tea-pet://guide" });
    expect((guide.contents[0] as { text: string }).text).toContain("#### tea-pet fake wipe");
    const data = await client.readResource({ uri: "tea-pet://commands" });
    expect(JSON.parse((data.contents[0] as { text: string }).text).groups).toHaveLength(2);
    expect((await client.listResources()).resources).toHaveLength(2);
  });
});

describe("tea-pet mcp", () => {
  it("answers what was asked before the input ended, then stops", async () => {
    const stdin = new PassThrough();
    const messages = [
      { id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } },
      { method: "notifications/initialized" },
      { id: 2, method: "tools/call", params: { name: "data_path", arguments: {} } },
    ];
    stdin.end(messages.map((m) => `${JSON.stringify({ jsonrpc: "2.0", ...m })}\n`).join(""));
    const stdout = new PassThrough();
    let out = "";
    stdout.on("data", (c) => { out += String(c); });
    const { runCli } = await import("../../cli/run");
    const code = await runCli(["mcp", "--data-dir", dir], { stdin, stdout, stderr: new PassThrough(), env: {}, cwd: dir });
    expect(code).toBe(0);
    const replies = out.trim().split("\n").map((l) => JSON.parse(l) as { id: number; result: { structuredContent?: unknown } });
    expect(replies.map((r) => r.id)).toEqual([1, 2]);
    expect(replies[1].result.structuredContent).toEqual({ path: dir });
  });

  it("refuses --json", async () => {
    expect((await cli(["mcp", "--json", "--data-dir", dir])).code).toBe(2);
  });

  it.each(["claude-code", "claude-desktop", "cursor", "generic"])("prints settings as JSON for %s", async (client) => {
    const { code, out } = await cli(["mcp", "config", "--client", client, "--data-dir", dir]);
    expect(code).toBe(0);
    const config = JSON.parse(out) as { mcpServers?: Record<string, { args: string[] }>; args?: string[] };
    const args = client === "generic" ? config.args : config.mcpServers?.["tea-pet"].args;
    expect(args).toContain("mcp");
    expect(args).toContain(dir);
  });
});
