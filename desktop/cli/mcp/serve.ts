// Serves over the given streams until the input ends or the program is told to stop.
import type { Readable, Writable } from "node:stream";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { Io } from "../command";
import { createMcpServer, type ServerOptions } from "./server";

/** How long calls still running get after the client has gone, before they are cancelled. */
const GRACE_MS = 5000;

/** Anything a library logs must not land on stdout, which carries the protocol. */
function keepStdoutClean(): () => void {
  const { log, info, debug } = console;
  console.log = console.info = console.debug = (...args: unknown[]) => console.error(...args);
  return () => { Object.assign(console, { log, info, debug }); };
}

export async function serve(io: Io, options: ServerOptions, signal: AbortSignal): Promise<void> {
  const restore = keepStdoutClean();
  try {
    const mcp = await createMcpServer(options);
    const stdin = io.stdin as Readable;
    const transport = new StdioServerTransport(stdin, io.stdout as Writable);
    mcp.server.onerror = (e) => options.onStderr(`${e.message}\n`);
    const stopped = new Promise<void>((done) => {
      stdin.once("end", done);
      stdin.once("close", done);
      mcp.server.onclose = done;
      signal.addEventListener("abort", () => done(), { once: true });
      if (stdin.readableEnded || signal.aborted) done();
    });
    await mcp.server.connect(transport);
    await stopped;
    if (signal.aborted) mcp.abort();
    const timer = setTimeout(mcp.abort, GRACE_MS);
    await mcp.idle();
    clearTimeout(timer);
    await mcp.server.close();
  } finally {
    restore();
  }
}
