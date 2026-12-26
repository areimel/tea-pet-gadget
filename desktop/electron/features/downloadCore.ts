// The shared downloader: to a file (temp name, renamed into place only once size and sha256 match) or
// into memory. Network and file system are injected; no electron import, so tests can load it.
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { basename, join } from "node:path";
import { DownloadError } from "./downloadError";
import { nodeDownloadFs, type DownloadFile, type DownloadFs } from "./downloadFs";
import { STALL_MS, withResponse, type OpenHop, type RequestOptions } from "./downloadHttp";

export { DownloadError, GENERIC_DOWNLOAD_MESSAGES, type DownloadErrorKind, type DownloadMessages } from "./downloadError";
export { sha256OfFile, type DownloadFile, type DownloadFs } from "./downloadFs";
export { MAX_REDIRECTS, STALL_MS, isHttpsOnHost, type Hop, type OpenHop, type Progress, type RequestOptions } from "./downloadHttp";

export interface DownloadDeps {
  open: OpenHop;
  fs?: DownloadFs;    // default: node:fs
  stallMs?: number;   // default: STALL_MS
}
export interface Expected {
  sha256?: string;    // hex, either case
  size?: number;      // exact byte count
}
export interface FileOptions extends RequestOptions, Expected {
  sha256: string;
  dir: string;        // must exist
  fileName: string;   // a plain name, no separators
  partName?: string;  // the temp name; default is unique. Equal to fileName: written in place, no rename.
  permissions?: { dir: number; file: number }; // applied after verification
  onVerifying?(): void;
}
export type BytesOptions = RequestOptions & Expected;
export interface DownloadedFile { path: string; sha256: string; bytes: number }
export interface DownloadedBytes { data: Uint8Array; sha256: string }

const isPlainName = (n: string): boolean => n !== "" && n !== "." && n !== ".." && !n.includes("\\") && basename(n) === n;

function check(e: Expected, received: number, sha256: string, o: RequestOptions): void {
  const fail = (): never => { throw new DownloadError("mismatch", o.messages); };
  if (e.size !== undefined && received !== e.size) fail();
  if (e.sha256 === undefined) return;
  const actual = Buffer.from(sha256);
  const want = Buffer.from(e.sha256.toLowerCase());
  if (actual.length !== want.length || !timingSafeEqual(actual, want)) fail();
}

export async function downloadFile(deps: DownloadDeps, o: FileOptions): Promise<DownloadedFile> {
  const fs = deps.fs ?? nodeDownloadFs;
  const partName = o.partName ?? `${o.fileName}.${randomUUID()}.part`;
  if (!isPlainName(o.fileName) || !isPlainName(partName)) throw new DownloadError("blocked", o.messages);
  const path = join(o.dir, o.fileName);
  const part = join(o.dir, partName);
  const writeFailed = (): never => { throw new DownloadError("write", o.messages); };
  let created = false;
  try {
    return await withResponse(deps.open, deps.stallMs ?? STALL_MS, o, async ({ chunks }, verifying) => {
      let file: DownloadFile;
      try { file = await fs.createExclusive(part); created = true; } catch { return writeFailed(); }
      const hash = createHash("sha256");
      let received = 0;
      try {
        for await (const c of chunks) {
          received += c.byteLength;
          hash.update(c);
          await file.write(c).catch(writeFailed);
        }
      } finally {
        await file.close().catch(() => undefined);
      }
      verifying();
      o.onVerifying?.();
      const sha256 = hash.digest("hex");
      check(o, received, sha256, o);
      try {
        if (o.permissions) {
          await fs.chmod(o.dir, o.permissions.dir);
          await fs.chmod(part, o.permissions.file);
        }
        if (part !== path) await fs.rename(part, path);
      } catch { writeFailed(); }
      return { path, sha256, bytes: received };
    });
  } catch (e) {
    if (created) await fs.remove(part).catch(() => undefined);
    throw e;
  }
}

/** For small files: the whole body in memory, with the same checks. */
export function downloadBytes(deps: DownloadDeps, o: BytesOptions): Promise<DownloadedBytes> {
  return withResponse(deps.open, deps.stallMs ?? STALL_MS, o, async ({ chunks }, verifying) => {
    const parts: Uint8Array[] = [];
    for await (const c of chunks) parts.push(c);
    verifying();
    const data = Buffer.concat(parts);
    const sha256 = createHash("sha256").update(data).digest("hex");
    check(o, data.byteLength, sha256, o);
    return { data, sha256 };
  });
}
