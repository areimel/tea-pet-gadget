import type { BuildPhase, BuildState } from "../../../shared/ipc/build";
import type { ContentId, ValidationError } from "../../../shared/ipc/content";
import type { ToolchainState } from "../../../shared/ipc/toolchain";
import { itemLabel, itemRoute, type SectionId } from "../../content/itemRoute";

const PHASE_WORDS: Record<BuildPhase, string> = {
  idle: "Ready to build",
  preparing: "Preparing",
  validating: "Checking your content",
  compiling: "Compiling",
  packaging: "Packaging",
  done: "Done",
  failed: "The build failed",
  cancelled: "Build cancelled",
};

const RUNNING: readonly BuildPhase[] = ["preparing", "validating", "compiling", "packaging"];
export const isRunning = (s: BuildState | null): boolean => !!s && RUNNING.includes(s.phase);

/** "0:05", "12:34", "1:02:03". */
export function elapsedText(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const two = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(total / 3600);
  const m = Math.floor(total / 60) % 60;
  return h ? `${h}:${two(m)}:${two(total % 60)}` : `${m}:${two(total % 60)}`;
}

export interface ProblemGroup {
  key: string;
  title: string;
  /** The editor that fixes these, or null when the app has none for them. */
  section: SectionId | null;
  /** The pet or theme folder name, to open that item. */
  recordId: string | null;
  lines: string[];
}

function groupOf(id: ContentId | null): Omit<ProblemGroup, "lines"> {
  if (id === null) return { key: "other", title: "Other", section: null, recordId: null };
  const route = itemRoute(id);
  return { key: id, title: itemLabel(id), section: route?.appId ?? null, recordId: route?.recordId ?? null };
}

export function problemGroups(errors: readonly ValidationError[]): ProblemGroup[] {
  const groups = new Map<string, ProblemGroup>();
  for (const e of errors) {
    const head = groupOf(e.contentId);
    const group = groups.get(head.key) ?? { ...head, lines: [] };
    group.lines.push(`${e.file}: ${e.message}`);
    groups.set(head.key, group);
  }
  return [...groups.values()];
}

export interface BuildModel {
  phaseText: string;
  running: boolean;
  canBuild: boolean;
  /** Why Build is disabled, when it is and the phase does not already say so. */
  reason: string | null;
  /** Offer "Set up building" next to the Build button. */
  offerSetup: boolean;
  elapsed: string | null;
  compiled: string | null;
  firstBuildNote: string | null;
  result: "ready" | "changed" | null;
  problems: ProblemGroup[];
  /** The checker's notes that do not stop a build, shown with the details. */
  warnings: string[];
  error: string | null;
}

function blocked(tools: ToolchainState | null): string | null {
  if (!tools) return "Looking for the build tools.";
  if (tools.phase === "installing") return "The build tools are being set up.";
  if (tools.phase === "removing") return "The build tools are being removed.";
  return tools.level === "full" ? null : "Building needs the build tools.";
}

/** Pure: what the build panel shows for a state, the tools and the time now. */
export function buildModel(s: BuildState, tools: ToolchainState | null, now: number): BuildModel {
  const running = isRunning(s);
  const reason = running ? null : blocked(tools);
  const count = s.compiled;
  const settled = s.phase === "done" || s.phase === "idle";
  return {
    // "Ready to build" would contradict the reason shown beside a disabled button.
    phaseText: s.phase === "idle" && reason !== null ? "Not ready to build yet" : PHASE_WORDS[s.phase],
    running,
    canBuild: !running && reason === null,
    reason,
    offerSetup: !running && tools !== null && tools.phase === "idle" && tools.level !== "full",
    elapsed: running && s.startedAt !== null ? elapsedText(now - s.startedAt) : null,
    compiled: count > 0 ? `${count} ${count === 1 ? "file" : "files"} compiled` : null,
    firstBuildNote: s.firstBuild ? "The first build takes longer." : null,
    result: settled && s.upToDate ? "ready" : s.phase === "done" ? "changed" : null,
    problems: running ? [] : problemGroups(s.validation?.errors ?? []),
    warnings: running ? [] : s.validation?.warnings ?? [],
    error: s.phase === "failed" ? s.error : null,
  };
}
