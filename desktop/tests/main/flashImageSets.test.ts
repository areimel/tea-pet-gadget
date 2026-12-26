import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { DownloadError, type BytesOptions } from "../../electron/features/downloadCore";
import { createImageSetService, type ImageSetDeps } from "../../electron/features/flash/imageSetService";
import { nodeStoreFs } from "../../electron/features/flash/imageStore";
import type { FlashableImageSet } from "../../shared/firmware/imageSet";

const sha = (d: Uint8Array) => createHash("sha256").update(d).digest("hex");

// A partition table with nvs, otadata and one app, in ESP-IDF's 32 byte entries.
function table(): Buffer {
  const entry = (type: number, subtype: number, offset: number, size: number, label: string) => {
    const b = Buffer.alloc(32);
    b.writeUInt16LE(0x50aa, 0); b[2] = type; b[3] = subtype;
    b.writeUInt32LE(offset, 4); b.writeUInt32LE(size, 8); b.write(label, 12);
    return b;
  };
  return Buffer.concat([entry(1, 2, 0x9000, 0x5000, "nvs"), entry(1, 0, 0xe000, 0x2000, "otadata"), entry(0, 0x10, 0x10000, 0x100000, "app0")]);
}

/** A published folder: index.json and the four parts, as package_firmware.py lays them out. */
function published(tag = "one", offsets: Record<string, number> = {}): Map<string, Uint8Array> {
  const parts = [
    { name: "bootloader.bin", offset: 0, data: Buffer.from("boot") },
    { name: "partitions.bin", offset: 0x8000, data: table() },
    { name: "boot_app0.bin", offset: 0xe000, data: Buffer.alloc(0x2000, 1) },
    { name: "firmware.bin", offset: 0x10000, data: Buffer.from(`firmware ${tag}`) },
  ];
  const index = {
    schemaVersion: 2, version: `v0.1.0-${tag}`,
    boards: [{ id: "stopwatch", label: "Stopwatch", chip: "ESP32-S3", parts: parts.map((p) => ({
      path: `stopwatch/${p.name}`, offset: offsets[p.name] ?? p.offset, size: p.data.length, sha256: sha(p.data) })) }],
  };
  return new Map<string, Uint8Array>([
    ["index.json", Buffer.from(JSON.stringify(index))],
    ...parts.map((p): [string, Uint8Array] => [`stopwatch/${p.name}`, p.data]),
  ]);
}

function writeDir(files: Map<string, Uint8Array>): string {
  const dir = mkdtempSync(join(tmpdir(), "flash-build-"));
  mkdirSync(join(dir, "stopwatch"));
  for (const [path, data] of files) writeFileSync(join(dir, path), data);
  return dir;
}

const BASE = "https://example.test/firmware";
let root: string;
let site: Map<string, Uint8Array> | null;   // null: offline
let requests: BytesOptions[];
let progress: number[];
let changed: FlashableImageSet[];
let clock: number;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "flash-cache-"));
  site = published();
  requests = []; progress = []; changed = []; clock = 1000;
});

function service(extra: Partial<ImageSetDeps> = {}) {
  return createImageSetService({
    root, boardId: "stopwatch", updatesUrl: BASE, now: () => clock++,
    async download(o) {
      requests.push(o);
      if (!site) throw new DownloadError("offline", o.messages);
      const data = site.get(o.url.slice(BASE.length + 1));
      if (!data) throw new DownloadError("http", o.messages);
      if ((o.sha256 && sha(data) !== o.sha256) || (o.size !== undefined && data.length !== o.size))
        throw new DownloadError("mismatch", o.messages);
      o.onProgress?.({ received: data.length, total: data.length });
      return { data, sha256: sha(data) };
    },
    onProgress: (p) => progress.push(p.received / p.total),
    onLocalChanged: (set) => changed.push(set),
    ...extra,
  });
}
const dirs = (source: string) => readdirSync(join(root, source));

