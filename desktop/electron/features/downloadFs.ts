// The file operations the downloader needs, as an interface a test can fake, and the node:fs version.
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { chmod, open, rename, unlink } from "node:fs/promises";

export interface DownloadFile {
  write(chunk: Uint8Array): Promise<void>; // writes the whole chunk
  close(): Promise<void>;
}
export interface DownloadFs {
  createExclusive(path: string): Promise<DownloadFile>; // fails if the file exists
  rename(from: string, to: string): Promise<void>;
  remove(path: string): Promise<void>;
  chmod(path: string, mode: number): Promise<void>;
}

export const nodeDownloadFs: DownloadFs = {
  async createExclusive(path) {
    const handle = await open(path, "wx", 0o644);
    return { write: (chunk) => handle.writeFile(chunk), close: () => handle.close() };
  },
  rename: (from, to) => rename(from, to),
  remove: (path) => unlink(path),
  chmod: (path, mode) => chmod(path, mode),
};

/** The sha256 of a file on disk, lower-case hex. */
export function sha256OfFile(path: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = createHash("sha256");
    createReadStream(path).on("data", (c) => hash.update(c)).on("error", reject).on("end", () => resolve(hash.digest("hex")));
  });
}
