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
    expect(toCliError(new Error("broke"))).toMatchObject({ code: "failed", exitCode: 1, message: "broke." });
    expect(toCliError(Object.assign(new Error("In use"), { code: "busy" }))).toMatchObject({ code: "busy", exitCode: 4 });
    expect(toCliError(busy("x"))).toBeInstanceOf(CliError);
  });

  it("ends every message as a sentence, once", () => {
    for (const [given, shown] of [["No end", "No end."], ["Ends.", "Ends."], ["Asks?", "Asks?"], ['Says "no."', 'Says "no."'], ["(detail)", "(detail)."]]) {
      expect(toCliError(new Error(given)).message).toBe(shown);
    }
    expect(toCliError(usageError("Typed wrongly"))).toMatchObject({ message: "Typed wrongly.", code: "usage", exitCode: 2 });
    expect([usageError("x").exitCode, notValid("x").exitCode, busy("x").exitCode]).toEqual([2, 3, 4]);
  });
});

describe("file system errors", () => {
  const fs = (code: string, path?: string, syscall = "open") => Object.assign(new Error(`${code}: raw`), { code, path, syscall });

  it.each([
    [fs("EACCES", "/nonexistent", "mkdir"), "The data folder /nonexistent/data cannot be written to."],
    [fs("EROFS", "/nonexistent/data/content"), "The data folder /nonexistent/data cannot be written to."],
    [fs("EPERM", "/etc/x"), "There is no permission to use /etc/x."],
    [fs("ENOENT", "/a/b"), "There is no file or folder at /a/b."],
    [fs("ENOTDIR", "/a/b"), "/a/b cannot be used: part of its path is a file, not a folder."],
    [fs("EISDIR", undefined, "read"), "a file is a folder, not a file."],
    [fs("ENOSPC", undefined, "write"), "The disk is full, so a file could not be written."],
    [fs("ENOENT", "pio", "spawn pio"), "The program pio could not be found."],
    [fs("EWHAT", "/a"), "EWHAT: raw."],
  ])("says %s plainly", (error, message) => {
    expect(toCliError(error, "/nonexistent/data")).toMatchObject({ exitCode: 1, message });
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
    expect(renderText({ name: "x", warnings: [], extra: {} })).toBe("Name: x");
    expect(renderText({ ports: [] })).toBe("Nothing to show.");
    expect(renderText([{ id: 1, url: "u", usbId: "v" }])).toBe("ID  URL  USB ID\n1   u    v");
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
