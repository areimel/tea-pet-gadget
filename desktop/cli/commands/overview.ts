import { defineCommand, type Command } from "../command";
import { readSourceInfo } from "../../electron/features/engine/source";
import { host } from "../../electron/features/host";
import { brand } from "../../shared/brand";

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

export const commands: readonly Command[] = [version, dataPath, links];
