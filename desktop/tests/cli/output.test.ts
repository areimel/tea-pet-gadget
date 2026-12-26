import { describe, expect, it } from "vitest";
import { CliError, busy, notValid, toCliError, usageError } from "../../cli/errors";
import { errorLine, okLine, renderText } from "../../cli/output";

describe("JSON lines", () => {
  it("wraps data and errors in one line", () => {
    expect(okLine({ a: 1 })).toBe('{"ok":true,"data":{"a":1}}');
    expect(okLine(undefined)).toBe('{"ok":true,"data":null}');
    expect(errorLine(usageError("No.\nReally."))).toBe('{"ok":false,"error":{"code":"usage","message":"No.\\nReally."}}');
    expect(JSON.parse(errorLine(notValid("Bad", ["teas: x"]))).error.details).toEqual(["teas: x"]);
  });
});

describe("exit codes", () => {
  it("maps errors", () => {
    expect(toCliError(new Error("broke"))).toMatchObject({ code: "failed", exitCode: 1, message: "broke" });
    expect(toCliError(Object.assign(new Error("In use"), { code: "busy" }))).toMatchObject({ code: "busy", exitCode: 4 });
    expect(toCliError(busy("x"))).toBeInstanceOf(CliError);
    expect([usageError("x").exitCode, notValid("x").exitCode, busy("x").exitCode]).toEqual([2, 3, 4]);
  });
});

describe("plain text", () => {
  it("renders objects, lists and tables", () => {
    expect(renderText({ appVersion: "1", ok: true, empty: null })).toBe("App version: 1\nOk: yes\nEmpty: -");
    expect(renderText(["a", "b"])).toBe("a\nb");
    expect(renderText([{ name: "Sencha", steeps: [30, 45] }, { name: "Pu", steeps: [] }]))
      .toBe("Name    Steeps\nSencha  30, 45\nPu      -");
    expect(renderText([])).toBe("Nothing to show.");
    expect(renderText({ tea: { name: "x" } })).toBe("Tea:\n  Name: x");
    expect(renderText(undefined)).toBe("Done.");
  });
});

describe("terminal safety", () => {
  it("shows control characters instead of sending them to a terminal", async () => {
    const { terminalSafe, writerFor } = await import("../../cli/output");
    expect(terminalSafe("Mint\u001b[2J\u0007 tea\r\n\tok\u009b")).toBe("Mint\\x1b[2J\\x07 tea\\x0d\n\tok\\x9b");
    const wrote: string[] = [];
    writerFor({ write: (t) => wrote.push(t), isTTY: true })("a\u001bb");
    writerFor({ write: (t) => wrote.push(t) })("a\u001bb");
    expect(wrote).toEqual(["a\\x1bb", "a\u001bb"]);
  });
});
