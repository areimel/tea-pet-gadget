import { rmSync } from "node:fs";
import { openHop } from "./download";
import { runDownload, type DownloadOptions, type Verified } from "./updateDownloadCore";

export { sha256OfFile } from "./updateDownloadCore";

export interface DownloadJob { promise: Promise<Verified>; cancel(): void }

/** Downloads SHA256SUMS and then the .deb into `dir`, verifies the hash, resolves with the file's path. */
export function downloadRelease(o: DownloadOptions): DownloadJob {
  return runDownload({ open: openHop }, o);
}

/** Best effort: removes the private download folder; never throws. */
export function removeDownloadDir(dir: string): void {
  try { rmSync(dir, { recursive: true, force: true }); } catch { /* nothing to do */ }
}
