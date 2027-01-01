import { defineCommand, type CommandContext } from "../../command";
import { confirmed } from "../../context";
import { useEngine } from "../../engine";
import { cancelled, failed, usageError } from "../../errors";
import { type InstallDeps, type InstallState, type StepId, successText } from "../../../shared/flash/flashModel";
import type { FlashableImageSet, ImageSource } from "../../../shared/firmware/imageSet";
import { openPath, outcomeOf, type ListedPort } from "../../serial/ports";
import { deviceDeps, type OpenLink } from "./deps";
import type { WebSerialLike } from "../../../shared/flash/esptoolDevice";
import { choose, closeOnCancel, currentPorts, permissionHint, PORT_FLAGS, serialPortFor, terminal } from "./target";

const STEPS: Record<StepId, string> = {
  connect: "Connecting to the device",
  identify: "Checking what kind of device it is",
  check: "Checking the firmware",
  erase: "Erasing everything",
  write: "Writing the firmware",
  verify: "Checking what was written",
  restart: "Restarting the device",
};

const STOPPED = "stopped at your request";

async function imageSet(ctx: CommandContext, source: ImageSource): Promise<FlashableImageSet> {
  const images = await deviceDeps().images();
  if (ctx.flags.boolean("fetch")) {
    let shown = -1;
    ctx.onEvent("flash:stock-progress", ({ received, total }) => {
      const percent = total > 0 ? Math.floor((received / total) * 100) : 0;
      if (percent === shown) return;
      shown = percent;
      ctx.emitProgress({ message: `Downloading the official release: ${percent}%`, step: "download", percent });
    });
    if (ctx.signal.aborted) throw cancelled("Cancelled. Nothing was changed on the device.");
    return images.fetchStock();
  }
  const set = await images.imageSet(source);
  if (set) return set;
  throw failed(source === "stock"
    ? "The official release has not been downloaded yet. Run 'tea-pet firmware fetch' first, or add --fetch."
    : "You have not built your own firmware yet. Build it first (see 'tea-pet build --help').");
}

/** The device is about to be changed, so the note of what is on it goes first. */
async function forget(ctx: CommandContext): Promise<void> {
  await useEngine(ctx);
  const { forgetInstall } = await import("../../../electron/features/flash/installRecord");
  await forgetInstall();
}

/** Keeps what was installed, for 'content changes'. The install has happened, so a failure here is only said. */
async function record(ctx: CommandContext, set: FlashableImageSet): Promise<boolean> {
  try {
    await useEngine(ctx);
    const { recordInstall } = await import("../../../electron/features/flash/installRecord");
    await recordInstall(set.source, set.id, await deviceDeps().images());
    return true;
  } catch (e) {
    ctx.emitProgress({ message: `Installed, but this could not be noted down: ${e instanceof Error ? e.message : String(e)}` });
    return false;
  }
}

function plan(set: FlashableImageSet, port: string, erase: boolean): string {
  return [
    `To be written to the device at ${port}: version ${set.version} for ${set.boardLabel} (${set.source === "stock" ? "official release" : "your own build"}).`,
    ...set.parts.map((p) => `  ${p.name}: ${p.size} bytes at 0x${p.offset.toString(16)}`),
    ...(erase ? ["Everything on the device is erased first, including saved settings and WiFi details."] : []),
  ].join("\n");
}

/** Turns each state of the install into a progress line, once per step and per whole percent. */
function reporter(ctx: CommandContext): (state: InstallState) => void {
  let seen = "";
  return (state) => {
    if (state.status !== "running") return;
    const p = state.progress;
    const percent = p ? Math.floor(p.overall * 100) : undefined;
    const key = `${state.step} ${p?.part ?? ""} ${percent ?? ""}`;
    if (key === seen) return;
    seen = key;
    ctx.emitProgress(p
      ? { message: `${STEPS[state.step]}: ${percent}% (${p.part})`, step: state.step, part: p.part, percent }
      : { message: `${STEPS[state.step]}.`, step: state.step });
  };
}

