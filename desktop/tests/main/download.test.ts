import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isSuperseded } from "../../shared/superseded";
import {
  GENERIC_DOWNLOAD_MESSAGES as MSG, downloadBytes, downloadFile, isHttpsOnHost,
  type DownloadFs, type FileOptions, type Hop, type OpenHop,
} from "../../electron/features/downloadCore";

const URL_ = "https://files.example.org/a.bin";
const data = new Uint8Array([1, 2, 3, 4, 5]);
const hash = createHash("sha256").update(data).digest("hex");

async function* parts() { yield data.subarray(0, 2); yield data.subarray(2); }
const ok = (): Hop => ({ status: 200, headers: { "content-length": "5" }, body: parts(), close: () => undefined });
const open: OpenHop = async () => ok();

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "download-test-")); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });
const opts = (over: Partial<FileOptions> = {}): FileOptions =>
  ({ url: URL_, hosts: ["files.example.org"], maxBytes: 100, sha256: hash, size: 5, dir, fileName: "a.bin", ...over });

describe("downloadFile", () => {
  it("writes a temp file, renames it once verified and reports progress", async () => {
    const onProgress = vi.fn();
    const seen: string[][] = [];
    const done = await downloadFile({ open }, opts({ sha256: hash.toUpperCase(), onProgress, onVerifying: () => seen.push(readdirSync(dir)) }));
    expect(done).toEqual({ path: join(dir, "a.bin"), sha256: hash, bytes: 5 });
    expect(seen[0]).toHaveLength(1);
    expect(seen[0][0]).toMatch(/^a\.bin\..+\.part$/);
    expect(readdirSync(dir)).toEqual(["a.bin"]);
    expect(Array.from(readFileSync(done.path))).toEqual(Array.from(data));
    expect(onProgress.mock.calls).toEqual([[{ received: 2, total: 5 }], [{ received: 5, total: 5 }]]);
  });
  it("leaves nothing behind on a wrong hash, a wrong size or a body over the cap", async () => {
    await expect(downloadFile({ open }, opts({ sha256: "0".repeat(64) }))).rejects.toThrow(MSG.mismatch);
    await expect(downloadFile({ open }, opts({ size: 4 }))).rejects.toThrow(MSG.mismatch);
    const noLength: OpenHop = async () => ({ ...ok(), headers: {} });
    await expect(downloadFile({ open: noLength }, opts({ maxBytes: 3 }))).rejects.toThrow(MSG.tooLarge);
    expect(readdirSync(dir)).toEqual([]);
  });
  it("checks the first URL and every hop against the caller's hosts", async () => {
    const spy = vi.fn<OpenHop>(async () => ({ ...ok(), status: 302, location: "https://other.example.org/x" }));
    await expect(downloadFile({ open: spy }, opts())).rejects.toThrow(MSG.blocked);
    expect(spy).toHaveBeenCalledTimes(1);
    await expect(downloadFile({ open: spy }, opts({ url: "http://files.example.org/a" }))).rejects.toThrow(MSG.blocked);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(isHttpsOnHost(URL_, ["files.example.org"])).toBe(true);
  });
  it("follows a relative redirect", async () => {
    const spy = vi.fn<OpenHop>().mockResolvedValueOnce({ ...ok(), status: 302, location: "/b.bin" }).mockImplementation(open);
    await downloadFile({ open: spy }, opts());
    expect(spy.mock.calls[1][0]).toBe("https://files.example.org/b.bin");
  });
  it("refuses a file name that is not a plain name", async () => {
    for (const fileName of ["../a", "a/b", "a\\b", "..", ""]) {
      await expect(downloadFile({ open }, opts({ fileName })), fileName).rejects.toThrow(MSG.blocked);
    }
  });
  it("rejects as superseded on an abort, before or during the download", async () => {
    const spy = vi.fn<OpenHop>(open);
    expect(isSuperseded(await downloadFile({ open: spy }, opts({ signal: AbortSignal.abort() })).catch((e) => e))).toBe(true);
    expect(spy).not.toHaveBeenCalled();
    const ctrl = new AbortController();
    const err = await downloadFile({ open }, opts({ signal: ctrl.signal, onProgress: () => ctrl.abort() })).catch((e) => e);
    expect(isSuperseded(err)).toBe(true);
    expect(readdirSync(dir)).toEqual([]);
  });
  it("uses the injected file system and maps its failures to the write sentence", async () => {
    const remove = vi.fn(async () => undefined);
    const fs: DownloadFs = {
      createExclusive: async () => ({ write: async () => { throw new Error("ENOSPC /secret"); }, close: async () => undefined }),
      rename: async () => undefined, chmod: async () => undefined, remove,
    };
    await expect(downloadFile({ open, fs }, opts())).rejects.toThrow(MSG.write);
    expect(remove).toHaveBeenCalledTimes(1);
  });
});

describe("downloadBytes", () => {
  const base = { url: URL_, hosts: ["files.example.org"], maxBytes: 100 };
  it("returns the bytes and their hash", async () => {
    const got = await downloadBytes({ open }, { ...base, sha256: hash, size: 5 });
    expect(Array.from(got.data)).toEqual(Array.from(data));
    expect(got.sha256).toBe(hash);
  });
  it("applies the same checks", async () => {
    await expect(downloadBytes({ open }, { ...base, sha256: "f".repeat(64) })).rejects.toThrow(MSG.mismatch);
    await expect(downloadBytes({ open }, { ...base, maxBytes: 4 })).rejects.toThrow(MSG.tooLarge);
  });
});
