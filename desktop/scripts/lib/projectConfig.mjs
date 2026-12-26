// Reads the firmware project's facts for the builds (vite.config.ts and build-electron.mjs), so no address or
// chip name is typed into TypeScript. The shape is shared/projectFacts.ts.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "yaml";

const BOARD_ID = "stopwatch";
const repo = resolve(import.meta.dirname, "..", "..", "..");
const read = (file) => parse(readFileSync(resolve(repo, file), "utf8"));

function text(value, path) {
  if (typeof value !== "string" || !value) throw new Error(`Missing ${path}`);
  return value;
}

export function projectFacts() {
  const config = read("config.yaml");
  const board = read("boards/boards.yaml")?.[BOARD_ID];
  return {
    website: text(config?.project?.website, "config.yaml project.website"),
    updatesUrl: text(config?.updates?.url, "config.yaml updates.url"),
    board: {
      id: BOARD_ID,
      label: text(board?.label, `boards.yaml ${BOARD_ID}.label`),
      chip: text(board?.chip, `boards.yaml ${BOARD_ID}.chip`),
    },
  };
}

/** For `define` in both bundlers. */
export const projectDefine = () => ({ __PROJECT__: JSON.stringify(projectFacts()) });
