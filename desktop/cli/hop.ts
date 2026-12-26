// One HTTPS GET over node:https, no redirect followed: the Node form of the Hop contract (downloadCore.ts).
import type { IncomingMessage } from "node:http";
import { request as httpsRequest } from "node:https";
import type { Hop } from "../electron/features/downloadCore";
import { brand } from "../shared/brand";

export type Request = typeof httpsRequest;

export function openHop(url: string, signal: AbortSignal, request: Request = httpsRequest): Promise<Hop> {
  return new Promise<Hop>((resolve, reject) => {
    if (signal.aborted) return reject(new Error("aborted"));
    const req = request(url, { method: "GET", signal, headers: { "user-agent": brand.packageName } }, (res: IncomingMessage) => {
      // A failure after the headers is thrown by the body's iterator; without a listener it would end the program.
      res.on("error", () => undefined);
      const headers: Record<string, string> = {};
      for (const [k, v] of Object.entries(res.headers)) if (v !== undefined) headers[k] = Array.isArray(v) ? v.join(", ") : v;
      const status = res.statusCode ?? 0;
      const location = status >= 300 && status < 400 ? headers.location : undefined;
      if (location !== undefined) {
        req.destroy();
        resolve({ status, headers, location, body: (async function* () { /* none */ })(), close: () => req.destroy() });
        return;
      }
      resolve({ status, headers, body: res, close: () => { res.destroy(); req.destroy(); } });
    });
    req.on("error", reject);
    req.end();
  });
}
