// What the tools, build and status commands say about the build tools and about work in progress elsewhere.
import { readFile } from "node:fs/promises";
import { STEPS } from "../../../electron/features/engine/toolchainMarkers";
import { parseRecord, processAlive } from "../../../electron/features/engine/processLock";
import type { ToolchainLevel, ToolchainState, ToolchainStep } from "../../../shared/ipc/toolchain";
import { formatBytes } from "../../../shared/formatBytes";
import { BUILD_TOOLS_DISK_ESTIMATE, BUILD_TOOLS_DOWNLOAD_ESTIMATE, SIZE_NOTE, TOOL_STEP_NAMES } from "../../../shared/toolSizes";
import type { Progress } from "../../command";

const capital = (words: string): string => words.charAt(0).toUpperCase() + words.slice(1);

const STAGES: readonly { id: ToolchainStep; name: string; neededFor: "checking" | "building" }[] = STEPS.full.map((id) => (
  { id, name: capital(TOOL_STEP_NAMES[id]), neededFor: STEPS.basic.includes(id) ? "checking" : "building" }));

export const LEVEL_WORDS: Record<ToolchainLevel, string> = {
  none: "Nothing is set up yet",
  basic: "Checking is set up; building is not",
  full: "Checking and building are set up",
};

/** What another process (the app or a command) is doing under the work lock, or null. Looks, never takes it. */
export async function workHolder(): Promise<string | null> {
  const { lockFile } = await import("../../../electron/features/engine/workspace");
  const text = await readFile(lockFile("work"), "utf8").catch(() => null);
  const record = text === null ? null : parseRecord(text);
  return record && processAlive(record.pid) ? record.what : null;
}

export async function toolsReport(state: ToolchainState) {
  const { folderBytes } = await import("../../../electron/features/engine/toolchainSize");
  const { toolchainDir } = await import("../../../electron/features/engine/toolchain");
  const ready = (neededFor: string): boolean => state.level === "full" || (state.level === "basic" && neededFor === "checking");
  const stages = STAGES.map((s) => ({ ...s, ready: ready(s.neededFor) }));
  return {
    level: state.level,
    stages,
    missing: stages.filter((s) => !s.ready).map((s) => s.name),
    diskBytes: await folderBytes(toolchainDir()).catch(() => null),
    estimate: state.level === "full" ? null : { download: BUILD_TOOLS_DOWNLOAD_ESTIMATE, disk: BUILD_TOOLS_DISK_ESTIMATE },
    error: state.error,
    busyWith: await workHolder(),
  };
}
export type ToolsReport = Awaited<ReturnType<typeof toolsReport>>;

export function toolsText(r: ToolsReport): string {
  const lines = [`${LEVEL_WORDS[r.level]}.`];
  for (const s of r.stages) lines.push(`  ${s.ready ? "ready  " : "missing"}  ${s.name} (for ${s.neededFor})`);
  if (r.diskBytes) lines.push(`Using ${formatBytes(r.diskBytes)} of disk space.`);
  if (r.estimate) lines.push(SIZE_NOTE);
  if (r.error) lines.push(`Last error: ${r.error}`);
  if (r.busyWith) lines.push(`Busy: ${r.busyWith}.`);
  return lines.join("\n");
}

const EVERY_MS = 3_000;
const EVERY_PERCENT = 10;

/** Turns the stream of tool states into a few progress lines: each new step, every 10%, or every few seconds. */
export function toolProgress(now: () => number = Date.now): (s: ToolchainState) => Progress | null {
  let key = "";
  let percent = 0;
  let at = 0;
  let said = "";
  return (s) => {
    if (s.phase === "idle") return null;
    const p = s.progress;
    const fraction = p?.total ? Math.min(1, p.received / p.total) : null;
    const next = `${s.phase}/${s.step ?? ""}`;
    const nowPercent = fraction === null ? 0 : Math.floor(fraction * 100);
    const name = s.phase === "removing" ? "Removing the build tools" : STAGES.find((x) => x.id === s.step)?.name ?? "Starting";
    const amount = fraction !== null ? ` ${nowPercent}%` : p ? ` ${formatBytes(p.received)}` : "";
    const message = `${name}${amount}`;
    const due = next !== key || nowPercent >= percent + EVERY_PERCENT || (now() - at >= EVERY_MS && message !== said);
    if (!due) return null;
    key = next;
    percent = nowPercent;
    at = now();
    said = message;
    return { message, stage: s.step, fraction, received: p?.received ?? null, total: p?.total ?? null, detail: s.detail };
  };
}
