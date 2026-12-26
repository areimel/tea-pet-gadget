import { appendFileSync, mkdirSync, renameSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { brand } from "../../shared/brand";
import { host, type Host } from "./host";

// userData/logs/<the host's log file>, rotates at 1 MB to <name>.old.log; shown by the host in dev. Logging never throws.
type Level = "info" | "warn" | "error";
type Log = (scope: string, msg: string, extra?: unknown) => void;

const MAX_BYTES = 1024 * 1024;
const MAX_LINE = 4000;
const RANK: Record<Level, number> = { info: 0, warn: 1, error: 2 };

let opened: string | null = null;   // the log file whose size is known
let size = 0;

function minLevel(): Level {
  const v = process.env[`${brand.envPrefix}_LOG_LEVEL`];
  return v === "warn" || v === "error" ? v : "info";
}

function describe(extra: unknown): string {
  if (extra === undefined) return "";
  if (extra instanceof Error) return ` ${extra.stack ?? extra.message}`;
  try { return ` ${typeof extra === "string" ? extra : JSON.stringify(extra)}`; } catch { return " [unserialisable]"; }
}

/** The host's log file, its folder made and its size read the first time. */
function logPath({ userData, logFile }: Host): string {
  const dir = join(userData, "logs");
  const file = join(dir, logFile);
  if (file === opened) return file;
  mkdirSync(dir, { recursive: true });
  try { size = statSync(file).size; } catch { size = 0; }
  opened = file;
  return file;
}

function write(level: Level, scope: string, msg: string, extra?: unknown): void {
  if (RANK[level] < RANK[minLevel()]) return;
  const line = `${new Date().toISOString()} ${level.toUpperCase().padEnd(5)} [${scope}] ${msg}${describe(extra)}`.slice(0, MAX_LINE);
  let current: Host;
  // Before the host is set there is no folder: the line goes to the error stream only.
  try { current = host(); } catch { console.error(line); return; }
  try { if (!current.packaged) current.echo(level, line); } catch { /* a closed terminal must not stop the file */ }
  try {
    const file = logPath(current);
    if (size >= MAX_BYTES) {
      const old = file.replace(/(\.log)?$/, ".old.log");
      rmSync(old, { force: true });
      renameSync(file, old);
      size = 0;
    }
    appendFileSync(file, `${line}\n`);
    size += Buffer.byteLength(line) + 1;
  } catch { /* a full disk or a read-only profile must not take the app down */ }
}

const at = (level: Level): Log => (scope, msg, extra) => write(level, scope, msg, extra);
export const log: { info: Log; warn: Log; error: Log } = { info: at("info"), warn: at("warn"), error: at("error") };
