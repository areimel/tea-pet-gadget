// The MCP server over real standard input and output, driven by the SDK's own client.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BUNDLE, commands, ELECTRON, environment, hasElectron, sandbox, type Runtime } from "./helpers";

const runtimes: Runtime[] = hasElectron ? ["node", "electron"] : ["node"];

describe.each(runtimes)("mcp over stdio in %s", (runtime) => {
  const box = sandbox();
  const client = new Client({ name: "e2e", version: "1" });
  let stderr = "";
  const call = async (name: string, args: Record<string, unknown> = {}) =>
    await client.callTool({ name, arguments: args }) as { isError?: boolean; content: any[]; structuredContent?: any };

  beforeAll(async () => {
    const electron = runtime === "electron";
    const transport = new StdioClientTransport({
      command: electron ? ELECTRON : process.execPath, args: [BUNDLE, "mcp", "--data-dir", box.data], cwd: box.dir,
      env: environment(box.dir, electron ? { ELECTRON_RUN_AS_NODE: "1" } : {}) as Record<string, string>,
      stderr: "pipe",
    });
    transport.stderr?.on("data", (c) => { stderr += String(c); });
    await client.connect(transport);
  });
  afterAll(async () => {
    await client.close();
    box.remove();
  });

  it("has one tool for every command but the server itself", async () => {
    const { tools } = await client.listTools();
    expect(tools).toHaveLength((await commands()).length - 1);
    expect(tools.map((t) => t.name)).not.toContain("mcp");
  });

  it("calls a read tool", async () => {
    const r = await call("tea_list");
    expect(r.isError).toBeFalsy();
    expect(r.structuredContent.result.length).toBeGreaterThan(0);
  });

  it("refuses a destructive tool without yes, and does it with yes", async () => {
    const before = await call("tea_list");
    const refused = await call("tea_remove", { tea: "Green" });
    expect(refused.isError).toBe(true);
    expect(refused.content[0].text).toContain("yes: true");
    expect((await call("tea_list")).structuredContent).toEqual(before.structuredContent);
    expect((await call("tea_remove", { tea: "Green", yes: true })).isError).toBeFalsy();
  });

  it("takes the text of content write in stdin", async () => {
    const shown = await call("content_show", { item: "teas" });
    const stdin = shown.structuredContent.text.replace("White", "Spoken");
    // The teas are one's own by now (one was removed), so writing over them takes a revision or yes.
    const unasked = await call("content_write", { item: "teas", stdin });
    expect(unasked.isError).toBe(true);
    const r = await call("content_write", { item: "teas", stdin, revision: shown.structuredContent.revision });
    expect(r.isError).toBeFalsy();
    expect((await call("tea_show", { tea: "Spoken" })).isError).toBeFalsy();
  });

  it("returns a picture from preview", async () => {
    const r = await call("preview", { screen: "menu", out: "shot.png" });
    expect(r.isError).toBeFalsy();
    const image = r.content.find((c) => c.type === "image");
    expect(image.mimeType).toBe("image/png");
    expect(Buffer.from(image.data, "base64").subarray(1, 4).toString()).toBe("PNG");
    expect(stderr).toBe("");
  });
});
