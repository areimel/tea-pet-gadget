import { defineCommand } from "../../command";
import { confirmed } from "../../context";
import { cancelled, failed } from "../../errors";
import type { ChipInfo } from "../../../shared/flash/flashModel";
import { errorMessage } from "../../../shared/errorMessage";
import { openPath } from "../../serial/ports";
import { deviceDeps } from "./deps";
import { choose, closeOnCancel, permissionHint, PORT_FLAGS, serialPortFor, terminal } from "./target";

export const info = defineCommand({
  name: "device info",
  summary: "Ask the device what kind of chip and how much storage it has.",
  details: "This restarts the device (into its built-in loader and back), so it asks first or needs --yes. Nothing is written to its storage.",
  flags: PORT_FLAGS,
  examples: ["tea-pet device info", "tea-pet device info --port /dev/ttyACM0 --yes --json"],
  changes: "device",
  destructive: true,
  run: async (ctx) => {
    const chosen = await choose(ctx);
    const path = openPath(chosen);
    await confirmed(ctx, `Restart the device at ${path} to read what it is?`);
    const open = await deviceDeps().loadLink();
    const { normalizeChip } = await import("../../../shared/flash/flashModel");
    const { resetByWatchdog, WATCHDOG_CHIP } = await import("../../../shared/flash/watchdogReset");
    if (ctx.signal.aborted) throw cancelled();
    const port = serialPortFor(chosen);
    const job = (async () => {
      const link = open(port, terminal);
      let chip: ChipInfo;
      let restarted = false;
      try {
        ctx.emitProgress({ message: "Connecting to the device." });
        try {
          chip = await link.connect();
        } catch (e) {
          const detail = errorMessage(e);
          const hint = permissionHint(detail);
          throw failed(`The device did not answer. Unplug it, plug it in again and retry. Nothing was changed on the device. (${detail})`, hint ? { hint } : undefined);
        }
        // As the install does when it stops before writing: put the device back into its program.
        if (!chip.secureDownload && normalizeChip(chip.chipName) === normalizeChip(WATCHDOG_CHIP)) {
          restarted = await resetByWatchdog((a, v, m) => link.writeReg(a, v, m), deviceDeps().sleep);
        }
      } finally {
        await link.close().catch(() => {});
      }
      return { port: path, chip: chip.chipName, flashSize: chip.flashSize ?? null, secureDownload: chip.secureDownload, restarted };
    })();
    closeOnCancel(ctx, job, port, () => "The device did not finish in time. Unplug it and plug it in again.");
    return job;
  },
  text: (data) => [
    `Chip: ${data.chip}`,
    `Storage: ${data.flashSize === null ? "could not be read" : `${data.flashSize / 0x100000} MB`}`,
    ...(data.secureDownload ? ["This device is locked against installing (secure download mode)."] : []),
    data.restarted ? "The device was restarted." : "The device could not be restarted from here: press the power button briefly.",
  ].join("\n"),
});
