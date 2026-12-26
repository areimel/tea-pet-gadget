// The real-IO side of downloadCore.ts: Electron's net as the network, node:fs as the disk.
import { net } from "electron";
import * as core from "./downloadCore";
import type { Hop } from "./downloadCore";

export * from "./downloadCore";

/** One request, no redirect followed: a 3xx comes back with its Location and the caller decides. */
export function openHop(url: string, signal: AbortSignal): Promise<Hop> {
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

export const downloadFile = (o: core.FileOptions): Promise<core.DownloadedFile> => core.downloadFile({ open: openHop }, o);
export const downloadBytes = (o: core.BytesOptions): Promise<core.DownloadedBytes> => core.downloadBytes({ open: openHop }, o);
