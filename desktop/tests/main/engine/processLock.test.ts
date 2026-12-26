import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  BusyError, UNREADABLE_GRACE_MS, isStale, processAlive, tryLock, withLock, type StaleCheck,
} from "../../../electron/features/engine/processLock";

let dir: string;
let file: string;
beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), "lock-")); file = join(dir, "locks", "work.lock"); });
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

const record = (pid: number, token = "t", what = "building the firmware") => JSON.stringify({ pid, startedAt: 1, what, token });

describe("isStale", () => {
  const check: StaleCheck = { now: 100_000, bootedAt: 0, mtimeMs: 100_000, isAlive: (pid) => pid === 7, selfPid: 1, isOurs: (t) => t === "mine" };
  it("keeps a running holder's lock and clears a dead one's", () => {
    expect(isStale(record(7), check)).toBe(false);
    expect(isStale(record(8), check)).toBe(true);
  });
  it("knows its own id from an earlier run", () => {
    expect(isStale(record(1, "mine"), check)).toBe(false);
    expect(isStale(record(1, "older"), check)).toBe(true);
  });
  it("clears a lock taken before the computer last started, even when its process id is in use again", () => {
    const text = record(7);
    const { startedAt } = JSON.parse(text) as { startedAt: number };
    expect(isStale(text, { ...check, bootedAt: startedAt + 1 })).toBe(true);
    expect(isStale(text, { ...check, bootedAt: startedAt })).toBe(false);
  });
  it("gives an unreadable file a few seconds", () => {
    expect(isStale("", check)).toBe(false);
    expect(isStale("{", { ...check, mtimeMs: check.now - UNREADABLE_GRACE_MS - 1 })).toBe(true);
  });
});

describe("tryLock and withLock", () => {
  it("refuses a second holder with a plain sentence, until given back", () => {
    const give = tryLock(file, "building the firmware");
    expect(() => tryLock(file, "x")).toThrow("Tea Pet Studio is busy: building the firmware. Try again when it has finished.");
    expect(() => tryLock(file, "x")).toThrow(BusyError);
    give();
    give();
    expect(existsSync(file)).toBe(false);
    tryLock(file, "x")();
  });
  it("takes over from a process that has ended", async () => {
    const gone = spawnSync(process.execPath, ["-e", ""]).pid;
    expect(processAlive(gone)).toBe(false);
    await withLock(file, async () => {}, { waitMs: 0 });
    await writeFile(file, record(gone));
    const give = tryLock(file, "mine now");
    expect(JSON.parse(await readFile(file, "utf8"))).toMatchObject({ pid: process.pid, what: "mine now" });
    give();
  });
  it("clears an old unreadable file, and does not remove another's lock on release", async () => {
    const give = tryLock(file, "a");
    await writeFile(file, record(4242, "theirs"));
    give();
    expect(existsSync(file)).toBe(true);
    await writeFile(file, "junk");
    await utimes(file, new Date(0), new Date(0));
    tryLock(file, "b")();
    expect(existsSync(file)).toBe(false);
  });
  it("waits for the holder, or gives up after waitMs", async () => {
    const give = tryLock(file, "slow work");
    await expect(withLock(file, async () => 1, { waitMs: 30, pollMs: 5 })).rejects.toThrow("slow work");
    setTimeout(give, 20);
    await expect(withLock(file, async () => 2, { waitMs: 1000, pollMs: 5 })).resolves.toBe(2);
    expect(existsSync(file)).toBe(false);
  });
});
