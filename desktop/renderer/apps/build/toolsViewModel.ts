import type { ToolchainState, ToolchainStep } from "../../../shared/ipc/toolchain";
import { formatBytes } from "../../utils/format";
import { BUILD_TOOLS_DISK_ESTIMATE, BUILD_TOOLS_DOWNLOAD_ESTIMATE } from "../../../shared/toolSizes";

/** What the user last asked for, so "Try again" repeats it. */
export type ToolsRequest = "basic" | "full" | "repair" | "remove";
export type ToolsActionId = "setup-basic" | "setup-full" | "retry" | "cancel" | "repair" | "remove";
export interface ToolsAction { id: ToolsActionId; label: string; variant: "primary" | "quiet" | "danger"; disabled?: boolean }

export interface ToolsModel {
  headline: string;
  lines: string[];
  /** `percent` null: the bar is indeterminate. */
  progress: { percent: number | null; text: string | null } | null;
  detail: string | null;
  disk: string | null;
  /** What the big download costs; shown wherever it can be started. */
  sizeNote: string | null;
  error: string | null;
  actions: ToolsAction[];
}

const STEP_WORDS: Record<ToolchainStep, string> = {
  python: "Getting Python",
  packages: "Adding the helper packages",
  platformio: "Getting PlatformIO, the build program",
  "firmware-tools": "Getting the firmware compilers",
};

const SIZE_NOTE = `Setting up building downloads ${BUILD_TOOLS_DOWNLOAD_ESTIMATE} and takes ${BUILD_TOOLS_DISK_ESTIMATE} of disk space.`;

const SETUP_BASIC: ToolsAction = { id: "setup-basic", label: "Set up checking", variant: "quiet" };
const SETUP_FULL: ToolsAction = { id: "setup-full", label: "Set up building", variant: "primary" };

function progressOf(p: ToolchainState["progress"]): { percent: number | null; text: string | null } {
  if (!p) return { percent: null, text: null };
  if (!p.total || p.total <= 0) return { percent: null, text: `${formatBytes(p.received)} downloaded` };
  const percent = Math.max(0, Math.min(100, Math.round((p.received / p.total) * 100)));
  return { percent, text: `${percent}%, ${formatBytes(p.received)} of ${formatBytes(p.total)}` };
}

/** What "Try again" does after a failure. With nothing remembered it goes one level up from what is there. */
export function retryRequest(s: ToolchainState, last: ToolsRequest | null): ToolsRequest {
  if (s.target) return s.target;
  if (last) return last;
  return s.level === "none" ? "basic" : s.level === "basic" ? "full" : "repair";
}

/** Pure: what the build tools panel says and offers. `building` blocks repair and removal. */
export function toolsModel(s: ToolchainState, building: boolean): ToolsModel {
  const disk = s.diskBytes && s.diskBytes > 0 ? `Using ${formatBytes(s.diskBytes)}` : null;
  const m: ToolsModel = { headline: "", lines: [], progress: null, detail: null, disk, sizeNote: null, error: null, actions: [] };
  if (s.phase === "installing") {
    m.headline = s.target === "basic" ? "Setting up checking" : "Setting up building";
    m.lines = [s.step ? STEP_WORDS[s.step] : "Starting"];
    m.progress = progressOf(s.progress);
    m.detail = s.detail;
    m.actions = [{ id: "cancel", label: "Cancel", variant: "quiet" }];
    return m;
  }
  if (s.phase === "removing") {
    m.headline = "Removing the build tools";
    m.progress = { percent: null, text: null };
    m.detail = s.detail;
    return m;
  }

  const repair: ToolsAction = { id: "repair", label: "Repair", variant: "quiet", disabled: building };
  const remove: ToolsAction = { id: "remove", label: "Remove", variant: "quiet", disabled: building };
  if (s.level === "full") {
    m.headline = "Building is set up";
    m.lines = ["You can check your content and build firmware."];
    m.actions = [repair, remove];
  } else if (s.level === "basic") {
    m.headline = "Checking is set up";
    m.lines = ["The editors can check your content. Building firmware needs one more download."];
    m.sizeNote = SIZE_NOTE;
    m.actions = [SETUP_FULL, repair, remove];
  } else {
    m.headline = "Nothing is set up yet";
    m.lines = [
      "Checking is a small download that lets the editors find mistakes in your content.",
      "Building also lets you turn your content into firmware.",
    ];
    m.sizeNote = SIZE_NOTE;
    m.actions = [SETUP_BASIC, SETUP_FULL, ...(disk ? [remove] : [])];
  }

  if (s.error) {
    m.error = s.error;
    // Try again leads; the setup button it stands for would be a duplicate.
    m.actions = [
      { id: "retry", label: "Try again", variant: "primary" },
      ...m.actions.map((a): ToolsAction => (a.variant === "primary" ? { ...a, variant: "quiet" } : a)),
    ];
  }
  return m;
}
