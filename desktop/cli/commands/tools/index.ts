import { defineCommand, type Command, type CommandContext } from "../../command";
import { useEngine } from "../../engine";
import { busy, cancelled, failed } from "../../errors";
import { SIZE_NOTE, toolProgress, toolsReport, toolsText } from "./report";
import { BUILD_TOOLS_DISK_ESTIMATE, BUILD_TOOLS_DOWNLOAD_ESTIMATE } from "../../../shared/toolSizes";

const loadToolchain = async () => import("../../../electron/features/engine/toolchain");

/** Repairing or removing the tools under a running build would break it halfway. */
async function refuseDuringBuild(): Promise<void> {
  const { buildService } = await import("../../../electron/features/engine/build");
  const { isBuilding } = await import("../../../electron/features/engine/buildState");
  if (isBuilding((await buildService().state()).phase)) throw busy("A build is running. Cancel it or wait for it to finish first.");
}

/**
 * Runs one operation to its end, showing progress. It rejects only when it is refused (busy); a failure is in
 * the state afterwards. Ctrl+C cancels it and waits.
 */
async function operate(ctx: CommandContext, start: () => Promise<void>) {
  const { toolchain, toolchainState } = await loadToolchain();
  const progress = toolProgress();
  ctx.onEvent("toolchain:changed", (state) => {
    const step = progress(state);
    if (step) ctx.emitProgress(step);
  });
  if (ctx.signal.aborted) throw cancelled();
  const tools = toolchain();
  const stop = (): void => { void tools.cancel(); };
  ctx.signal.addEventListener("abort", stop, { once: true });
  try {
    await start();
  } finally {
    ctx.signal.removeEventListener("abort", stop);
  }
  if (ctx.signal.aborted) throw cancelled();
  const state = await toolchainState();
  if (state.error) throw failed(state.error);
  return toolsReport(state);
}

const status = defineCommand({
  name: "tools status",
  summary: "Show which tools for checking and building are set up.",
  examples: ["tea-pet tools status", "tea-pet tools status --json"],
  changes: "nothing",
  run: async (ctx) => {
    await useEngine(ctx);
    return toolsReport(await (await loadToolchain()).toolchainState());
  },
  text: toolsText,
});

const install = defineCommand({
  name: "tools install",
  summary: "Download and set up the tools for checking content (basic) or also for building firmware (full).",
  details: `${SIZE_NOTE} Checking alone is a small download. It waits until the work is done; Ctrl+C cancels.`,
  args: [{ name: "level", description: "basic (check content) or full (also build)", required: true, choices: ["basic", "full"] }],
  examples: ["tea-pet tools install basic", "tea-pet tools install full"],
  changes: "tools",
  longRunning: true,
  run: async (ctx) => {
    const target = ctx.args.required("level") === "full" ? "full" : "basic";
    await useEngine(ctx);
    const { toolchain, toolchainState } = await loadToolchain();
    if (target === "full" && (await toolchainState()).level !== "full") {
      ctx.emitProgress({ message: SIZE_NOTE, download: BUILD_TOOLS_DOWNLOAD_ESTIMATE, disk: BUILD_TOOLS_DISK_ESTIMATE });
    }
    return operate(ctx, () => toolchain().install(target));
  },
  text: toolsText,
});

const repair = defineCommand({
  name: "tools repair",
  summary: "Delete the building tools and download them again.",
  details: SIZE_NOTE,
  examples: ["tea-pet tools repair --yes"],
  changes: "tools",
  destructive: true,
  longRunning: true,
  run: async (ctx) => {
    if (!(await ctx.confirm(`Delete the building tools and download them again? ${SIZE_NOTE}`))) throw cancelled();
    await useEngine(ctx);
    await refuseDuringBuild();
    const { toolchain } = await loadToolchain();
    return operate(ctx, () => toolchain().repair());
  },
  text: toolsText,
});

const remove = defineCommand({
  name: "tools remove",
  summary: "Remove the checking and building tools to free disk space.",
  details: "Your teas, pets and themes stay. The tools can be set up again at any time.",
  examples: ["tea-pet tools remove --yes"],
  changes: "tools",
  destructive: true,
  longRunning: true,
  run: async (ctx) => {
    if (!(await ctx.confirm("Remove the checking and building tools?"))) throw cancelled();
    await useEngine(ctx);
    await refuseDuringBuild();
    const { toolchain } = await loadToolchain();
    return operate(ctx, () => toolchain().remove());
  },
  text: toolsText,
});

export const commands: readonly Command[] = [status, install, repair, remove];
