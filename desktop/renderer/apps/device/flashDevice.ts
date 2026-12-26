// The install sequence: connect, identify, check, (erase), write and verify, restart.
// Nothing is written to flash unless every check passed.

import { checkImageSet, type ImageHeads } from "../../../shared/firmware/checkImageSet";
import { matchesPart } from "../../../shared/firmware/hash";
import type { FlashableImageSet, ImagePartData } from "../../../shared/firmware/imageSet";
import { errorMessage } from "../../utils/errorMessage";
import { installSteps, normalizeChip, portProblem, type ChipInfo, type DeviceLink, type InstallDeps, type InstallState, type StepId } from "./flashModel";
import { WATCHDOG_CHIP, resetByWatchdog } from "./watchdogReset";

/** A stop with a message already worded for the user. */
class Stop extends Error {
  constructor(message: string, readonly problems: string[] = []) { super(message); }
}

const NOTHING_WRITTEN = "Nothing was changed on the device.";
const RETRY = "The device is not damaged: its built-in loader can always be reached. Unplug it, plug it in again and press Install again.";

/** esptool-js pads to 4 bytes before hashing, so only aligned files match their MD5. */
const ALIGN = 4;

async function loadParts<P>(set: FlashableImageSet, chip: ChipInfo, deps: InstallDeps<P>): Promise<ImagePartData[]> {
  const read = await deps.readImage(set.source, set.id);
  const problems: string[] = [];
  const parts: ImagePartData[] = [];
  for (const part of set.parts) {
    const found = read.find((p) => p.name === part.name);
    if (!found || found.offset !== part.offset || !(await matchesPart(part, found.data))) {
      problems.push(`${part.name} is not the file that was shown. Get the firmware again.`);
    } else if (found.data.length % ALIGN !== 0) {
      problems.push(`${part.name} has an unexpected length. Get the firmware again.`);
    } else parts.push(found);
  }
  const data = (name: string): Uint8Array | undefined => parts.find((p) => p.name === name)?.data;
  const table = set.parts.find((p) => p.name === "partitions.bin");
  const heads: ImageHeads = { "bootloader.bin": data("bootloader.bin"), "firmware.bin": data("firmware.bin") };
  if (!problems.length && table) {
    const found = checkImageSet(set, data("partitions.bin") ?? new Uint8Array(0), {
      bootloaderOffset: chip.bootloaderOffset,
      imageChipId: chip.imageChipId,
      partitionsOffset: table.offset,
      flashSize: chip.flashSize,
    }, heads);
    problems.push(...found.map((p) => p.message));
  }
  if (problems.length || !table) throw new Stop(`This firmware cannot be installed on this device. ${NOTHING_WRITTEN}`, problems);
  return parts;
}

function checkChip(chip: ChipInfo, set: FlashableImageSet): void {
  if (normalizeChip(chip.chipName) !== normalizeChip(set.chipFamily))
    throw new Stop(`The connected device has a ${chip.chipName} chip, but this firmware is for ${set.chipFamily}. ${NOTHING_WRITTEN}`);
  if (chip.secureDownload) throw new Stop(`This device is locked against installing (secure download mode). ${NOTHING_WRITTEN}`);
  if (chip.flashSize === undefined) throw new Stop(`The device's storage size could not be read. ${NOTHING_WRITTEN} Unplug it, plug it in again and retry.`);
}

function failureMessage(step: StepId, touched: boolean, e: unknown): string {
  if (e instanceof Stop) return e.message;
  const detail = `(${errorMessage(e)})`;
  if (step === "connect") return `The device did not answer. Unplug it, plug it in again and press Install again. ${NOTHING_WRITTEN} ${detail}`;
  if (!touched) return `The install stopped before writing. ${NOTHING_WRITTEN} ${detail}`;
  if (/md5/i.test(errorMessage(e))) return `What was written does not match the firmware. ${RETRY} ${detail}`;
  return `The install was interrupted. ${RETRY} ${detail}`;
}

/** Runs one install and reports every change of state through `report`. Never rejects. */
export async function runInstall<P>(
  set: FlashableImageSet,
  erase: boolean,
  deps: InstallDeps<P>,
  report: (state: InstallState) => void,
): Promise<void> {
  let state: InstallState = { status: "running", steps: installSteps(erase), step: "connect", progress: null, problems: [], error: "", restarted: false };
  const update = (patch: Partial<InstallState>): void => { state = { ...state, ...patch }; report(state); };
  let link: DeviceLink | null = null;
  let chip: ChipInfo | null = null;
  let touched = false;
  const restart = async (): Promise<boolean> =>
    !!link && !!chip && !chip.secureDownload && normalizeChip(chip.chipName) === normalizeChip(WATCHDOG_CHIP)
      && resetByWatchdog((a, v, m) => link!.writeReg(a, v, m), deps.sleep);

  update({});
  try {
    let port: P;
    try {
      port = await deps.requestPort();
    } catch {
      throw new Stop(portProblem(await deps.portOutcome()));
    }
    link = deps.openLink(port);
    chip = await link.connect();
    update({ step: "identify" });
    checkChip(chip, set);
    update({ step: "check" });
    const parts = await loadParts(set, chip, deps);
    if (erase) {
      update({ step: "erase" });
      touched = true;
      await link.erase();
    }
    update({ step: "write" });
    touched = true;
    const sizes = parts.map((p) => p.size);
    const all = sizes.reduce((a, b) => a + b, 0);
    await link.write(parts.map((p) => ({ address: p.offset, data: p.data, md5: p.md5 })), (index, written, total) => {
      const part = parts[index];
      if (!part) return;
      const partFraction = total > 0 ? written / total : 1;
      const before = sizes.slice(0, index).reduce((a, b) => a + b, 0);
      const last = index === parts.length - 1 && partFraction >= 1;
      update({ step: last ? "verify" : "write", progress: { part: part.name, partFraction, overall: (before + part.size * partFraction) / all } });
    });
    update({ step: "restart", progress: null });
    update({ status: "done", restarted: await restart() });
  } catch (e) {
    // Stopped before writing: put the device back into its program rather than leaving it in download mode.
    if (!touched) await restart();
    update({ status: "failed", progress: null, error: failureMessage(state.step, touched, e), problems: e instanceof Stop ? e.problems : [] });
  } finally {
    await link?.close().catch(() => {});
  }
}
