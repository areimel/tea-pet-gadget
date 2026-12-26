// State -> what the Device section shows. Pure.

import type { FlashableImageSet, ImageSource } from "../../../shared/firmware/imageSet";
import { formatBytes } from "../../utils/format";
import type { InstallState, StepId } from "../../../shared/flash/flashModel";

export const STEP_LABELS: Record<StepId, string> = {
  connect: "Connect to the device",
  identify: "Check what kind of device it is",
  check: "Check the firmware",
  erase: "Erase everything",
  write: "Write the firmware",
  verify: "Check what was written",
  restart: "Restart the device",
};

export type StepStatus = "done" | "current" | "failed" | "waiting";

export interface StepView { id: StepId; label: string; status: StepStatus }

export function stepViews(state: InstallState): StepView[] {
  const at = state.steps.indexOf(state.step);
  return state.steps.map((id, i) => {
    let status: StepStatus = i < at ? "done" : "waiting";
    if (state.status === "done") status = "done";
    else if (i === at) status = state.status === "failed" ? "failed" : "current";
    return { id, label: STEP_LABELS[id], status };
  });
}

export const percent = (fraction: number): number => Math.round(Math.min(1, Math.max(0, fraction)) * 100);

export function progressText(state: InstallState): string {
  const p = state.progress;
  return p ? `${percent(p.overall)}% (writing ${p.part}, ${percent(p.partFraction)}%)` : "";
}

export function successText(restarted: boolean): string {
  const expect = "You should see the opening pictures and then the Start Menu on the device's screen.";
  return restarted
    ? `${expect} If the screen stays dark, press the power button briefly.`
    : `The device could not be restarted from here: press the power button briefly. ${expect}`;
}

export function versionText(source: ImageSource, set: FlashableImageSet | null): string {
  if (set) return `Version ${set.version} for ${set.boardLabel}`;
  return source === "stock"
    ? "The official release has not been downloaded yet. Press “Check for the latest” while connected to the internet."
    : "You have not built your own firmware yet. Use the Build section, then come back here.";
}

export function canInstall(state: InstallState, set: FlashableImageSet | null, fetching: boolean): boolean {
  return state.status !== "running" && !!set && !fetching;
}

export interface DetailRow { label: string; value: string }

export function detailRows(set: FlashableImageSet): DetailRow[] {
  return [
    { label: "Version", value: set.version },
    { label: "Board", value: `${set.boardLabel} (${set.chipFamily})` },
    ...set.parts.map((p) => ({ label: p.name, value: `${formatBytes(p.size)} at 0x${p.offset.toString(16)}` })),
  ];
}

/** Asked before closing or quitting while an install runs. */
export const INSTALL_HOLD = {
  title: "Quit during the install?",
  message: "Firmware is being installed. Quitting now can leave the device without working firmware until you install again.",
  confirmLabel: "Quit anyway",
} as const;
