// The toolchain's state machine: what the page is told. Pure.
import type { ToolchainLevel, ToolchainState, ToolchainStep } from "../../../shared/ipc/toolchain";

export type ToolchainTarget = "basic" | "full";
export type ToolchainEvent =
  | { type: "level"; level: ToolchainLevel }
  | { type: "disk"; bytes: number | null }
  | { type: "install"; target: ToolchainTarget }
  | { type: "remove" }
  | { type: "step"; step: ToolchainStep }
  | { type: "progress"; received: number; total: number | null }
  | { type: "output"; line: string }
  | { type: "finished"; error: string | null };  // success and cancel carry no error

export const initialState: ToolchainState = {
  level: "none", phase: "idle", target: null, step: null, progress: null, detail: null, diskBytes: null, error: null,
};

const DETAIL_MAX = 160;

/** The line as shown, or null for one that says nothing (a blank line, a progress bar). */
export function detailOf(line: string): string | null {
  const text = line.replace(/\s+/g, " ").trim();
  if (!/\p{L}{2}/u.test(text)) return null;
  return text.length > DETAIL_MAX ? `${text.slice(0, DETAIL_MAX - 1)}…` : text;
}

export function reduce(s: ToolchainState, e: ToolchainEvent): ToolchainState {
  const idle = s.phase === "idle";
  const quiet = { target: null, step: null, progress: null, detail: null } as const;
  switch (e.type) {
    case "level": return { ...s, level: e.level };
    case "disk": return { ...s, diskBytes: e.bytes };
    case "install": return idle ? { ...s, ...quiet, phase: "installing", target: e.target, error: null } : s;
    case "remove": return idle ? { ...s, ...quiet, phase: "removing", error: null } : s;
    case "step": return s.phase === "installing" ? { ...s, step: e.step, progress: null, detail: null } : s;
    case "progress": return s.phase === "installing" ? { ...s, progress: { received: e.received, total: e.total } } : s;
    case "output": {
      const detail = idle ? null : detailOf(e.line);
      return detail === null ? s : { ...s, detail };
    }
    case "finished": return idle ? s : { ...s, ...quiet, phase: "idle", error: e.error };
  }
}
