// The build's state machine: what the page is told. Pure.
import type { BuildPhase, BuildState, WorkspaceState } from "../../../shared/ipc/build";
import type { ValidationResult } from "../../../shared/ipc/content";

export type StepPhase = Extract<BuildPhase, "preparing" | "validating" | "compiling" | "packaging">;

export type BuildEvent =
  | { type: "loaded"; workspace: WorkspaceState; firstBuild: boolean }
  | { type: "start"; at: number }
  | { type: "phase"; phase: StepPhase }
  | { type: "compiled" }
  | { type: "validation"; result: ValidationResult }
  | { type: "up-to-date"; value: boolean }
  | { type: "done" }
  | { type: "failed"; error: string }
  | { type: "cancelled" };

export const initialBuildState: BuildState = {
  phase: "idle", workspace: { sourceVersion: "", sourceCommit: "", firmwareVersion: "" },
  firstBuild: true, startedAt: null, compiled: 0, validation: null, error: null, upToDate: false,
};

export const isBuilding = (phase: BuildPhase): boolean =>
  phase === "preparing" || phase === "validating" || phase === "compiling" || phase === "packaging";

export function reduceBuild(s: BuildState, e: BuildEvent): BuildState {
  switch (e.type) {
    case "loaded": return { ...s, workspace: e.workspace, firstBuild: e.firstBuild };
    case "up-to-date": return s.upToDate === e.value ? s : { ...s, upToDate: e.value };
    case "start":
      return isBuilding(s.phase) ? s : { ...s, phase: "preparing", startedAt: e.at, compiled: 0, validation: null, error: null };
    default: break;
  }
  if (!isBuilding(s.phase)) return s;
  switch (e.type) {
    case "phase": return { ...s, phase: e.phase };
    case "compiled": return { ...s, compiled: s.compiled + 1 };
    case "validation": return { ...s, validation: e.result };
    case "done": return { ...s, phase: "done", firstBuild: false };
    case "failed": return { ...s, phase: "failed", error: e.error };
    case "cancelled": return { ...s, phase: "cancelled" };
  }
}
