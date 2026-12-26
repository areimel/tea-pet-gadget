// A lock shared between processes (the app and its command line work on the same user folder). The lock is a small
// file made with "create only if missing", naming its holder. A holder that is no longer running does not count.
// No electron import.
import { closeSync, mkdirSync, openSync, readFileSync, rmSync, statSync, writeSync } from "node:fs";
import { dirname } from "node:path";
import { randomBytes } from "node:crypto";
import { uptime } from "node:os";

/** How old a file that names no holder must be before it is cleared: its maker may still be writing it. */
export const UNREADABLE_GRACE_MS = 5_000;
const POLL_MS = 25;

export interface LockRecord { pid: number; startedAt: number; what: string; token: string }

export class BusyError extends Error {
  readonly code = "busy";
  constructor(readonly what: string) {
    super(`Tea Pet Studio is busy: ${what}. Try again when it has finished.`);
    this.name = "BusyError";
  }
}

export interface LockOptions {
  now?(): number;
  isAlive?(pid: number): boolean;
  pid?: number;
}
export interface WaitOptions extends LockOptions {
  waitMs: number;
  what?: string;
  pollMs?: number;
  signal?: AbortSignal;                   // stops the waiting, not the work
}

export function processAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === "EPERM";   // running, but someone else's
  }
}

export function parseRecord(text: string): LockRecord | null {
  try {
    const { pid, startedAt, what, token } = JSON.parse(text) as Partial<LockRecord>;
    if (!Number.isInteger(pid) || (pid as number) <= 0 || typeof what !== "string") return null;
    return { pid: pid as number, startedAt: Number(startedAt), what, token: String(token) };
  } catch {
    return null;
  }
}

/** When this computer started, less a margin for a clock set during start-up. */
export const bootedAt = (now: number): number => now - uptime() * 1000 - 60_000;

export interface StaleCheck {
  now: number;
  bootedAt: number;
  mtimeMs: number;
  isAlive(pid: number): boolean;
  selfPid: number;
  isOurs(token: string): boolean;         // held by this process right now
}

/** Whether a lock file may be cleared away. */
export function isStale(text: string, c: StaleCheck): boolean {
  const record = parseRecord(text);
  if (!record) return c.now - c.mtimeMs > UNREADABLE_GRACE_MS;
  // Our own process id on a lock we do not hold is left over from an earlier run that had the same id.
  if (record.pid === c.selfPid) return !c.isOurs(record.token);
  // Taken before this computer last started: the holder is gone, whoever has its process id now.
  if (record.startedAt < c.bootedAt) return true;
  return !c.isAlive(record.pid);
}

const held = new Map<string, string>();   // token -> file
let exitHooked = false;

/** False when the file is already there. */
function create(file: string, content: string): boolean {
  mkdirSync(dirname(file), { recursive: true });
  let fd: number;
  try {
    fd = openSync(file, "wx");
  } catch (e) {
    const { code } = e as NodeJS.ErrnoException;
    // Windows answers EPERM for a file that is being deleted.
    if (code === "EEXIST" || (code === "EPERM" && process.platform === "win32")) return false;
    throw e;
  }
  try { writeSync(fd, content); } finally { closeSync(fd); }
  return true;
}

function read(file: string): { text: string; mtimeMs: number } | null {
  try {
    return { text: readFileSync(file, "utf8"), mtimeMs: statSync(file).mtimeMs };
  } catch {
    return null;
  }
}

function release(token: string): void {
  const file = held.get(token);
  if (file === undefined) return;
  held.delete(token);
  try {
    const found = read(file);
    if (found && parseRecord(found.text)?.token === token) rmSync(file, { force: true });
  } catch { /* the next holder finds our process gone, or its own id */ }
}

/** Clears a stale lock. Only one process at a time may, or one could delete the lock another has just made. */
function clearStale(file: string, stale: (found: { text: string; mtimeMs: number }) => boolean, now: number): void {
  const guard = `${file}.reap`;
  if (!create(guard, "")) {
    const old = read(guard);
    if (old && now - old.mtimeMs > UNREADABLE_GRACE_MS) rmSync(guard, { force: true });
    return;
  }
  try {
    const found = read(file);
    if (found && stale(found)) rmSync(file, { force: true });
  } finally {
    rmSync(guard, { force: true });
  }
}

/** Takes the lock now or throws BusyError. Returns the function that gives it back (safe to call twice). */
export function tryLock(file: string, what: string, o: LockOptions = {}): () => void {
  const now = o.now ?? Date.now;
  const selfPid = o.pid ?? process.pid;
  const token = randomBytes(8).toString("hex");
  const record: LockRecord = { pid: selfPid, startedAt: now(), what, token };
  const stale = (found: { text: string; mtimeMs: number }): boolean => isStale(found.text, {
    now: now(), bootedAt: bootedAt(Date.now()), mtimeMs: found.mtimeMs, isAlive: o.isAlive ?? processAlive, selfPid, isOurs: (t) => held.has(t),
  });
  let holder = "another task";
  for (let attempt = 0; attempt < 3; attempt++) {
    if (create(file, JSON.stringify(record))) {
      held.set(token, file);
      if (!exitHooked) {
        exitHooked = true;
        process.on("exit", () => { for (const t of [...held.keys()]) release(t); });
      }
      return () => release(token);
    }
    const found = read(file);
    if (!found) continue;
    holder = parseRecord(found.text)?.what ?? holder;
    if (!stale(found)) break;
    clearStale(file, stale, now());
  }
  throw new BusyError(holder);
}

/** Runs `fn` holding the lock, waiting up to `waitMs` for it. For short work. */
export async function withLock<T>(file: string, fn: () => Promise<T>, o: WaitOptions): Promise<T> {
  const deadline = Date.now() + o.waitMs;
  let give: () => void;
  for (;;) {
    o.signal?.throwIfAborted();
    try {
      give = tryLock(file, o.what ?? "working", o);
      break;
    } catch (e) {
      if (!(e instanceof BusyError) || Date.now() >= deadline) throw e;
      await new Promise((done) => setTimeout(done, o.pollMs ?? POLL_MS));
    }
  }
  try {
    return await fn();
  } finally {
    give();
  }
}
