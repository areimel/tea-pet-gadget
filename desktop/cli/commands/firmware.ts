import { defineCommand, type Command } from "../command";
import { cancelled } from "../errors";
import type { FlashableImageSet, ImageSource } from "../../shared/firmware/imageSet";
import { formatBytes } from "../../shared/formatBytes";

const service = async () => (await import("../../electron/features/flash/imageSets")).imageSets();

/** The set as data; `available` false says there is none yet (or the saved one is damaged). */
function describe(source: ImageSource, set: FlashableImageSet | null) {
  return {
    source,
    available: set !== null,
    version: set?.version ?? null,
    board: set?.boardLabel ?? null,
    boardId: set?.boardId ?? null,
    chipFamily: set?.chipFamily ?? null,
    id: set?.id ?? null,
    createdAt: set ? new Date(set.createdAt).toISOString() : null,
    parts: (set?.parts ?? []).map((p) => ({ name: p.name, offset: p.offset, size: p.size, sha256: p.sha256 })),
  };
}
type Described = ReturnType<typeof describe>;

const HOW: Record<ImageSource, string> = {
  stock: "Get the official firmware with 'tea-pet firmware fetch'.",
  local: "Build yours with 'tea-pet build run'.",
};

function text(d: Described): string {
  if (!d.available) return `No ${d.source} firmware yet. ${HOW[d.source]}`;
  return [
    `${d.source === "stock" ? "Official" : "Your own"} firmware ${d.version} for ${d.board} (${d.chipFamily}), saved ${d.createdAt}.`,
    ...d.parts.map((p) => `  0x${p.offset.toString(16).padStart(6, "0")}  ${p.name}  ${formatBytes(p.size)}  ${p.sha256}`),
  ].join("\n");
}

const show = defineCommand({
  name: "firmware show",
  summary: "Show the saved official (stock) firmware or the one you built (local).",
  args: [{ name: "source", description: "stock (the official release) or local (your build)", required: true, choices: ["stock", "local"] }],
  examples: ["tea-pet firmware show stock", "tea-pet firmware show local --json"],
  changes: "nothing",
  run: async (ctx) => {
    const source: ImageSource = ctx.args.required("source") === "local" ? "local" : "stock";
    return describe(source, await (await service()).imageSet(source));
  },
  text,
});

const fetchCommand = defineCommand({
  name: "firmware fetch",
  summary: "Download the newest official firmware, check it and save it.",
  examples: ["tea-pet firmware fetch"],
  changes: "firmware",
  longRunning: true,
  run: async (ctx) => {
    let said = -1;
    ctx.onEvent("flash:stock-progress", ({ received, total }) => {
      const tenth = total > 0 ? Math.floor((received / total) * 10) : 0;
      if (tenth <= said) return;
      said = tenth;
      ctx.emitProgress({ message: `Downloading ${formatBytes(received)} of ${formatBytes(total)}`, received, total });
    });
    const images = await service();
    // The download takes no abort signal: once begun it runs to its end (Ctrl+C stops waiting for it, and
    // the program ends with it unfinished), so the only thing that can be done is not to start it.
    if (ctx.signal.aborted) throw cancelled();
    return describe("stock", await images.fetchStock());
  },
  text,
});

export const commands: readonly Command[] = [show, fetchCommand];