describe("stock firmware", () => {
  it("is fetched, verified, cached and read back with md5", async () => {
    const s = service();
    expect(await s.imageSet("stock")).toBeNull();
    const set = await s.fetchStock();
    expect(set).toMatchObject({ source: "stock", version: "v0.1.0-one", boardId: "stopwatch", createdAt: 1000 });
    expect(requests.every((r) => r.hosts.join() === "example.test")).toBe(true);
    expect(progress[0]).toBe(0);
    expect(progress.at(-1)).toBe(1);
    expect(dirs("stock")).toEqual([set.id]);
    site = null;
    requests = [];
    expect(await service().imageSet("stock")).toEqual(set);
    const parts = await s.readImage("stock", set.id);
    expect(parts.map((p) => p.name)).toEqual(["bootloader.bin", "partitions.bin", "boot_app0.bin", "firmware.bin"]);
    expect(parts[0]?.md5).toBe(createHash("md5").update("boot").digest("hex"));
    expect(requests).toEqual([]);
  });

  it("keeps only the newest set, also when the same one is fetched again", async () => {
    const s = service();
    await s.fetchStock();
    await s.fetchStock();
    site = published("two");
    const set = await s.fetchStock();
    expect(dirs("stock")).toEqual([set.id]);
    expect(set.version).toBe("v0.1.0-two");
  });

  it("offline: a plain sentence, and the cached set stays", async () => {
    const s = service();
    const cached = await s.fetchStock();
    site = null;
    await expect(s.fetchStock()).rejects.toThrow("Check your internet connection");
    expect(await s.imageSet("stock")).toEqual(cached);
  });

  it("refuses a part that does not match its hash", async () => {
    const s = service();
    const cached = await s.fetchStock();
    site = published("two");
    site.set("stopwatch/firmware.bin", Buffer.from("firmware tw0"));
    await expect(s.fetchStock()).rejects.toThrow("damaged");
    expect(await s.imageSet("stock")).toEqual(cached);
    expect(dirs("stock")).toEqual([cached.id]);
  });

  it("refuses a hostile or unsafe index before downloading any part", async () => {
    const good = JSON.parse(Buffer.from(published().get("index.json")!).toString()) as { boards: { parts: { path: string }[] }[] };
    good.boards[0]!.parts[0]!.path = "../../bootloader.bin";
    for (const index of [JSON.stringify(good), "not json"]) {
      site = new Map([["index.json", Buffer.from(index)]]);
      requests = [];
      await expect(service().fetchStock()).rejects.toThrow(/not allowed|not readable/);
      expect(requests).toHaveLength(1);
    }
  });

  it("refuses to cache a set that would overwrite the settings area", async () => {
    site = published("bad", { "bootloader.bin": 0x9000 });
    const s = service();
    await expect(s.fetchStock()).rejects.toThrow("settings");
    expect(await s.imageSet("stock")).toBeNull();
  });

  it("does not let a raw file system error reach the page", async () => {
    const fs = { ...nodeStoreFs, writeFile: () => Promise.reject(new Error("ENOSPC /home/x")) };
    await expect(service({ fs }).fetchStock()).rejects.toThrow("Could not save the firmware on this computer.");
  });
});

describe("cached sets", () => {
  it("a part missing on disk: no set, and reading it says why", async () => {
    const s = service();
    const set = await s.fetchStock();
    rmSync(join(root, "stock", set.id, "boot_app0.bin"));
    expect(await s.imageSet("stock")).toBeNull();
    await expect(s.readImage("stock", set.id)).rejects.toThrow("boot_app0.bin is missing");
  });

  it("re-verifies on every read", async () => {
    const s = service();
    const set = await s.fetchStock();
    writeFileSync(join(root, "stock", set.id, "firmware.bin"), "firmware 0ne");
    await expect(s.readImage("stock", set.id)).rejects.toThrow("damaged");
  });

  it("refuses an id that is not the current set of that source", async () => {
    const s = service();
    const set = await s.fetchStock();
    await expect(s.readImage("stock", "0".repeat(64))).rejects.toThrow("replaced or removed");
    await expect(s.readImage("local", set.id)).rejects.toThrow("replaced or removed");
  });
});

describe("local builds", () => {
  it("are checked like stock, copied, announced and never touch the network", async () => {
    const s = service();
    const set = await s.registerLocal(writeDir(published("local")));
    expect(set.source).toBe("local");
    expect(changed).toEqual([set]);
    expect(await s.imageSet("local")).toEqual(set);
    expect(await s.imageSet("stock")).toBeNull();
    expect(requests).toEqual([]);
  });

  it("refuses a damaged build and announces nothing", async () => {
    const files = published("local");
    files.set("stopwatch/bootloader.bin", Buffer.from("boo"));
    await expect(service().registerLocal(writeDir(files))).rejects.toThrow("damaged");
    await expect(service().registerLocal(join(root, "nowhere"))).rejects.toThrow("Could not read or save");
    expect(changed).toEqual([]);
  });
});
