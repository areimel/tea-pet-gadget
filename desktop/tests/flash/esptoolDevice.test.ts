import { afterEach, describe, expect, it, vi } from "vitest";
import { openEsptoolLink, type WebSerialLike } from "../../shared/flash/esptoolDevice";

/** A port in memory whose stream ends at once and whose control lines fail, so connecting stops early. */
function deadPort(): WebSerialLike {
  let open = false;
  const readable = new ReadableStream<Uint8Array>({ start: (c) => c.close() });
  const writable = new WritableStream<Uint8Array>();
  return {
    getInfo: () => ({ usbVendorId: 1, usbProductId: 2 }),
    open: async () => { open = true; },
    get readable() { return open ? readable : null; },
    get writable() { return open ? writable : null; },
    setSignals: async () => { throw new Error("no lines"); },
    close: async () => { open = false; },
  };
}

afterEach(() => vi.restoreAllMocks());

describe("openEsptoolLink", () => {
  it("sends everything esptool-js prints to the terminal, not to the console", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const lines: string[] = [];
    const link = openEsptoolLink(deadPort(), { terminal: (line) => lines.push(line) });
    await expect(link.connect()).rejects.toThrow("no lines");
    await link.close();
    expect(lines.join("\n")).toContain("readLoop exited");
    expect(log).not.toHaveBeenCalled();
  });
});
