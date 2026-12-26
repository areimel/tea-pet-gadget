import type { ValidationResult } from "./content";
import { event, invoke } from "./define";

export type BuildPhase = "idle" | "preparing" | "validating" | "compiling" | "packaging" | "done" | "failed" | "cancelled";
export interface WorkspaceState { sourceVersion: string; sourceCommit: string; firmwareVersion: string }
export interface BuildState {
  phase: BuildPhase; workspace: WorkspaceState;
  firstBuild: boolean; startedAt: number | null;
  compiled: number;
  validation: ValidationResult | null;
  error: string | null;
  upToDate: boolean;
}

export const buildIpc = {
  "build:state": invoke<[], BuildState>(),
  "build:start": invoke<[], void>(),
  "build:cancel": invoke<[], void>(),
  "build:log": invoke<[], string[]>(),
  "build:changed": event<BuildState>(),
  "build:log-lines": event<string[]>(),
} as const;
