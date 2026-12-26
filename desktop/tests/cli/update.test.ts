// Updates with a stand-in release feed and a fake download: nothing here reaches the network or installs.
import { createHash } from "node:crypto";
import { EventEmitter } from "node:events";
import { existsSync, readdirSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { brand } from "../../shared/brand";
import { cli, tempDir } from "./helpers";

const served = vi.hoisted(() => ({ files: new Map<string, string>(), asked: [] as string[], afterLookup: (): void => undefined }));
vi.mock("../../electron/features/updateFlow", async (original) => {
  const flow = await original<typeof import("../../electron/features/updateFlow")>();
  return { ...flow, fetchLatest: async (...a: Parameters<typeof flow.fetchLatest>) => {
    const found = await flow.fetchLatest(...a);
    served.afterLookup();
    return found;
  } };
});
vi.mock("../../cli/hop", () => ({
  openHop: async (url: string) => {
    served.asked.push(url);
    const body = served.files.get(url.split("/").pop()!);
    return {
      status: body === undefined ? 404 : 200, headers: {}, close: () => undefined,
      body: (async function* () { if (body !== undefined) yield new TextEncoder().encode(body); })(),
    };
  },
}));

const VERSION = "999.0.0";
const NAME = `${brand.packageName}_${VERSION}_amd64.deb`;
const BASE = `https://github.com/${brand.repo}/releases/download/desktop-v${VERSION}`;
const sha = (text: string) => createHash("sha256").update(text).digest("hex");

let root: string;
let data: string;
let temp: string;
let feed: string;
const oldTmp = process.env.TMPDIR;

beforeAll(async () => {
  root = await tempDir("cli-update-");
  data = join(root, "data");
  temp = join(root, "tmp");
  await mkdir(temp);
  process.env.TMPDIR = temp;
  feed = join(root, "feed.json");
});
afterAll(async () => {
  if (oldTmp === undefined) delete process.env.TMPDIR; else process.env.TMPDIR = oldTmp;
  await rm(root, { recursive: true, force: true });
});

async function publish(version: string): Promise<void> {
  await writeFile(feed, JSON.stringify({
    tag_name: `desktop-v${version}`, body: "Better tea.", published_at: "2026-12-01T00:00:00Z",
    assets: [NAME, "SHA256SUMS"].map((name) => ({ name, size: 7, browser_download_url: `${BASE}/${name}` })),
  }));
}
beforeEach(async () => {
  await publish(VERSION);
  served.files = new Map([[NAME, "package"], ["SHA256SUMS", `${sha("package")}  ${NAME}\n`]]);
});

const run = (...argv: string[]) => cli([...argv, "--data-dir", data], { env: { APP_UPDATE_FEED: feed }, cwd: root });
const json = async (...argv: string[]) => JSON.parse((await run(...argv, "--json")).out.trim().split("\n").pop()!).data;

describe("update check and skip", () => {
  it("will not skip before a check", async () => {
    const r = await run("update", "skip");
    expect(r.code).toBe(1);
    expect(r.err).toContain("update check");
  });

  it("finds the newer release, remembers it and skips it", async () => {
    expect(await json("update", "check")).toMatchObject({
      updateAvailable: true, release: { version: VERSION, notes: "Better tea." }, skipped: false, canInstallHere: false,
    });
    expect(JSON.parse(await readFile(join(data, "update-cache.json"), "utf8")).release.version).toBe(VERSION);
    expect(await json("update", "skip")).toEqual({ skipped: VERSION });
    expect(await json("update", "check")).toMatchObject({ skipped: true });
  });

  it("says when this is the newest version", async () => {
    await publish("0.0.1");
    expect(await json("update", "check")).toMatchObject({ updateAvailable: false, release: null });
    expect(await json("update", "download", "--out", "out")).toMatchObject({ downloaded: false });
    expect(await json("update", "install")).toMatchObject({ installed: false });
  });
});

describe("update download", () => {
  it("leaves no file when the checksum does not match", async () => {
    served.files.set(NAME, "tampered");
    const r = await run("update", "download", "--out", "bad");
    expect(r.code).toBe(1);
    expect(r.err).toContain("checksum");
    expect(existsSync(join(root, "bad"))).toBe(false);
    expect(readdirSync(temp)).toEqual([]);
  });

  it("saves the checked installer and never overwrites it", async () => {
    const file = join(root, "out", NAME);
    expect(await json("update", "download", "--out", "out")).toMatchObject({ downloaded: true, version: VERSION, file, sha256: sha("package") });
    expect(await readFile(file, "utf8")).toBe("package");
    expect(readdirSync(temp)).toEqual([]);
    expect((await run("update", "download", "--out", "out")).code).toBe(1);
  });
});

describe("Ctrl+C during the release lookup", () => {
  it.each([["download", "--out", "stopped"], ["install", "--yes"]])("starts no download: update %s", async (...argv) => {
    const controller = new AbortController();
    served.asked = [];
    served.afterLookup = () => controller.abort();
    const r = await cli(["update", ...argv, "--data-dir", data], { env: { APP_UPDATE_FEED: feed }, cwd: root, signal: controller.signal });
    served.afterLookup = () => undefined;
    expect(r.code).toBe(130);
    expect(served.asked).toEqual([]);
    expect(readdirSync(temp)).toEqual([]);
    expect(existsSync(join(root, "stopped"))).toBe(false);
  });
});

describe("update install", () => {
  it("is refused for a copy that was not installed from a package", async () => {
    const r = await run("update", "install", "--yes");
    expect(r.code).toBe(1);
    expect(r.err).toContain(brand.links.releases);
    expect(readdirSync(temp)).toEqual([]);
  });

  it("hands only the verified file to pkexec", async () => {
    const { installDeb } = await import("../../electron/features/updateFlow");
    const file = join(root, "a.deb");
    await writeFile(file, "package");
    const spawn = vi.fn(() => {
      const child = new EventEmitter();
      setTimeout(() => child.emit("exit", 126), 0);
      return child;
    });
    const env = { DISPLAY: ":1", SECRET: "no" };
    expect(await installDeb(file, sha("other"), { env, spawn: spawn as never })).toEqual({ result: "changed" });
    expect(spawn).not.toHaveBeenCalled();
    expect(await installDeb(file, sha("package"), { env, spawn: spawn as never })).toEqual({ result: "ran", code: 126 });
    expect(spawn).toHaveBeenCalledWith("/usr/bin/pkexec", ["/usr/bin/apt-get", "install", "-y", file], {
      shell: false, stdio: "ignore", env: { PATH: "/usr/sbin:/usr/bin:/sbin:/bin", LANG: "C.UTF-8", DISPLAY: ":1" },
    });
  });
});
