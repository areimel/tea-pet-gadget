// The build's phases in words, and which of them mean a build is under way. Pure.
import type { BuildPhase } from "./ipc/build";

export const PHASE_WORDS: Record<BuildPhase, string> = {
  idle: "Ready to build",
  preparing: "Preparing",
  validating: "Checking your content",
  compiling: "Compiling",
  packaging: "Packaging",
  done: "Done",
  failed: "The build failed",
  cancelled: "Build cancelled",
};

export const isBuilding = (phase: BuildPhase): boolean =>
  phase === "preparing" || phase === "validating" || phase === "compiling" || phase === "packaging";
