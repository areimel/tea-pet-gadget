// The install's types and the small pure rules around it. No esptool, no DOM.

import type { FlashableImageSet, ImagePartData, ImageSource, PartName } from "../firmware/imageSet";
import type { PortOutcome } from "../ipc/flash";

export type StepId = "connect" | "identify" | "check" | "erase" | "write" | "verify" | "restart";

export interface InstallProgress {
  part: PartName;
  /** 0..1 for the part being written, and for the whole install. */
  partFraction: number;
  overall: number;
}

export interface InstallState {
  status: "idle" | "running" | "done" | "failed";
  steps: StepId[];
  step: StepId;
  progress: InstallProgress | null;
  /** The check's findings; non-empty only when the check stopped the install. */
  problems: string[];
  error: string;
  /** After success: false means the user has to restart the device by hand. */
  restarted: boolean;
  /** After success: something about this computer's side that the user should know. */
  note?: string;
}

export const IDLE: InstallState = { status: "idle", steps: [], step: "connect", progress: null, problems: [], error: "", restarted: false };

export function installSteps(erase: boolean): StepId[] {
  const steps: StepId[] = ["connect", "identify", "check", "erase", "write", "verify", "restart"];
  return erase ? steps : steps.filter((s) => s !== "erase");
}

export interface ChipInfo {
  chipName: string;
  secureDownload: boolean;
  bootloaderOffset: number;
  imageChipId: number;
  /** Bytes; undefined when it could not be read. */
  flashSize?: number;
}

export interface WriteFile {
  address: number;
  data: Uint8Array;
  md5: string;
}

/** An opened serial device. The real one wraps esptool-js; tests use a fake. */
export interface DeviceLink {
  connect(): Promise<ChipInfo>;
  erase(): Promise<void>;
  /** Writes in order and verifies each file's MD5. `written`/`total` are for file `index`. */
  write(files: WriteFile[], onProgress: (index: number, written: number, total: number) => void): Promise<void>;
  writeReg(address: number, value: number, mask?: number): Promise<void>;
  close(): Promise<void>;
}

export interface InstallDeps<Port = unknown> {
  /** Must be reached from a click: the browser only allows it then. */
  requestPort(): Promise<Port>;
  portOutcome(): Promise<PortOutcome>;
  openLink(port: Port): DeviceLink;
  readImage(source: ImageSource, id: string): Promise<ImagePartData[]>;
  /** Awaited once every check has passed, just before the device is first changed. A failure stops the install. */
  beforeWrite?(): Promise<void>;
  sleep(ms: number): Promise<void>;
}

/** "ESP32-S3", "esp32s3" and "ESP32 S3" are the same chip. */
export const normalizeChip = (name: string): string => name.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** What a person should see after an install, or do when the device could not be restarted for them. */
export function successText(restarted: boolean): string {
  const expect = "You should see the opening pictures and then the Start Menu on the device's screen.";
  return restarted
    ? `${expect} If the screen stays dark, press the power button briefly.`
    : `The device could not be restarted from here: press the power button briefly. ${expect}`;
}

export function portProblem(outcome: PortOutcome): string {
  if (outcome === "none") return "No device was found. Plug it in with a USB cable that carries data (some cables only charge), then press Install again.";
  if (outcome === "several") return "More than one device was found. Unplug the others, leave only your device connected, then press Install again.";
  return "The device could not be opened. Unplug it, plug it in again, then press Install again.";
}

export const ERASE_CONFIRM = {
  title: "Erase everything on the device?",
  body: "This deletes the saved WiFi, tea and mute settings, and everything else on the device, before installing.",
  confirmLabel: "Erase and install",
  cancelLabel: "Cancel",
  danger: true,
} as const;

/** Erasing happens only when it was ticked and then confirmed; a "no" installs nothing. */
export async function installWithConfirm(
  set: FlashableImageSet,
  erase: boolean,
  confirm: (options: typeof ERASE_CONFIRM) => Promise<boolean>,
  start: (set: FlashableImageSet, erase: boolean) => void,
): Promise<void> {
  if (erase && !(await confirm(ERASE_CONFIRM))) return;
  start(set, erase);
}
