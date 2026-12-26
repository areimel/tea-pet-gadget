// content_write over the in-memory transport, on the real content commands: how its refusal is worded.
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createMcpServer } from "../../cli/mcp/server";
import { cli, tempDir } from "./helpers";

// No tools are installed in a temporary folder, and the checker cannot be used again once a command has stopped it.
const validateContent = vi.hoisted(() => vi.fn(async () => ({ ok: true, ran: false, errors: [], warnings: [] })));
vi.mock("../../electron/features/engine/validate", async (original) => ({ ...await original<object>(), validateContent, shutdownValidation: async () => {} }));

let dir: string;
let client: Client;

beforeAll(async () => {
  dir = await tempDir("tea-pet-mcp-content-");
  const mcp = await createMcpServer({ version: "9.9.9", dataDir: join(dir, "data"), env: {}, cwd: dir, onStderr: () => {} });
  const [a, b] = InMemoryTransport.createLinkedPair();
  client = new Client({ name: "test", version: "1" });
  await mcp.server.connect(a);
  await client.connect(b);
});
afterAll(async () => { await client.close(); await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }); });

type Result = { isError?: boolean; content: { text: string }[]; structuredContent?: { text: string; revision: string; changed: boolean } };
const call = async (name: string, args: Record<string, unknown>): Promise<Result> =>
  (await client.callTool({ name, arguments: args })) as Result;

describe("content_write over one's own item", () => {
  it("names revision and yes: true, not the command line's flags", async () => {
    const stock = (await call("content_show", { item: "teas" })).structuredContent!.text;
    const own = stock.replace("temp_c: 80", "temp_c: 71");
    const other = stock.replace("temp_c: 80", "temp_c: 72");
    expect((await call("content_write", { item: "teas", stdin: own })).isError).toBeFalsy();

    const refused = await call("content_write", { item: "teas", stdin: other });
    expect(refused.isError).toBe(true);
    const { message } = JSON.parse(refused.content[0].text) as { message: string };
    expect(message).toContain("revision from content_show");
    expect(message).toContain("Ask the person, then call it again with yes: true.");
    expect(message).not.toMatch(/--yes|--revision|--json/);

    // The command line still says it its own way.
    const typed = await cli(["content", "write", "teas", "--file", "-", "--data-dir", join(dir, "data")], { cwd: dir, input: other });
    expect(typed.code).toBe(2);
    expect(typed.err).toContain("(--revision from 'content show --json' says which text you started from). Add --yes to go ahead.");

    const { revision } = (await call("content_show", { item: "teas" })).structuredContent!;
    expect((await call("content_write", { item: "teas", stdin: other, revision })).structuredContent!.changed).toBe(true);
  });
});
