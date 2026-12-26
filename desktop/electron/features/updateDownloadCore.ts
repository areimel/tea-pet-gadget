// The app updater's download rules on top of downloadCore.ts: the release URLs, the SHA256SUMS parser and
// the two-step job (checksum list, then the .deb). No electron import, so tests can load it.
import { brand } from "../../shared/brand";
import {
  DownloadError, STALL_MS, downloadBytes, downloadFile, isHttpsOnHost,
  type DownloadMessages, type DownloadDeps as CoreDeps,
} from "./downloadCore";

export { DownloadError, MAX_REDIRECTS, STALL_MS, sha256OfFile, type DownloadErrorKind, type Hop } from "./downloadCore";

export const DOWNLOAD_HOSTS = ["github.com", "objects.githubusercontent.com", "release-assets.githubusercontent.com"] as const;
export const MAX_DEB_BYTES = 400 * 1024 * 1024;
export const MAX_SUMS_BYTES = 64 * 1024;

/** Every failure the caller can see: a fixed sentence, never a raw message or a path. */
export const DOWNLOAD_MESSAGES: DownloadMessages = {
  offline: "Could not reach the download server",
  timeout: "The download timed out",
  http: "The download server refused the request",
  blocked: "That download address is not allowed",
  tooLarge: "The download is too large",
  noChecksum: "This release has no checksum for its installer",
  mismatch: "The download did not match its checksum; nothing was installed",
  write: "Could not write the downloaded file",
};

/** The two URLs the caller hands over: github.com, and this repository's release downloads. */
export function isAllowedInitialUrl(url: string): boolean {
  return isHttpsOnHost(url, ["github.com"]) && new URL(url).pathname.startsWith(`/${brand.repo}/releases/download/`);
}
/** Every redirect hop: https, default port, no credentials, host on the allowlist. */
export function isAllowedHopUrl(url: string): boolean {
  return isHttpsOnHost(url, DOWNLOAD_HOSTS);
}
/** `<packageName>_<x.y.z>_amd64.deb`, no slashes, nothing that can leave the directory. */
export function isValidFileName(name: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}_amd64\.deb$/.test(name) && !name.includes("..");
}

/** The lower-cased sha256 listed for `fileName` in a SHA256SUMS text, or null. */
export function parseSums(text: string, fileName: string): string | null {
  for (const raw of text.split("\n")) {
    const m = /^([0-9a-fA-F]{64}) [ *](.+)$/.exec(raw.replace(/\r$/, ""));
    if (m && m[2] === fileName) return m[1].toLowerCase();
  }
  return null;
}

export interface DownloadDeps extends CoreDeps {
  maxDebBytes?: number;
}
export interface DownloadOptions {
  debUrl: string; sumsUrl: string; fileName: string; dir: string;
  onProgress(received: number, total: number | null): void;
  onVerifying(): void;
}

/** What a finished download hands back: the file and the sha256 it was checked against. */
export interface Verified { path: string; sha256: string }

export function runDownload(deps: DownloadDeps, o: DownloadOptions): { promise: Promise<Verified>; cancel(): void } {
  const ctrl = new AbortController();
  const core: CoreDeps = { open: deps.open, fs: deps.fs, stallMs: deps.stallMs ?? STALL_MS };
  const shared = { hosts: DOWNLOAD_HOSTS, signal: ctrl.signal, messages: DOWNLOAD_MESSAGES };

  async function run(): Promise<Verified> {
    if (!isValidFileName(o.fileName) || !isAllowedInitialUrl(o.debUrl) || !isAllowedInitialUrl(o.sumsUrl)) {
      throw new DownloadError("blocked", DOWNLOAD_MESSAGES);
    }
    const sums = await downloadBytes(core, { ...shared, url: o.sumsUrl, maxBytes: MAX_SUMS_BYTES });
    const expected = parseSums(Buffer.from(sums.data).toString("utf8"), o.fileName);
    if (!expected) throw new DownloadError("noChecksum", DOWNLOAD_MESSAGES);
    const { path, sha256 } = await downloadFile(core, {
      ...shared, url: o.debUrl, maxBytes: deps.maxDebBytes ?? MAX_DEB_BYTES, sha256: expected,
      // Written in place: the folder is private to this job and removed with it.
      dir: o.dir, fileName: o.fileName, partName: o.fileName, permissions: { dir: 0o755, file: 0o644 },
      onProgress: (p) => o.onProgress(p.received, p.total),
      onVerifying: () => o.onVerifying(),
    });
    return { path, sha256 };
  }

  return { promise: run(), cancel: () => ctrl.abort() };
}
