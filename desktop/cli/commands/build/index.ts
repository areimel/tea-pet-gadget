import { defineCommand, type Command, type CommandContext } from "../../command";
import { summarise } from "../../doc";
import { useEngine } from "../../engine";
import { CliError, EXIT, cancelled, failed, notValid, usageError } from "../../errors";
import type { BuildPhase, BuildState } from "../../../shared/ipc/build";
import { SIZE_NOTE, workHolder } from "../tools/report";
import { lastBuild, localImage, saveLog, savedLog } from "./record";
import { waitForEnd } from "./wait";

const PHASES: Partial<Record<BuildPhase, string>> = {
  preparing: "Preparing", validating: "Checking your content", compiling: "Compiling", packaging: "Packaging",
};
const LOG_TAIL = 30;

export const TOOLS_MISSING = `Building needs the full build tools. Set them up with 'tea-pet tools install full'. ${SIZE_NOTE}`;

/** Starts a build and waits for its end, streaming the phases and (unless quiet) the log. */
async function buildToEnd(ctx: CommandContext, quiet: boolean) {
  const { buildService } = await import("../../../electron/features/engine/build");
  const { isBuilding } = await import("../../../electron/features/engine/buildState");
  // Kept: after Ctrl+C the engine is shut down, and buildService() would make a new one with an empty log.
  const service = buildService();
  let phase: BuildPhase | null = null;
  const announce = (s: BuildState): void => {
    const words = PHASES[s.phase];
    if (words && s.phase !== phase) ctx.emitProgress({ message: words, phase: s.phase });
    phase = s.phase;
  };
  if (!quiet) {
    ctx.onEvent("build:log-lines", (lines) => {
      if (ctx.json) ctx.emitProgress({ log: lines });
      else ctx.stderr(`${lines.join("\n")}\n`);
    });
  }
  ctx.onEvent("build:changed", announce);
  if (ctx.signal.aborted) throw cancelled();
  await service.start();
  announce(await service.state());
  const end = await waitForEnd<BuildState>({
    subscribe: (listener) => ctx.onEvent("build:changed", listener),
    get: () => service.state(),
    isDone: (s) => !isBuilding(s.phase),
    signal: ctx.signal,
    cancel: () => service.cancel(),
  });
  return { end, log: service.logLines() };
}

const run = defineCommand({
  name: "build run",
  summary: "Build your own firmware from your content and wait until it is done.",
  details: "Needs the full build tools. The first build takes much longer than later ones. Ctrl+C cancels.",
  flags: [{ name: "no-log", type: "boolean", description: "Do not show the build's log while it runs" }],
  examples: ["tea-pet build run", "tea-pet build run --no-log --json"],
  changes: "firmware",
  longRunning: true,
  run: async (ctx) => {
    await useEngine(ctx);
    const { toolchainState } = await import("../../../electron/features/engine/toolchain");
    if ((await toolchainState()).level !== "full") throw new CliError("tools_missing", TOOLS_MISSING, EXIT.failed);
    const { end, log } = await buildToEnd(ctx, ctx.flags.boolean("no-log"));
    await saveLog(log).catch(() => undefined);
    if (ctx.signal.aborted || end.phase === "cancelled") throw cancelled("The build was cancelled.");
    if (end.phase !== "done") {
      const message = end.error ?? "The build failed.";
      if (end.validation && !end.validation.ok) throw notValid(message, summarise(end.validation).problems);
      throw failed(message, { log: log.slice(-LOG_TAIL) });
    }
    return {
      status: "built",
      version: end.workspace.firmwareVersion,
      firmware: await localImage(),
      durationSeconds: end.startedAt === null ? null : Math.round((Date.now() - end.startedAt) / 1000),
      upToDate: end.upToDate,
      warnings: end.validation?.warnings ?? [],
    };
  },
  text: (d) => [
    `Built ${d.version}${d.durationSeconds === null ? "" : ` in ${d.durationSeconds} seconds`}.`,
    ...(d.firmware ? [`The firmware is in ${d.firmware.path}`] : []),
    ...d.warnings.map((w) => `Warning: ${w}`),
  ].join("\n"),
});

const status = defineCommand({
  name: "build status",
  summary: "Show whether your firmware has been built and is up to date with your content.",
  examples: ["tea-pet build status", "tea-pet build status --json"],
  changes: "nothing",
  run: async (ctx) => {
    await useEngine(ctx);
    const { buildService } = await import("../../../electron/features/engine/build");
    const { toolchainState } = await import("../../../electron/features/engine/toolchain");
    const state = await buildService().state();
    return {
      upToDate: state.upToDate,
      lastBuild: await lastBuild(),
      firmware: await localImage(),
      nextVersion: state.workspace.firmwareVersion || null,
      tools: (await toolchainState()).level,
      busyWith: await workHolder(),
    };
  },
  text: (d) => [
    !d.lastBuild ? "Nothing has been built yet." : `Last build: ${d.lastBuild.version}, ${d.lastBuild.builtAt}.`,
    ...(d.lastBuild ? [d.upToDate ? "It is up to date with your content." : "Your content or the app has changed since."] : []),
    ...(d.firmware ? [`The firmware is in ${d.firmware.path}`] : []),
    ...(d.tools === "full" ? [] : ["Building is not set up (tea-pet tools install full)."]),
    ...(d.busyWith ? [`Busy: ${d.busyWith}.`] : []),
  ].join("\n"),
});

const log = defineCommand({
  name: "build log",
  summary: "Show the log of the last build made from the command line.",
  details: "A build made in the app keeps its log in the app only.",
  flags: [{ name: "tail", type: "number", description: "Only the last this many lines" }],
  examples: ["tea-pet build log", "tea-pet build log --tail 40"],
  changes: "nothing",
  run: async (ctx) => {
    const tail = ctx.flags.number("tail");
    if (tail !== undefined && (!Number.isInteger(tail) || tail < 1)) throw usageError("--tail must be a whole number, 1 or more.");
    const saved = await savedLog();
    const lines = saved?.lines ?? [];
    return { lines: tail === undefined ? lines : lines.slice(-tail), savedAt: saved?.savedAt ?? null };
  },
  text: (d) => (d.lines.length ? d.lines.join("\n") : "There is no build log yet."),
});

export const commands: readonly Command[] = [run, status, log];