function installDeps(ctx: CommandContext, chosen: ListedPort, open: OpenLink, port: WebSerialLike): InstallDeps<WebSerialLike> {
  const stopIfAsked = (): void => { if (ctx.signal.aborted) throw new Error(STOPPED); };
  let outcome: ReturnType<typeof outcomeOf> = "one";
  return {
    // Looked up again: the device may have been unplugged while the question was open.
    requestPort: async () => {
      stopIfAsked();
      if (ctx.flags.boolean("any-port")) return port;
      const now = await currentPorts();
      outcome = outcomeOf(now);
      if (!now.ports.some((p) => openPath(p) === openPath(chosen))) throw new Error("The port is gone");
      return port;
    },
    portOutcome: async () => outcome,
    openLink: (p) => {
      const link = open(p, terminal);
      return {
        connect: () => link.connect(),
        erase: () => link.erase(),
        // Stopping between two blocks lets the writer end cleanly, so the port can be closed.
        write: (files, onProgress) => link.write(files, (i, written, total) => { stopIfAsked(); onProgress(i, written, total); }),
        writeReg: (a, v, m) => link.writeReg(a, v, m),
        close: () => link.close(),
      };
    },
    readImage: async (source, id) => {
      const parts = await (await deviceDeps().images()).readImage(source, id);
      stopIfAsked();
      return parts;
    },
    beforeWrite: async () => {
      await forget(ctx);
      stopIfAsked();
    },
    sleep: deviceDeps().sleep,
  };
}

export const install = defineCommand({
  name: "device install",
  summary: "Install firmware on the device over USB.",
  details: "The chip, the firmware and the storage size are checked before anything is written. "
    + "--erase also deletes everything saved on the device, including WiFi details.",
  flags: [
    { name: "source", type: "string", choices: ["stock", "local"], default: "stock", description: "stock: the official release. local: your own last build" },
    { name: "erase", type: "boolean", description: "Erase everything on the device first" },
    { name: "fetch", type: "boolean", description: "Download the latest official release first" },
    ...PORT_FLAGS,
  ],
  examples: ["tea-pet device install", "tea-pet device install --source local --yes", "tea-pet device install --fetch --erase --yes"],
  changes: "device",
  destructive: true,
  longRunning: true,
  run: async (ctx) => {
    const source = ctx.flags.required("source") as ImageSource;
    const erase = ctx.flags.boolean("erase");
    if (source !== "stock" && ctx.flags.boolean("fetch")) throw usageError("--fetch downloads the official release, so it cannot be used with --source local.");
    const chosen = await choose(ctx);
    const path = openPath(chosen);
    const set = await imageSet(ctx, source);
    ctx.emitProgress({
      message: plan(set, path, erase), step: "plan", port: path, erase,
      version: set.version, source: set.source, board: set.boardLabel,
      parts: set.parts.map(({ name, offset, size }) => ({ name, offset, size })),
    });
    const question = erase
      ? `Erase everything on the device at ${path}, then install version ${set.version}? Saved settings and WiFi details on the device will be wiped.`
      : `Install version ${set.version} on the device at ${path}?`;
    await confirmed(ctx, question);
    const open = await deviceDeps().loadLink();
    const { runInstall } = await import("../../../shared/flash/flashDevice");
    if (ctx.signal.aborted) throw cancelled("Cancelled. Nothing was changed on the device.");
    const port = serialPortFor(chosen);
    let last: InstallState | undefined;
    const report = reporter(ctx);
    const job = runInstall(set, erase, installDeps(ctx, chosen, open, port), (state) => { last = state; report(state); });
    // Only reached when the job does not end by itself, which can happen during a long erase.
    closeOnCancel(ctx, job, port, () => "The device did not finish in time. The device is not damaged: its built-in loader can always be reached. "
      + "Unplug it, plug it in again and install again.");
    await job;
    const state = last as InstallState;
    if (state.status !== "done") {
      // After Ctrl+C the command only says "Cancelled", so what it means for the device is said here.
      if (ctx.signal.aborted) ctx.emitProgress({ message: state.error });
      const hint = permissionHint(state.error);
      const details = { ...(state.problems.length ? { problems: state.problems } : {}), ...(hint ? { hint } : {}) };
      throw failed(state.error, Object.keys(details).length ? details : undefined);
    }
    const recorded = await record(ctx, set);
    return {
      recorded,
      status: state.status, port: path, source: set.source, version: set.version, erased: erase,
      steps: state.steps, restarted: state.restarted, problems: state.problems,
    };
  },
  text: (data) => [`Version ${data.version} was written to the device and checked.`, successText(data.restarted)].join("\n"),
});
