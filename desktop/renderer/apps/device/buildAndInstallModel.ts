// The one-click flow's state -> what its card shows. Pure. The step names are the Build and Device sections'.

import { PHASE_WORDS } from "../../../shared/buildPhases";
import { installSteps, successText } from "../../../shared/flash/flashModel";
import { buildModel, type ProblemGroup } from "../build/buildViewModel";
import type { BuildAndInstallState } from "./buildAndInstall";
import { percent, progressText, STEP_LABELS, stepViews } from "./deviceView";

export type BuildStep = "preparing" | "validating" | "compiling" | "packaging";
const BUILD_STEPS: readonly BuildStep[] = ["preparing", "validating", "compiling", "packaging"];

type FlowStepStatus = "done" | "current" | "failed" | "pending";
interface FlowStep { id: string; label: string; status: FlowStepStatus }
type FlowButtonId = "start" | "installNow" | "cancel" | "setUp";
export interface FlowButton { id: FlowButtonId; label: string; disabled?: boolean }

export interface BuildAndInstallView {
  headline: string;
  /** Empty when no run has got as far as building. */
  steps: FlowStep[];
  /** Something is going on: show a bar or spinner. */
  working: boolean;
  /** 0..100 while writing; null means indeterminate (or, when not `working`, no bar). */
  percent: number | null;
  detail: string | null;
  notes: string[];
  error: string | null;
  /** What the check of the firmware against the chip found. */
  installProblems: string[];
  /** For ProblemList: what the content check found. */
  problems: ProblemGroup[];
  success: string | null;
  buttons: FlowButton[];
}

const button = (id: FlowButtonId, label: string): FlowButton => ({ id, label });
const AGAIN = button("start", "Build and install");
const NOW = button("installNow", "Install now");
const CANCEL = button("cancel", "Cancel");

function steps(s: BuildAndInstallState): FlowStep[] {
  const ran = s.build !== null || s.status === "building";
  if (!ran || s.status === "needsTools") return [];
  const at = BUILD_STEPS.indexOf(s.buildStep);
  const build = BUILD_STEPS.map((id, i): FlowStep => {
    let status: FlowStepStatus = "done";
    if (!s.built && i > at) status = "pending";
    else if (!s.built && i === at) status = s.status === "failed" ? "failed" : s.status === "cancelled" ? "pending" : "current";
    return { id, label: PHASE_WORDS[id], status };
  });
  const install = s.install.status === "idle"
    ? installSteps(false).map((id): FlowStep => ({ id, label: STEP_LABELS[id], status: "pending" }))
    : stepViews(s.install).map((v): FlowStep => ({ ...v, status: v.status === "waiting" ? "pending" : v.status }));
  return [...build, ...install];
}

export function buildAndInstallView(s: BuildAndInstallState, now: number): BuildAndInstallView {
  const build = s.build ? buildModel(s.build, s.tools, now) : null;
  const view: BuildAndInstallView = {
    headline: "Build your firmware and put it on your device", steps: steps(s), working: false, percent: null,
    detail: null, notes: [], error: s.message, installProblems: [], problems: [], success: null, buttons: [AGAIN],
  };
  switch (s.status) {
    case "idle": return view;
    case "preparing": return { ...view, headline: PHASE_WORDS.preparing, working: true, buttons: [CANCEL] };
    case "needsTools": return {
      ...view, headline: build?.reason ?? "Building needs the build tools.",
      buttons: [button("setUp", "Set up building"), AGAIN],
    };
    case "building": return {
      ...view, headline: PHASE_WORDS[s.buildStep], working: true, detail: build?.compiled ?? null,
      notes: [build?.elapsed ? `Time so far ${build.elapsed}` : null, build?.firstBuildNote ?? null].filter((n): n is string => !!n),
      buttons: [{ ...CANCEL, disabled: s.cancelling }],
    };
    case "installing": {
      const p = s.install.progress;
      return {
        ...view, headline: s.install.status === "idle" ? STEP_LABELS.connect : STEP_LABELS[s.install.step],
        working: true, percent: p ? percent(p.overall) : null, detail: progressText(s.install) || null,
        notes: ["Keep the device plugged in and the app open."], buttons: [],
      };
    }
    case "needsInstallClick": return { ...view, headline: "Your firmware is ready", buttons: [NOW, CANCEL] };
    case "done": return { ...view, headline: "Installed", success: [successText(s.install.restarted), s.install.note].filter(Boolean).join(" ") };
    case "cancelled": return { ...view, headline: PHASE_WORDS.cancelled };
    case "failed": {
      if (s.message) return { ...view, headline: "It could not be done", buttons: s.built ? [NOW, AGAIN] : [AGAIN] };
      if (s.built) return {
        ...view, headline: "The install stopped", error: s.install.error,
        installProblems: s.install.problems, buttons: [NOW, AGAIN],
      };
      return { ...view, headline: PHASE_WORDS.failed, error: build?.error ?? null, problems: build?.problems ?? [] };
    }
  }
}
