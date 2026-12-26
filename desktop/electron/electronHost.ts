// The app's Host: what the engine gets from Electron. main.ts installs it once the data folder is chosen.
import { app, net } from "electron";
import { join } from "node:path";
import type { Hop } from "./features/downloadCore";
import type { Host, LogLevel } from "./features/host";
import { emit } from "./ipc/handle";

/** One request, no redirect followed: a 3xx comes back with its Location and the caller decides. */
function openHop(url: string, signal: AbortSignal): Promise<Hop> {
  return new Promise<Hop>((resolve, reject) => {
    const req = net.request({ url, method: "GET", redirect: "manual", credentials: "omit" });
    const fail = (): void => { req.abort(); reject(new Error("aborted")); };
    if (signal.aborted) return fail();
    signal.addEventListener("abort", fail, { once: true });
    req.on("redirect", (status, _method, redirectUrl) => {
      resolve({ status, headers: {}, location: redirectUrl, body: (async function* () { /* none */ })(), close: () => req.abort() });
      req.abort();
    });
    req.on("error", reject);
    req.on("response", (res) => {
      const headers: Record<string, string> = {};
      for (const [k, v] of Object.entries(res.headers)) headers[k.toLowerCase()] = Array.isArray(v) ? v.join(", ") : v;
      const queue: Uint8Array[] = [];
      let ended = false;
      let failure: unknown;
      let wake: (() => void) | null = null;
      const ping = (): void => { const w = wake; wake = null; w?.(); };
      res.on("data", (c: Buffer) => { queue.push(c); ping(); });
      res.on("end", () => { ended = true; ping(); });
      res.on("error", (e: unknown) => { failure = e ?? new Error("failed"); ping(); });
      res.on("aborted", () => { failure = new Error("aborted"); ping(); });
      const body = (async function* () {
        for (;;) {
          const c = queue.shift();
          if (c) { yield c; continue; }
          if (failure) throw failure;
          if (ended) return;
          await new Promise<void>((r) => { wake = r; });
        }
      })();
      resolve({ status: res.statusCode, headers, body, close: () => req.abort() });
    });
    req.end();
  });
}

/** A packaged app has no terminal to show lines in. */
function echo(level: LogLevel, line: string): void {
  if (app.isPackaged) return;
  (level === "info" ? console.log : level === "warn" ? console.warn : console.error)(line);
}

/** A file or folder shipped with the app: beside it when packaged, in desktop/resources in development. */
const resource = (name: string): string =>
  app.isPackaged ? join(process.resourcesPath, name) : join(app.getAppPath(), "resources", name);

/** Call after userData has its final path: it is read here, once. */
export function electronHost(): Host {
  return {
    userData: app.getPath("userData"),
    sourceDir: resource("source"),
    pythonResources: resource("python"),
    appVersion: app.getVersion(),
    packaged: app.isPackaged,
    logFile: "main.log",
    echo,
    emit,
    openHop,
    fetch: (url, init) => net.fetch(url, init),
  };
}
