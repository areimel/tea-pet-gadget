// One checked GET: https and host allowlist on every hop, redirects followed by hand, stall detection,
// cancellation and the size cap. The network is injected as `open`; no electron import.
import { supersededError } from "../../shared/superseded";
import { DownloadError, type DownloadMessages } from "./downloadError";

export const MAX_REDIRECTS = 5;
export const STALL_MS = 30_000;

/** One response from the injected network. A redirect has `location` and an empty body. */
export interface Hop {
  status: number;
  headers: Record<string, string>; // lower-case names
  location?: string;
  body: AsyncIterable<Uint8Array>;
  close(): void; // stop reading early
}
export type OpenHop = (url: string, signal: AbortSignal) => Promise<Hop>;

export interface Progress { received: number; total: number | null }

export interface RequestOptions {
  url: string;
  hosts: readonly string[];          // every hop, the first URL included, must be https on one of these
  maxBytes: number;                  // hard cap on the body
  signal?: AbortSignal;              // aborting rejects with supersededError()
  onProgress?(p: Progress): void;
  messages?: DownloadMessages;       // overrides the generic sentences
}

function parseUrl(url: string, base?: string): URL | null {
  try { return new URL(url, base); } catch { return null; }
}

/** https, default port, no credentials, host on the list. */
export function isHttpsOnHost(url: string, hosts: readonly string[]): boolean {
  const u = parseUrl(url);
  return !!u && u.protocol === "https:" && u.port === "" && u.username === "" && u.password === ""
    && hosts.includes(u.hostname);
}

const REDIRECTS = new Set([301, 302, 303, 307, 308]);

export interface Body {
  total: number | null;              // from content-length
  chunks: AsyncIterable<Uint8Array>; // throws once the cap is passed; reports progress after each chunk is consumed
}

/**
 * Runs `use` on the final 200 response. Every rejection is a DownloadError, or supersededError() when
 * `signal` cancelled it. `verifying` stops the stall timer once all bytes are in.
 */
export async function withResponse<T>(
  open: OpenHop, stallMs: number, o: RequestOptions,
  use: (body: Body, verifying: () => void) => Promise<T>,
): Promise<T> {
  const fail = (kind: ConstructorParameters<typeof DownloadError>[0]) => new DownloadError(kind, o.messages);
  if (o.signal?.aborted) throw supersededError();
  const ctrl = new AbortController();
  let stalled = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const poke = (): void => {
    clearTimeout(timer);
    timer = setTimeout(() => { stalled = true; ctrl.abort(); }, stallMs);
  };
  const aborted = new Promise<never>((_, reject) => {
    ctrl.signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
  });
  aborted.catch(() => undefined);
  // Waits for a promise, but gives up the moment the download is cancelled or stalls.
  const guard = <V>(p: Promise<V>): Promise<V> => Promise.race([p, aborted]);
  const cancel = (): void => ctrl.abort();
  o.signal?.addEventListener("abort", cancel, { once: true });

  async function get(): Promise<Hop> {
    let url = o.url;
    for (let hops = 0; ; hops++) {
      if (!isHttpsOnHost(url, o.hosts)) throw fail("blocked");
      const res = await guard(open(url, ctrl.signal));
      poke();
      if (REDIRECTS.has(res.status) && res.location) {
        res.close();
        if (hops >= MAX_REDIRECTS) throw fail("blocked");
        const next = parseUrl(res.location, url);
        if (!next) throw fail("blocked");
        url = next.href;
        continue;
      }
      if (res.status !== 200) { res.close(); throw fail("http"); }
      return res;
    }
  }

  async function* chunks(res: Hop, total: number | null): AsyncGenerator<Uint8Array> {
    const it = res.body[Symbol.asyncIterator]();
    let received = 0;
    try {
      for (;;) {
        const r = await guard(it.next());
        if (r.done) return;
        poke();
        received += r.value.byteLength;
        if (received > o.maxBytes) throw fail("tooLarge");
        yield r.value;
        o.onProgress?.({ received, total });
      }
    } finally {
      res.close();
    }
  }

  try {
    poke();
    const res = await get();
    const header = res.headers["content-length"];
    const total = header !== undefined && Number.isFinite(Number(header)) ? Number(header) : null;
    if (total !== null && total > o.maxBytes) { res.close(); throw fail("tooLarge"); }
    try {
      return await use({ total, chunks: chunks(res, total) }, () => clearTimeout(timer));
    } catch (e) {
      res.close();
      throw e;
    }
  } catch (e) {
    ctrl.abort();
    if (o.signal?.aborted) throw supersededError();
    if (e instanceof DownloadError) throw e;
    throw fail(stalled ? "timeout" : "offline");
  } finally {
    clearTimeout(timer);
    o.signal?.removeEventListener("abort", cancel);
  }
}
