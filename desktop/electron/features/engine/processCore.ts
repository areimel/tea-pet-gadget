// Pure parts of process.ts: turning raw output into lines, and how to kill a process tree.
import { StringDecoder } from "node:string_decoder";

export const MAX_LINE = 4000;

// CSI (colours, cursor), OSC (titles, links) and the remaining two-byte escapes.
const ANSI = /\x1b(?:\[[0-?]*[ -/]*[@-~]|\][^\x07\x1b]*(?:\x07|\x1b\\)|[ -/]*[0-~])/g;
export const stripAnsi = (s: string): string => s.replace(ANSI, "");

export interface LineSplitter {
  push(chunk: Uint8Array): void;
  end(): void; // emits an unterminated last line
}

/**
 * One per stream. A lone "\r" means "overwrite this line": only the last version is emitted ("\r\n" is a
 * plain line end). A line longer than maxLine is cut and ends in "…"; the rest of it is dropped.
 */
export function lineSplitter(emit: (line: string) => void, maxLine = MAX_LINE): LineSplitter {
  const decoder = new StringDecoder("utf8");
  let line = "";
  let cut = false;
  let returned = false; // a "\r" was seen and nothing after it yet
  const flush = (): void => {
    const text = stripAnsi(cut ? line.replace(/[\ud800-\udbff]$/, "") : line);
    emit(cut ? `${text}…` : text);
    line = ""; cut = false; returned = false;
  };
  const append = (s: string): void => {
    if (!s) return;
    if (returned) { line = ""; cut = false; returned = false; }
    const room = maxLine - line.length;
    if (s.length > room) cut = true;
    if (room > 0) line += s.slice(0, room);
  };
  const feed = (text: string): void => {
    for (const piece of text.split(/([\r\n])/)) {
      if (piece === "\n") flush();
      else if (piece === "\r") returned = true;
      else append(piece);
    }
  };
  return {
    push: (chunk) => feed(decoder.write(Buffer.from(chunk))),
    end() {
      feed(decoder.end());
      if (line || cut) flush();
    },
  };
}

export type KillStep =
  | { kind: "signal"; pid: number; signal: "SIGTERM" | "SIGKILL" } // a negative pid is a process group
  | { kind: "command"; command: string; args: string[] };

export interface KillPlan {
  detached: boolean;        // spawn the child as the leader of its own process group
  first: KillStep;
  force: KillStep | null;   // after the grace period
}

export function killPlan(platform: NodeJS.Platform, pid: number): KillPlan {
  if (platform === "win32") {
    return { detached: false, first: { kind: "command", command: "taskkill", args: ["/pid", String(pid), "/T", "/F"] }, force: null };
  }
  return {
    detached: true,
    first: { kind: "signal", pid: -pid, signal: "SIGTERM" },
    force: { kind: "signal", pid: -pid, signal: "SIGKILL" },
  };
}
