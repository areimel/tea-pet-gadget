// One overview for someone arriving cold. Each part is read on its own, so one failing part never hides the rest.
import { defineCommand, type Command, type CommandContext } from "../command";
import { useEngine } from "../engine";
import { host } from "../../electron/features/host";
import { errorMessage } from "../../shared/errorMessage";
import { LEVEL_WORDS, workHolder } from "./tools/report";
import { lastBuild, localImage } from "./build/record";

export type Part<T> = T | { unknown: string };

/** The part, or why it could not be read. */
export async function part<T>(read: () => Promise<T>): Promise<Part<T>> {
  try {
    return await read();
  } catch (e) {
    return { unknown: errorMessage(e) };
  }
}

const known = <T>(p: Part<T>): T | null => (typeof p === "object" && p !== null && "unknown" in p ? null : (p as T));

const count = (n: number | null, word: string): string => `${n ?? "?"} ${word}${n === 1 ? "" : "s"}`;

async function content(ctx: CommandContext) {
  await useEngine(ctx);
  const { contentStore } = await import("../../electron/features/engine/workspace");
  const { readTeas } = await import("../../shared/edits/teas");
  const { parse } = await import("../../shared/yaml");
  const store = contentStore();
  const items = await store.list();
  const teas = parse((await store.read("teas")).text);
  const of = (prefix: string) => items.filter((i) => i.id.startsWith(prefix));
  return {
    teas: teas.ok ? readTeas(teas.value)?.length ?? null : null,
    pets: of("pet:").length,
    themes: of("theme:").length,
    activePet: of("pet:").find((i) => i.active)?.id.slice("pet:".length) ?? null,
    activeTheme: of("theme:").find((i) => i.active)?.id.slice("theme:".length) ?? null,
    changed: items.filter((i) => i.origin !== "stock").map((i) => ({ item: i.id, origin: i.origin })),
  };
}

async function tools(ctx: CommandContext) {
  await useEngine(ctx);
  const { toolchainState } = await import("../../electron/features/engine/toolchain");
  return { level: (await toolchainState()).level };
}

async function build(ctx: CommandContext) {
  await useEngine(ctx);
  const { buildService } = await import("../../electron/features/engine/build");
  const { upToDate } = await buildService().state();
  return { lastBuild: await lastBuild(), upToDate };
}

async function firmware() {
  const { imageSets } = await import("../../electron/features/flash/imageSets");
  const stock = await imageSets().imageSet("stock");
  return { stock: stock && { version: stock.version }, local: await localImage().then((s) => s && { version: s.version }) };
}

export interface Suggestion { command: string; why: string }

export function suggestions(s: {
  level: string | null; built: boolean; upToDate: boolean; stock: boolean; busyWith: string | null;
}): Suggestion[] {
  const next: Suggestion[] = [];
  const add = (command: string, why: string): void => { next.push({ command: `tea-pet ${command}`, why }); };
  if (s.busyWith) add("status", `Something else is ${s.busyWith}. Run this again when it has finished.`);
  if (s.level === "none") add("tools install basic", "So your content can be checked for mistakes.");
  if (s.level === "none" || s.level === "basic") add("tools install full", "Only needed to build your own firmware (a large download).");
  if (s.level === "full" && !(s.built && s.upToDate)) add("build run", s.built ? "Your content has changed since the last build." : "To build your own firmware.");
  if (!s.stock) add("firmware fetch", "To get the official firmware.");
  add("device ports", "To find your device on USB.");
  add("guide", "To learn what else there is.");
  return next;
}

const status = defineCommand({
  name: "status",
  summary: "Show what is set up, what has been built, and what to do next.",
  examples: ["tea-pet status", "tea-pet status --json"],
  changes: "nothing",
  run: async (ctx) => {
    const { readSourceInfo } = await import("../../electron/features/engine/source");
    const bundled = await part(async () => ({ version: (await readSourceInfo(host().sourceDir)).version }));
    const parts = {
      tools: await part(() => tools(ctx)),
      content: await part(() => content(ctx)),
      build: await part(() => build(ctx)),
      firmware: await part(firmware),
    };
    const busy = await part(async () => ({ with: await workHolder() }));
    const built = known(parts.build);
    return {
      app: host().appVersion,
      bundledFirmware: bundled,
      dataFolder: host().userData,
      ...parts,
      busy,
      next: suggestions({
        level: known(parts.tools)?.level ?? null,
        built: built?.lastBuild != null,
        upToDate: built?.upToDate ?? false,
        stock: known(parts.firmware)?.stock != null,
        busyWith: known(busy)?.with ?? null,
      }),
    };
  },
  text: (d) => {
    const show = <T>(label: string, p: Part<T>, words: (v: T) => string): string =>
      `${label}: ${known(p) === null ? `unknown (${(p as { unknown: string }).unknown})` : words(p as T)}`;
    return [
      `Tea Pet Studio ${d.app}`,
      show("Firmware shipped with it", d.bundledFirmware, (v) => v.version),
      `Data folder: ${d.dataFolder}`,
      show("Tools", d.tools, (v) => LEVEL_WORDS[v.level]),
      show("Content", d.content, (v) => `${count(v.teas, "tea")}, ${count(v.pets, "pet")} (using ${v.activePet ?? "none"}), ${count(v.themes, "theme")} (using ${v.activeTheme ?? "none"})`),
      show("Your changes", d.content, (v) => v.changed.map((c) => `${c.item} (${c.origin})`).join(", ") || "none"),
      show("Your build", d.build, (v) => (v.lastBuild ? `${v.lastBuild.version}, ${v.upToDate ? "up to date" : "out of date"}` : "nothing built yet")),
      show("Saved firmware", d.firmware, (v) => `official ${v.stock?.version ?? "none"}, yours ${v.local?.version ?? "none"}`),
      show("Busy", d.busy, (v) => v.with ?? "no"),
      "",
      "Next:",
      ...d.next.map((n) => `  ${n.command}\n      ${n.why}`),
    ].join("\n");
  },
});

export const commands: readonly Command[] = [status];
