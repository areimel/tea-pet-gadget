import { defineCommand, type Command } from "../command";
import { readSourceInfo } from "../../electron/features/engine/source";
import { host } from "../../electron/features/host";
import { brand } from "../../shared/brand";
import { cancelled } from "../errors";

const version = defineCommand({
  name: "version",
  summary: "Show the app's version and the firmware it was shipped with.",
  examples: ["tea-pet version", "tea-pet version --json"],
  changes: "nothing",
  run: async () => ({
    app: host().appVersion,
    // Missing in a checkout where the source was never bundled (pnpm bundle:source).
    firmware: await readSourceInfo(host().sourceDir).then((s) => s.version, () => null),
    platform: `${process.platform} ${process.arch}`,
  }),
});

const dataPath = defineCommand({
  name: "data path",
  summary: "Show the folder that holds your teas, pets, themes, settings and tools.",
  details: "The app uses the same folder. --data-dir or TEA_PET_DATA_DIR chooses another one.",
  examples: ["tea-pet data path"],
  changes: "nothing",
  run: async () => ({ path: host().userData }),
  text: (data) => data.path,
});

const links = defineCommand({
  name: "links",
  summary: "Show the project's web addresses.",
  examples: ["tea-pet links"],
  changes: "nothing",
  run: async () => Object.entries(brand.links).map(([name, url]) => ({ name, url })),
});

const dataReset = defineCommand({
  name: "data reset",
  summary: "Put the settings back to their defaults and forget the last update check.",
  details: "The same as the app's data reset. It does not touch your teas, pets, themes or title cards, the build "
    + "tools, downloaded or built firmware, or the logs.",
  examples: ["tea-pet data reset --yes"],
  changes: "settings",
  destructive: true,
  run: async (ctx) => {
    if (!(await ctx.confirm("Reset the settings and forget the last update check?"))) throw cancelled();
    const { resetSettings } = await import("../../electron/store/settingsStore");
    const { removeCache } = await import("../../electron/features/updateFlow");
    resetSettings();
    removeCache();
    return { reset: ["settings", "update check"] };
  },
  text: () => "The settings are back to their defaults. Your teas, pets, themes and tools were not touched.",
});

export const commands: readonly Command[] = [version, dataPath, links, dataReset];
