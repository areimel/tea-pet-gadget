import { describe, expect, it } from "vitest";
import { describeCommands } from "../cli/help";
import { buildCliInfo, FIRST_COMMANDS, type CliInfoInput } from "../electron/features/cliInfoCore";

const docs = [{ name: "status", summary: "Show.", examples: ["tea-pet status", "tea-pet status --json"] }];
const installed: CliInfoInput = {
  platform: "linux", packaged: true, execPath: "/opt/Tea Pet Studio/tea-pet-studio",
  dirname: "/opt/Tea Pet Studio/resources/app.asar/dist-electron", wrapperInstalled: true, docs,
};
const config = (input: CliInfoInput, id: string) =>
  JSON.parse(buildCliInfo(input).clients.find((c) => c.id === id)?.config ?? "null") as never;

describe("the command line's details", () => {
  it("is tea-pet on an installed Linux copy", () => {
    const info = buildCliInfo(installed);
    expect(info).toMatchObject({ command: "tea-pet", installedOnPath: true, guideCommand: "tea-pet guide" });
    expect(config(installed, "claude-code")).toEqual({ mcpServers: { "tea-pet": { type: "stdio", command: "tea-pet", args: ["mcp"] } } });
    expect(info.clients.map((c) => c.id)).toEqual(["claude-code", "claude-desktop", "cursor", "generic"]);
    expect(info.clients.every((c) => c.label && c.where)).toBe(true);
  });

  it("is the full command line when the wrapper is not there", () => {
    const input = { ...installed, wrapperInstalled: false };
    const info = buildCliInfo(input);
    expect(info.installedOnPath).toBe(false);
    expect(info.command).toBe("ELECTRON_RUN_AS_NODE=1 '/opt/Tea Pet Studio/tea-pet-studio' "
      + "'/opt/Tea Pet Studio/resources/app.asar/dist-electron/cli.js'");
    expect(config(input, "generic")).toEqual({
      command: input.execPath, args: [`${input.dirname}/cli.js`, "mcp"], env: { ELECTRON_RUN_AS_NODE: "1" },
    });
  });

  it("runs the bundle with Node in Linux development, even beside an installed copy", () => {
    const input = { ...installed, packaged: false, execPath: "/repo/electron", dirname: "/repo/dist-electron", dataDir: "/tmp/p" };
    const info = buildCliInfo(input);
    expect(info).toMatchObject({ command: "node /repo/dist-electron/cli.js", installedOnPath: false });
    expect(info.guideCommand).toBe("node /repo/dist-electron/cli.js guide");
    expect(config(input, "generic")).toEqual({
      command: "/repo/electron", args: ["/repo/dist-electron/cli.js", "mcp", "--data-dir", "/tmp/p"], env: { ELECTRON_RUN_AS_NODE: "1" },
    });
  });

  it("writes a PowerShell line on Windows", () => {
    const info = buildCliInfo({
      ...installed, platform: "win32", execPath: "C:\\Apps\\Tea Pet Studio\\tea-pet-studio.exe",
      dirname: "C:\\Apps\\Ann's\\resources\\app.asar\\dist-electron",
    });
    expect(info.installedOnPath).toBe(false);
    expect(info.command).toBe("$env:ELECTRON_RUN_AS_NODE=1; & 'C:\\Apps\\Tea Pet Studio\\tea-pet-studio.exe' "
      + "'C:\\Apps\\Ann''s\\resources\\app.asar\\dist-electron\\cli.js'");
  });

  it("writes a shell line on macOS", () => {
    const info = buildCliInfo({
      ...installed, platform: "darwin", execPath: "/Applications/Tea Pet Studio.app/Contents/MacOS/Tea Pet Studio",
      dirname: "/Applications/Tea Pet Studio.app/Contents/Resources/app.asar/dist-electron",
    });
    expect(info.installedOnPath).toBe(false);
    expect(info.command).toBe("ELECTRON_RUN_AS_NODE=1 '/Applications/Tea Pet Studio.app/Contents/MacOS/Tea Pet Studio' "
      + "'/Applications/Tea Pet Studio.app/Contents/Resources/app.asar/dist-electron/cli.js'");
  });

  it("takes each first command's words from the declarations", async () => {
    expect(buildCliInfo(installed).firstCommands).toEqual([{ name: "status", summary: "Show.", example: "tea-pet status" }]);
    const real = buildCliInfo({ ...installed, docs: await describeCommands() }).firstCommands;
    expect(real.map((c) => c.name)).toEqual([...FIRST_COMMANDS]);
    expect(real.every((c) => c.summary && c.example.startsWith("tea-pet "))).toBe(true);
  });
});
